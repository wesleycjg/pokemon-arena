import {test} from 'node:test';import assert from 'node:assert/strict';import {canStartSeries,seriesScore,householdRivalry} from '../src/league.ts';
test('league entry preserves Quick Battle and excludes active games, solo opponents, gyms and loan cards',()=>{
 const room={game:null,players:[{},{}]};assert.ok(canStartSeries(room));for(const update of [{game:{}},{challenge:{}},{testDeck:{}},{series:{}},{players:[{}]},{players:[{},{isDemo:true}]}])assert.equal(canStartSeries({...room,...update}),false);assert.equal(canStartSeries(null),false);
});
test('series scoreboard uses both trainer names and completed wins',()=>assert.equal(seriesScore({players:[{name:'Wesley',wins:2},{name:'Taryn',wins:1}]}),'Wesley 2  –  Taryn 1'));
const progress=opponents=>({version:1,seriesWins:4,opponents,decks:[],pending:[]});
test('household home standings use only the paired rival and do not alter the snapshot',()=>{
 const profile={id:'wesley',name:'Wes',league:progress([{id:'taryn',name:'Taryn',wins:3,losses:1,draws:2},{id:'test-ash',name:'Test Ash',wins:20,losses:0,draws:0}])},before=structuredClone(profile);
 const result=householdRivalry(profile);
 assert.deepEqual(result.players,[{id:'wesley',name:'Wes',wins:3},{id:'taryn',name:'Taryn',wins:1}]);
 assert.equal(result.games,6);assert.equal(result.draws,2);assert.equal(result.leaderId,'wesley');assert.equal(result.headline,'Wes leads by 2');
 assert.deepEqual(profile,before);
});
test('both phones show the same Wesley-left Taryn-right score with wins correctly reversed',()=>{
 const wes={id:'wesley',name:'Wes',league:progress([{id:'taryn',name:'Taz',wins:1,losses:4,draws:1}])};
 const taryn={id:'taryn',name:'Taz',league:progress([{id:'wesley',name:'Wes',wins:4,losses:1,draws:1}])};
 assert.deepEqual(householdRivalry(wes),householdRivalry(taryn));
 assert.equal(householdRivalry(taryn).headline,'Taz leads by 3');
});
test('a tied rivalry including draws never assigns a leader',()=>{
 for(const [wins,draws] of [[2,0],[0,3]]){
  const result=householdRivalry({id:'wesley',name:'Wes',league:progress([{id:'taryn',name:'Taryn',wins,losses:wins,draws}])});
  assert.equal(result.leaderId,null);assert.equal(result.headline,'All square');assert.equal(result.games,wins*2+draws);
 }
});
test('a synced empty record is a fresh rivalry, with names from family profile IDs',()=>{
 const result=householdRivalry({id:'taryn',name:'Taz',family:{members:[{id:'wesley',name:'Wes'},{id:'unrelated',name:'Taryn'}]},league:progress([])});
 assert.deepEqual(result.players,[{id:'wesley',name:'Wes',wins:0},{id:'taryn',name:'Taz',wins:0}]);
 assert.equal(result.games,0);assert.equal(result.headline,'Your first battle awaits');assert.equal(result.leaderId,null);
});
test('missing league data is not presented as zero wins and other profiles do not inherit household records',()=>{
 const result=householdRivalry({id:'wesley',name:'Wes'});
 assert.ok(result.players.every(p=>p.wins===null));assert.equal(result.games,null);assert.equal(result.draws,null);assert.equal(result.leaderId,null);
 assert.equal(result.headline,'Standings not synced yet');
 assert.equal(householdRivalry({id:'test-ash',name:'Wesley',league:progress([{id:'taryn',name:'Taryn',wins:8,losses:0,draws:0}])}),null);
});
