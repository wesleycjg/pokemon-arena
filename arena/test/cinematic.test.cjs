const {test}=require('node:test'),assert=require('node:assert/strict');
test('trainer introduction uses public names once when opening a match and never restarts on ordinary snapshots',async()=>{
 const {trainerIntro}=await import('../tv/cinematic.mjs'),game={phase:'SETUP',players:[{id:1,name:'Wesley'},{id:2,name:'Taryn'}]},next={code:'TEST42',revision:7,game};assert.equal(trainerIntro({game:null},next).title,'Wesley  VS  Taryn');assert.equal(trainerIntro(next,next),null);assert.ok(trainerIntro({game:{phase:'FINISHED'}},next));assert.equal(trainerIntro(null,{...next,game:{...game,phase:'PLAYER_TURN'}}),null);
});
test('cinematic timing, reduced-motion priority and low-detail camera limits preserve Fire TV budgets',async()=>{
 const {cueDuration,cameraFocus}=await import('../tv/cinematic.mjs');assert.equal(cueDuration({duration:2500}),2500);assert.equal(cueDuration({duration:2500},'express'),750);assert.equal(cueDuration({duration:2500},'cinematic',true),450);assert.equal(cameraFocus('attack',.5,-4.3,false,true),null);assert.equal(cameraFocus('evolve',.5,4.3,true,false),null);assert.ok(cameraFocus('evolve',.5,4.3,false,false).z<0);
});
test('TV catch-up queues retain the current cue and recent final events within a hard bound',async()=>{const {enqueue}=await import('../tv/events.mjs');const q=Array.from({length:50},(_,i)=>({id:String(i),kind:i===49?'result':i%2?'knockout':'attack'}));const bounded=enqueue([],q);assert.equal(bounded.length,16);assert.equal(bounded[0].id,'0');assert.equal(bounded.at(-1).kind,'result');assert.equal(bounded.at(-2).id,'48');});
