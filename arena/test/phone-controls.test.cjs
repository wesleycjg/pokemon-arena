const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {io} = require('socket.io-client');
const {createArena} = require('../server.cjs');
const {Rooms} = require('../rooms.cjs');

test('a phone can run solo games, concede, replay, change decks and free the demo seat without TV commands', async t => {
  const arena=createArena({port:0,host:'127.0.0.1',demoDelayMs:5}),{port}=await arena.start(),clients=[];
  t.after(async()=>{clients.forEach(socket=>socket.disconnect());await arena.close();});
  const rpc=(socket,event,payload={})=>new Promise((resolve,reject)=>socket.timeout(3000).emit(event,payload,(error,reply)=>error?reject(error):resolve(reply)));
  async function client(){
    const socket=io(`http://127.0.0.1:${port}`,{transports:['websocket'],autoConnect:false,forceNew:true});clients.push(socket);
    socket.on('state',state=>{socket.state=state;});
    await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject);socket.connect();});return socket;
  }
  async function until(check){const deadline=Date.now()+3000;while(!check()){assert.ok(Date.now()<deadline,'state should arrive');await new Promise(resolve=>setTimeout(resolve,5));}}
  const tv=await client(),phone=await client(),second=await client();
  const hosted=await rpc(tv,'host');
  const joined=await rpc(phone,'join',{code:hosted.code,name:'Wesley',deck:'ember',joinKey:randomUUID()});assert.ok(joined.ok);
  assert.equal((await rpc(tv,'demo',{enabled:true})).ok,false,'the TV cannot manage the practice seat');
  assert.equal((await rpc(second,'demo',{enabled:true})).ok,false,'unjoined clients cannot control the room');
  assert.ok((await rpc(phone,'configure',{deck:'tide'})).ok);
  assert.ok((await rpc(phone,'demo',{enabled:true,deck:'tide'})).ok);
  await until(()=>phone.state?.players.find(p=>p.isDemo)?.ready);
  const room=arena.rooms.get(hosted.code),humanId=phone.state.playerId,demoId=room.players.find(p=>p.isDemo).id;
  assert.equal(room.players.find(p=>p.id===humanId).deck,'tide');
  assert.ok((await rpc(phone,'ready')).ok);
  await until(()=>phone.state?.game?.waitingFor.includes(humanId)&&!phone.state.game.waitingFor.includes(demoId));
  assert.equal(tv.state.game.players.every(p=>p.hand===undefined),true);
  assert.equal(phone.state.game.players.find(p=>p.id===demoId).hand,undefined);
  for(const [event,payload] of [['configure',{deck:'ember'}],['demo',{enabled:false}],['lobby',{}],['leave',{}]]){
    assert.equal((await rpc(phone,event,payload)).ok,false,`${event} cannot abandon a live match without conceding`);
  }
  assert.ok((await rpc(phone,'concede')).ok,'conceding also works during opening choices');
  await until(()=>phone.state?.game?.phase==='FINISHED');
  assert.equal(phone.state.game.winner,demoId);assert.deepEqual(phone.state.game.waitingFor,[]);
  const match=room.match,demoDeck=room.players.find(p=>p.isDemo).demoDeckId;
  assert.ok((await rpc(phone,'rematch')).ok);
  await until(()=>room.match!==match&&phone.state?.game?.phase==='SETUP');
  assert.notEqual(room.players.find(p=>p.isDemo).demoDeckId,demoDeck);
  assert.equal(phone.state.players.find(p=>p.isDemo).deckName,room.players.find(p=>p.isDemo).customDeck.name);
  assert.equal(phone.state.code,hosted.code);assert.equal(phone.state.playerId,humanId);
  assert.ok((await rpc(phone,'concede')).ok);
  assert.ok((await rpc(phone,'lobby')).ok);
  await until(()=>phone.state?.game===null);
  assert.ok((await rpc(phone,'configure',{deck:'ember'})).ok);
  assert.ok((await rpc(phone,'demo',{enabled:false})).ok);
  assert.equal(room.players.length,1);
  const taryn=await rpc(second,'join',{code:hosted.code,name:'Taryn',deck:'tide',joinKey:randomUUID()});assert.ok(taryn.ok);
  assert.equal((await rpc(phone,'demo',{enabled:true})).ok,false,'a human seat cannot be replaced by a bot');
  assert.ok((await rpc(phone,'leave')).ok);
  assert.equal(room.players.length,1);assert.equal(room.players[0].name,'Taryn');
  assert.equal((await rpc(phone,'resume',{code:hosted.code,token:joined.token})).ok,false,'released tokens cannot resume');
  assert.ok((await rpc(phone,'join',{code:hosted.code,name:'Wesley',deck:'ember',joinKey:randomUUID()})).ok);
  assert.equal(new Set(room.players.map(p=>p.id)).size,2,'replacing the first seat cannot duplicate the remaining seat ID');
  assert.equal(tv.state.code,hosted.code,'the TV stays paired throughout');
});

test('concession awards the other player even when conceding out of turn or while ahead',()=>{
  const rooms=new Rooms(),room=rooms.create();
  const a=rooms.join(room,'A','ember',randomUUID()),b=rooms.join(room,'B','tide',randomUUID());
  const pa=rooms.identify(room,a.token),pb=rooms.identify(room,b.token);
  rooms.ready(room,pa);rooms.ready(room,pb);
  room.match.state.turn=8;room.match.state.activePlayer=1;
  rooms.concede(room,pa);
  assert.equal(room.match.view(1).winner,2);
  assert.equal(room.match.view(1).phase,'FINISHED');
  assert.deepEqual(room.match.view(1).prompts,[]);
  rooms.lobby(room,pb);assert.equal(room.match,null);
});
