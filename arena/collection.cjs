const defaultDeck=require('./default-deck.cjs');
const expedition=require('./expedition.cjs');
const breeding=require('./breeding.cjs');
const insights=require('./insights.cjs');
const league=require('./league.cjs');
const {DatabaseSync}=require('node:sqlite');
const {randomBytes,randomInt,randomUUID,createHash}=require('node:crypto');
const {mkdirSync,writeFileSync,existsSync,readFileSync}=require('node:fs');
const path=require('node:path');
const {LIBRARY,DECKS,validateDeck}=require('./engine.cjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
const economy=require('./economy.json'),TIERS=economy.tiers;
const {migrateGym,gymProgress,recordGymResult}=require('./gym-progress.cjs');
const {collectionProgress,migratePokedex,wishlist,setWish,familyProgress}=require('./pokedex.cjs');
const pools={
 common:LIBRARY.filter(c=>!c.shiny&&c.rarity==='Common'&&c.superType!==3),
 uncommon:LIBRARY.filter(c=>!c.shiny&&c.rarity==='Uncommon'),
 energy:LIBRARY.filter(c=>c.set==='SVE'),
 rare:LIBRARY.filter(c=>!c.shiny&&['Rare','Double Rare'].includes(c.rarity)),
 ex:LIBRARY.filter(c=>!c.shiny&&c.rarity==='Double Rare'&&c.name.endsWith(' ex')),
 art:LIBRARY.filter(c=>!c.shiny&&['Illustration Rare','Ultra Rare','Special Illustration Rare','Hyper Rare'].includes(c.rarity)),
 shiny:LIBRARY.filter(c=>c.shiny&&!c.arenaShiny)
};
const libraryNames=new Set(LIBRARY.map(c=>c.fullName));
class CollectionStore {
 constructor({file=':memory:',random=randomInt,genderRandom=randomInt,now=()=>new Date().toISOString(),pairingFile,expeditionTargets={}}={}){
  this.random=random;this.genderRandom=genderRandom;this.now=now;this.file=file;this.expeditionTargets={...expeditionTargets};
  if(file!==':memory:')mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  this.db=new DatabaseSync(file);this.db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;
   CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY,name TEXT NOT NULL,claim_hash TEXT,starter_deck TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id));
   CREATE TABLE IF NOT EXISTS inventory(profile_id TEXT NOT NULL REFERENCES profiles(id),card TEXT NOT NULL,count INTEGER NOT NULL CHECK(count>=0),PRIMARY KEY(profile_id,card));
   CREATE TABLE IF NOT EXISTS ledger(id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),delta INTEGER NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS packs(id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),tier TEXT NOT NULL,request_id TEXT NOT NULL,created_at TEXT NOT NULL,opened_at TEXT,cards TEXT,UNIQUE(profile_id,request_id));
   CREATE TABLE IF NOT EXISTS decks(id TEXT NOT NULL,profile_id TEXT NOT NULL REFERENCES profiles(id),name TEXT NOT NULL,cards TEXT NOT NULL,PRIMARY KEY(profile_id,id));
   CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);`);
  this.db.prepare('INSERT OR IGNORE INTO settings VALUES(?,?)').run('rewards_since',this.now());
  migrateGym(this.db,this.now);
  migratePokedex(this.db,this.now);
  league.migrateLeague(this.db,this.now);
  insights.migrateInsights(this.db,this.now);
  defaultDeck.migrateDefaultDeck(this.db,this.now);
  expedition.migrate(this.db,this.now);
  breeding.migrate(this.db,this.now);
  const pairing={};
  for(const [id,name,deck] of [['wesley','Wesley','ember'],['taryn','Taryn','tide']]){
   if(!this.db.prepare('SELECT id FROM profiles WHERE id=?').get(id)){
    const code=randomBytes(5).toString('hex').toUpperCase();pairing[id]=code;
    this.db.prepare('INSERT INTO profiles VALUES(?,?,?,?)').run(id,name,hash(code),deck);
    this.db.prepare('INSERT INTO packs VALUES(?,?,?,?,?,NULL,NULL)').run(randomUUID(),id,'starter','starter-v1',this.now());
   }
  }
  // Pairing codes stay local to the arena host, never in the public API/logs.
  this.initialPairing=pairing;
  if(pairingFile&&Object.keys(pairing).length){mkdirSync(path.dirname(pairingFile),{recursive:true,mode:0o700});if(existsSync(pairingFile))throw Error('Refusing to replace existing profile pairing codes.');writeFileSync(pairingFile,JSON.stringify(pairing,null,2)+'\n',{mode:0o600,flag:'wx'});}
  this.hostCodes=pairingFile&&existsSync(pairingFile)?JSON.parse(readFileSync(pairingFile,'utf8')):pairing;
 }
 close(){this.db.close();}
 gymProgress(id){return gymProgress(this.db,id);}
 recordGymResult(result){return recordGymResult(this,result);}
 setDefaultDeck(id,input){return defaultDeck.setDefaultDeck(this,id,input);}
 playableDefault(id){return defaultDeck.playableDefault(this,id);}
 setWish(id,input){return setWish(this,id,input);}
 transaction(fn){this.db.exec('BEGIN IMMEDIATE');try{const result=fn();this.db.exec('COMMIT');return result;}catch(e){this.db.exec('ROLLBACK');throw e;}}
 profiles(){return this.db.prepare('SELECT id,name,claim_hash IS NOT NULL AS needsPairing FROM profiles ORDER BY id DESC').all();}
 pairing(){return this.profiles().filter(p=>p.needsPairing&&this.hostCodes[p.id]).map(p=>({name:p.name,code:this.hostCodes[p.id]}));}
 claim(id,code){
  if(typeof code!=='string'||!/^[A-Fa-f0-9]{10}$/.test(code))throw Error('Enter your 10-character profile pairing code.');
  return this.transaction(()=>{const profile=this.db.prepare('SELECT * FROM profiles WHERE id=? AND claim_hash=?').get(id,hash(code.toUpperCase()));if(!profile)throw Error('That profile or pairing code is not available.');
   const token=randomBytes(32).toString('hex');this.db.prepare('INSERT INTO sessions VALUES(?,?)').run(hash(token),id);this.db.prepare('UPDATE profiles SET claim_hash=NULL WHERE id=?').run(id);return {token,profile:this.summary(id)};});
 }
 identify(token){if(typeof token!=='string'||token.length!==64)throw Error('Pair your trainer profile first.');const row=this.db.prepare('SELECT profiles.id,profiles.name FROM sessions JOIN profiles ON profiles.id=sessions.profile_id WHERE token_hash=?').get(hash(token));if(!row)throw Error('Pair your trainer profile first.');return row;}
 balance(id){return this.db.prepare('SELECT coalesce(sum(delta),0) AS balance FROM ledger WHERE profile_id=?').get(id).balance;}
 inventory(id){return Object.fromEntries(this.db.prepare('SELECT card,count FROM inventory WHERE profile_id=? AND count>0').all(id).map(r=>[r.card,r.count]));}
 summary(id){const p=this.db.prepare('SELECT id,name,starter_deck FROM profiles WHERE id=?').get(id);if(!p)throw Error('Unknown trainer.');const inventory=this.inventory(id);
  return {id:p.id,name:p.name,starterDeck:p.starter_deck,defaultDeckId:defaultDeck.defaultDeckId(this.db,id),points:this.balance(id),inventory,totalCards:Object.values(inventory).reduce((n,v)=>n+v,0),uniqueCards:Object.keys(inventory).length,gym:this.gymProgress(id),league:league.progress(this,id),matches:insights.history(this,id),pokedex:collectionProgress(inventory),wishlist:wishlist(this.db,id),family:familyProgress(this),
   breeding:breeding.summary(this,id),expedition:expedition.progress(this,id),packs:this.db.prepare('SELECT id,tier,created_at AS createdAt FROM packs WHERE profile_id=? AND opened_at IS NULL ORDER BY created_at').all(id),
   openedPacks:this.db.prepare('SELECT id,tier,cards,opened_at AS openedAt FROM packs WHERE profile_id=? AND opened_at IS NOT NULL ORDER BY opened_at DESC LIMIT 20').all(id).map(p=>({...p,cards:JSON.parse(p.cards)})),
   decks:this.db.prepare('SELECT id,name,cards FROM decks WHERE profile_id=? ORDER BY name').all(id).map(d=>({...d,cards:JSON.parse(d.cards)})),
   history:this.db.prepare('SELECT delta,reason,created_at AS createdAt FROM ledger WHERE profile_id=? ORDER BY rowid DESC LIMIT 20').all(id),
   tiers:Object.values(TIERS),rewardPerTask:economy.rewardPerTask,rewardsSince:this.db.prepare("SELECT value FROM settings WHERE key='rewards_since'").get().value};
 }
 buy(id,tier,requestId){
  if(!Object.hasOwn(TIERS,tier)||typeof requestId!=='string'||requestId.length<16||requestId.length>100)throw Error('Choose a pack.');
  return this.transaction(()=>{const prior=this.db.prepare('SELECT id,tier FROM packs WHERE profile_id=? AND request_id=?').get(id,requestId);if(prior){if(prior.tier!==tier)throw Error('That purchase request was already used.');return {...prior};}
   const pack=TIERS[tier];if(this.balance(id)<pack.cost)throw Error(`You need ${pack.cost-this.balance(id)} more points for ${pack.name}.`);
   const packId=randomUUID();this.db.prepare('INSERT INTO ledger VALUES(?,?,?,?,?)').run(`pack:${packId}`,id,-pack.cost,pack.kind==='energy'?'Energy Pack':`${pack.name} booster`,this.now());
   this.db.prepare('INSERT INTO packs VALUES(?,?,?,?,?,NULL,NULL)').run(packId,id,tier,requestId,this.now());return {id:packId,tier};});
 }
 pull(tier,{starterBonus=false}={}){if(!Object.hasOwn(TIERS,tier))throw Error('Choose a pack.');const pick=pool=>pool[this.random(pool.length)].fullName;
  if(TIERS[tier].kind==='energy')return Array.from({length:TIERS[tier].cardCount},()=>pick(pools.energy));
  const roll=this.random(100),odds=TIERS[tier].odds;
  const hit=roll<odds.shiny?'shiny':roll<odds.shiny+odds.art?'art':'rare';
  if(starterBonus)return [pick(pools.energy),pick(pools[hit])];
  const guaranteed=TIERS[tier].guaranteed;
  return [...Array.from({length:guaranteed?3:4},()=>pick(pools.common)),...Array.from({length:2},()=>pick(pools.uncommon)),pick(pools.energy),...(guaranteed?[pick(pools[guaranteed])]:[]),pick(pools[hit])];
 }
 open(id,packId){return this.transaction(()=>{const pack=this.db.prepare('SELECT * FROM packs WHERE id=? AND profile_id=?').get(packId,id);if(!pack)throw Error('This pack does not belong to your profile.');if(pack.opened_at)return {id:pack.id,tier:pack.tier,cards:JSON.parse(pack.cards),openedAt:pack.opened_at};
  const profile=this.db.prepare('SELECT starter_deck FROM profiles WHERE id=?').get(id),starter=DECKS.find(d=>d.id===profile.starter_deck);
  const cards=pack.tier==='starter'?[...starter.cards,...this.pull('silver',{starterBonus:true})]:this.pull(pack.tier),openedAt=this.now();
  const add=this.db.prepare('INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(profile_id,card) DO UPDATE SET count=count+1');for(const card of cards)add.run(id,card);
  this.db.prepare('UPDATE packs SET opened_at=?,cards=? WHERE id=?').run(openedAt,JSON.stringify(cards),pack.id);
  if(pack.tier==='starter')this.db.prepare('INSERT OR IGNORE INTO decks VALUES(?,?,?,?)').run('starter-v1',id,starter.name,JSON.stringify(starter.cards));
  return {id:pack.id,tier:pack.tier,cards,openedAt};});}
 assertOwned(id,cards){const inventory=this.inventory(id),count={};for(const card of cards){if(!libraryNames.has(card))throw Error('This card is not in the current collection.');count[card]=(count[card]||0)+1;if(count[card]>(inventory[card]||0))throw Error(`You only own ${inventory[card]||0} copies of ${card}. Open packs to collect more.`);}return cards;}
 assertDeck(id,cards){validateDeck(cards);return this.assertOwned(id,cards);}
 saveProfile(id,{name}={}){
  if(typeof name!=='string'||!name.trim()||name.trim().length>24||/[\x00-\x1f\x7f]/.test(name))throw Error('Enter a trainer name of 1–24 characters.');
  this.db.prepare('UPDATE profiles SET name=? WHERE id=?').run(name.trim(),id);
  return this.summary(id);
 }
 saveDeck(id,deck,expected){if(!deck||typeof deck.id!=='string'||!deck.id||deck.id.length>100||typeof deck.name!=='string'||!deck.name.trim()||deck.name.length>32||!Array.isArray(deck.cards)||deck.cards.length>60)throw Error('Choose a deck name and up to 60 cards.');
  return this.transaction(()=>{
   this.assertOwned(id,deck.cards);
   const row=this.db.prepare('SELECT id,name,cards FROM decks WHERE profile_id=? AND id=?').get(id,deck.id),current=row?{...row,cards:JSON.parse(row.cards)}:null;
   const equal=(a,b)=>a===null&&b===null||!!a&&!!b&&a.id===b.id&&a.name===b.name&&JSON.stringify(a.cards)===JSON.stringify(b.cards);
   const desired={id:deck.id,name:deck.name.trim(),cards:deck.cards};
   // A lost acknowledgement can safely retry an already-applied edit. Otherwise
   // compare and write under the same transaction, preserving another device's edit.
   if(expected!==undefined&&!equal(current,desired)&&!equal(current,expected)){
    const error=Error('This deck changed on another device.');error.status=409;error.code='DECK_CONFLICT';error.currentDeck=current;throw error;
   }
   this.db.prepare('INSERT INTO decks VALUES(?,?,?,?) ON CONFLICT(profile_id,id) DO UPDATE SET name=excluded.name,cards=excluded.cards').run(desired.id,id,desired.name,JSON.stringify(desired.cards));return this.summary(id);
  });}
 reward({taskId,profileId,completedAt}){
  if(typeof taskId!=='string'||taskId.length>100||!['wesley','taryn'].includes(profileId)||!Number.isFinite(Date.parse(completedAt)))throw Error('Invalid PiP completion.');
  const since=this.db.prepare("SELECT value FROM settings WHERE key='rewards_since'").get().value;if(Date.parse(completedAt)<Date.parse(since))return false;
  return this.db.prepare('INSERT OR IGNORE INTO ledger VALUES(?,?,?,?,?)').run(`pip:${taskId}`,profileId,10,'PiP task completed',completedAt).changes===1;
 }
}
module.exports={CollectionStore,TIERS,pools};
