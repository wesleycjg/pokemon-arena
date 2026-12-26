const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtemp,readFile,stat,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {io}=require('socket.io-client');
const {WebSocket}=require('ws');
const {createArena}=require('../server.cjs');
const {createNativeBridge}=require('../native-bridge.cjs');
const {attackProfile}=require('../attack-profiles.cjs');
const {catalog}=require('../engine.cjs');

const rpc=(socket,event,payload={})=>new Promise((resolve,reject)=>socket.timeout(3000).emit(event,payload,(err,result)=>err?reject(err):resolve(result)));
function until(ws,predicate){
 const found=ws.messages.findLast(predicate);if(found)return Promise.resolve(found);
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{ws.off('message',check);reject(Error('Native state timed out'));},4000);
  function check(bytes){const msg=JSON.parse(bytes);if(predicate(msg)){clearTimeout(timer);ws.off('message',check);resolve(msg);}}
  ws.on('message',check);
 });
}
function native(url){const ws=new WebSocket(url);ws.messages=[];ws.on('message',b=>ws.messages.push(JSON.parse(b)));return ws;}

test('native bridge exposes public state only, ignores commands and resumes the same room',async t=>{
 const arena=createArena({port:0,host:'127.0.0.1'}),dir=await mkdtemp(path.join(tmpdir(),'arena-native-'));
 const {port}=await arena.start(),server=`http://127.0.0.1:${port}`,sessionFile=path.join(dir,'room.json');
 const bridge=await createNativeBridge({server,port:0,sessionFile}),address=await bridge.start(),url=`ws://127.0.0.1:${address.port}`;
 const sockets=[],clients=[];
 t.after(async()=>{for(const s of sockets)s.terminate();for(const s of clients)s.disconnect();await bridge.close();await arena.close();await rm(dir,{recursive:true,force:true});});
 const tv=native(url);sockets.push(tv);
 const opened=await until(tv,m=>m.type==='state');
 await until(tv,m=>m.type==='connection'&&m.connected);
 const code=opened.room.code;
 assert.equal(address.address,'127.0.0.1');assert.equal(opened.room.role,'host');assert.ok(opened.reset);
 assert.equal((await stat(sessionFile)).mode&0o777,0o600);
 assert.equal(JSON.parse(await readFile(sessionFile)).code,code);
 for(const [name,deck] of [['Wesley','ember'],['Taryn','tide']]){
  const s=io(server,{transports:['websocket'],forceNew:true});clients.push(s);
  await new Promise((ok,no)=>{s.once('connect',ok);s.once('connect_error',no);});
  assert.ok((await rpc(s,'join',{code,name,deck,joinKey:randomUUID()})).ok);
  assert.ok((await rpc(s,'ready')).ok);
 }
 const started=await until(tv,m=>m.type==='state'&&m.room.game);
 for(const p of started.room.game.players){assert.equal(p.hand,undefined);assert.equal(p.deck,undefined);}
 assert.deepEqual(started.room.game.prompts,[]);
 assert.equal(JSON.stringify(started).includes('hostToken'),false);
 const revision=started.room.revision;
 tv.send(JSON.stringify({event:'concede',playerId:1}));
 assert.ok((await fetch(server+'/health')).ok);
 assert.notEqual(arena.rooms.get(code).match?.state.phase,'FINISHED');
 tv.close();await new Promise(ok=>tv.once('close',ok));
 const resumed=native(url);sockets.push(resumed);
 const state=await until(resumed,m=>m.type==='state'&&m.room.game);
 assert.equal(state.room.code,code);assert.equal(state.room.revision,revision);assert.equal(state.reset,true);assert.deepEqual(state.cues,[]);
});

test('all library moves have reproducible profiles with distinct classic elemental choreography',()=>{
 const names=[...new Set(catalog().cards.flatMap(c=>c.attacks.map(a=>a.name)))];
 const saved=require('../native/profiles.json');assert.deepEqual(saved,names.map(attackProfile));
 for(const name of names){const p=attackProfile(name);assert.equal(p.name,name);assert.ok(p.count>0&&p.count<=100);assert.ok(Number.isFinite(p.seed));}
 assert.equal(new Set(['Ember','Flamethrower','Fire Blast','Water Gun','Bubble','Earthquake','Rock Throw','Thunderbolt','Slash'].map(n=>attackProfile(n).family)).size,9);
 const heights=require('../native/species.json');assert.equal(Object.keys(heights).length,151);
 assert.ok(heights.Charmander<heights.Charmeleon&&heights.Charmeleon<heights.Charizard&&heights.Charmander<heights.Magmar);
});

test('public Trainer draw sequence reveals the Trainer then only face-down draw counts',async()=>{
 const {PublicBattleFeed}=await import('../tv/events.mjs'),feed=new PublicBattleFeed();
 const slot={card:null,energy:[],conditions:[],damage:0,hp:0};
 const before={phase:'PLAYER_TURN',turn:3,activePlayer:1,logs:[],players:[1,2].map(id=>({id,name:id===1?'Wesley':'Taryn',active:slot,bench:[],discard:[],handCount:5,deckCount:40}))};
 feed.observe(before,'ABC234');
 const after=structuredClone(before);after.players[0].handCount=6;after.players[0].deckCount=38;
 after.players[0].discard=[{name:'Bill',fullName:'Bill BS',kind:'TRAINER'}];
 after.logs=[{id:1,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Bill.'}];
 const cues=feed.observe(after,'ABC234').cues;
 assert.deepEqual(cues.map(c=>c.kind),['trainer','draw']);assert.equal(cues[1].count,2);assert.equal(cues[1].card,undefined);
 assert.deepEqual(feed.observe(after,'ABC234').cues,[]);
});

test('modern signature attacks keep their elemental choreography',()=>{assert.equal(attackProfile('Explosive Vortex').family,'fireburst');assert.equal(attackProfile('Twin Cannons').family,'waterbeam');assert.equal(attackProfile('Dangerous Toxwhip').family,'poison');assert.equal(attackProfile('Icy Wind').family,'ice');assert.equal(attackProfile('Dimensional Hand').family,'psychic');});
