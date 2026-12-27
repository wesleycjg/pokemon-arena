import {test} from 'node:test';import assert from 'node:assert/strict';
import {gymEntry,gymResultText,gymHomePreview,gymChallengeView,gymPreparationKey,gymStartIssue} from '../src/gym.ts';
import {createRequire} from 'node:module';
import {OfflineCollection} from '../src/offlineCollection.ts';
const {GYMS}=createRequire(import.meta.url)('../../arena/gym-progress.cjs');
const progress=(badges=[])=>({version:1,gyms:structuredClone(GYMS),badges:badges.map(id=>({id,earnedAt:'2026-12-26T00:00:00Z'})),eliteFour:{available:false,requiredBadges:8}});
const room={profileId:'test',playerId:1,players:[{id:1}],gymChallenges:true,game:null};
test('phone gym entry keeps Quick Battle available and explains missing connection, profile and occupied seats',()=>{
 assert.match(gymEntry(null,false),/Pair/);assert.match(gymEntry(null,false,'test'),/Reconnect/);assert.equal(gymEntry(null,false,'test',true),null);assert.match(gymEntry(room,false,'test'),/Reconnect/);
 assert.match(gymEntry({...room,gymChallenges:undefined},true,'test'),/Quick Battle/);assert.match(gymEntry({...room,game:{}},true,'test'),/Finish/);assert.match(gymEntry({...room,profileId:'other'},true,'test'),/profile/);
 assert.match(gymEntry({...room,players:[{id:1},{id:2}]},true,'test'),/Another trainer/);assert.equal(gymEntry({...room,players:[{id:1},{id:2,isDemo:true}]},true,'test'),null);
 assert.match(gymEntry({...room,series:{}},true,'test'),/series/);assert.match(gymEntry({...room,testDeck:{}},true,'test'),/loan-card/);
});
test('gym preparation opens only for the selected trainer and idle challenge, including restored rooms',()=>{
 const selected={...room,code:'GYM123',challenge:{id:'boulder',leader:'Brock'}},before=structuredClone(selected);
 assert.equal(gymPreparationKey(selected,'test'),'GYM123:boulder');
 assert.equal(gymPreparationKey({...selected},'test'),'GYM123:boulder');
 for(const [r,id] of [[null,'test'],[room,'test'],[selected,undefined],[selected,'other'],[{...selected,game:{phase:'SETUP'}},'test'],[{...selected,game:{phase:'FINISHED'}},'test']])assert.equal(gymPreparationKey(r,id),'');
 assert.deepEqual(selected,before);
});
test('gym start requires the paired trainer, owned cards, a connected room and a ready solo opponent',()=>{
 const selected={...room,challenge:{id:'boulder',leader:'Brock'},players:[{id:1},{id:2,isDemo:true,ready:true}]};
 assert.equal(gymStartIssue(selected,true,'test',60),null);
 assert.match(gymStartIssue(selected,false,'test',60),/Reconnect/);
 assert.match(gymStartIssue(selected,true,'other',60),/profile/);
 assert.match(gymStartIssue(selected,true,'test',0),/Starter Arena Pack/);
 assert.match(gymStartIssue({...selected,players:[{id:1}]},true,'test',60),/Preparing Brock/);
 assert.match(gymStartIssue({...selected,players:[{id:1},{id:2,isDemo:true,ready:false}]},true,'test',60),/Preparing Brock/);
 assert.match(gymStartIssue({...selected,players:[{id:1},{id:2,ready:true}]},true,'test',60),/Another trainer/);
 assert.match(gymStartIssue({...selected,challenge:null},true,'test',60),/Choose a Gym/);
});
test('only a confirmed new win announces a new badge; retry wins, losses, draws and concessions have honest copy',()=>{
 const challenge={badge:'Boulder',result:null};assert.match(gymResultText(challenge),/Confirming/);
 assert.match(gymResultText({...challenge,result:{outcome:'win',badgeAwarded:true}}),/Badge earned/);
 assert.match(gymResultText({...challenge,result:{outcome:'win',badgeAwarded:false}}),/already/);
 for(const outcome of ['conceded','opponent_conceded'])assert.match(gymResultText({...challenge,result:{outcome}}),/No badge/);
 assert.match(gymResultText({...challenge,result:{outcome:'draw'}}),/draw/);assert.match(gymResultText({...challenge,result:{outcome:'loss'}}),/Keep training/);
});
test('the existing offline journal caches earned badges and handles old server snapshots without migration or inventory changes',async()=>{
 let saved=null,online=true;const profile={id:'test',name:'Test',inventory:{},decks:[],packs:[],tiers:[],history:[],gym:{version:1,gyms:[],badges:[{id:'boulder',earnedAt:'2026-12-23T00:00:00Z'}],eliteFour:{available:false,requiredBadges:8}}};
 const options={storage:{load:async()=>structuredClone(saved),save:async value=>{saved=structuredClone(value);}},transport:{profile:async()=>{if(!online)throw Error('offline');return structuredClone(profile);},save:async()=>profile},uuid:()=> 'test'};
 const store=await new OfflineCollection(options).restore();await store.sync();online=false;const restarted=await new OfflineCollection(options).restore();assert.equal(restarted.view().profile.gym.badges[0].id,'boulder');await assert.rejects(restarted.sync(),/offline/);assert.equal(restarted.view().profile.gym.badges.length,1);assert.deepEqual(restarted.view().profile.inventory,{});
 delete profile.gym;online=true;await restarted.sync();assert.equal(restarted.view().profile.gym,undefined);assert.deepEqual(restarted.view().profile.inventory,{});
});
test('home journey starts at the available unearned gym without changing progression',()=>{
 const snapshot=progress(),before=structuredClone(snapshot),preview=gymHomePreview(snapshot);
 assert.equal(preview.next.id,'boulder');assert.equal(preview.kind,'ready');assert.equal(preview.total,8);
 assert.equal(preview.rematch,null);assert.deepEqual(preview.earnedIds,[]);assert.deepEqual(snapshot,before);
});
test('earning Boulder points to the locked Misty expedition and keeps Brock available for rematches',()=>{
 const snapshot=progress(['boulder','boulder','unknown']),before=structuredClone(snapshot),preview=gymHomePreview(snapshot);
 assert.equal(preview.next.id,'cascade');assert.equal(preview.kind,'expedition');assert.equal(preview.next.available,false);
 assert.equal(preview.rematch.id,'boulder');assert.deepEqual(preview.earnedIds,['boulder']);assert.deepEqual(snapshot,before);
});
test('an available next challenge follows the server flag, not local badge count',()=>{
 const snapshot=progress(['boulder']);snapshot.gyms[1].available=true;
 assert.equal(gymHomePreview(snapshot).kind,'ready');assert.equal(gymHomePreview(snapshot).next.id,'cascade');
 snapshot.gyms[1].available=false;
 assert.equal(gymHomePreview(snapshot).kind,'expedition');
});
test('complete and missing progression show no invented next challenge or unlock',()=>{
 const snapshot=progress(GYMS.map(g=>g.id)),preview=gymHomePreview(snapshot);
 assert.equal(preview.kind,'complete');assert.equal(preview.next,null);assert.equal(preview.earnedIds.length,8);
 assert.equal(snapshot.eliteFour.available,false);
 for(const value of [undefined,{...progress(),gyms:[]}]){
  const empty=gymHomePreview(value);assert.equal(empty.kind,'loading');assert.equal(empty.next,null);assert.equal(empty.earnedIds.length,0);
 }
});

test('gym page advances after a confirmed badge, even while revisiting the previous gym',()=>{
 const fresh=progress(),first=gymChallengeView(fresh,'test');
 assert.equal(first.selected.id,'boulder');assert.equal(first.earned,false);assert.equal(first.canChallenge,true);
 const choice={progressKey:first.progressKey,id:'boulder'},won=progress(['boulder']);
 const next=gymChallengeView(won,'test',choice);
 assert.equal(next.selected.id,'cascade');assert.equal(next.canChallenge,false);assert.equal(next.isNext,true);
 assert.deepEqual(next.completed.map(g=>g.id),['boulder']);assert.match(next.heading,/EXPEDITION/);
 const rematch=gymChallengeView(won,'test',{progressKey:next.progressKey,id:'boulder'});
 assert.equal(rematch.selected.id,'boulder');assert.equal(rematch.earned,true);assert.equal(rematch.canChallenge,true);
 assert.equal(rematch.next.id,'cascade');assert.match(rematch.heading,/REMATCH/);
});
test('manual gym previews persist on refresh but never leak across trainers or new awards',()=>{
 const snapshot=progress(['boulder']),base=gymChallengeView(snapshot,'test');
 const choice={progressKey:base.progressKey,id:'volcano'};
 assert.equal(gymChallengeView(structuredClone(snapshot),'test',choice).selected.id,'volcano');
 assert.equal(gymChallengeView(progress(['boulder','boulder']),'test',choice).selected.id,'volcano');
 assert.equal(gymChallengeView(snapshot,'other',choice).selected.id,'cascade');
 assert.equal(gymChallengeView(progress(['boulder','cascade']),'test',choice).selected.id,'thunder');
 assert.equal(gymChallengeView(snapshot,'test',{...choice,id:'missing'}).selected.id,'cascade');
 assert.deepEqual(snapshot,progress(['boulder']));
});
test('all-badge and missing-progress gym pages are safe and keep revisits honest',()=>{
 const complete=gymChallengeView(progress(GYMS.map(g=>g.id)),'test');
 assert.equal(complete.next,null);assert.equal(complete.completed.length,8);assert.equal(complete.selected.id,'boulder');assert.equal(complete.earned,true);
 const empty=gymChallengeView(undefined,'test');assert.equal(empty.selected,null);assert.equal(empty.canChallenge,false);assert.deepEqual(empty.completed,[]);
 const unavailable=gymChallengeView(progress(['cascade']),'test');
 const revisit=gymChallengeView(progress(['cascade']),'test',{progressKey:unavailable.progressKey,id:'cascade'});
 assert.equal(revisit.earned,true);assert.equal(revisit.canChallenge,false);
});
