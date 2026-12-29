import {test} from 'node:test';import assert from 'node:assert/strict';
import {parentGroups,compatiblePair,eggProgress,speciesPairs} from '../src/breeding.ts';
import {cardArtworkUri} from '../src/artworkCacheModel.ts';
const f={id:'female',card:'Squirtle MEW',ordinal:1,gender:'female',species:'Squirtle',dex:7,element:'WATER',rewardCard:'Squirtle MEW ARENA SHINY'},m={...f,id:'male',ordinal:2,gender:'male'};
test('Nursery groups duplicates without losing copy identity and offers same-species males only',()=>{const parents=[f,{...f,id:'female2',ordinal:3},m,{...m,id:'other',card:'Pikachu MEW',species:'Pikachu',dex:25}];assert.equal(parentGroups(parents,'female')[0].count,2);assert.equal(parentGroups(parents,'male',7).length,1);assert.equal(parentGroups(parents,'female',undefined,'squirtle')[0].parent.id,f.id);assert.equal(parentGroups(parents,'female',undefined,'25').length,0);assert.ok(compatiblePair(f,m));assert.equal(compatiblePair(f,f),false);assert.equal(compatiblePair(f,{...m,dex:25}),false);assert.equal(compatiblePair(undefined,m),false);});
test('hatching only appears ready from the server-confirmed state, not a local counter',()=>{const egg={target:10000,steps:9999,status:'incubating'};assert.equal(eggProgress(egg).remaining,1);assert.equal(eggProgress(egg).ready,false);assert.equal(eggProgress({...egg,steps:10000}).ready,false);assert.equal(eggProgress({...egg,steps:10000,status:'ready'}).ready,true);});
test('Arena Shiny editions reuse the original offline scan URL while retaining their own card identity',()=>{const shiny={fullName:'Squirtle MEW ARENA SHINY',artworkBase:'Squirtle MEW',artworkFormat:'png'};assert.equal(cardArtworkUri('https://arena.test',shiny),cardArtworkUri('https://arena.test',{fullName:'Squirtle MEW',artworkFormat:'png'}));assert.equal(shiny.fullName,'Squirtle MEW ARENA SHINY');});

test('pair availability combines prints, counts both genders and sorts ready species first',()=>{
 const evolved={...f,id:'stage-f',card:'Wartortle MEW',species:'Wartortle',dex:8};
 const p=speciesPairs([f,{...m,card:'Squirtle MEW 170'},evolved,{...m,id:'stage-m',card:'Wartortle MEW 171',species:'Wartortle',dex:8},{...m,id:'solo',species:'Bulbasaur',card:'Bulbasaur MEW',dex:1}]);
 assert.deepEqual(p.map(x=>[x.dex,x.female,x.male,x.ready]),[[7,1,1,true],[8,1,1,true],[1,0,1,false]]);
 assert.ok(compatiblePair(p[1].femaleParent,p[1].maleParent));assert.equal(p[2].femaleParent,undefined);
 assert.equal(speciesPairs([f,m], '170').length,0);assert.equal(speciesPairs([evolved], 'wartortle')[0].female,1);
 assert.equal(speciesPairs([f,m], '7')[0].male,1);assert.deepEqual(speciesPairs([]),[]);
 assert.equal(speciesPairs([f,{...m,card:'Squirtle MEW 170'}],'170')[0].female,1,'Searching a print retains both gender counts');
});
