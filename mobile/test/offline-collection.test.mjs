import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {OfflineCollection} from '../src/offlineCollection.ts';
import {createJournal} from '../src/offlineJournal.ts';
const require=createRequire(import.meta.url),{CollectionStore}=require('../../arena/collection.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
function memory(){let value=null;return {load:async()=>clone(value),save:async next=>{value=clone(next);}};}
async function setup(t){
 const server=new CollectionStore();t.after(()=>server.close());server.open('wesley',server.summary('wesley').packs[0].id);
 const storage=memory();let nextId=0,calls=0;
 const transport={profile:async()=>server.summary('wesley'),save:async(deck,expected)=>{calls++;try{return server.saveDeck('wesley',deck,expected);}catch(e){throw Object.assign(e,{status:e.status||400});}}};
 const options={storage,transport,uuid:()=>`offline-${++nextId}`},phone=await new OfflineCollection(options).restore();await phone.sync();
 return {server,storage,transport,phone,options,calls:()=>calls,original:clone(phone.view().profile.decks[0])};
}
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};

test('collection and edited decks survive an offline app restart then sync with ownership intact',async t=>{
 const f=await setup(t),desired={...f.original,name:'Offline Fire'};
 f.transport.profile=async()=>{throw Error('Offline');};
 await f.phone.save(desired,f.original);assert.equal(f.calls(),0);
 const restarted=await new OfflineCollection(f.options).restore();
 assert.equal(restarted.view().profile.totalCards,62);assert.equal(restarted.view().profile.decks[0].name,desired.name);assert.equal(restarted.view().pendingCount,1);
 await assert.rejects(restarted.sync(),/Offline/);assert.equal(restarted.view().pendingCount,1);
 f.transport.profile=async()=>f.server.summary('wesley');await restarted.sync();
 assert.equal(f.server.summary('wesley').decks[0].name,desired.name);assert.equal(restarted.view().pendingCount,0);assert.equal(restarted.view().profile.totalCards,62);
});

test('a lost server acknowledgement retries without duplicating decks or losing the local edit',async t=>{
 const f=await setup(t),save=f.transport.save;let lost=true;
 f.transport.save=async(...args)=>{const result=await save(...args);if(lost){lost=false;throw Error('Connection lost');}return result;};
 await f.phone.save({...f.original,name:'Saved despite disconnect'},f.original);
 await assert.rejects(f.phone.sync(),/Connection lost/);
 const restarted=await new OfflineCollection(f.options).restore();assert.equal(restarted.view().pendingCount,1);await restarted.sync();
 assert.equal(restarted.view().pendingCount,0);assert.equal(f.server.summary('wesley').decks.length,1);assert.equal(f.server.summary('wesley').decks[0].name,'Saved despite disconnect');
});

test('another device editing the same deck keeps both versions instead of overwriting either',async t=>{
 const f=await setup(t);await f.phone.save({...f.original,name:'My offline edit'},f.original);
 f.server.saveDeck('wesley',{...f.original,name:'Other phone edit'});
 await f.phone.sync();const names=f.server.summary('wesley').decks.map(d=>d.name);
 assert.deepEqual(names.sort(),['My offline edit (offline copy)','Other phone edit'].sort());assert.equal(f.phone.view().pendingCount,0);assert.match(f.phone.view().notice,/Both versions/);
});

test('a deck being edited before a refresh retains its original comparison snapshot',async t=>{
 const f=await setup(t),editing=clone(f.original);f.server.saveDeck('wesley',{...f.original,name:'New server version'});await f.phone.sync();
 await f.phone.save({...editing,name:'My older draft'},editing);await f.phone.sync();
 assert.equal(f.server.summary('wesley').decks.length,2);assert.ok(f.server.summary('wesley').decks.some(d=>d.name==='New server version'));
});

test('an edit saved while a previous version is in flight is rebased and synced next',async t=>{
 const f=await setup(t),started=deferred(),release=deferred(),save=f.transport.save;let first=true;
 f.transport.save=async(...args)=>{if(first){first=false;started.resolve();await release.promise;}return save(...args);};
 await f.phone.save({...f.original,name:'First edit'},f.original);const syncing=f.phone.sync();await started.promise;
 await f.phone.save({...f.original,name:'Latest edit'},f.original);release.resolve();await syncing;
 assert.equal(f.server.summary('wesley').decks.length,1);assert.equal(f.server.summary('wesley').decks[0].name,'Latest edit');assert.equal(f.phone.view().pendingCount,0);assert.equal(f.phone.view().notice,'');
});

test('a conflict arriving during a newer local edit preserves that latest local version',async t=>{
 const f=await setup(t),started=deferred(),release=deferred(),save=f.transport.save;let first=true;
 f.transport.save=async(...args)=>{if(first){first=false;started.resolve();await release.promise;}return save(...args);};
 await f.phone.save({...f.original,name:'Earlier edit'},f.original);const syncing=f.phone.sync();await started.promise;
 await f.phone.save({...f.original,name:'Latest local edit'},f.original);f.server.saveDeck('wesley',{...f.original,name:'Other device'});release.resolve();await syncing;
 assert.deepEqual(f.server.summary('wesley').decks.map(d=>d.name).sort(),['Latest local edit (offline copy)','Other device'].sort());
});

test('the server can reject revoked ownership without deleting the local draft, and editing unblocks it',async t=>{
 const f=await setup(t);await f.phone.save({...f.original,name:'Local draft'},f.original);
 const removed=f.original.cards[0];f.server.db.prepare('DELETE FROM inventory WHERE profile_id=? AND card=?').run('wesley',removed);
 await f.phone.sync();assert.equal(f.phone.view().pendingCount,1);assert.equal(f.phone.view().blocked.length,1);assert.equal(f.phone.view().profile.inventory[removed],undefined);
 const corrected={...f.phone.view().profile.decks[0],cards:f.original.cards.filter(c=>c!==removed)};
 await f.phone.save(corrected,corrected);await f.phone.sync();assert.equal(f.phone.view().pendingCount,0);assert.equal(f.phone.view().blocked.length,0);
});

test('local save failures never report a deck as safely queued',async t=>{
 const f=await setup(t),save=f.storage.save;f.storage.save=async()=>{throw Error('Storage full');};
 await assert.rejects(f.phone.save({...f.original,name:'Cannot save'},f.original),/Storage full/);
 assert.equal(f.phone.view().pendingCount,0);assert.equal(f.phone.view().profile.decks[0].name,f.original.name);f.storage.save=save;
});

test('pack/profile operations cannot race a stale refresh and rewind authoritative collection data',async t=>{
 const f=await setup(t),started=deferred(),release=deferred();let blocked=true;
 f.transport.profile=async()=>{const old=f.server.summary('wesley');if(blocked){blocked=false;started.resolve();await release.promise;}return old;};
 const sync=f.phone.sync();await started.promise;
 const mutation=f.phone.remote(async()=>({profile:f.server.saveProfile('wesley',{name:'Updated trainer'}),value:'done'}));
 release.resolve();await sync;assert.equal(await mutation,'done');assert.equal(f.phone.view().profile.name,'Updated trainer');
});

test('queued drafts stay scoped to their trainer and can never award cards or points',async t=>{
 const f=await setup(t),before=f.server.summary('wesley');await f.phone.save({...f.original,id:'new-draft',name:'My new draft'},null);
 const other=await new OfflineCollection({...f.options,storage:memory(),transport:{profile:async()=>f.server.summary('taryn'),save:async()=>{throw Error('Not used');}}}).restore();await other.sync();
 assert.equal(other.view().profile.id,'taryn');assert.equal(other.view().pendingCount,0);assert.equal(other.view().profile.totalCards,0);
 await f.phone.sync();const after=f.server.summary('wesley');assert.deepEqual(after.inventory,before.inventory);assert.equal(after.points,before.points);assert.deepEqual(after.packs,before.packs);
});

function journalFixture(){const files=new Map();const disk={read:async path=>files.get(path)??null,write:async(path,text)=>{files.set(path,text);},replace:async(from,to)=>{files.set(to,files.get(from));files.delete(from);},prepare:async()=>{}};return {files,disk};}
const accepts=v=>!!v&&typeof v.name==='string';
test('the journal recovers the last acknowledged snapshot after an interrupted write',async()=>{
 const {files,disk}=journalFixture(),journal=createJournal(disk,'profile',accepts);await journal.save({name:'Saved draft'});
 disk.replace=async()=>{throw Error('Power lost');};await assert.rejects(journal.save({name:'Unfinished'}),/Power lost/);
 const restarted=createJournal(disk,'profile',accepts);assert.deepEqual(await restarted.load(),{name:'Saved draft'});assert.ok(files.has('profile.pending'));
});
test('journal slots recover from a corrupt latest snapshot and refuse to erase two broken snapshots',async()=>{
 const {files,disk}=journalFixture(),journal=createJournal(disk,'profile',accepts);await journal.save({name:'First'});await journal.save({name:'Second'});
 files.set('profile.0.json','{partial');assert.deepEqual(await createJournal(disk,'profile',accepts).load(),{name:'First'});
 files.set('profile.1.json','{partial');await assert.rejects(createJournal(disk,'profile',accepts).load(),/files have been kept/);
});
test('catalog and separate trainer journals do not share or overwrite snapshots',async()=>{
 const {disk}=journalFixture();await createJournal(disk,'catalog',accepts).save({name:'Public catalog'});await createJournal(disk,'wesley',accepts).save({name:'Wesley draft'});await createJournal(disk,'taryn',accepts).save({name:'Taryn draft'});
 assert.equal((await createJournal(disk,'wesley',accepts).load()).name,'Wesley draft');assert.equal((await createJournal(disk,'taryn',accepts).load()).name,'Taryn draft');assert.equal((await createJournal(disk,'catalog',accepts).load()).name,'Public catalog');
});
test('shared journal writes stay ordered and subsequent readers receive the latest committed snapshot',async()=>{
 const {disk}=journalFixture(),journal=createJournal(disk,'shared-catalog',accepts);
 await Promise.all([journal.save({name:'First response'}),journal.save({name:'Latest response'})]);
 assert.equal((await journal.load()).name,'Latest response');
 assert.equal((await createJournal(disk,'shared-catalog',accepts).load()).name,'Latest response');
});
