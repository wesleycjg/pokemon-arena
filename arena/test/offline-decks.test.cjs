const {test}=require('node:test');
const assert=require('node:assert/strict');
const {CollectionStore}=require('../collection.cjs');
const {createArena}=require('../server.cjs');
function store(t){const s=new CollectionStore();t.after(()=>s.close());s.open('wesley',s.summary('wesley').packs[0].id);return s;}
test('conditional deck writes reject another device change and accept exact retry acknowledgements',t=>{
 const s=store(t),original=s.summary('wesley').decks[0],desired={...original,name:'Offline edit'};
 s.saveDeck('wesley',desired,original);
 assert.equal(s.saveDeck('wesley',desired,original).decks.length,1);
 const other={...desired,name:'Other device'};s.saveDeck('wesley',other,desired);
 assert.throws(()=>s.saveDeck('wesley',{...desired,name:'Late edit'},original),e=>e.status===409&&e.code==='DECK_CONFLICT'&&e.currentDeck.name==='Other device');
 assert.equal(s.summary('wesley').decks[0].name,'Other device');
});
test('new offline copies retain ownership checks and cannot replace an existing ID',t=>{
 const s=store(t),original=s.summary('wesley').decks[0],copy={...original,id:'offline-copy',name:'Offline copy'};
 s.saveDeck('wesley',copy,null);assert.equal(s.summary('wesley').decks.length,2);
 assert.throws(()=>s.saveDeck('wesley',{...copy,name:'Collision'},null),e=>e.status===409);
 assert.throws(()=>s.saveDeck('taryn',copy,null),/own/);assert.equal(s.summary('taryn').decks.length,0);
 s.saveDeck('wesley',{...original,name:'Older app save'});assert.ok(s.summary('wesley').decks.some(d=>d.name==='Older app save'));
});
test('the authenticated API returns an actionable 409 and never exposes another trainer deck',async t=>{
 const s=new CollectionStore(),arena=createArena({collections:s,host:'127.0.0.1',port:0}),{port}=await arena.start();t.after(async()=>{await arena.close();s.close();});
 const wesley=s.claim('wesley',s.initialPairing.wesley),taryn=s.claim('taryn',s.initialPairing.taryn);s.open('wesley',wesley.profile.packs[0].id);
 const original=s.summary('wesley').decks[0];s.saveDeck('wesley',{...original,name:'Remote edit'});
 const request=(token,deck,expected)=>fetch(`http://127.0.0.1:${port}/api/collection/decks`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({deck,expected})});
 const response=await request(wesley.token,{...original,name:'Offline edit'},original),data=await response.json();assert.equal(response.status,409);assert.equal(data.code,'DECK_CONFLICT');assert.equal(data.currentDeck.name,'Remote edit');
 const denied=await request(taryn.token,original,null);assert.equal(denied.status,400);assert.equal((await denied.json()).currentDeck,undefined);
 const unauth=await request('bad',original,original);assert.equal(unauth.status,400);assert.equal((await unauth.json()).currentDeck,undefined);
});
