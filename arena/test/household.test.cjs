const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,rmSync,writeFileSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const {CollectionStore}=require('../collection.cjs');
const {createArena,trustedDisplay}=require('../server.cjs');
const {startPipRewards}=require('../pip-rewards.cjs');

test('profiles, artwork catalog, pack opening and saved decks work without any arena room or TV',async t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'arena-household-')),file=path.join(dir,'collection.sqlite');let store=new CollectionStore({file});
 const arena=createArena({collections:store,host:'127.0.0.1',port:0});const {port}=await arena.start();
 t.after(async()=>{await arena.close();store.close();rmSync(dir,{recursive:true,force:true});});
 const w=store.claim('wesley',store.initialPairing.wesley),other=store.claim('taryn',store.initialPairing.taryn);
 const request=async(route,token,body)=>{const response=await fetch(`http://127.0.0.1:${port}/api/${route}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,data:await response.json()};};
 assert.equal(arena.rooms.rooms.size,0);
 assert.equal((await request('catalog')).data.cards.filter(c=>!c.arenaShiny).length,247);
 assert.equal((await request('collection')).status,400);
 const opened=await request('collection/open',w.token,{packId:w.profile.packs[0].id});assert.equal(opened.data.profile.totalCards,62);
 const deck={id:'off-tv',name:'My home deck',cards:opened.data.receipt.cards.slice(0,60)};
 assert.equal((await request('collection/decks',w.token,{deck})).status,200);
 const changed=await request('collection/profile',w.token,{name:'  Wes  ',id:'taryn',points:9999});
 assert.equal(changed.data.id,'wesley');assert.equal(changed.data.name,'Wes');assert.equal(changed.data.points,0);
 assert.equal((await request('collection',other.token)).data.name,'Taryn');
 for(const name of ['', 'X'.repeat(25),'Bad\nName'])assert.equal((await request('collection/profile',w.token,{name})).status,400);
 assert.equal(arena.rooms.rooms.size,0);
 store.close();store=new CollectionStore({file});assert.equal(store.identify(w.token).name,'Wes');assert.equal(store.summary('wesley').totalCards,62);assert.ok(store.summary('wesley').decks.some(d=>d.id==='off-tv'));assert.equal(store.summary('taryn').packs.length,1);
});
test('only the configured display credential or loopback can see pairing codes',()=>{
 const secret='a'.repeat(64);
 assert.equal(trustedDisplay('192.168.0.235',secret,secret),true);
 assert.equal(trustedDisplay('192.168.0.235','wrong',secret),false);
 assert.equal(trustedDisplay('192.168.0.235',undefined,''),false);
 assert.equal(trustedDisplay('127.0.0.1',undefined,''),true);
});
test('container imports the read-only PiP file once, without access to Docker or PiP credentials',async t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'arena-feed-')),file=path.join(dir,'completions.json');
 const store=new CollectionStore({now:()=> '2026-12-23T10:00:00.000Z'});
 writeFileSync(file,JSON.stringify([{taskId:'once',profileId:'wesley',completedAt:'2026-12-23T11:00:00Z'}]));
 const sync=startPipRewards(store,{file,interval:100000,run:()=>assert.fail('Must not execute host commands')});
 t.after(()=>{sync.stop();store.close();rmSync(dir,{recursive:true,force:true});});
 for(let i=0;i<20&&!store.balance('wesley');i++)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(store.balance('wesley'),10);assert.equal(await sync.sync(),0);assert.equal(store.balance('wesley'),10);assert.equal(store.balance('taryn'),0);
});
test('public proxy hosts cannot read profile pairing codes or occupy seats without a profile',async t=>{
 const {io}=require('socket.io-client');const store=new CollectionStore(),arena=createArena({collections:store,host:'127.0.0.1',port:0,displayToken:'b'.repeat(64)}),{port}=await arena.start();
 const socket=io(`http://127.0.0.1:${port}`,{transports:['websocket'],extraHeaders:{'X-Forwarded-For':'203.0.113.10'}});t.after(async()=>{socket.disconnect();await arena.close();store.close();});
 await new Promise(resolve=>socket.on('connect',resolve));const rpc=(name,payload)=>new Promise(resolve=>socket.emit(name,payload,resolve));
 const hosted=await rpc('host',{}),again=await rpc('host',{});assert.equal(again.code,hosted.code);assert.equal(arena.rooms.rooms.size,1);
 const room=arena.rooms.get(hosted.code);assert.equal(room.trustedHost,false);assert.equal(arena.rooms.view(room,arena.rooms.identify(room,hosted.token)).profilePairing,undefined);
 const rejected=await rpc('join',{code:hosted.code,name:'Stranger',deck:'ember',joinKey:crypto.randomUUID()});assert.equal(rejected.ok,false);assert.equal(room.players.length,0);
});
