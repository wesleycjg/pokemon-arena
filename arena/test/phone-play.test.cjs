const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {io}=require('socket.io-client');
const {createArena}=require('../server.cjs');
const {Rooms}=require('../rooms.cjs');
const {CollectionStore}=require('../collection.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs');
const {profile,existingData,finishTurn}=require('./support/gym-fixture.cjs');

test('authenticated phone-only entry, practice, gyms, reconnect, replay and two-human play preserve private zones and household assets',async t=>{
 const store=new CollectionStore(),a=profile(store),b=profile(store,'test-misty','tide'),before=existingData(store);
 const arena=createArena({collections:store,port:0,host:'127.0.0.1',demoDelayMs:5}),{port}=await arena.start(),clients=[];
 t.after(async()=>{clients.forEach(s=>s.disconnect());await arena.close();store.close();});
 const rpc=(s,event,payload={})=>new Promise((resolve,reject)=>s.timeout(3000).emit(event,payload,(e,r)=>e?reject(e):resolve(r)));
 async function until(check){const end=Date.now()+5000;while(!check()){assert.ok(Date.now()<end,'expected state arrives');await new Promise(r=>setTimeout(r,5));}}
 async function client(){const s=io(`http://127.0.0.1:${port}`,{transports:['websocket'],autoConnect:false,forceNew:true});clients.push(s);s.on('state',v=>{s.state=v;});await new Promise((ok,no)=>{s.once('connect',ok);s.once('connect_error',no);s.connect();});return s;}
 let phone=await client();
 assert.equal((await rpc(phone,'createPhone',{profileToken:'invalid',joinKey:randomUUID()})).ok,false);assert.equal(arena.rooms.rooms.size,0);
 assert.equal((await rpc(phone,'createPhone',{profileToken:a.token,joinKey:'short'})).ok,false);assert.equal(arena.rooms.rooms.size,0);
 const request={profileToken:a.token,joinKey:randomUUID()},created=await rpc(phone,'createPhone',request);assert.ok(created.ok);
 const room=arena.rooms.get(created.code),id=phone.state.playerId;
 assert.equal(phone.state.presentation,'phone');assert.equal(phone.state.hostOnline,false);assert.equal(created.role,'player');assert.notEqual(created.token,room.hostToken);assert.equal(phone.state.profilePairing,undefined);
 assert.deepEqual(await rpc(phone,'createPhone',request),created);assert.equal(room.players.length,1);
 phone.disconnect();phone=await client();assert.deepEqual(await rpc(phone,'createPhone',request),created,'lost acknowledgements restore the same seat');assert.equal(arena.rooms.rooms.size,1);
 assert.ok((await rpc(phone,'demo',{enabled:true})).ok);await until(()=>phone.state.players[1]?.ready);
 const demoDeck=room.players[1].demoDeckId;
 assert.ok((await rpc(phone,'ready')).ok);await until(()=>phone.state.game?.waitingFor.includes(id)&&!phone.state.game.waitingFor.includes(2));
 assert.ok(phone.state.game.players.find(p=>p.id===id).hand.length);
 const opponent=phone.state.game.players.find(p=>p.id!==id);assert.equal(opponent.hand,undefined);assert.equal(opponent.deck,undefined);assert.equal(typeof opponent.deckCount,'number');assert.equal(typeof opponent.prizes,'number');
 assert.ok((await rpc(phone,'concede')).ok);const practice=room.match;
 assert.equal(phone.state.game.ending.kind,'concession');assert.deepEqual(phone.state.insights.ending,phone.state.game.ending);
 const ending=phone.state.game.ending;phone.disconnect();phone=await client();assert.ok((await rpc(phone,'resume',{code:created.code,token:created.token})).ok);assert.deepEqual(phone.state.game.ending,ending);
 assert.ok((await rpc(phone,'rematch')).ok);await until(()=>room.match!==practice);assert.notEqual(room.players[1].demoDeckId,demoDeck);assert.equal(phone.state.presentation,'phone');
 assert.ok((await rpc(phone,'concede')).ok);assert.ok((await rpc(phone,'lobby')).ok);
 assert.ok((await rpc(phone,'challenge',{id:'boulder',revision:room.revision,requestId:randomUUID()})).ok);await until(()=>phone.state.players[1]?.ready);
 assert.ok((await rpc(phone,'ready')).ok);const gymMatch=room.match,matchId=phone.state.challenge.matchId;
 phone.disconnect();phone=await client();assert.ok((await rpc(phone,'resume',{code:created.code,token:created.token})).ok);assert.equal(phone.state.challenge.matchId,matchId);assert.equal(phone.state.presentation,'phone');
 for(let i=0;i<40&&room.match.view().phase==='SETUP';i++){
  const move=chooseDemoMove(room.match.view(id),id);
  if(move){const reply=await rpc(phone,'move',{...move,revision:room.revision,requestId:randomUUID()});assert.ok(reply.ok||/board changed/i.test(reply.error),reply.error);}else await new Promise(r=>setTimeout(r,10));
 }
 assert.notEqual(room.match.view().phase,'SETUP');
 finishTurn(room.match);const attack={type:'attack',name:'Steady Firebreathing',revision:room.revision,requestId:randomUUID()};assert.ok((await rpc(phone,'move',attack)).ok);
 for(let i=0;i<10&&room.match.view().phase!=='FINISHED';i++){const move=chooseDemoMove(room.match.view(id),id);assert.ok((await rpc(phone,'move',{...move,revision:room.revision,requestId:randomUUID()})).ok);}
 assert.ok((await rpc(phone,'move',attack)).ok);await until(()=>phone.state.challenge?.result);assert.equal(phone.state.challenge.result.badgeAwarded,true);assert.equal(store.gymProgress('test-ash').badges.length,1);
 assert.equal(phone.state.game.ending.kind,'no-pokemon');assert.equal(room.match.insights.finished.events.filter(e=>e.kind==='finish').length,1);
 assert.ok((await rpc(phone,'rematch')).ok);await until(()=>room.match!==gymMatch);assert.equal(phone.state.challenge.id,'boulder');assert.equal(phone.state.players[1].deckName,'Boulder Brawlers');
 assert.ok((await rpc(phone,'concede')).ok);assert.equal(phone.state.challenge.result.outcome,'conceded');assert.equal(store.gymProgress('test-ash').badges.length,1);
 assert.ok((await rpc(phone,'lobby')).ok);assert.ok((await rpc(phone,'challenge',{id:null,revision:room.revision,requestId:randomUUID()})).ok);assert.ok((await rpc(phone,'demo',{enabled:false})).ok);
 const second=await client(),joined=await rpc(second,'join',{code:created.code,name:'Test Misty',deck:'tide',joinKey:randomUUID(),profileToken:b.token});assert.ok(joined.ok);assert.equal(second.state.presentation,'phone');assert.equal(second.state.hostOnline,false);
 assert.ok((await rpc(phone,'ready')).ok);assert.ok((await rpc(second,'ready')).ok);assert.equal(room.match.gym,undefined);
 for(const s of [phone,second]){assert.ok(s.state.game.players.find(p=>p.id===s.state.playerId).hand);assert.equal(s.state.game.players.find(p=>p.id!==s.state.playerId).hand,undefined);}
 assert.ok((await rpc(second,'concede')).ok);assert.deepEqual(phone.state.game.ending,second.state.game.ending);const humans=room.match;assert.ok((await rpc(phone,'rematch')).ok);assert.equal(room.match,humans,'both humans must agree');assert.ok((await rpc(second,'rematch')).ok);assert.notEqual(room.match,humans);assert.equal(room.match.view().ending,null);
 assert.ok((await rpc(phone,'concede')).ok);assert.ok((await rpc(phone,'lobby')).ok);assert.ok((await rpc(second,'leave')).ok);assert.ok((await rpc(phone,'leave')).ok);assert.equal(arena.rooms.rooms.has(created.code),false,'empty phone rooms release capacity');
 assert.deepEqual(existingData(store),before,'no cards, packs, balances, saved decks, profile or session changes');
 const tv=await client();const hosted=await rpc(tv,'host');assert.ok(hosted.ok);assert.equal(tv.state.presentation,'tv');assert.equal(tv.state.role,'host');
});

test('phone creation is profile-bound, capacity-limited and cannot bypass card ownership',()=>{
 const store=new CollectionStore();try{
  const a=profile(store),rooms=new Rooms({collections:store});
  assert.throws(()=>new Rooms().createPhone(a.token,randomUUID()),/collection service/);
  const {room,player}=rooms.createPhone(a.token,randomUUID());
  assert.equal(rooms.createPhone(a.token,randomUUID()).room,room,'new retry keys still recover an authenticated seat');
  store.db.prepare('DELETE FROM inventory WHERE profile_id=?').run('test-ash');
  rooms.demo(room,rooms.identify(room,player.token),{enabled:true});
  assert.throws(()=>rooms.ready(room,rooms.identify(room,player.token)),/own|Starter|missing|collection/i);assert.equal(room.match,null);
  while(rooms.rooms.size<16)rooms.create();
  const b=profile(store,'test-misty','tide');assert.throws(()=>rooms.createPhone(b.token,randomUUID()),/Too many rooms/);assert.equal(rooms.rooms.size,16);
 }finally{store.close();}
});
