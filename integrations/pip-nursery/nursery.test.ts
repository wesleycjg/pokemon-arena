import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDatabase} from '../../server/db.js';
import {KantoService,locked,dailyHealth} from '../../server/kanto.js';
import {NurseryService,nurseryTransport,type NurseryTransport} from '../../server/nursery.js';
import {validateKantoConfig} from '../../server/kanto-config.js';
const require=createRequire(import.meta.url),arenaPath=process.env.PIP_ARENA_TEST_DIR!;
const {CollectionStore}=require(arenaPath+'/collection.cjs'),B=require(arenaPath+'/breeding.cjs'),E=require(arenaPath+'/expedition.cjs'),{profile,existingData}=require(arenaPath+'/test/support/gym-fixture.cjs'),{createArena}=require(arenaPath+'/server.cjs');
async function fixture(persistent=false){
 const dir=persistent?await mkdtemp(join(tmpdir(),'nursery-sync-')):undefined;
 const db=await openDatabase(dir?{dataDir:join(dir,'db')}:{});let gender=0;
 let now=new Date('2026-12-28T12:00:00Z');
 const store=new CollectionStore({genderRandom:()=>gender++%2,now:()=>now.toISOString()});
 const owners=[randomUUID(),randomUUID()],trainers=['breeding-test-a','breeding-test-b'],journeys=['expedition-test-a','expedition-test-b'];
 for(let i=0;i<2;i++){profile(store,trainers[i]);profile(store,journeys[i]);await db.query("INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,'unused')",[owners[i],'Test '+i,owners[i]+'@example.test']);}
 const token=randomBytes(32).toString('hex'),nurseryToken=randomBytes(32).toString('hex');
 const arena=createArena({collections:store,host:'127.0.0.1',port:0,expeditionProvider:{kind:'synthetic',token,profiles:journeys},breedingProvider:{kind:'synthetic',token:nurseryToken,profiles:trainers}}),{port}=await arena.start();
 const config={enabled:true,kind:'synthetic' as const,url:`http://127.0.0.1:${port}`,token,people:Object.fromEntries(owners.map((o,i)=>[o,journeys[i]]))};
 const nc={...config,nurseryToken,people:Object.fromEntries(owners.map((o,i)=>[o,trainers[i]]))};
 const kanto=new KantoService(db,config,undefined,()=>now);
 const make=(transport?:NurseryTransport,otherDb=db)=>new NurseryService(otherDb,nc,{locked,dailyHealth},()=>now,transport);
 const nursery=make(),day=()=>now.toISOString().slice(0,10);
 async function health(steps:number|null,who=0,serial='phone-'+who,rows?:any[]){await db.asUser(owners[who],s=>s.query("INSERT INTO integrations(owner_id,provider,selected,snapshot,synced_at,device_serial) VALUES($1,'health',$2::jsonb,$3::jsonb,$4,$5) ON CONFLICT(owner_id,provider) DO UPDATE SET selected=EXCLUDED.selected,snapshot=EXCLUDED.snapshot,synced_at=EXCLUDED.synced_at,device_serial=EXCLUDED.device_serial",[owners[who],JSON.stringify(['steps']),JSON.stringify(rows||(steps===null?[]:[{date:day(),steps}])),now.toISOString(),serial]));}
 async function connect(who=0,enabled=true){const s=await kanto.state(owners[who],'phone-'+who);await kanto.settings(owners[who],{enabled,revision:s.revision,healthBelongsToMe:true,counting:'daily'},'phone-'+who);}
 function egg(who=0){const p=B.summary(store,trainers[who]).parents;return B.create(store,trainers[who],{femaleId:p.find((x:any)=>x.species==='Charmander'&&x.gender==='female').id,maleId:p.find((x:any)=>x.species==='Charmander'&&x.gender==='male').id,optedIn:true,requestId:randomUUID()});}
 function enroll(who=0){store.recordGymResult({matchId:randomUUID(),profileId:journeys[who],challengeId:'boulder',outcome:'win'});return E.consent(store,journeys[who],{routeId:'pewter-cerulean',mode:'steps',optedIn:true,expectedVersion:0,requestId:randomUUID()});}
 return {db,store,arena,owners,trainers,journeys,config,nc,kanto,nursery,make,health,connect,egg,enroll,day,dir,now:()=>now,advance:(ms=1000)=>{now=new Date(+now+ms);},steps:(who=0)=>B.summary(store,trainers[who]).egg?.steps,close:async(dbClosed=false)=>{await arena.close();store.close();if(!dbClosed)await db.close();if(dir)await rm(dir,{recursive:true,force:true});}};
}
test('the same authorised Health increase advances expedition and egg independently; daily-total credit without household economy mutations',async()=>{
 const f=await fixture();try{
  f.enroll();f.egg();f.egg(1);await f.health(1200);await f.health(7000,1);await f.connect();
  await f.kanto.tick();await f.nursery.tick();assert.equal(f.steps(),1200);assert.equal(f.steps(1),0);
  const before=existingData(f.store);f.advance();await f.health(1700);await f.kanto.tick();await f.nursery.tick();
  assert.equal(f.store.summary(f.journeys[0]).expedition.routes[0].progress,1700);assert.equal(f.steps(),1700);assert.equal(f.steps(1),0);
  await Promise.all([f.nursery.tick(),f.make().tick()]);assert.equal(f.steps(),1700);
  for(const total of [1500,1600,1700]){f.advance();await f.health(total);await f.nursery.tick();assert.equal(f.steps(),1700);}
  assert.deepEqual(existingData(f.store),before);
  const sent=await f.db.asUser(f.owners[0],s=>s.query("SELECT payload FROM kanto_deliveries WHERE journey_id LIKE 'egg:%'"));
  assert.equal(sent.rows.length,2);assert.deepEqual(Object.keys(sent.rows[0].payload).sort(),['version','receiptId','eggId','consentVersion','revision','totalSteps'].sort());
  assert.equal((await f.db.asUser(f.owners[1],s=>s.query("SELECT * FROM kanto_deliveries WHERE journey_id LIKE 'egg:%'"))).rows.length,0);
 }finally{await f.close();}
});
test('no journey required, independent trainers, day rollover and corrections, hatch once and no daily-step reuse by the next egg',async()=>{
 const f=await fixture();try{
  const e=f.egg();f.egg(1);await f.health(2000);await f.health(500,1);await f.connect();await f.connect(1);await f.nursery.tick();
  const before=existingData(f.store);f.advance();await f.health(2500);await f.health(800,1);await f.nursery.tick();assert.equal(f.steps(),2500);assert.equal(f.steps(1),800);
  const yesterday=f.day();f.advance(86400000);await f.health(0,0,'phone-0',[{date:yesterday,steps:2700},{date:f.day(),steps:1000}]);await f.nursery.tick();assert.equal(f.steps(),3700);
  f.advance();await f.health(15000);await f.nursery.tick();assert.equal(f.steps(),10000);assert.deepEqual(existingData(f.store),before);
  const receipt=B.hatch(f.store,f.trainers[0],{eggId:e.id,requestId:randomUUID()});assert.deepEqual(B.hatch(f.store,f.trainers[0],{eggId:e.id,requestId:randomUUID()}),receipt);assert.equal(f.store.inventory(f.trainers[0])[receipt.card],1);
  f.egg();await f.nursery.tick();assert.equal(f.steps(),0);f.advance();await f.health(15200);await f.nursery.tick();assert.equal(f.steps(),200);assert.equal(f.steps(1),800);
 }finally{await f.close();}
});
test('egg consent and shared PiP pause/resume, unavailable or other-device Health all require a new floor',async()=>{
 const f=await fixture();try{
  const e=f.egg();await f.health(1000);await f.connect();await f.nursery.tick();f.advance();await f.health(1500);await f.nursery.tick();assert.equal(f.steps(),1500);
  B.consent(f.store,f.trainers[0],{eggId:e.id,optedIn:false,expectedVersion:1,requestId:randomUUID()});f.advance();await f.health(3000);await f.nursery.tick();
  B.consent(f.store,f.trainers[0],{eggId:e.id,optedIn:true,expectedVersion:2,requestId:randomUUID()});await f.nursery.tick();assert.equal(f.steps(),1500);f.advance();await f.health(3200);await f.nursery.tick();assert.equal(f.steps(),1700);
  await f.connect(0,false);f.advance();await f.health(5000);await f.nursery.tick();await f.connect();await f.nursery.tick();assert.equal(f.steps(),1700);
  f.advance();await f.health(5500);await f.nursery.tick();assert.equal(f.steps(),2200);
  f.advance();await f.health(9000,0,'other-phone');await f.nursery.tick();assert.equal(f.steps(),2200);f.advance();await f.health(9000);await f.nursery.tick();assert.equal(f.steps(),2200);
  f.advance();await f.health(null);await f.nursery.tick();f.advance();await f.health(11000);await f.nursery.tick();assert.equal(f.steps(),2200);f.advance();await f.health(11100);await f.nursery.tick();assert.equal(f.steps(),2300);
 }finally{await f.close();}
});
test('first daily snapshot counts without a new phone sync; stale snapshots retain progress',async()=>{
 const f=await fixture();try{
  await f.health(1000);await f.connect();f.advance();f.egg();await f.nursery.tick();assert.equal(f.steps(),1000);
  f.advance();await f.health(2000);await f.nursery.tick();assert.equal(f.steps(),2000);f.advance();await f.health(2100);await f.nursery.tick();assert.equal(f.steps(),2100);
  f.advance(86400001);await f.nursery.tick();assert.equal(f.steps(),2100);await f.health(300);await f.nursery.tick();assert.equal(f.steps(),2400);
 }finally{await f.close();}
});
test('lost acknowledgements and concurrent workers retry the identical durable receipt across database reopen',async()=>{
 const f=await fixture(true);let reopened:Awaited<ReturnType<typeof openDatabase>>|undefined,closed=false;
 try{
  f.egg();await f.health(1000);await f.connect();await f.nursery.tick();f.advance();await f.health(2000);
  const live=nurseryTransport(f.nc),sent:any[]=[];let lost=true;
  const transport={enrollments:()=>live.enrollments(),progress:async(p:any)=>{sent.push(p);const r=await live.progress(p);if(lost){lost=false;throw Error('lost reply');}return r;}};
  await Promise.all([f.make(transport).tick(),f.make(transport).tick()]);assert.equal(sent.length,1);assert.equal(f.steps(),2000);
  await f.db.close();closed=true;reopened=await openDatabase({dataDir:join(f.dir!,'db')});f.advance(60000);await f.make(transport,reopened).tick();assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);assert.equal(f.steps(),2000);
 }finally{await reopened?.close();await f.close(closed);}
});
test('unavailable enrollment and invalid receipts fail closed; private credentials are distinct',async()=>{
 const f=await fixture();try{
  f.egg();await f.health(1000);await f.connect();await f.nursery.tick();f.advance();await f.health(1500);const live=nurseryTransport(f.nc);
  await f.make({enrollments:async()=>{throw Error('offline');},progress:p=>live.progress(p)}).tick();assert.equal(f.steps(),1000);
  await f.make({enrollments:async()=>[...(await live.enrollments()),{...(await live.enrollments())[0],eggId:randomUUID()}],progress:p=>live.progress(p)}).tick();assert.equal(f.steps(),1000);
  await f.make({enrollments:()=>live.enrollments(),progress:async p=>({...p,status:'accepted',totalSteps:9999,ready:false})}).tick();assert.equal(f.steps(),1000);
  f.advance(60000);await f.nursery.tick();assert.equal(f.steps(),1500);
  assert.throws(()=>validateKantoConfig({...f.config,nurseryToken:f.config.token}),/separate/);
 }finally{await f.close();}
});

test('legacy daily-total migration credits the omitted first snapshot once and preserves previous-day egg progress',async()=>{
 const f=await fixture();try{
  const eggs=[f.egg(),f.egg(1)];await f.health(8200);await f.health(4600,1);await f.connect();await f.connect(1);
  f.store.db.prepare('UPDATE breeding_eggs SET created_at=? WHERE id=?').run('2026-12-27T09:00:00.000Z',eggs[1].id);
  const transport=nurseryTransport(f.nc);
  const record=async(who:number,total:number,revision:number,at:string)=>{
   const payload={version:1 as const,receiptId:randomUUID(),eggId:eggs[who].id,consentVersion:1,revision,totalSteps:total};
   await transport.progress(payload);
   await f.db.asUser(f.owners[who],s=>s.query("INSERT INTO kanto_deliveries(receipt_id,owner_id,journey_id,revision,payload,status,created_at) VALUES($1,$2,$3,$4,$5::jsonb,'accepted',$6)",[payload.receiptId,f.owners[who],'egg:'+payload.eggId,revision,JSON.stringify(payload),at]));
  };
  await record(0,2300,1,'2026-12-28T11:00:00Z');await record(1,92,1,'2026-12-27T12:00:00Z');await record(1,4692,2,'2026-12-28T11:00:00Z');
  const enrollments=await transport.enrollments();
  for(let who=0;who<2;who++)await locked(f.db,f.owners[who],async(_s,a)=>{
   const e=enrollments.find(e=>e.eggId===eggs[who].id)!;
   a.state.nursery={generation:a.state.revision,issue:null,eggs:{[e.eggId]:{enrollment:e,desired:e.totalSteps,outbox:null,retryAt:0,attempts:0,leaseUntil:0,issue:null,from:who?'2026-12-27':f.day(),baselineAt:null,used:{[f.day()]:who?4600:8200},lastSync:null}}};
  });
  const before=existingData(f.store);await Promise.all([f.nursery.tick(),f.make().tick()]);
  assert.equal(f.steps(),8200);assert.equal(f.steps(1),4692);await f.nursery.tick();assert.equal(f.steps(),8200);
  f.advance();await f.health(8500);await f.nursery.tick();assert.equal(f.steps(),8500);assert.deepEqual(existingData(f.store),before);
 }finally{await f.close();}
});
test('first daily enrollment counts today only, not earlier dates in the Health snapshot',async()=>{
 const f=await fixture();try{
  f.egg();await f.health(0,0,'phone-0',[{date:'2026-12-27',steps:9000},{date:f.day(),steps:1000}]);await f.connect();await f.nursery.tick();assert.equal(f.steps(),1000);
  await f.nursery.tick();assert.equal(f.steps(),1000);
 }finally{await f.close();}
});
test('migrating after a capped legacy egg cannot reuse its unknown daily overflow',async()=>{
 const f=await fixture();try{
  const old=f.egg();await f.health(15000);await f.connect();await f.nursery.tick();assert.equal(f.steps(),10000);
  B.hatch(f.store,f.trainers[0],{eggId:old.id,requestId:randomUUID()});f.egg();
  await locked(f.db,f.owners[0],async(s,a)=>{delete a.state.nursery!.dailyVersion;delete a.state.nursery!.dailyUsed;delete a.state.nursery!.dailyFrom;await s.query('UPDATE kanto_deliveries SET created_at=$1 WHERE owner_id=$2',[f.now().toISOString(),f.owners[0]]);});
  await f.nursery.tick();assert.equal(f.steps(),0);f.advance();await f.health(15200);await f.nursery.tick();assert.equal(f.steps(),200);
 }finally{await f.close();}
});
