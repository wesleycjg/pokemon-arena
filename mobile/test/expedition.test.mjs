import {test} from 'node:test';import assert from 'node:assert/strict';
import {expeditionView} from '../src/expedition.ts';
import {gymHomePreview,gymChallengeView} from '../src/gym.ts';
import {OfflineCollection} from '../src/offlineCollection.ts';
const make=(progress=0,mode='steps')=>({id:'pewter-cerulean',name:'The Moonlit Passage',from:'boulder',to:'cascade',target:50000,progress,mode,status:progress===50000?'arrived':'travelling',milestones:['encounter','discovery','card','collectible','arrival'].map((id,i)=>({id,at:(i+1)*10000,fraction:(i+1)/5,reached:progress>=(i+1)*10000,receipt:null}))});
test('journey view separates reached checkpoints, claimable discoveries and gym arrival without mutating progress',()=>{
 const route=make(25000),before=structuredClone(route),v=expeditionView(route);
 assert.equal(v.ratio,.5);assert.equal(v.remaining,25000);assert.equal(v.upcoming.id,'card');assert.deepEqual(v.claimable.map(m=>m.id),['encounter','discovery']);assert.equal(v.journal.length,0);assert.deepEqual(route,before);
 route.milestones[0].receipt={id:'saved'};assert.deepEqual(expeditionView(route).claimable.map(m=>m.id),['discovery']);assert.equal(expeditionView(route).journal.length,1);
 const done=expeditionView(make(50000));assert.equal(done.remaining,0);assert.equal(done.stateLabel,'CHALLENGE AVAILABLE');assert.equal(done.upcoming,null);
});
test('equivalent non-step stages avoid invented step totals and preserve paused progress',()=>{
 const route=make(30000,'manual'),v=expeditionView(route);assert.equal(v.label,'3 / 5 journey stages');assert.equal(v.remainingLabel,'2 stages remaining');assert.doesNotMatch(v.label,/steps/);
 assert.equal(expeditionView({...route,status:'paused'}).ratio,.6);assert.equal(expeditionView({...route,status:'paused'}).stateLabel,'JOURNEY PAUSED');
});
test('ready gym content is not personal access: the home and challenge page follow the authoritative availability',()=>{
 const gyms=[{id:'boulder',available:true,contentReady:true},{id:'cascade',available:false,contentReady:true},{id:'thunder',available:false,contentReady:false}],p={gyms,badges:[{id:'boulder'}]};
 assert.equal(gymHomePreview(p).kind,'expedition');assert.equal(gymChallengeView(p,'test').canChallenge,false);
 const arrived={...p,gyms:gyms.map(g=>g.id==='cascade'?{...g,available:true}:g)};assert.equal(gymHomePreview(arrived).kind,'ready');assert.equal(gymChallengeView(arrived,'test').canChallenge,true);
 const won={...arrived,badges:[{id:'boulder'},{id:'cascade'}]};assert.equal(gymHomePreview(won).next.id,'thunder');assert.equal(gymHomePreview(won).kind,'coming-soon');
});
test('private journey and immutable claim receipts survive offline restart and delayed sync without changing owned cards',async()=>{
 let saved=null,online=true;const route=make(30000);route.milestones[2].receipt={id:'saved-card',reward:{kind:'card',card:'Clefairy MEW',count:1}};
 const profile={id:'test',name:'Test',inventory:{'Clefairy MEW':1},decks:[],packs:[],tiers:[],history:[],expedition:{version:1,activitySync:'disabled',privacy:'private',routes:[route]}};
 const options={storage:{load:async()=>structuredClone(saved),save:async s=>{saved=structuredClone(s);}},transport:{profile:async()=>{if(!online)throw Error('offline');return structuredClone(profile);},save:async()=>profile},uuid:()=> 'test'};
 const first=await new OfflineCollection(options).restore();await first.sync();online=false;
 const again=await new OfflineCollection(options).restore();await assert.rejects(again.sync(),/offline/);assert.equal(again.view().profile.expedition.routes[0].progress,30000);assert.equal(again.view().profile.expedition.routes[0].milestones[2].receipt.id,'saved-card');assert.equal(again.view().profile.inventory['Clefairy MEW'],1);
});
