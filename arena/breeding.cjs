const {randomUUID}=require('node:crypto');
const {LIBRARY,C}=require('./engine.cjs');
const TARGET=10000;
const cards=new Map(LIBRARY.map(c=>[c.fullName,c]));
const eligible=c=>!!c&&c.superType===C.SuperType.POKEMON&&c.stage===C.Stage.BASIC;
function rewardFor(card){
 const official=LIBRARY.filter(c=>eligible(c)&&c.shiny&&!c.arenaShiny&&c.dex===card.dex);
 return official.find(c=>c.name===card.name)||official[0]||cards.get(`${card.originalCard||card.fullName} ARENA SHINY`);
}
function migrate(db,now){db.exec('BEGIN IMMEDIATE');try{
 db.exec(`CREATE TABLE IF NOT EXISTS breeding_copies(
  id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),card TEXT NOT NULL,
  ordinal INTEGER NOT NULL CHECK(ordinal>0),gender TEXT NOT NULL CHECK(gender IN ('female','male')),created_at TEXT NOT NULL,
  UNIQUE(profile_id,card,ordinal));
 CREATE TABLE IF NOT EXISTS breeding_eggs(
  id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),female_id TEXT NOT NULL REFERENCES breeding_copies(id),male_id TEXT NOT NULL REFERENCES breeding_copies(id),
  species_id INTEGER NOT NULL,element TEXT NOT NULL,reward_card TEXT NOT NULL,target INTEGER NOT NULL CHECK(target=10000),
  progress INTEGER NOT NULL DEFAULT 0 CHECK(progress>=0 AND progress<=target),revision INTEGER NOT NULL DEFAULT 0,
  consent_version INTEGER NOT NULL DEFAULT 1,opted_in INTEGER NOT NULL DEFAULT 1 CHECK(opted_in IN (0,1)),
  created_at TEXT NOT NULL,updated_at TEXT,ready_at TEXT,hatched_at TEXT,hatch_receipt TEXT);
 CREATE UNIQUE INDEX IF NOT EXISTS breeding_one_active ON breeding_eggs(profile_id) WHERE hatched_at IS NULL;
 CREATE TABLE IF NOT EXISTS breeding_commands(profile_id TEXT NOT NULL REFERENCES profiles(id),request_id TEXT NOT NULL,body TEXT NOT NULL,response TEXT NOT NULL,PRIMARY KEY(profile_id,request_id));
 CREATE TABLE IF NOT EXISTS breeding_progress_receipts(id TEXT PRIMARY KEY,egg_id TEXT NOT NULL REFERENCES breeding_eggs(id),revision INTEGER NOT NULL,body TEXT NOT NULL,response TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS breeding_progress_revision ON breeding_progress_receipts(egg_id,revision);`);
 db.prepare('INSERT OR IGNORE INTO arena_migrations VALUES(?,?)').run('007-pokemon-nursery',now());db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}}
function syncCopies(store,id){
 // Metadata only: no inventory, deck, point or pack mutations. Existing copy
 // identities never reroll on reconnect. Separate RNG leaves pack rolls intact.
 const insert=store.db.prepare('INSERT OR IGNORE INTO breeding_copies VALUES(?,?,?,?,?,?)');
 for(const [card,count] of Object.entries(store.inventory(id))){if(!eligible(cards.get(card)))continue;
  const existing=store.db.prepare('SELECT coalesce(max(ordinal),0) AS n FROM breeding_copies WHERE profile_id=? AND card=?').get(id,card).n;
  for(let n=existing+1;n<=count;n++)insert.run(randomUUID(),id,card,n,store.genderRandom(2)===0?'female':'male',store.now());
 }
}
function parents(store,id){return store.db.prepare(`SELECT c.id,c.card,c.ordinal,c.gender FROM breeding_copies c JOIN inventory i ON i.profile_id=c.profile_id AND i.card=c.card WHERE c.profile_id=? AND c.ordinal<=i.count ORDER BY c.card,c.ordinal`).all(id).filter(p=>eligible(cards.get(p.card))).map(p=>({...p,species:cards.get(p.card).species,dex:cards.get(p.card).dex,element:C.CardType[cards.get(p.card).cardTypes[0]],rewardCard:rewardFor(cards.get(p.card))?.fullName}));}
function eggView(row){return row?{id:row.id,femaleId:row.female_id,maleId:row.male_id,dex:row.species_id,species:cards.get(row.reward_card).species,element:row.element,rewardCard:row.reward_card,target:row.target,steps:row.progress,consentVersion:row.consent_version,optedIn:!!row.opted_in,createdAt:row.created_at,lastSyncedAt:row.updated_at,readyAt:row.ready_at,hatchedAt:row.hatched_at,status:row.hatched_at?'hatched':row.ready_at?'ready':row.opted_in?'incubating':'paused',receipt:row.hatch_receipt?JSON.parse(row.hatch_receipt):null}:null;}
function summary(store,id){syncCopies(store,id);return {version:1,activitySync:store.breedingSynthetic?'synthetic':store.breedingLiveScope?.has(id)?'pip':'disabled',target:TARGET,parents:parents(store,id),egg:eggView(store.db.prepare('SELECT * FROM breeding_eggs WHERE profile_id=? AND hatched_at IS NULL').get(id)),history:store.db.prepare('SELECT * FROM breeding_eggs WHERE profile_id=? AND hatched_at IS NOT NULL ORDER BY rowid DESC LIMIT 20').all(id).map(eggView)};}
function exact(input,keys){if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw Error('Invalid Nursery request.');}
function key(value){if(typeof value!=='string'||!/^[A-Za-z0-9:_-]{16,100}$/.test(value))throw Error('Use a unique Nursery request ID.');}
function command(store,id,input,kind,fn){key(input.requestId);const body=JSON.stringify([kind,...Object.keys(input).filter(k=>k!=='requestId').sort().map(k=>[k,input[k]])]);return store.transaction(()=>{
 const previous=store.db.prepare('SELECT * FROM breeding_commands WHERE profile_id=? AND request_id=?').get(id,input.requestId);
 if(previous){if(previous.body!==body)throw Error('That Nursery request was already used.');return JSON.parse(previous.response);}
 const result=fn();store.db.prepare('INSERT INTO breeding_commands VALUES(?,?,?,?)').run(id,input.requestId,body,JSON.stringify(result));return result;
 });}
function create(store,id,input){exact(input,['femaleId','maleId','optedIn','requestId']);if(input.optedIn!==true)throw Error('Opt in to egg step progress before creating an egg.');
 return command(store,id,input,'create',()=>{
  if(store.db.prepare('SELECT 1 FROM breeding_eggs WHERE profile_id=? AND hatched_at IS NULL').get(id))throw Error('Hatch your current egg before creating another.');
  syncCopies(store,id);const owned=parents(store,id),female=owned.find(p=>p.id===input.femaleId&&p.gender==='female'),male=owned.find(p=>p.id===input.maleId&&p.gender==='male');
  if(!female||!male||female.id===male.id||female.dex!==male.dex)throw Error('Choose your own female and male Basic cards of the same Pokémon species.');
  if(!female.rewardCard)throw Error('This Pokémon’s hatch reward is not available.');
  const eggId=randomUUID();store.db.prepare('INSERT INTO breeding_eggs(id,profile_id,female_id,male_id,species_id,element,reward_card,target,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(eggId,id,female.id,male.id,female.dex,female.element,female.rewardCard,TARGET,store.now());
  return eggView(store.db.prepare('SELECT * FROM breeding_eggs WHERE id=?').get(eggId));
 });}
function ownedEgg(store,id,eggId){const egg=store.db.prepare('SELECT * FROM breeding_eggs WHERE id=? AND profile_id=?').get(typeof eggId==='string'?eggId:'',id);if(!egg)throw Error('This egg does not belong to your trainer.');return egg;}
function consent(store,id,input){exact(input,['eggId','optedIn','expectedVersion','requestId']);if(typeof input.optedIn!=='boolean'||!Number.isSafeInteger(input.expectedVersion))throw Error('Choose whether to share egg progress.');return command(store,id,input,'consent',()=>{
 const egg=ownedEgg(store,id,input.eggId);if(egg.hatched_at||egg.consent_version!==input.expectedVersion)throw Error('Your egg changed on another device. Refresh and try again.');
 store.db.prepare('UPDATE breeding_eggs SET opted_in=?,consent_version=consent_version+1 WHERE id=?').run(Number(input.optedIn),egg.id);return eggView(ownedEgg(store,id,egg.id));
 });}
function hatch(store,id,input){exact(input,['eggId','requestId']);return command(store,id,input,'hatch',()=>{
 const egg=ownedEgg(store,id,input.eggId);if(egg.hatch_receipt)return JSON.parse(egg.hatch_receipt);
 if(egg.progress<TARGET||!egg.ready_at)throw Error('Your egg needs 10,000 authorised steps before it can hatch.');
 const reward=cards.get(egg.reward_card);if(!eligible(reward)||!reward.shiny)throw Error('This egg’s reward is unavailable.');
 const receipt={id:randomUUID(),eggId:egg.id,card:reward.fullName,name:reward.name,count:1,hatchedAt:store.now()};
 store.db.prepare('INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(profile_id,card) DO UPDATE SET count=count+1').run(id,reward.fullName);
 store.db.prepare('UPDATE breeding_eggs SET hatched_at=?,hatch_receipt=? WHERE id=?').run(receipt.hatchedAt,JSON.stringify(receipt),egg.id);return receipt;
 });}
// Only the authenticated PiP provider may call this. Absolute per-egg totals
// prevent retries/devices from adding a second copy of the same progress.
function receive(store,input,scope){exact(input,['version','receiptId','eggId','consentVersion','revision','totalSteps']);key(input.receiptId);
 if(input.version!==1||typeof input.eggId!=='string'||!Number.isSafeInteger(input.revision)||input.revision<1||!Number.isSafeInteger(input.consentVersion)||!Number.isSafeInteger(input.totalSteps)||input.totalSteps<0||input.totalSteps>TARGET)throw Error('Invalid egg progress receipt.');
 return store.transaction(()=>{const db=store.db,egg=db.prepare('SELECT * FROM breeding_eggs WHERE id=?').get(input.eggId);if(!egg||!scope.has(egg.profile_id))throw Error('Egg unavailable for this provider.');
  const body=JSON.stringify([1,input.eggId,input.consentVersion,input.revision,input.totalSteps]),prior=db.prepare('SELECT * FROM breeding_progress_receipts WHERE id=?').get(input.receiptId);
  if(prior){if(prior.body!==body)throw Error('Conflicting egg receipt.');return JSON.parse(prior.response);}
  const same=db.prepare('SELECT * FROM breeding_progress_receipts WHERE egg_id=? AND revision=? LIMIT 1').get(egg.id,input.revision);
  if(same){if(same.body!==body)throw Error('Conflicting egg revision.');const response={...JSON.parse(same.response),receiptId:input.receiptId,status:'duplicate'};db.prepare('INSERT INTO breeding_progress_receipts VALUES(?,?,?,?,?)').run(input.receiptId,egg.id,input.revision,body,JSON.stringify(response));return response;}
  if(!egg.opted_in||egg.consent_version!==input.consentVersion||egg.hatched_at)throw Error('Egg consent changed or egg hatched. Refresh the enrollment.');
  const stale=input.revision<=egg.revision;if(!stale&&input.totalSteps<egg.progress)throw Error('Egg progress cannot decrease.');
  if(!stale)db.prepare('UPDATE breeding_eggs SET progress=?,revision=?,updated_at=?,ready_at=CASE WHEN ?=target THEN coalesce(ready_at,?) ELSE ready_at END WHERE id=?').run(input.totalSteps,input.revision,store.now(),input.totalSteps,store.now(),egg.id);
  const current=db.prepare('SELECT * FROM breeding_eggs WHERE id=?').get(egg.id),response={version:1,receiptId:input.receiptId,eggId:egg.id,status:stale?'stale':'accepted',revision:current.revision,totalSteps:current.progress,ready:!!current.ready_at};
  db.prepare('INSERT INTO breeding_progress_receipts VALUES(?,?,?,?,?)').run(input.receiptId,egg.id,input.revision,body,JSON.stringify(response));return response;
 });}
module.exports={migrate,summary,create,consent,hatch,receive,eligible,rewardFor,TARGET};
