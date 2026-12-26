const {catalog}=require('./engine.cjs');
const library=catalog(),cards=new Map(library.cards.map(c=>[c.fullName,c]));
const validWishes=new Set([...library.species.map(s=>`species:${s.id}`),...library.cards.map(c=>`print:${c.fullName}`)]);
function collectionProgress(inventory){
 const owned=Object.entries(inventory).filter(([name,count])=>count>0&&cards.has(name)).map(([name])=>cards.get(name));
 const species=[...new Set(owned.filter(c=>c.kind==='POKEMON'&&Number.isInteger(c.dex)&&c.dex>=1&&c.dex<=151).map(c=>c.dex))].sort((a,b)=>a-b);
 return {species,totalSpecies:library.species.length,prints:owned.length,totalPrints:library.cards.length,
  pokemonPrints:owned.filter(c=>c.kind==='POKEMON').length,shinyPrints:owned.filter(c=>c.shiny).length,rarePrints:owned.filter(c=>/Rare/.test(c.rarity||'')).length};
}
function migratePokedex(db,now){
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec(`CREATE TABLE IF NOT EXISTS profile_wishlist(profile_id TEXT NOT NULL REFERENCES profiles(id),target TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(profile_id,target));
   CREATE TABLE IF NOT EXISTS wishlist_requests(profile_id TEXT NOT NULL REFERENCES profiles(id),request_id TEXT NOT NULL,target TEXT NOT NULL,wanted INTEGER NOT NULL CHECK(wanted IN (0,1)),created_at TEXT NOT NULL,PRIMARY KEY(profile_id,request_id));`);
  db.prepare('INSERT OR IGNORE INTO arena_migrations VALUES(?,?)').run('002-pokedex-wishlist',now());db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
}
function wishlist(db,id){return {version:1,keys:db.prepare('SELECT target FROM profile_wishlist WHERE profile_id=? ORDER BY target').all(id).map(row=>row.target)};}
function setWish(store,id,{key,wanted,requestId}={}){
 if(!validWishes.has(key)||typeof wanted!=='boolean'||typeof requestId!=='string'||requestId.length<16||requestId.length>100)throw Error('Choose a Pokémon or card from this collection for your wishlist.');
 store.transaction(()=>{
  const prior=store.db.prepare('SELECT target,wanted FROM wishlist_requests WHERE profile_id=? AND request_id=?').get(id,requestId);
  if(prior){if(prior.target!==key||prior.wanted!==Number(wanted))throw Error('That wishlist request was already used.');return;}
  const now=store.now();
  if(wanted)store.db.prepare('INSERT OR IGNORE INTO profile_wishlist VALUES(?,?,?)').run(id,key,now);
  else store.db.prepare('DELETE FROM profile_wishlist WHERE profile_id=? AND target=?').run(id,key);
  store.db.prepare('INSERT INTO wishlist_requests VALUES(?,?,?,?,?)').run(id,requestId,key,Number(wanted),now);
 });
 return store.summary(id);
}
function familyProgress(store){
 // This service hosts one household. Share discoveries only, not inventories,
 // saved decks, balances, pack receipts, credentials or another trainer's wishlist.
 const inventories=store.db.prepare('SELECT profile_id,card,count FROM inventory WHERE count>0').all(),byProfile=new Map();
 for(const row of inventories){if(!byProfile.has(row.profile_id))byProfile.set(row.profile_id,{});byProfile.get(row.profile_id)[row.card]=row.count;}
 const members=store.db.prepare('SELECT id,name FROM profiles ORDER BY id').all().map(p=>({...p,...collectionProgress(byProfile.get(p.id)||{})}));
 return {version:1,totalSpecies:151,species:[...new Set(members.flatMap(p=>p.species))].sort((a,b)=>a-b),members};
}
module.exports={collectionProgress,migratePokedex,wishlist,setWish,familyProgress,validWishes};
