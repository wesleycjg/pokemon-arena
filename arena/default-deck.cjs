function migrateDefaultDeck(db,now){
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec(`CREATE TABLE IF NOT EXISTS profile_default_decks(profile_id TEXT PRIMARY KEY REFERENCES profiles(id),deck_id TEXT NOT NULL,FOREIGN KEY(profile_id,deck_id) REFERENCES decks(profile_id,id));
   CREATE TABLE IF NOT EXISTS default_deck_requests(profile_id TEXT NOT NULL REFERENCES profiles(id),request_id TEXT NOT NULL,deck_id TEXT,PRIMARY KEY(profile_id,request_id));`);
  db.prepare('INSERT OR IGNORE INTO arena_migrations VALUES(?,?)').run('005-default-decks',now());db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
}
const defaultDeckId=(db,id)=>db.prepare('SELECT deck_id FROM profile_default_decks WHERE profile_id=?').get(id)?.deck_id||null;
function setDefaultDeck(store,id,{deckId,expected,requestId}={}){
 const valid=value=>value===null||typeof value==='string'&&value.length>0&&value.length<=100;
 if(!valid(deckId)||!valid(expected)||typeof requestId!=='string'||requestId.length<16||requestId.length>100)throw Error('Choose a saved deck as your default.');
 store.transaction(()=>{
  const prior=store.db.prepare('SELECT deck_id FROM default_deck_requests WHERE profile_id=? AND request_id=?').get(id,requestId);
  if(prior){if(prior.deck_id!==deckId)throw Error('That default-deck request was already used.');return;}
  const current=defaultDeckId(store.db,id);
  if(current!==expected&&current!==deckId){const e=Error('Your default deck changed on another device.');e.status=409;e.code='DEFAULT_DECK_CONFLICT';e.currentDefaultDeckId=current;throw e;}
  if(deckId!==null){
   const row=store.db.prepare('SELECT cards FROM decks WHERE profile_id=? AND id=?').get(id,deckId);
   if(!row)throw Error('Save this deck to your profile first.');
   store.assertDeck(id,JSON.parse(row.cards));
   store.db.prepare('INSERT INTO profile_default_decks VALUES(?,?) ON CONFLICT(profile_id) DO UPDATE SET deck_id=excluded.deck_id').run(id,deckId);
  }else store.db.prepare('DELETE FROM profile_default_decks WHERE profile_id=?').run(id);
  store.db.prepare('INSERT INTO default_deck_requests VALUES(?,?,?)').run(id,requestId,deckId);
 });
 return store.summary(id);
}
function playableDefault(store,id){
 const deckId=defaultDeckId(store.db,id);
 if(!deckId)return null;
 const row=store.db.prepare('SELECT name,cards FROM decks WHERE profile_id=? AND id=?').get(id,deckId);
 if(!row)return null;
 const cards=JSON.parse(row.cards);
 // Editing a saved default into a draft must not prevent joining a room.
 try{store.assertDeck(id,cards);return {name:row.name,cards};}catch{return null;}
}
module.exports={migrateDefaultDeck,defaultDeckId,setDefaultDeck,playableDefault};
