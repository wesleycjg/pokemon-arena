import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {OfflineCollection,isOfflineState} from '../src/offlineCollection.ts';
const require=createRequire(import.meta.url),{CollectionStore}=require('../../arena/collection.cjs'),{profile,existingData}=require('../../arena/test/support/gym-fixture.cjs');
const clone=v=>JSON.parse(JSON.stringify(v));
function memory(){let value=null;return {load:async()=>clone(value),save:async next=>{value=clone(next);}};}
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
async function setup(t){const server=new CollectionStore();t.after(()=>server.close());profile(server);profile(server,'test-misty','tide');const storage=memory();
 const transport={profile:async()=>server.summary('test-ash'),save:async(deck,expected)=>server.saveDeck('test-ash',deck,expected),wish:async(key,wanted,requestId)=>{try{return server.setWish('test-ash',{key,wanted,requestId});}catch(e){throw Object.assign(e,{status:400});}}};
 const options={storage,transport,uuid:randomUUID},phone=await new OfflineCollection(options).restore();await phone.sync();return {server,phone,storage,options,transport};}
test('offline wishes survive restart, keep family snapshot, sync without touching cards or points',async t=>{
 const f=await setup(t),before=existingData(f.server),family=f.phone.view().profile.family;
 f.transport.profile=async()=>{throw Error('Offline');};await f.phone.setWish('species:151',true);await f.phone.setWish('print:Charizard ex MEW 199',true);
 const restarted=await new OfflineCollection(f.options).restore();assert.equal(restarted.view().pendingWishCount,2);assert.deepEqual(restarted.view().profile.family,family);assert.equal(restarted.view().pendingCount,0);
 await assert.rejects(restarted.sync(),/Offline/);assert.deepEqual(f.server.summary('test-ash').wishlist.keys,[]);
 f.transport.profile=async()=>f.server.summary('test-ash');await restarted.sync();assert.equal(restarted.view().pendingWishCount,0);assert.deepEqual(restarted.view().profile.wishlist.keys,['print:Charizard ex MEW 199','species:151']);assert.deepEqual(existingData(f.server),before);
});
test('rapid offline toggles coalesce to the latest preference while distinct targets merge',async t=>{
 const f=await setup(t);await f.phone.setWish('species:4',true);await f.phone.setWish('species:4',false);await f.phone.setWish('species:4',true);await f.phone.setWish('species:7',true);
 assert.equal(f.phone.view().pendingWishCount,2);f.server.setWish('test-ash',{key:'species:1',wanted:true,requestId:randomUUID()});await f.phone.sync();assert.deepEqual(f.phone.view().profile.wishlist.keys,['species:1','species:4','species:7']);
});
test('a lost acknowledgement cannot re-add a wish removed on another device',async t=>{
 const f=await setup(t),send=f.transport.wish;let lost=true;
 f.transport.wish=async(...args)=>{const result=await send(...args);if(lost){lost=false;throw Error('Lost reply');}return result;};
 await f.phone.setWish('species:4',true);await assert.rejects(f.phone.sync(),/Lost reply/);
 f.server.setWish('test-ash',{key:'species:4',wanted:false,requestId:randomUUID()});const restarted=await new OfflineCollection(f.options).restore();await restarted.sync();assert.equal(restarted.view().pendingWishCount,0);assert.deepEqual(restarted.view().profile.wishlist.keys,[]);
});
test('changing a wish during upload retains and sends the latest local preference',async t=>{
 const f=await setup(t),started=deferred(),release=deferred(),send=f.transport.wish;let first=true;
 f.transport.wish=async(...args)=>{if(first){first=false;started.resolve();await release.promise;}return send(...args);};
 await f.phone.setWish('species:4',true);const syncing=f.phone.sync();await started.promise;await f.phone.setWish('species:4',false);release.resolve();await syncing;
 assert.deepEqual(f.server.summary('test-ash').wishlist.keys,[]);assert.equal(f.phone.view().pendingWishCount,0);
});
test('invalid wishes are kept for review and can be discarded without blocking legal wishes',async t=>{
 const f=await setup(t);await f.phone.setWish('species:999',true);await f.phone.setWish('species:4',true);await f.phone.sync();const view=f.phone.view();assert.equal(view.blockedWishes.length,1);assert.equal(view.pendingWishCount,1);assert.deepEqual(f.server.summary('test-ash').wishlist.keys,['species:4']);await f.phone.cancelWish(view.blockedWishes[0].changeId);assert.equal(f.phone.view().pendingWishCount,0);
});
test('a failed local write never reports a wish as saved or sends it to the server',async t=>{
 const f=await setup(t);f.storage.save=async()=>{throw Error('Storage full');};await assert.rejects(f.phone.setWish('species:4',true),/Storage full/);assert.equal(f.phone.view().pendingWishCount,0);assert.deepEqual(f.phone.view().profile.wishlist.keys,[]);
});
test('old journals and older server snapshots remain usable, with wishes gated until first compatible sync',async t=>{
 const f=await setup(t),state=await f.phone.copyState();delete state.pendingWishes;delete state.profile.wishlist;delete state.profile.family;delete state.profile.pokedex;assert.equal(isOfflineState(state),true);await f.storage.save(state);
 const phone=await new OfflineCollection(f.options).restore();await assert.rejects(phone.setWish('species:4',true),/updated collection server/);assert.equal(phone.view().pendingWishCount,0);await phone.sync();await phone.setWish('species:4',true);await phone.sync();assert.deepEqual(phone.view().profile.wishlist.keys,['species:4']);
 assert.equal(isOfflineState({...state,pendingWishes:[{key:4,wanted:true}]}),false);
});
test('trainer isolation prevents a queued wish from being sent under another profile',async t=>{
 const f=await setup(t);await f.phone.setWish('species:4',true);f.transport.profile=async()=>f.server.summary('test-misty');await assert.rejects(f.phone.sync(),/different trainer/);assert.deepEqual(f.server.summary('test-misty').wishlist.keys,[]);assert.equal(f.phone.view().pendingWishCount,1);
 const other=await new OfflineCollection({...f.options,storage:memory()}).restore();await other.sync();assert.equal(other.view().profile.id,'test-misty');assert.equal(other.view().pendingWishCount,0);
});
test('deck drafts and wishlist edits sync together with their original ownership checks',async t=>{
 const f=await setup(t),before=f.server.summary('test-ash');await f.phone.save({id:'test-draft',name:'A few favourites',cards:['Charmander MEW']},null);await f.phone.setWish('species:151',true);await f.phone.sync();const after=f.server.summary('test-ash');assert.equal(after.decks.length,1);assert.deepEqual(after.wishlist.keys,['species:151']);assert.deepEqual(after.inventory,before.inventory);assert.equal(after.points,before.points);assert.deepEqual(after.packs,before.packs);assert.equal(f.phone.view().pendingCount,0);assert.equal(f.phone.view().pendingWishCount,0);
 await assert.rejects(f.phone.save({id:'no-loans',name:'Unowned',cards:['Mew ex MEW']},null),/own/);
});
test('family discovery snapshots refresh after another trainer gains a print, with no new ownership on this phone',async t=>{
 const f=await setup(t),before=f.phone.view().profile;f.server.db.prepare('INSERT INTO inventory VALUES(?,?,?)').run('test-misty','Mew ex MEW',1);await f.phone.sync();assert.ok(f.phone.view().profile.family.species.includes(151));assert.deepEqual(f.phone.view().profile.inventory,before.inventory);assert.ok(!f.phone.view().profile.pokedex.species.includes(151));
});
