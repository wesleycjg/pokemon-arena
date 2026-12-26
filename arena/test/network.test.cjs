const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { io } = require('socket.io-client');
const { createArena } = require('../server.cjs');

function request(socket,event,payload={}) {
  return new Promise((resolve,reject)=>socket.timeout(3000).emit(event,payload,(error,result)=>error?reject(error):resolve(result)));
}
function waitFor(socket,predicate) {
  if(predicate(socket.lastState))return Promise.resolve(socket.lastState);
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{socket.off('state',check);reject(new Error('State did not arrive.'));},3000);
    function check(state){if(predicate(state)){clearTimeout(timer);socket.off('state',check);resolve(state);}}
    socket.on('state',check);
  });
}
test('real sockets keep phone hands private and resume a disconnected seat',async t=>{
  const arena=createArena({port:0,host:'127.0.0.1'});
  const {port}=await arena.start();
  const url=`http://127.0.0.1:${port}`,clients=[];
  t.after(async()=>{for(const client of clients)client.disconnect();await arena.close();});
  async function client(){
    const socket=io(url,{transports:['websocket'],autoConnect:false,forceNew:true});clients.push(socket);
    socket.on('state',s=>{socket.lastState=s;});
    await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject);socket.connect();});return socket;
  }
  const tv=await client(),a=await client(),b=await client(),stranger=await client();
  const hosted=await request(tv,'host');assert.ok(hosted.ok);assert.match(hosted.code,/^[A-Z2-9]{6}$/);
  const joined=await request(a,'join',{code:hosted.code,name:'Wesley',deck:'ember',joinKey:randomUUID()});assert.ok(joined.ok);
  assert.ok((await request(b,'join',{code:hosted.code,name:'Taryn',deck:'tide',joinKey:randomUUID()})).ok);
  assert.equal((await request(stranger,'join',{code:hosted.code,name:'Third',deck:'ember',joinKey:randomUUID()})).ok,false);
  await request(a,'ready');await request(b,'ready');
  const av=await waitFor(a,s=>s?.game),bv=await waitFor(b,s=>s?.game),view=await waitFor(tv,s=>s?.game);
  assert.ok(av.game.players[0].hand.length>=7);assert.equal(av.game.players[1].hand,undefined);
  assert.ok(bv.game.players[1].hand.length>=7);assert.equal(bv.game.players[0].hand,undefined);
  for(const p of view.game.players)assert.equal(p.hand,undefined);
  assert.deepEqual(view.game.prompts,[]);
  const before=JSON.stringify(av.game.players[0].hand);
  const prompt=av.game.prompts[0];
  const forged=await request(b,'move',{type:'resolve',promptId:prompt.id,result:[],revision:bv.revision,requestId:randomUUID()});
  assert.equal(forged.ok,false);
  a.disconnect();
  await waitFor(tv,s=>s?.players[0].online===false);
  const resumed=await client();
  assert.ok((await request(resumed,'resume',{code:hosted.code,token:joined.token})).ok);
  const reconnected=await waitFor(resumed,s=>s?.game);
  assert.equal(reconnected.playerId,1);assert.equal(reconnected.players.length,2);
  assert.equal(JSON.stringify(reconnected.game.players[0].hand),before);
  assert.equal((await request(stranger,'resume',{code:hosted.code,token:randomUUID()})).ok,false);
  const qr=await fetch(`${url}/join-qr?code=${hosted.code}&origin=${encodeURIComponent(url)}`);
  assert.equal(qr.status,200);assert.match(await qr.text(),/<svg/);
  assert.equal((await fetch(`${url}/health`)).status,200);
});
