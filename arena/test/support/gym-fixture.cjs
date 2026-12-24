const {createHash}=require('node:crypto');
const {DECKS,C}=require('../../engine.cjs');
const {get,setSlot}=require('./modern-audit.cjs');
function profile(store,id='test-ash',deck='ember'){
 const code='123456789A';store.db.prepare('INSERT INTO profiles VALUES(?,?,?,?)').run(id,id==='test-ash'?'Test Ash':'Test Misty',createHash('sha256').update(code).digest('hex'),deck);
 const add=store.db.prepare('INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(profile_id,card) DO UPDATE SET count=count+1');for(const card of DECKS.find(d=>d.id===deck).cards)add.run(id,card);
 return store.claim(id,code);
}
function existingData(store){return Object.fromEntries(['profiles','sessions','inventory','ledger','packs','decks','settings'].map(table=>[table,store.db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()]));}
function finishTurn(match){const s=match.state;s.phase=C.GamePhase.PLAYER_TURN;s.turn=5;s.activePlayer=0;s.prompts=[];for(const p of s.players){p.bench.forEach(slot=>{slot.pokemons.cards=[];slot.energies.cards=[];});p.active.marker.markers=[];}setSlot(s.players[0].active,'Charmander');s.players[0].active.energies.cards=[get('Basic Fire Energy'),get('Basic Fire Energy')];setSlot(s.players[1].active,'Onix');s.players[1].active.damage=90;}

module.exports={profile,existingData,finishTurn};
