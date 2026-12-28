import {test} from 'node:test';import assert from 'node:assert/strict';
import {removablePlayers,roomRemoval} from '../src/roomManagement.ts';
const make=()=>({role:'player',playerId:1,playerManagement:true,canManagePlayers:true,revision:8,players:[{id:1,seatId:'a',name:'A'},{id:2,seatId:'b',name:'B',online:false}],game:null});
test('only the server-authorised manager sees another seat, including disconnected players',()=>{
 const room=make();assert.deepEqual(removablePlayers(room).map(p=>p.id),[2]);
 for(const change of [{playerManagement:undefined},{canManagePlayers:false},{role:'host'}])assert.deepEqual(removablePlayers({...room,...change}),[]);
 assert.deepEqual(removablePlayers(null),[]);assert.equal(roomRemoval(room,'a'),null);assert.equal(roomRemoval(room,'departed'),null);
 assert.deepEqual(roomRemoval(room,'b').payload,{playerId:2,seatId:'b',revision:8});
});
test('confirmation explains cancelled live matches, preserved completed results and series closure',()=>{
 const room=make();assert.match(roomRemoval(room,'b').message,/seat will become available/);
 room.game={phase:'PLAYER_TURN'};room.series={id:'series'};
 const live=roomRemoval(room,'b');assert.match(live.message,/cancels the current match without a winner/);assert.match(live.message,/completed rounds stay/);
 room.game.phase='FINISHED';assert.match(roomRemoval(room,'b').message,/completed match result will be kept/);
 assert.doesNotMatch(roomRemoval(room,'b').message,/cancels the current match/);
});
