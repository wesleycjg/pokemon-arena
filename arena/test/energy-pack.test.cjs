const {test}=require('node:test'),assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs'),{tmpdir}=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {CollectionStore,TIERS,pools}=require('../collection.cjs');
function fund(store,id){for(let i=0;i<2;i++)store.reward({taskId:`energy-test-${id}-${i}`,profileId:id,completedAt:'2027-01-01T12:00:00Z'});}

test('Energy Pack draws ten independent Basic Energy cards from all eight types',t=>{
 let i=0;const store=new CollectionStore({random:max=>{assert.equal(max,8);return i++%max;}});t.after(()=>store.close());
 assert.equal(TIERS.energy.cost,20);assert.equal(TIERS.energy.cardCount,10);assert.equal(pools.energy.length,8);
 const cards=store.pull('energy');assert.equal(cards.length,10);assert.deepEqual(cards,[...pools.energy,...pools.energy.slice(0,2)].map(c=>c.fullName));
 assert.ok(cards.every(c=>c.startsWith('Basic ')&&c.endsWith(' Energy SVE')));
 const duplicates=new CollectionStore({random:()=>0});t.after(()=>duplicates.close());assert.equal(new Set(duplicates.pull('energy')).size,1,'Sampling allows repeated types');
 assert.throws(()=>store.pull('missing'),/Choose a pack/);
});

test('Energy purchases charge once, award ten cards once and survive a database reopen',t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'arena-energy-')),file=path.join(dir,'cards.sqlite');let store=new CollectionStore({file,random:()=>0});t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 fund(store,'wesley');const request=randomUUID(),pack=store.buy('wesley','energy',request);assert.equal(store.balance('wesley'),0);assert.deepEqual(store.buy('wesley','energy',request),pack);
 assert.throws(()=>store.buy('wesley','gold',request),/already used/);assert.throws(()=>store.buy('wesley','energy',randomUUID()),/more points/);assert.throws(()=>store.open('taryn',pack.id),/does not belong/);
 const receipt=store.open('wesley',pack.id);assert.equal(receipt.cards.length,10);assert.equal(store.summary('wesley').totalCards,10);assert.equal(store.summary('taryn').totalCards,0);assert.deepEqual(store.open('wesley',pack.id),receipt);
 const spent=store.summary('wesley').history.filter(x=>x.delta<0);assert.equal(spent.length,1);assert.equal(spent[0].delta,-20);assert.equal(spent[0].reason,'Energy Pack');
 store.close();store=new CollectionStore({file});assert.equal(store.balance('wesley'),0);assert.deepEqual(store.open('wesley',pack.id),receipt);assert.equal(store.summary('wesley').totalCards,10);assert.ok(store.summary('wesley').packs.some(p=>p.tier==='starter'),'Starter is untouched');
});

test('authenticated Energy shop purchase and opening return correct price, balance and receipt',async t=>{
 const {createArena}=require('../server.cjs'),store=new CollectionStore(),arena=createArena({host:'127.0.0.1',port:0,collections:store});
 const {port}=await arena.start();t.after(async()=>{await arena.close();store.close();});
 const {token}=store.claim('taryn',store.initialPairing.taryn);fund(store,'taryn');
 const request=async(route,body)=>{const r=await fetch(`http://127.0.0.1:${port}/api/${route}`,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});assert.equal(r.status,200);return r.json();};
 const profile=await request('collection');assert.deepEqual(profile.tiers.find(t=>t.id==='energy'),TIERS.energy);
 const bought=await request('collection/buy',{tier:'energy',requestId:randomUUID()});assert.equal(bought.profile.points,0);assert.equal(bought.pack.tier,'energy');
 const opened=await request('collection/open',{packId:bought.pack.id});assert.equal(opened.receipt.cards.length,10);assert.equal(opened.profile.totalCards,10);assert.ok(opened.receipt.cards.every(name=>pools.energy.some(c=>c.fullName===name)));assert.equal(store.summary('wesley').totalCards,0);
});
