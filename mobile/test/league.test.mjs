import {test} from 'node:test';import assert from 'node:assert/strict';import {canStartSeries,seriesScore} from '../src/league.ts';
test('league entry preserves Quick Battle and excludes active games, solo opponents, gyms and loan cards',()=>{
 const room={game:null,players:[{},{}]};assert.ok(canStartSeries(room));for(const update of [{game:{}},{challenge:{}},{testDeck:{}},{series:{}},{players:[{}]},{players:[{},{isDemo:true}]}])assert.equal(canStartSeries({...room,...update}),false);assert.equal(canStartSeries(null),false);
});
test('series scoreboard uses both trainer names and completed wins',()=>assert.equal(seriesScore({players:[{name:'Wesley',wins:2},{name:'Taryn',wins:1}]}),'Wesley 2  –  Taryn 1'));
