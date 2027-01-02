const {test}=require('node:test'),assert=require('node:assert/strict');
const {CollectionStore}=require('../collection.cjs');
const {importCompletions,startPipRewards}=require('../pip-rewards.cjs');
test('PiP exports credit only known trainers once, and old tasks do not pay',t=>{
 const s=new CollectionStore({now:()=> '2026-12-23T10:00:00Z'});t.after(()=>s.close());
 const rows=[{taskId:'household-1',profileId:'wesley',completedAt:'2026-12-23T11:00:00Z'},{taskId:'household-2',profileId:'taryn',completedAt:'2026-12-23T11:00:00Z'},{taskId:'old',profileId:'wesley',completedAt:'2026-12-22T11:00:00Z'}];
 assert.equal(importCompletions(s,rows),2);assert.equal(importCompletions(s,rows),0);assert.equal(s.balance('wesley'),10);assert.equal(s.balance('taryn'),10);
 // The host may correct recipient attribution; the consumed task ID must not
 // grant a second reward. Approved past corrections use paired ledger entries.
 assert.equal(importCompletions(s,[{...rows[0],profileId:'taryn'}]),0);assert.equal(s.balance('taryn'),10);
 assert.throws(()=>importCompletions(s,[{...rows[0],taskId:'wrong',profileId:'guest'}]));assert.equal(s.balance('wesley'),10);
});
test('connector retries are idempotent and do not invoke a shell',async t=>{
 const s=new CollectionStore({now:()=> '2026-12-23T10:00:00Z'});t.after(()=>s.close());
 const link=startPipRewards(s,{command:'/trusted/export',file:'',run(file,args,options,cb){assert.equal(file,'/trusted/export');assert.deepEqual(args,[]);assert.equal(options.shell,undefined);cb(null,JSON.stringify([{taskId:'task',profileId:'wesley',completedAt:'2026-12-23T11:00:00Z'}]));}});t.after(()=>link.stop());await link.sync();assert.equal(s.balance('wesley'),10);assert.ok(s.db.prepare("SELECT value FROM settings WHERE key='pip_last_sync'").get());
});
