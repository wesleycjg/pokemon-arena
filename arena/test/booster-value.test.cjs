const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {CollectionStore,TIERS,pools}=require('../collection.cjs');
const contains=(pool,name)=>pool.some(c=>c.fullName===name);

test('every Gold roll guarantees an ex plus rare artwork or shiny; Silver guarantees a second rare slot',()=>{
 for(const tier of ['bronze','silver','gold'])for(let roll=0;roll<100;roll++){
  let first=true;const store=new CollectionStore({random:max=>{if(first){first=false;assert.equal(max,100);return roll;}return max-1;}});
  try{const cards=store.pull(tier),commonCount=tier==='bronze'?4:3;assert.equal(cards.length,8);
   assert.ok(cards.slice(0,commonCount).every(c=>contains(pools.common,c)));
   assert.ok(cards.slice(commonCount,commonCount+2).every(c=>contains(pools.uncommon,c)));
   assert.ok(contains(pools.energy,cards[commonCount+2]));
   if(tier==='gold'){assert.ok(contains(pools.ex,cards[6]));assert.ok(contains(roll<50?pools.shiny:pools.art,cards[7]));assert.ok(!contains(pools.rare,cards[7]));}
   if(tier==='silver')assert.ok(contains(pools.rare,cards[6]));
  }finally{store.close();}
 }
 assert.deepEqual(['bronze','silver','gold'].map(t=>TIERS[t].cost),[20,50,100]);
});

test('starter bonuses still contain one Basic Energy and one Silver-odds hit',t=>{
 const store=new CollectionStore({random:()=>0});t.after(()=>store.close());const receipt=store.open('wesley',store.summary('wesley').packs[0].id);
 assert.equal(receipt.cards.length,62);assert.ok(contains(pools.energy,receipt.cards[60]));assert.ok(contains(pools.shiny,receipt.cards[61]));assert.equal(store.summary('wesley').decks[0].cards.length,60);
});

test('Gold purchases award their guarantees once and old opened receipts never reroll',t=>{
 const store=new CollectionStore();t.after(()=>store.close());store.db.prepare('INSERT INTO ledger VALUES(?,?,?,?,?)').run('fixture-credit','wesley',200,'Test credit',store.now());
 const request=randomUUID(),pack=store.buy('wesley','gold',request),receipt=store.open('wesley',pack.id);
 assert.equal(store.balance('wesley'),100);assert.ok(contains(pools.ex,receipt.cards[6]));assert.ok(contains(pools.art,receipt.cards[7])||contains(pools.shiny,receipt.cards[7]));
 assert.deepEqual(store.buy('wesley','gold',request),pack);assert.deepEqual(store.open('wesley',pack.id),receipt);assert.equal(store.summary('wesley').totalCards,8);
 const legacy=store.buy('wesley','gold',randomUUID()),oldCards=Array(8).fill('Chansey MEW'),openedAt='2026-12-23T21:24:42.619Z';
 store.db.prepare('UPDATE packs SET cards=?,opened_at=? WHERE id=?').run(JSON.stringify(oldCards),openedAt,legacy.id);
 assert.deepEqual(store.open('wesley',legacy.id),{...legacy,cards:oldCards,openedAt});assert.equal(store.summary('wesley').totalCards,8);
});
