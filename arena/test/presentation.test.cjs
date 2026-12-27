const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Rooms}=require('../rooms.cjs'),{createRoomDemo}=require('../room-demo.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs');
const {setSlot,get,C}=require('./support/modern-audit.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function fixture(){
 const rooms=new Rooms(),room=rooms.create(),a=rooms.join(room,'Test A','ember',randomUUID()),b=rooms.join(room,'Test B','tide',randomUUID());
 a.online=b.online=1;
 const ids=[a,b].map(p=>rooms.identify(room,p.token));ids.forEach(id=>rooms.ready(room,id));
 const move=(id,payload)=>rooms.move(room,ids[id-1],{revision:room.revision,requestId:randomUUID(),...payload});
 for(let n=0;n<50&&room.match.view().phase==='SETUP';n++)for(const id of [1,2]){
  const action=chooseDemoMove(room.match.view(id),id);if(action)move(id,action);
 }
 assert.notEqual(room.match.view().phase,'SETUP');
 const s=room.match.state;s.phase=C.GamePhase.PLAYER_TURN;s.turn=5;s.activePlayer=0;
 s.players.forEach(p=>{setSlot(p.active,'Onix');p.deck.cards=Array.from({length:12},()=>get('Basic Water Energy'));});
 const view=id=>rooms.view(room,ids[id-1]);
 const ack=(id,receipt=view(id).battlePresentation.receipt)=>move(id,{type:'presentationComplete',receipt,revision:-1});
 return {rooms,room,ids,move,view,ack};
}
test('only an opted-in phone can release its presentation receipt; retries and stale receipts cannot advance play',()=>{
 const {room,ids,rooms,move,view,ack}=fixture();
 const request={type:'pass',presentationVersion:1,requestId:randomUUID()};move(1,request);
 const receipt=view(1).battlePresentation.receipt,revision=room.revision;
 assert.ok(receipt);assert.deepEqual(view(1).battlePresentation.waitingFor,[1]);
 assert.equal(view(2).battlePresentation.receipt,null);
 assert.equal(rooms.view(room,{role:'host',playerId:null}).battlePresentation.receipt,null);
 assert.throws(()=>move(2,{type:'pass'}),/animations/);
 rooms.move(room,ids[0],{...request,revision:revision-1});assert.equal(room.revision,revision);
 ack(2,receipt);assert.equal(room.revision,revision);ack(1,'wrong');assert.equal(room.revision,revision);
 // Resume resolves the same seat and same receipt, without restarting a move.
 assert.equal(rooms.view(room,rooms.identify(room,ids[0].player.token)).battlePresentation.receipt,receipt);
 ack(1);assert.deepEqual(view(1).battlePresentation.waitingFor,[]);const done=room.revision;
 ack(1,receipt);assert.equal(room.revision,done);
 move(2,{type:'pass',presentationVersion:1});assert.deepEqual(view(1).battlePresentation.waitingFor,[1,2]);
 ack(1,receipt);assert.deepEqual(view(1).battlePresentation.waitingFor,[1,2]);
 ack(1);assert.throws(()=>move(1,{type:'pass'}),/animations/);ack(2);move(1,{type:'pass'});
});
test('legacy phones do not acquire a hold; concession and rematches cannot retain an obsolete receipt',()=>{
 const {room,rooms,ids,move,view,ack}=fixture();move(1,{type:'pass'});move(2,{type:'pass'});
 assert.deepEqual(view(1).battlePresentation.waitingFor,[]);
 move(1,{type:'pass',presentationVersion:1});const old=view(1).battlePresentation.receipt;
 rooms.concede(room,ids[0]);assert.equal(view(1).game.phase,'FINISHED');assert.deepEqual(view(1).battlePresentation.waitingFor,[]);assert.equal(view(1).battlePresentation.receipt,null);
 rooms.rematch(room,ids[0]);rooms.rematch(room,ids[1]);assert.equal(view(1).game.phase,'SETUP');assert.equal(view(1).battlePresentation.receipt,null);
 ack(1,old);assert.equal(view(1).game.phase,'SETUP');
});
test('practice opponent waits for animation completion and resumes after acknowledgement',async t=>{
 const {room,rooms,move,ack}=fixture();room.players[1].isDemo=true;
 const bot=createRoomDemo(rooms,()=>{},5);t.after(()=>bot.stop());
 move(1,{type:'pass',presentationVersion:1});const revision=room.revision;
 bot.schedule(room);await sleep(35);assert.equal(room.revision,revision);
 ack(1);const released=room.revision;bot.schedule(room);await sleep(60);assert.ok(room.revision>released);
});
module.exports={fixture};
