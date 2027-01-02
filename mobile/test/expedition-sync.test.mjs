import {test} from 'node:test';
import assert from 'node:assert/strict';
import {expeditionSyncNotice} from '../src/expeditionSync.ts';
import {expeditionView} from '../src/expedition.ts';

const route={status:'travelling',journeyId:'journey',optedIn:true,progress:1096,lastSyncedAt:'2026-12-28T18:00:00Z'};
test('an available provider never implies a journey has started or personal consent was granted',()=>{
 const unstarted={...route,status:'ready',journeyId:null,optedIn:false,lastSyncedAt:null,progress:0};
 for(const provider of ['pip','disabled',undefined]){
  const notice=expeditionSyncNotice(unstarted,provider);
  assert.equal(notice.title,'Start your expedition');assert.match(notice.detail,/not started/);assert.match(notice.detail,/Opt in/);
 }
 assert.equal(expeditionSyncNotice({...route,lastSyncedAt:null},'pip').title,'Waiting for first PiP sync');
 const home=expeditionView({...unstarted,target:50000,milestones:[]});
 assert.equal(home.label,'Expedition not started');assert.equal(home.remainingLabel,'50,000-step journey');
});
test('received steps, connection availability and paused progress have distinct messages without mutating totals',()=>{
 const before=structuredClone(route);
 assert.equal(expeditionSyncNotice(route,'pip').title,'Steps received from PiP');
 assert.match(expeditionSyncNotice(route,'pip').detail,/not today’s Apple Health total/);
 assert.equal(expeditionSyncNotice(route,'disabled').title,'PiP connection unavailable');
 assert.equal(expeditionSyncNotice({...route,status:'paused',optedIn:false},'pip').title,'Journey paused');
 assert.equal(expeditionSyncNotice({...route,status:'arrived'},'pip').title,'Destination reached');
 assert.deepEqual(route,before);
});
test('locked routes and synthetic previews do not imply live Health syncing',()=>{
 assert.equal(expeditionSyncNotice({...route,status:'locked'},'pip').title,'Journey not started');
 assert.match(expeditionSyncNotice({...route,status:'coming-soon'},'pip').detail,/not being counted/);
 assert.equal(expeditionSyncNotice(route,'synthetic').title,'Synthetic preview');
});
