import {test} from 'node:test';import assert from 'node:assert/strict';
import {gymEntry,gymResultText} from '../src/gym.ts';
import {OfflineCollection} from '../src/offlineCollection.ts';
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
