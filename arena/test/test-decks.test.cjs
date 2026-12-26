const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {CollectionStore}=require('../collection.cjs'),{Rooms}=require('../rooms.cjs'),{DECKS}=require('../engine.cjs');
const {profile,existingData,finishTurn}=require('./support/gym-fixture.cjs');const {chooseDemoMove}=require('../demo-policy.cjs');
const tide=DECKS.find(d=>d.id==='tide');
function setup(t){const store=new CollectionStore();t.after(()=>store.close());const paired=profile(store),rooms=new Rooms({collections:store,demoRandom:n=>n-1}),room=rooms.create(),player=rooms.join(room,'Test Ash','ember',randomUUID()),identity=rooms.identify(room,player.token);rooms.linkProfile(room,identity,paired.token);return {store,paired,rooms,room,player,identity};}
function enable(f,extra={}){const input={enabled:true,customDeck:{name:'Temporary Tide',cards:[...tide.cards]},revision:f.room.revision,requestId:randomUUID(),...extra};f.rooms.testDeck(f.room,f.identity,input);return input;}
function ready(f){const bot=f.room.players.find(p=>p.isDemo);f.rooms.ready(f.room,f.rooms.identify(f.room,bot.token));f.rooms.ready(f.room,f.identity);}
function finish(f){finishTurn(f.room.match);f.rooms.move(f.room,f.identity,{type:'attack',name:'Steady Firebreathing',revision:f.room.revision,requestId:randomUUID()});for(let n=0;n<10&&f.room.match.view().phase!=='FINISHED';n++){const move=chooseDemoMove(f.room.match.view(1),1);f.rooms.move(f.room,f.identity,{...move,revision:f.room.revision,requestId:randomUUID()});}}
test('loan decks only exist inside solo practice; owned decks, points, packs and badges are preserved',t=>{
 const f=setup(t),before=existingData(f.store);assert.throws(()=>f.rooms.configure(f.room,f.identity,{customDeck:{name:'Unowned',cards:tide.cards}}),/own/);
 const input=enable(f);const revision=f.room.revision;f.rooms.testDeck(f.room,f.identity,input);assert.equal(f.room.revision,revision);assert.equal(f.room.players.length,2);assert.deepEqual(f.player.customDeck.cards,tide.cards);
 const host=f.rooms.view(f.room,f.rooms.identify(f.room,f.room.hostToken));assert.deepEqual(host.testDeck,{playerId:1,mode:'loan'});assert.equal(host.customDeck,undefined);assert.ok(!JSON.stringify(host).includes('original'));
 ready(f);assert.deepEqual(f.room.match.training,{kind:'test-deck',playerId:1});assert.equal(f.room.match.gym,undefined);finish(f);assert.equal(f.room.match.view().winner,1);assert.equal(f.store.gymProgress('test-ash').badges.length,0);assert.equal(f.store.db.prepare('SELECT count(*) n FROM gym_results').get().n,0);
 const first=f.room.match,deck=f.room.players[1].demoDeckId;f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.rooms.identify(f.room,f.room.players[1].token));assert.notEqual(f.room.match,first);assert.equal(f.room.match.training.kind,'test-deck');assert.notEqual(f.room.players[1].demoDeckId,deck);
 f.rooms.concede(f.room,f.identity);f.rooms.lobby(f.room,f.identity);assert.equal(f.room.testDeck,null);assert.equal(f.player.deck,'ember');assert.equal(f.player.customDeck,null);assert.deepEqual(existingData(f.store),before);assert.throws(()=>f.rooms.configure(f.room,f.identity,{customDeck:{name:'Still unowned',cards:tide.cards}}),/own/);
});
test('exit restores an owned custom deck even after changing test plans; temporary cards are never saved',t=>{
 const f=setup(t);const original={name:'Owned Ember',cards:[...DECKS[0].cards]};f.rooms.configure(f.room,f.identity,{customDeck:original});const before=existingData(f.store);enable(f);enable(f,{customDeck:{name:'Other test',cards:[...DECKS[0].cards]}});
 assert.throws(()=>f.store.saveDeck('test-ash',{id:'loan-injection',name:'Loan',cards:tide.cards,loan:true}),/own/);
 f.rooms.testDeck(f.room,f.identity,{enabled:false,revision:f.room.revision,requestId:randomUUID()});assert.deepEqual(f.player.customDeck,original);assert.equal(f.player.deck,'custom');assert.deepEqual(existingData(f.store),before);
});
test('loan mode cannot enter gyms, use a second human, switch profiles or bypass readiness safeguards',t=>{
 const f=setup(t);enable(f);const other=profile(f.store,'test-misty','tide');
 assert.throws(()=>f.rooms.join(f.room,'Second','tide',randomUUID()),/loan deck/);assert.throws(()=>f.rooms.challenge(f.room,f.identity,{id:'boulder',revision:f.room.revision,requestId:randomUUID()}),/Exit the test/);
 assert.throws(()=>f.rooms.linkProfile(f.room,f.identity,other.token),/Exit the test/);assert.throws(()=>f.rooms.demo(f.room,f.identity,{enabled:false}),/Exit the test/);assert.throws(()=>f.rooms.configure(f.room,f.identity,{deck:'ember'}),/Exit the test/);
 const bot=f.room.players[1];bot.isDemo=false;assert.throws(()=>f.rooms.ready(f.room,f.identity),/solo test/);bot.isDemo=true;ready(f);
 assert.throws(()=>enable(f),/lobby/);f.rooms.concede(f.room,f.identity);f.rooms.leave(f.room,f.identity);assert.equal(f.room.testDeck,null);assert.equal(f.room.players.length,0);
});
test('requests require an authenticated trainer, correct revision and a legal supported deck before changing rooms',t=>{
 const f=setup(t),before=f.rooms.view(f.room,f.identity),host=f.rooms.identify(f.room,f.room.hostToken);
 assert.throws(()=>f.rooms.testDeck(f.room,host,{}),/phone/);assert.throws(()=>enable(f,{revision:-1}),/changed/);assert.throws(()=>enable(f,{customDeck:{name:'Bad',cards:['not real']}}),/60/);assert.throws(()=>enable(f,{requestId:'short'}),/again/);assert.deepEqual(f.rooms.view(f.room,f.identity),before);
 f.rooms.challenge(f.room,f.identity,{id:'boulder',revision:f.room.revision,requestId:randomUUID()});assert.throws(()=>enable(f),/Quick Battle/);assert.equal(f.room.challenge.id,'boulder');assert.equal(f.room.testDeck,undefined);
});
test('two-human Quick Battle cannot be converted into a loan match or have either deck changed',t=>{
 const f=setup(t),second=profile(f.store,'test-misty','tide'),p=f.rooms.join(f.room,'Test Misty','tide',randomUUID());f.rooms.linkProfile(f.room,f.rooms.identify(f.room,p.token),second.token);const before=f.rooms.view(f.room,f.identity);assert.throws(()=>enable(f),/solo practice/);assert.deepEqual(f.rooms.view(f.room,f.identity),before);f.rooms.ready(f.room,f.identity);const ready=f.rooms.view(f.room,f.identity);f.rooms.testDeck(f.room,f.identity,{enabled:false,revision:f.room.revision,requestId:randomUUID()});assert.deepEqual(f.rooms.view(f.room,f.identity),ready);f.rooms.ready(f.room,f.rooms.identify(f.room,p.token));assert.equal(f.room.match.training,undefined);assert.equal(f.room.match.gym,undefined);
});
test('even an internal progression context attached to a training match cannot award a badge',t=>{
 const f=setup(t);enable(f);ready(f);f.room.match.gym={matchId:randomUUID(),profileId:'test-ash',playerId:1,challengeId:'boulder'};finish(f);f.rooms.completeChallenge(f.room);assert.equal(f.room.match.gymResult,undefined);assert.equal(f.store.gymProgress('test-ash').badges.length,0);
});
test('real phone/TV test-deck flow starts, reconnects, replays and returns to owned Quick Battle',async t=>{
 const {createArena}=require('../server.cjs'),{io}=require('socket.io-client'),store=new CollectionStore(),paired=profile(store),before=existingData(store),arena=createArena({collections:store,host:'127.0.0.1',port:0,demoDelayMs:5}),{port}=await arena.start(),url=`http://127.0.0.1:${port}`,clients=[];
 t.after(async()=>{clients.forEach(c=>c.disconnect());await arena.close();store.close();});
 const rpc=(socket,event,payload={})=>new Promise((ok,no)=>socket.timeout(3000).emit(event,payload,(e,r)=>e?no(e):ok(r)));
 async function client(){const socket=io(url,{transports:['websocket'],forceNew:true});clients.push(socket);socket.on('state',v=>socket.state=v);await new Promise((ok,no)=>{socket.once('connect',ok);socket.once('connect_error',no);});return socket;}
 async function until(fn){const end=Date.now()+5000;while(!fn()){assert.ok(Date.now()<end,'state arrives');await new Promise(r=>setTimeout(r,5));}}
 const tv=await client();assert.ok((await rpc(tv,'host')).ok);await until(()=>tv.state?.code);const phone=await client(),join=await rpc(phone,'join',{code:tv.state.code,name:'Test Ash',deck:'ember',joinKey:randomUUID(),profileToken:paired.token});assert.ok(join.ok);assert.ok(phone.state.testDecks);
 const request={enabled:true,customDeck:{name:'Loan Tide',cards:tide.cards},revision:phone.state.revision,requestId:randomUUID()};assert.ok((await rpc(phone,'testDeck',request)).ok);assert.ok((await rpc(phone,'testDeck',request)).ok);assert.ok((await rpc(phone,'ready')).ok);await until(()=>phone.state.game&&tv.state.game);assert.equal(tv.state.testDeck.mode,'loan');assert.ok(tv.state.game.players.every(p=>!p.hand));assert.equal(tv.state.customDeck,undefined);
 const saved=phone.state.customDeck;phone.disconnect();await new Promise((ok,no)=>{phone.once('connect',ok);phone.once('connect_error',no);phone.connect();});assert.ok((await rpc(phone,'resume',{code:tv.state.code,token:join.token})).ok);assert.deepEqual(phone.state.customDeck,saved);assert.equal(phone.state.testDeck.mode,'loan');
 assert.ok((await rpc(phone,'concede')).ok);assert.ok((await rpc(phone,'rematch')).ok);await until(()=>phone.state.game?.phase!=='FINISHED');assert.equal(phone.state.testDeck.mode,'loan');assert.ok((await rpc(phone,'concede')).ok);assert.ok((await rpc(phone,'lobby')).ok);await until(()=>phone.state.testDeck===null&&tv.state.testDeck===null);assert.equal(phone.state.players[0].deck,'ember');assert.equal(phone.state.customDeck,null);assert.deepEqual(existingData(store),before);
});
