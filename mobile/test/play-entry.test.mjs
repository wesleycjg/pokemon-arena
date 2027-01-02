import {test} from 'node:test';
import assert from 'node:assert/strict';
import {friendlyEntry,playEntryView,roomPlayMode} from '../src/playEntry.ts';

const room={presentation:'phone',profileId:'test',playerId:1,players:[{id:1}],game:null};
test('TV and App selections show only their matching entry or lobby without mutating a room',()=>{
 assert.deepEqual(playEntryView(null,null),{current:null,showLobby:false,showJoin:false,switchBlocked:false});
 for(const mode of ['tv','phone']){
  assert.equal(playEntryView(mode,null).showJoin,true);
  const connected={...room,presentation:mode},before=structuredClone(connected);
  assert.equal(playEntryView(mode,connected).showLobby,true);
  const opposite=playEntryView(mode==='tv'?'phone':'tv',connected);
  assert.equal(opposite.switchBlocked,true);assert.equal(opposite.showJoin,false);assert.equal(opposite.showLobby,false);
  assert.deepEqual(connected,before);
 }
 assert.equal(roomPlayMode({...room,presentation:undefined}),'tv');
});
test('friendly entry requires a paired connection and protects existing TV, series and loan games',()=>{
 assert.equal(friendlyEntry(null,false,'test',true).action,'create');
 for(const [r,connected,id,online] of [[null,false,undefined,true],[null,false,'test',false],[room,false,'test',true],[room,true,'other',true],[{...room,presentation:'tv'},true,'test',true],[{...room,series:{}},true,'test',true],[{...room,testDeck:{}},true,'test',true]]){
  const entry=friendlyEntry(r,connected,id,online);assert.equal(entry.action,'blocked');assert.ok(entry.issue);
 }
});
test('new and recovered friendly seats retain human players and resume matches without clearing them',()=>{
 for(const game of [{phase:'SETUP'},{phase:'PLAYER_TURN'},{phase:'FINISHED'}]){
  const existing={...room,game,challenge:{id:'boulder'}},before=structuredClone(existing);
  assert.equal(friendlyEntry(existing,true,'test',true).action,'resume');assert.deepEqual(existing,before);
 }
 const humans={...room,players:[{id:1},{id:2}]},before=structuredClone(humans);
 assert.equal(friendlyEntry(humans,true,'test',true).action,'open');assert.deepEqual(humans,before);
 assert.equal(friendlyEntry(room,true,'test',true).action,'open');
});
test('only an idle solo challenge can return to rotating practice through the friendly action',()=>{
 const gym={...room,challenge:{id:'boulder'},players:[{id:1},{id:2,isDemo:true}]},before=structuredClone(gym);
 assert.equal(friendlyEntry(gym,true,'test',true).action,'clearChallenge');assert.deepEqual(gym,before);
 assert.equal(friendlyEntry({...gym,players:[{id:1},{id:2}]},true,'test',true).action,'blocked');
});
