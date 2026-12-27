const {randomUUID}=require('node:crypto');
const {ROUTES,MILESTONES}=require('./expedition-config.cjs');
const {LIBRARY}=require('./engine.cjs');
function migrate(db,now){db.exec('BEGIN IMMEDIATE');try{
 db.exec(`CREATE TABLE IF NOT EXISTS expedition_journeys(
  id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),route_id TEXT NOT NULL,
  target INTEGER NOT NULL CHECK(target>=5),progress INTEGER NOT NULL DEFAULT 0 CHECK(progress>=0 AND progress<=target),
  mode TEXT NOT NULL CHECK(mode IN ('steps','manual')),opted_in INTEGER NOT NULL CHECK(opted_in IN (0,1)),consent_version INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,started_at TEXT NOT NULL,updated_at TEXT,arrived_at TEXT,UNIQUE(profile_id,route_id));
 CREATE TABLE IF NOT EXISTS expedition_progress_receipts(id TEXT PRIMARY KEY,journey_id TEXT NOT NULL REFERENCES expedition_journeys(id),revision INTEGER NOT NULL,body TEXT NOT NULL,response TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS expedition_receipt_revision ON expedition_progress_receipts(journey_id,revision);
 CREATE TABLE IF NOT EXISTS expedition_claims(profile_id TEXT NOT NULL REFERENCES profiles(id),route_id TEXT NOT NULL,milestone_id TEXT NOT NULL,request_id TEXT NOT NULL,receipt TEXT NOT NULL,PRIMARY KEY(profile_id,route_id,milestone_id),UNIQUE(profile_id,request_id));
 CREATE TABLE IF NOT EXISTS expedition_commands(profile_id TEXT NOT NULL REFERENCES profiles(id),request_id TEXT NOT NULL,body TEXT NOT NULL,response TEXT NOT NULL,PRIMARY KEY(profile_id,request_id));`);
 db.prepare('INSERT OR IGNORE INTO arena_migrations VALUES(?,?)').run('006-kanto-expedition',now());db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}}
const hasBadge=(db,id,badge)=>!!db.prepare('SELECT 1 FROM trainer_badges WHERE profile_id=? AND badge_id=?').get(id,badge);
const journey=(db,id,route)=>db.prepare('SELECT * FROM expedition_journeys WHERE profile_id=? AND route_id=?').get(id,route);
function canChallenge(db,id,gym){
 if(!gym.contentReady&&!gym.available)return false;
 if(gym.id==='boulder'||hasBadge(db,id,gym.id))return true;
 const route=ROUTES.find(r=>r.to===gym.id);
 return !!route?.ready&&hasBadge(db,id,route.from)&&!!journey(db,id,route.id)?.arrived_at;
}
function progress(store,id){
 const db=store.db;
 const routes=ROUTES.map(r=>{
  const j=journey(db,id,r.id),earned=hasBadge(db,id,r.to),previous=hasBadge(db,id,r.from),target=j?.target||store.expeditionTargets?.[r.id]||r.target;
  const claims=db.prepare('SELECT receipt FROM expedition_claims WHERE profile_id=? AND route_id=? ORDER BY rowid').all(id,r.id).map(x=>JSON.parse(x.receipt));
  const status=earned?'badge-earned':!r.ready?'coming-soon':!previous?'locked':j?.arrived_at?'arrived':!j?'ready':!j.opted_in?'paused':'travelling';
  return {...r,target,progress:j?.progress||0,status,journeyId:j?.id||null,mode:j?.mode||null,optedIn:!!j?.opted_in,consentVersion:j?.consent_version||0,startedAt:j?.started_at||null,lastSyncedAt:j?.updated_at||null,arrivedAt:j?.arrived_at||null,
   milestones:MILESTONES.map((m,i)=>({...m,at:Math.ceil(target*m.fraction),location:r.stops?.[i]||r.name,reached:!!j&&j.progress>=Math.ceil(target*m.fraction),receipt:claims.find(c=>c.milestoneId===m.id)||null}))};
 });
 return {version:1,activitySync:store.expeditionSynthetic?'synthetic':'disabled',privacy:'private',routes};
}
function exact(input,keys){if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw Error('Invalid expedition request.');}
function key(value){if(typeof value!=='string'||!/^[A-Za-z0-9:_-]{16,100}$/.test(value))throw Error('Use a unique expedition request ID.');}
function consent(store,id,input){
 exact(input,['routeId','mode','optedIn','expectedVersion','requestId']);key(input.requestId);
 const r=ROUTES.find(r=>r.id===input.routeId&&r.ready);
 if(!r||!['steps','manual'].includes(input.mode)||typeof input.optedIn!=='boolean'||!Number.isSafeInteger(input.expectedVersion))throw Error('Choose an expedition and progression option.');
 const body=JSON.stringify([input.routeId,input.mode,input.optedIn,input.expectedVersion]);
 return store.transaction(()=>{
  const prior=store.db.prepare('SELECT body,response FROM expedition_commands WHERE profile_id=? AND request_id=?').get(id,input.requestId);
  if(prior){if(prior.body!==body)throw Error('This expedition request was already used.');return JSON.parse(prior.response);}
  if(!hasBadge(store.db,id,r.from))throw Error('Earn the previous badge before starting this expedition.');
  let j=journey(store.db,id,r.id);
  if(input.expectedVersion!==(j?.consent_version||0))throw Error('Your expedition preference changed on another device. Refresh and try again.');
  if(!j){
   if(!input.optedIn)throw Error('Choose Start expedition first.');
   const target=store.expeditionTargets?.[r.id]||r.target;
   if(!Number.isSafeInteger(target)||target<5||target>10000000)throw Error('Invalid expedition step target.');
   store.db.prepare('INSERT INTO expedition_journeys(id,profile_id,route_id,target,mode,opted_in,consent_version,started_at) VALUES(?,?,?,?,?,1,1,?)').run(randomUUID(),id,r.id,target,input.mode,store.now());
  }else store.db.prepare('UPDATE expedition_journeys SET mode=?,opted_in=?,consent_version=consent_version+1 WHERE id=?').run(input.mode,Number(input.optedIn),j.id);
  j=journey(store.db,id,r.id);const receipt={version:1,journeyId:j.id,consentVersion:j.consent_version,mode:j.mode,optedIn:!!j.opted_in};
  store.db.prepare('INSERT INTO expedition_commands VALUES(?,?,?,?)').run(id,input.requestId,body,JSON.stringify(receipt));return receipt;
 });
}
/** Called only by the separately authenticated provider route. Total is canonical, not a delta. */
function receive(store,input,allowedProfiles){
 exact(input,['version','receiptId','journeyId','consentVersion','revision','totalUnits']);key(input.receiptId);
 if(input.version!==1||typeof input.journeyId!=='string'||!Number.isSafeInteger(input.revision)||input.revision<1||!Number.isSafeInteger(input.totalUnits)||input.totalUnits<0||!Number.isSafeInteger(input.consentVersion))throw Error('Invalid expedition progress receipt.');
 return store.transaction(()=>{
  const db=store.db,j=db.prepare('SELECT * FROM expedition_journeys WHERE id=?').get(input.journeyId);
  if(!j||!allowedProfiles.has(j.profile_id))throw Error('Journey unavailable for this provider.');
  const body=JSON.stringify([input.version,input.journeyId,input.consentVersion,input.revision,input.totalUnits]);
  const prior=db.prepare('SELECT body,response FROM expedition_progress_receipts WHERE id=?').get(input.receiptId);
  if(prior){if(prior.body!==body)throw Error('Conflicting expedition receipt.');return JSON.parse(prior.response);}
  const sameRevision=db.prepare('SELECT body,response FROM expedition_progress_receipts WHERE journey_id=? AND revision=? LIMIT 1').get(j.id,input.revision);
  if(sameRevision){
   if(sameRevision.body!==body)throw Error('Conflicting expedition receipt.');
   const response={...JSON.parse(sameRevision.response),receiptId:input.receiptId,status:'duplicate'};
   db.prepare('INSERT INTO expedition_progress_receipts VALUES(?,?,?,?,?)').run(input.receiptId,j.id,input.revision,body,JSON.stringify(response));return response;
  }
  if(!j.opted_in||j.consent_version!==input.consentVersion)throw Error('Expedition consent changed. Refresh the enrollment before sending activity.');
  if(input.totalUnits>j.target)throw Error('Progress cannot exceed this journey target. No carry-over is accepted.');
  if(j.mode==='manual'&&![0,...MILESTONES.map(m=>Math.ceil(j.target*m.fraction))].includes(input.totalUnits))throw Error('Manual progress uses five equivalent, provider-authorised stages.');
  if(input.revision>j.revision&&input.totalUnits<j.progress)throw Error('Cumulative progress cannot decrease.');
  const stale=input.revision<=j.revision,now=store.now();
  if(!stale)db.prepare('UPDATE expedition_journeys SET progress=?,revision=?,updated_at=?,arrived_at=CASE WHEN ?=target THEN coalesce(arrived_at,?) ELSE arrived_at END WHERE id=?').run(input.totalUnits,input.revision,now,input.totalUnits,now,j.id);
  const current=journey(db,j.profile_id,j.route_id),response={version:1,receiptId:input.receiptId,journeyId:j.id,status:stale?'stale':'accepted',revision:current.revision,totalUnits:current.progress,arrived:!!current.arrived_at};
  db.prepare('INSERT INTO expedition_progress_receipts VALUES(?,?,?,?,?)').run(input.receiptId,j.id,input.revision,body,JSON.stringify(response));return response;
 });
}
function claim(store,id,input){
 exact(input,['routeId','milestoneId','requestId']);key(input.requestId);
 const r=ROUTES.find(r=>r.id===input.routeId&&r.ready),m=MILESTONES.find(m=>m.id===input.milestoneId);
 if(!r||!m)throw Error('Choose a journey checkpoint.');
 return store.transaction(()=>{
  const db=store.db,request=db.prepare('SELECT route_id,milestone_id FROM expedition_claims WHERE profile_id=? AND request_id=?').get(id,input.requestId);
  if(request&&(request.route_id!==r.id||request.milestone_id!==m.id))throw Error('This checkpoint request was already used.');
  const old=db.prepare('SELECT receipt FROM expedition_claims WHERE profile_id=? AND route_id=? AND milestone_id=?').get(id,r.id,m.id);
  if(old)return JSON.parse(old.receipt);
  const j=journey(db,id,r.id);
  if(!j||j.progress<Math.ceil(j.target*m.fraction)||!hasBadge(db,id,r.from))throw Error('Reach this checkpoint before claiming its discovery.');
  const pick=items=>items[store.random(items.length)];let reward;
  if(m.kind==='encounter')reward={kind:'encounter',name:pick(r.encounters),ownedCard:false};
  else if(m.kind==='card'){
   const name=pick(r.cards),card=LIBRARY.find(c=>c.fullName===name);
   if(!card)throw Error('This route reward is unavailable.');
   reward={kind:'card',name:card.name,card:card.fullName,count:1};
   db.prepare('INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(profile_id,card) DO UPDATE SET count=count+1').run(id,card.fullName);
  }else reward={kind:m.kind,name:m.kind==='item'?r.item:m.kind==='collectible'?r.collectible:r.stops.at(-1),cosmetic:m.kind!=='arrival'};
  const receipt={version:1,id:randomUUID(),routeId:r.id,milestoneId:m.id,location:r.stops[MILESTONES.indexOf(m)],claimedAt:store.now(),reward};
  db.prepare('INSERT INTO expedition_claims VALUES(?,?,?,?,?)').run(id,r.id,m.id,input.requestId,JSON.stringify(receipt));return receipt;
 });
}
module.exports={migrate,progress,canChallenge,consent,receive,claim,ROUTES,MILESTONES};
