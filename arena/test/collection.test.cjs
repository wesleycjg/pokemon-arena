const {test}=require('node:test');const assert=require('node:assert/strict');const {mkdtempSync,rmSync}=require('node:fs');const {tmpdir}=require('node:os');const path=require('node:path');
const {CollectionStore,TIERS,pools}=require('../collection.cjs');const {DECKS}=require('../engine.cjs');const {Rooms}=require('../rooms.cjs');const {randomUUID}=require('node:crypto');
test('each profile receives one persistent starter pack, and openings survive retries and restarts',t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'arena-collection-')),file=path.join(dir,'cards.sqlite');let store=new CollectionStore({file});t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const paired=store.claim('wesley',store.initialPairing.wesley);assert.equal(store.identify(paired.token).id,'wesley');assert.throws(()=>store.claim('wesley',store.initialPairing.wesley));
 const pack=store.summary('wesley').packs[0];assert.throws(()=>store.open('taryn',pack.id));const receipt=store.open('wesley',pack.id);assert.equal(receipt.cards.length,62);assert.deepEqual(store.open('wesley',pack.id),receipt);assert.equal(store.summary('wesley').totalCards,62);store.assertDeck('wesley',DECKS[0].cards);assert.throws(()=>store.assertDeck('wesley',DECKS[1].cards),/own/);
 store.close();store=new CollectionStore({file});assert.equal(store.summary('wesley').totalCards,62);assert.equal(store.summary('wesley').packs.length,0);assert.equal(store.summary('taryn').packs.length,1);assert.equal(store.identify(paired.token).id,'wesley');
});
test('repeated PiP completions pay once and purchasing cannot double-spend',t=>{
 const store=new CollectionStore({now:()=> '2026-12-23T10:00:00.000Z'});t.after(()=>store.close());
 assert.equal(store.reward({taskId:'old',profileId:'wesley',completedAt:'2026-12-22T10:00:00Z'}),false);
 for(let i=0;i<10;i++)store.reward({taskId:`task${i}`,profileId:'wesley',completedAt:'2026-12-23T11:00:00Z'});
 assert.equal(store.reward({taskId:'task1',profileId:'taryn',completedAt:'2026-12-23T12:00:00Z'}),false);assert.equal(store.balance('wesley'),100);assert.equal(store.balance('taryn'),0);
 const request=randomUUID(),pack=store.buy('wesley','gold',request);assert.equal(store.balance('wesley'),0);assert.deepEqual(store.buy('wesley','gold',request),pack);assert.throws(()=>store.buy('wesley','bronze',randomUUID()),/more points/);assert.throws(()=>store.buy('taryn','bronze',request),/more points/);
 const receipt=store.open('wesley',pack.id);assert.equal(receipt.cards.length,8);assert.deepEqual(store.open('wesley',pack.id),receipt);
});
test('pack odds match all 100 equally likely hit-slot rolls for each tier',()=>{
 for(const [tier,{odds,kind}] of Object.entries(TIERS)){
  if(kind==='energy')continue;
  const counts={rare:0,art:0,shiny:0};
  for(let roll=0;roll<100;roll++){let first=true;const s=new CollectionStore({random:max=>{if(first&&max===100){first=false;return roll;}return 0;}});const cards=s.pull(tier);const last=cards.at(-1);for(const type of Object.keys(counts))if(pools[type].some(c=>c.fullName===last))counts[type]++;s.close();}
  assert.deepEqual(counts,odds);
 }
 assert.ok(TIERS.gold.odds.shiny>TIERS.silver.odds.shiny&&TIERS.silver.odds.shiny>TIERS.bronze.odds.shiny);
});
test('collection ownership is enforced for configured decks, readiness and both rematch seats',t=>{
 const collections=new CollectionStore();t.after(()=>collections.close());const rooms=new Rooms({collections}),room=rooms.create({trustedHost:true});
 const player=rooms.join(room,'Guest','ember',randomUUID()),identity=rooms.identify(room,player.token);assert.throws(()=>rooms.ready(room,identity),/profile/);
 const paired=collections.claim('wesley',collections.initialPairing.wesley);rooms.linkProfile(room,identity,paired.token);assert.throws(()=>rooms.ready(room,identity),/own/);
 collections.open('wesley',collections.summary('wesley').packs[0].id);rooms.ready(room,identity);assert.equal(player.ready,true);assert.throws(()=>rooms.configure(room,identity,{deck:'tide'}),/own/);
 assert.equal(rooms.view(room,identity).profilePairing,undefined);const tv=rooms.view(room,rooms.identify(room,room.hostToken));assert.equal(tv.profileId,undefined);assert.equal(tv.profilePairing.length,1);
});

test('profile pairing codes are withheld from LAN-created host rooms',t=>{const collections=new CollectionStore();t.after(()=>collections.close());const rooms=new Rooms({collections}),room=rooms.create();assert.equal(rooms.view(room,rooms.identify(room,room.hostToken)).profilePairing,undefined);});

test('pack HTTP response includes the updated inventory and recoverable receipt without another request',async t=>{
 const {createArena}=require('../server.cjs'),collections=new CollectionStore(),arena=createArena({host:'127.0.0.1',port:0,collections});
 const {port}=await arena.start();t.after(async()=>{await arena.close();collections.close();});
 const paired=collections.claim('wesley',collections.initialPairing.wesley),other=collections.claim('taryn',collections.initialPairing.taryn),pack=paired.profile.packs[0];
 const request=async(path,token,body)=>{const r=await fetch(`http://127.0.0.1:${port}/api/${path}`,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,cache:r.headers.get('cache-control'),body:await r.json()};};
 const opened=await request('collection/open',paired.token,{packId:pack.id});assert.equal(opened.status,200);assert.equal(opened.cache,'no-store');assert.equal(opened.body.profile.totalCards,62);assert.equal(opened.body.profile.packs.length,0);assert.deepEqual(opened.body.profile.openedPacks,[opened.body.receipt]);assert.equal(opened.body.profile.decks[0].cards.length,60);
 const retry=await request('collection/open',paired.token,{packId:pack.id});assert.deepEqual(retry.body,opened.body);
 const recovered=await request('collection',paired.token);assert.deepEqual(recovered.body.openedPacks,[opened.body.receipt]);assert.equal(recovered.body.totalCards,62);
 const taryn=await request('collection',other.token);assert.equal(taryn.body.openedPacks.length,0);assert.equal(taryn.body.packs.length,1);assert.equal((await request('collection/open',other.token,{packId:pack.id})).status,400);
});
