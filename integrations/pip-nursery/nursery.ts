// PiP server adapter. Install beside kanto.ts; it shares the authorised Health
// source, never expedition totals. Only game receipts leave PiP.
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {Database,Sql} from './db.js';
import type {KantoConfig} from './kanto-config.js';
const integer=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const enrollment=z.object({eggId:z.string().min(1),trainerId:z.string().min(1),target:z.literal(10000),totalSteps:integer.max(10000),revision:integer,consentVersion:integer.min(1),optedIn:z.union([z.literal(0),z.literal(1)]),startedAt:z.string().datetime()}).strict();
export type EggEnrollment=z.infer<typeof enrollment>;
export type EggProgress={version:1;receiptId:string;eggId:string;consentVersion:number;revision:number;totalSteps:number};
type Egg={enrollment:EggEnrollment;desired:number;outbox:EggProgress|null;retryAt:number;attempts:number;leaseUntil:number;issue:string|null;from:string;baselineAt:string|null;used:Record<string,number>;lastSync:string|null};
export type NurseryState={generation:number;eggs:Record<string,Egg>;issue:string|null;dailyVersion?:2;dailyFrom?:string;dailyUsed?:Record<string,number>};
type Account={device_serial:string|null;state:{enabled:boolean;dailyMode?:boolean;revision:number;nursery?:NurseryState}};
type Health={day:string;selected:boolean;fresh:boolean;serial:string|null;syncedAt:string|null;rows:{date:string;total:number}[]};
type Helpers={locked<T>(db:Database,owner:string,fn:(s:Sql,a:Account)=>Promise<T>):Promise<T>;dailyHealth(s:Sql,owner:string,now:Date):Promise<Health>};
export interface NurseryTransport{enrollments():Promise<EggEnrollment[]>;progress(p:EggProgress):Promise<unknown>}
export function nurseryTransport(c:KantoConfig):NurseryTransport{
 async function request(path:string,body?:EggProgress){const r=await fetch(new URL('/api/v1/breeding/'+path,c.url),{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8000),headers:{Authorization:`Bearer ${c.nurseryToken}`,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Object.assign(Error('Nursery unavailable.'),{status:r.status});return r.json();}
 return {enrollments:async()=>{const v=z.object({version:z.literal(1),source:z.enum(['pip','synthetic']),enrollments:z.array(enrollment).max(100)}).strict().parse(await request('enrollments'));if(v.source!==(c.kind==='live'?'pip':'synthetic'))throw Error('Nursery provider mismatch.');return v.enrollments;},progress:p=>request('progress',p)};
}
const allowed=(a:Account,e:EggEnrollment)=>a.state.enabled&&a.state.dailyMode&&!!a.device_serial&&e.optedIn===1&&e.totalSteps<e.target;
async function discard(s:Sql,j:Egg){if(j.outbox)await s.query("UPDATE kanto_deliveries SET status='superseded',updated_at=now() WHERE receipt_id=$1 AND status='pending'",[j.outbox.receiptId]);j.outbox=null;j.desired=j.enrollment.totalSteps;j.retryAt=0;j.leaseUntil=0;}
function baseline(j:Egg,now:Date){j.baselineAt=now.toISOString();j.from='';j.used={};j.issue=null;}
async function queue(s:Sql,owner:string,j:Egg){
 if(j.outbox||j.issue==='conflict'||j.desired<=j.enrollment.totalSteps)return;
 const key='egg:'+j.enrollment.eggId;
 const revision=Math.max(j.enrollment.revision,Number((await s.query('SELECT coalesce(max(revision),0)::int n FROM kanto_deliveries WHERE journey_id=$1',[key])).rows[0].n))+1;
 j.outbox={version:1,receiptId:randomUUID(),eggId:j.enrollment.eggId,consentVersion:j.enrollment.consentVersion,revision,totalSteps:j.desired};
 await s.query('INSERT INTO kanto_deliveries(receipt_id,owner_id,journey_id,revision,payload) VALUES($1,$2,$3,$4,$5::jsonb)',[j.outbox.receiptId,owner,key,revision,JSON.stringify(j.outbox)]);j.attempts=0;j.retryAt=0;
}
// Upgrade once using durable receipts, not a guessed subtraction from an egg's
// lifetime total. Count each egg's cumulative increase once, even after retries.
async function startDaily(s:Sql,owner:string,state:NurseryState,h:Health){
 const rows=(await s.query(`SELECT journey_id,
  coalesce(max((payload->>'totalSteps')::bigint),0) AS maximum,
  coalesce(max((payload->>'totalSteps')::bigint) FILTER (WHERE created_at < ($2::date::timestamp AT TIME ZONE 'Europe/London')),0) AS prior,
  coalesce(max((payload->>'totalSteps')::bigint) FILTER (WHERE created_at >= ($2::date::timestamp AT TIME ZONE 'Europe/London')),0) AS today
  FROM kanto_deliveries WHERE owner_id=$1 AND journey_id LIKE 'egg:%' GROUP BY journey_id`,[owner,h.day])).rows;
 let reserved=rows.reduce((sum,r)=>sum+Math.max(0,Number(r.today)-Number(r.prior)),0);
 for(const j of Object.values(state.eggs)){
  const known=rows.find(r=>r.journey_id==='egg:'+j.enrollment.eggId);
  reserved+=Math.max(0,j.desired-Number(known?.maximum||0));
 }
 // Old capped eggs did not retain overflow receipts. Never reuse that unknown
 // remainder on migration; subsequent days use the exact shared high-water mark.
 if(rows.some(r=>Number(r.today)>=10000))reserved=Math.max(reserved,h.rows.find(r=>r.date===h.day)?.total||0);
 state.dailyUsed={[h.day]:reserved};state.dailyFrom=h.day;state.dailyVersion=2;
}
export class NurseryService{
 private transport:NurseryTransport;
 constructor(private db:Database,private config:KantoConfig,private helpers:Helpers,private clock:()=>Date,transport?:NurseryTransport){this.transport=transport||nurseryTransport(config);}
 async tick(){
  let all:EggEnrollment[];
  try{all=(await this.transport.enrollments()).map(x=>enrollment.parse(x));const ids=new Set<string>(),people=new Set<string>();for(const e of all){if(ids.has(e.eggId)||people.has(e.trainerId)||!Object.values(this.config.people).includes(e.trainerId))throw Error('Invalid Nursery scope.');ids.add(e.eggId);people.add(e.trainerId);}}
  catch{for(const owner of Object.keys(this.config.people))await this.helpers.locked(this.db,owner,async(_s,a)=>{if(a.state.nursery)a.state.nursery.issue='Nursery unavailable. Saved progress will retry.';});return;}
  for(const [owner,trainer] of Object.entries(this.config.people)){
   const jobs=await this.helpers.locked(this.db,owner,async(s,a)=>{
    const now=this.clock(),state=a.state.nursery??={generation:a.state.revision,eggs:{},issue:null};state.issue=null;
    const generationChanged=state.generation!==a.state.revision;state.generation=a.state.revision;
    const rows=all.filter(e=>e.trainerId===trainer),seen=new Set(rows.map(e=>e.eggId));
    for(const [id,j] of Object.entries(state.eggs))if(!seen.has(id)){j.enrollment.optedIn=0;await discard(s,j);baseline(j,now);}
    for(const e of rows){let j=state.eggs[e.eggId];
     if(!j){j={enrollment:e,desired:e.totalSteps,outbox:null,retryAt:0,attempts:0,leaseUntil:0,issue:null,from:'',baselineAt:null,used:{},lastSync:null};state.eggs[e.eggId]=j;}
     else{const old=j.enrollment;if(e.consentVersion<old.consentVersion||(e.consentVersion===old.consentVersion&&e.revision<old.revision))continue;
      if(e.startedAt!==old.startedAt||e.totalSteps<old.totalSteps){j.issue='conflict';continue;}
      j.enrollment=e;
      if(generationChanged||old.consentVersion!==e.consentVersion||old.optedIn!==e.optedIn){await discard(s,j);baseline(j,now);}else j.desired=Math.max(j.desired,e.totalSteps);
     }
     if(!allowed(a,e)){await discard(s,j);baseline(j,now);continue;}
     if(j.issue==='conflict')continue;
     const h=await this.helpers.dailyHealth(s,owner,now);
     if(!h.selected||h.serial!==a.device_serial||(h.fresh&&!h.rows.length)){baseline(j,now);j.issue='Health unavailable';continue;}
     if(h.fresh){
      const today=h.rows.find(r=>r.date===h.day);if(!today)continue;
      if(state.dailyVersion!==2)await startDaily(s,owner,state,h);
      state.dailyUsed??={};
      if(j.baselineAt){
       // Pauses/source changes still exclude unauthorised intervals. A first
       // enrollment has no floor: it can use today's existing Health total.
       if(!h.syncedAt||h.syncedAt<j.baselineAt)continue;
       j.from=h.day;state.dailyUsed[h.day]=Math.max(state.dailyUsed[h.day]||0,today.total);j.baselineAt=null;j.issue=null;
      }
      if(!j.from)j.from=h.day;
      for(const row of h.rows){
       if(row.date<j.from||row.date<(state.dailyFrom||h.day))continue;
       const used=state.dailyUsed[row.date]||0;
       j.desired=Math.min(j.enrollment.target,j.desired+Math.max(0,row.total-used));
       // Reserve the entire observation, including cap overflow, across eggs.
       state.dailyUsed[row.date]=Math.max(used,row.total);j.used[row.date]=state.dailyUsed[row.date];
      }
     }
     // A stale/offline snapshot never means zero; queued authorised receipts
     // still retry without requiring the phone to stay open.
     await queue(s,owner,j);
    }
    const jobs:EggProgress[]=[];for(const j of Object.values(state.eggs)){if(!allowed(a,j.enrollment)||j.issue==='conflict')continue;if(j.outbox&&j.leaseUntil<=+now&&j.retryAt<=+now){j.leaseUntil=+now+30000;jobs.push({...j.outbox});}}return jobs;
   });
   for(const p of jobs){try{
    const r=z.object({version:z.literal(1),receiptId:z.string(),eggId:z.string(),status:z.enum(['accepted','duplicate','stale']),revision:integer.min(1),totalSteps:integer.max(10000),ready:z.boolean()}).strict().parse(await this.transport.progress(p));
    if(r.receiptId!==p.receiptId||r.eggId!==p.eggId||r.revision<p.revision||r.totalSteps<p.totalSteps||r.ready!==(r.totalSteps===10000)||(r.status!=='stale'&&(r.revision!==p.revision||r.totalSteps!==p.totalSteps)))throw Error('Invalid Nursery receipt.');
    await this.helpers.locked(this.db,owner,async(s,a)=>{await s.query('UPDATE kanto_deliveries SET status=$2,response=$3::jsonb,updated_at=now() WHERE receipt_id=$1',[p.receiptId,r.status,JSON.stringify(r)]);const j=a.state.nursery?.eggs[p.eggId];if(j?.outbox?.receiptId!==p.receiptId)return;j.enrollment.revision=Math.max(j.enrollment.revision,r.revision);j.enrollment.totalSteps=Math.max(j.enrollment.totalSteps,r.totalSteps);j.desired=Math.max(j.desired,r.totalSteps);j.outbox=null;j.retryAt=0;j.leaseUntil=0;j.attempts=0;j.issue=null;j.lastSync=this.clock().toISOString();});
   }catch(e:any){await this.helpers.locked(this.db,owner,async(s,a)=>{const j=a.state.nursery?.eggs[p.eggId];if(j?.outbox?.receiptId!==p.receiptId)return;j.leaseUntil=0;j.attempts++;j.retryAt=+this.clock()+Math.min(300000,1000*2**Math.min(8,j.attempts));if(e.status===409){j.issue='conflict';await s.query("UPDATE kanto_deliveries SET status='conflict',updated_at=now() WHERE receipt_id=$1",[p.receiptId]);}else a.state.nursery!.issue='Nursery unavailable. Saved progress will retry.';});}}
  }
 }
}
