const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{mkdtempSync,rmSync}=require('node:fs'),{tmpdir}=require('node:os'),path=require('node:path');
const {CollectionStore}=require('../collection.cjs'),{catalog}=require('../engine.cjs'),{collectionProgress}=require('../pokedex.cjs');
const {profile,existingData}=require('./support/gym-fixture.cjs');
const library=catalog();
const wish=(store,id,key,wanted=true,requestId=randomUUID())=>store.setWish(id,{key,wanted,requestId});
const gymData=store=>['gym_results','trainer_badges'].map(table=>store.db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all());
test('Pokédex counts all 151 species once, independently of copies, ex, rare and shiny prints',()=>{
 const cards=library.cards.filter(c=>[4,6].includes(c.dex)),inventory=Object.fromEntries(cards.map(c=>[c.fullName,5]));
 const trainers=library.cards.filter(c=>c.kind!=='POKEMON');for(const c of trainers)inventory[c.fullName]=20;
 inventory['not a real card']=10;inventory['Bulbasaur MEW']=0;
 const p=collectionProgress(inventory);assert.deepEqual(p.species,[4,6]);assert.equal(p.prints,cards.length+trainers.length);assert.equal(p.pokemonPrints,cards.length);assert.equal(p.shinyPrints,cards.filter(c=>c.shiny).length);
 assert.equal(p.rarePrints,[...cards,...trainers].filter(c=>/Rare/.test(c.rarity||'')).length);
 const all=collectionProgress(Object.fromEntries(library.cards.map(c=>[c.fullName,1])));assert.deepEqual(all.species,Array.from({length:151},(_,i)=>i+1));assert.equal(all.prints,library.cards.length);assert.equal(all.pokemonPrints,library.cards.filter(c=>c.kind==='POKEMON').length);assert.deepEqual(collectionProgress({}).species,[]);
});
test('wishlist migration is additive and restart preserves requests, badges and every existing household table',t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'arena-pokedex-')),file=path.join(dir,'test.sqlite');let store=new CollectionStore({file});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});profile(store);
 store.recordGymResult({matchId:'earlier-boulder',profileId:'test-ash',challengeId:'boulder',outcome:'win'});
 store.db.exec("DROP TABLE wishlist_requests; DROP TABLE profile_wishlist; DELETE FROM arena_migrations WHERE version='002-pokedex-wishlist'");
 const before=existingData(store),badges=gymData(store);store.close();store=new CollectionStore({file});
 assert.deepEqual(existingData(store),before);assert.deepEqual(gymData(store),badges);
 const id=randomUUID(),key='print:Charmander MEW 168';wish(store,'test-ash',key,true,id);wish(store,'test-ash','species:151');
 store.close();store=new CollectionStore({file});assert.deepEqual(store.summary('test-ash').wishlist.keys,[key,'species:151'].sort());wish(store,'test-ash',key,true,id);
 assert.equal(store.db.prepare('SELECT count(*) n FROM wishlist_requests').get().n,2);assert.equal(store.db.prepare("SELECT count(*) n FROM arena_migrations WHERE version IN ('001-kanto-gyms','002-pokedex-wishlist')").get().n,2);
 assert.deepEqual(existingData(store),before);assert.deepEqual(gymData(store),badges);
});
test('wishlist set operations are idempotent, profile scoped and lost acknowledgements cannot resurrect a removed wish',t=>{
 const store=new CollectionStore();t.after(()=>store.close());profile(store);profile(store,'test-misty','tide');const before=existingData(store),badges=gymData(store),id=randomUUID();
 wish(store,'test-ash','species:4',true,id);wish(store,'test-ash','species:4',false);wish(store,'test-ash','species:4',true,id);
 assert.deepEqual(store.summary('test-ash').wishlist.keys,[]);
 assert.throws(()=>wish(store,'test-ash','species:5',true,id),/already used/);
 wish(store,'test-ash','species:4');wish(store,'test-misty','species:7',true,id);
 assert.deepEqual(store.summary('test-ash').wishlist.keys,['species:4']);assert.deepEqual(store.summary('test-misty').wishlist.keys,['species:7']);
 for(const key of ['species:0','species:152','species:4 OR 1=1','print:unknown','__proto__'])assert.throws(()=>wish(store,'test-ash',key),/Choose/);
 assert.throws(()=>store.setWish('test-ash',{key:'species:4',wanted:'true',requestId:randomUUID()}),/Choose/);
 assert.throws(()=>wish(store,'test-ash','species:4',true,'short'),/Choose/);
 assert.deepEqual(existingData(store),before);assert.deepEqual(gymData(store),badges);
});
test('a wishlist receipt failure rolls back the preference and can be retried safely',t=>{
 const store=new CollectionStore();t.after(()=>store.close());profile(store);const id=randomUUID();
 store.db.exec("CREATE TRIGGER fail_wish BEFORE INSERT ON wishlist_requests BEGIN SELECT RAISE(ABORT,'simulated disk failure'); END");
 assert.throws(()=>wish(store,'test-ash','species:4',true,id),/simulated/);assert.deepEqual(store.summary('test-ash').wishlist.keys,[]);
 store.db.exec('DROP TRIGGER fail_wish');wish(store,'test-ash','species:4',true,id);assert.deepEqual(store.summary('test-ash').wishlist.keys,['species:4']);
});
test('family union is species-based and reveals no other trainer inventory, wishes, decks, balances or receipts',t=>{
 const store=new CollectionStore();t.after(()=>store.close());profile(store);profile(store,'test-misty','tide');
 wish(store,'test-misty','print:Charizard ex MEW 199');const before=existingData(store);
 const summary=store.summary('test-ash'),other=store.summary('test-misty');
 assert.deepEqual(summary.family.species,[...new Set([...summary.pokedex.species,...other.pokedex.species])].sort((a,b)=>a-b));
 assert.ok(summary.family.members.some(m=>m.id==='test-misty'&&m.species.includes(7)));
 for(const member of summary.family.members){assert.deepEqual(Object.keys(member).sort(),['id','name','species','totalSpecies','prints','totalPrints','pokemonPrints','shinyPrints','rarePrints'].sort());}
 assert.deepEqual(summary.wishlist.keys,[]);assert.deepEqual(existingData(store),before);
});
test('authenticated phone wishlist API ignores spoofed trainer IDs and remains private from TV/other phones',async t=>{
 const {createArena}=require('../server.cjs'),store=new CollectionStore(),a=profile(store),b=profile(store,'test-misty','tide');
 const arena=createArena({collections:store,host:'127.0.0.1',port:0}),{port}=await arena.start();t.after(async()=>{await arena.close();store.close();});
 const before=existingData(store);
 async function req(token,body){const r=await fetch(`http://127.0.0.1:${port}/api/collection/wishlist`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(body)});return {status:r.status,cache:r.headers.get('cache-control'),body:await r.json()};}
 const input={key:'species:151',wanted:true,requestId:randomUUID(),profileId:'test-misty',inventory:{'Mew ex MEW':100},points:10000};
 assert.equal((await req('',input)).status,400);const response=await req(a.token,input);assert.equal(response.status,200);assert.equal(response.cache,'no-store');assert.equal(response.body.id,'test-ash');assert.deepEqual(response.body.wishlist.keys,['species:151']);
 assert.deepEqual((await req(a.token,input)).body,response.body);assert.deepEqual(store.summary('test-misty').wishlist.keys,[]);
 const room=arena.rooms.create(),p1=arena.rooms.join(room,'Test Ash','ember',randomUUID()),p2=arena.rooms.join(room,'Test Misty','tide',randomUUID());
 arena.rooms.linkProfile(room,arena.rooms.identify(room,p1.token),a.token);arena.rooms.linkProfile(room,arena.rooms.identify(room,p2.token),b.token);
 for(const token of [room.hostToken,p1.token,p2.token]){const view=arena.rooms.view(room,arena.rooms.identify(room,token));assert.equal(view.wishlist,undefined);assert.equal(view.family,undefined);assert.ok(!JSON.stringify(view).includes('species:151'));}
 assert.deepEqual(existingData(store),before);
});
