// Disposable localhost-only game service. Never opens a household database or starts a PiP feed.
const {randomBytes,randomUUID}=require('node:crypto');
const {CollectionStore}=require('../collection.cjs'),{createArena}=require('../server.cjs');
const {profile,finishTurn}=require('../test/support/gym-fixture.cjs');
const {C}=require('../engine.cjs'),{get,setSlot}=require('../test/support/modern-audit.cjs'),{chooseDemoMove}=require('../demo-policy.cjs');
function createMock({port=3190}={}){
 const store=new CollectionStore(),providerToken=randomBytes(32).toString('hex');
 const profiles={wes:profile(store,'expedition-test-wes','ember'),taryn:profile(store,'expedition-test-taryn','tide')};
 for(const [key,name] of [['wes','Test Wes'],['taryn','Test Taryn']])store.db.prepare('UPDATE profiles SET name=? WHERE id=?').run(name,profiles[key].profile.id);
 const arena=createArena({collections:store,host:'127.0.0.1',port,expeditionProvider:{kind:'synthetic',token:providerToken,profiles:Object.values(profiles).map(p=>p.profile.id)}});
 const requireTest=key=>{const p=profiles[key];if(!p)throw Error('Choose a synthetic trainer.');return p;};
 const emit=room=>{for(const socket of arena.io.sockets.sockets.values())if(socket.data.room===room)socket.emit('state',arena.rooms.view(room,socket.data.identity));};
 // These helpers are available only to a local development harness, never production routes.
 function finishBattle(key){const paired=requireTest(key),room=[...arena.rooms.rooms.values()].find(r=>r.match&&r.players.some(p=>p.profileId===paired.profile.id));if(!room||!room.challenge||room.match.view().phase==='FINISHED')throw Error('Start the test gym battle first.');
  const m=room.match;finishTurn(m);if(room.challenge.id==='cascade'){setSlot(m.state.players[1].active,'Staryu');m.state.players[1].active.damage=m.state.players[1].active.getPokemonCard().hp-30;}
  for(const p of m.state.players)p.prizes=Array.from({length:6},()=>{const l=new C.CardList();l.cards=[get('Basic Water Energy')];return l;});
  const identity=arena.rooms.identify(room,room.players.find(p=>p.profileId===paired.profile.id).token);
  arena.rooms.move(room,identity,{type:'attack',name:'Steady Firebreathing',revision:room.revision,requestId:randomUUID()});
  for(let n=0;n<20&&m.view().phase!=='FINISHED';n++){const move=chooseDemoMove(m.view(identity.playerId),identity.playerId);if(!move)throw Error('Resolve the test prompt in the phone.');arena.rooms.move(room,identity,{...move,revision:room.revision,requestId:randomUUID()});}
  emit(room);return {ending:m.ending,result:m.gymResult};
 }
 async function advance(key,total){const paired=requireTest(key),r=store.summary(paired.profile.id).expedition.routes[0];if(!r.journeyId)throw Error('Earn Boulder and opt into the test expedition first.');
  const j=store.db.prepare('SELECT revision FROM expedition_journeys WHERE id=?').get(r.journeyId);
  // Use the actual authenticated provider HTTP contract, never inventory/badge writes.
  const response=await fetch(`http://127.0.0.1:${arenaPort}/api/v1/expedition/progress`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${providerToken}`},body:JSON.stringify({version:1,receiptId:randomUUID(),journeyId:r.journeyId,consentVersion:r.consentVersion,revision:j.revision+1,totalUnits:total})});
  const body=await response.json();if(!response.ok)throw Error(body.error);return body;
 }
 let arenaPort=port;
 async function start(){const result=await arena.start();arenaPort=result.port;return result;}
 return {arena,store,profiles,start,advance,finishBattle,close:async()=>{await arena.close();store.close();}};
}
if(require.main===module){
 const mock=createMock();require('./expedition-preview.cjs').installPreview(mock);
 process.on('SIGINT',()=>void mock.close().then(()=>process.exit(0)));
}
module.exports={createMock};
