import {test} from 'node:test';import assert from 'node:assert/strict';
import {gymEntry,gymResultText,gymHomePreview} from '../src/gym.ts';
import {createRequire} from 'node:module';
import {OfflineCollection} from '../src/offlineCollection.ts';
const {GYMS}=createRequire(import.meta.url)('../../arena/gym-progress.cjs');
const progress=(badges=[])=>({version:1,gyms:structuredClone(GYMS),badges:badges.map(id=>({id,earnedAt:'2026-12-26T00:00:00Z'})),eliteFour:{available:false,requiredBadges:8}});
const room={profileId:'test',playerId:1,players:[{id:1}],gymChallenges:true,game:null};
test('phone gym entry keeps Quick Battle available and explains missing connection, profile and occupied seats',()=>{
 assert.match(gymEntry(null,false),/Pair/);assert.match(gymEntry(null,false,'test'),/Play on this phone/);assert.match(gymEntry(room,false,'test'),/Reconnect/);
 assert.match(gymEntry({...room,gymChallenges:undefined},true,'test'),/Quick Battle/);assert.match(gymEntry({...room,game:{}},true,'test'),/Finish/);assert.match(gymEntry({...room,profileId:'other'},true,'test'),/profile/);
 assert.match(gymEntry({...room,players:[{id:1},{id:2}]},true,'test'),/Another trainer/);assert.equal(gymEntry({...room,players:[{id:1},{id:2,isDemo:true}]},true,'test'),null);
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
test('earning Boulder previews Misty honestly and keeps Brock available for rematches',()=>{
 const snapshot=progress(['boulder','boulder','unknown']),before=structuredClone(snapshot),preview=gymHomePreview(snapshot);
 assert.equal(preview.next.id,'cascade');assert.equal(preview.kind,'coming-soon');assert.equal(preview.next.available,false);
 assert.equal(preview.rematch.id,'boulder');assert.deepEqual(preview.earnedIds,['boulder']);assert.deepEqual(snapshot,before);
});
test('an available next challenge follows the server flag, not local badge count',()=>{
 const snapshot=progress(['boulder']);snapshot.gyms[1].available=true;
 assert.equal(gymHomePreview(snapshot).kind,'ready');assert.equal(gymHomePreview(snapshot).next.id,'cascade');
 snapshot.gyms[1].available=false;
 assert.equal(gymHomePreview(snapshot).kind,'coming-soon');
});
test('complete and missing progression show no invented next challenge or unlock',()=>{
 const snapshot=progress(GYMS.map(g=>g.id)),preview=gymHomePreview(snapshot);
 assert.equal(preview.kind,'complete');assert.equal(preview.next,null);assert.equal(preview.earnedIds.length,8);
 assert.equal(snapshot.eliteFour.available,false);
 for(const value of [undefined,{...progress(),gyms:[]}]){
  const empty=gymHomePreview(value);assert.equal(empty.kind,'loading');assert.equal(empty.next,null);assert.equal(empty.earnedIds.length,0);
 }
});
