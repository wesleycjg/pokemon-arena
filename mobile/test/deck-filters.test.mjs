import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deckEditCounts,deckEditMembership,filterDeckCards} from '../src/deckFilters.ts';
const card=(name,fullName,kind,types,dex,extra={})=>({name,fullName,kind,types,dex,...extra});
const catalog=[
 card('Charmander','Charmander MEW','POKEMON',['FIRE'],4),
 card('Charmander','Charmander MEW 168','POKEMON',['FIRE'],4,{rarity:'Illustration Rare'}),
 card('Squirtle','Squirtle MEW','POKEMON',['WATER'],7),
 card('Pikachu','Pikachu MEW','POKEMON',['LIGHTNING'],25),
 card('Weezing','Weezing MEW','POKEMON',['DARK'],110),
 card('Basic Fire Energy','Basic Fire Energy SVE','ENERGY',['FIRE'],null),
 card('Basic Water Energy','Basic Water Energy SVE','ENERGY',['WATER'],null),
 card('Bill’s Transfer','Bill’s Transfer MEW','TRAINER',[],null),
];
const inventory={'Charmander MEW':4,'Squirtle MEW':0,'Pikachu MEW':1,'Weezing MEW':2,'Basic Fire Energy SVE':8,'Bill’s Transfer MEW':1};
const options={inventory,kind:'POKEMON',type:'ALL',query:'',onlyDeck:false,counts:new Map()};
const names=o=>filterDeckCards(catalog,{...options,...o}).map(c=>c.fullName);
test('the deck library shows only owned exact prints, hiding missing and zero-count variants',()=>{
 assert.deepEqual(names({}),['Charmander MEW','Pikachu MEW','Weezing MEW']);
 assert.deepEqual(names({inventory:{}}),[]);
 assert.deepEqual(names({query:'Charmander'}),['Charmander MEW']);
 assert.deepEqual(names({inventory:{'Charmander MEW 168':1},query:'Charmander'}),['Charmander MEW 168']);
});
test('element and card-category filters combine for Pokémon, Energy and Trainers',()=>{
 assert.deepEqual(names({type:'FIRE'}),['Charmander MEW']);
 assert.deepEqual(names({type:'WATER'}),[]);
 assert.deepEqual(names({kind:'ENERGY',type:'FIRE'}),['Basic Fire Energy SVE']);
 assert.deepEqual(names({kind:'ENERGY',type:'WATER'}),[]);
 assert.deepEqual(names({kind:'TRAINER'}),['Bill’s Transfer MEW']);
});
test('search combines name, type and number and accepts familiar type aliases',()=>{
 assert.deepEqual(names({query:'  charm   FIRE  '}),['Charmander MEW']);
 assert.deepEqual(names({query:'25'}),['Pikachu MEW']);
 assert.deepEqual(names({query:'electric'}),['Pikachu MEW']);
 assert.deepEqual(names({query:'darkness'}),['Weezing MEW']);
 assert.deepEqual(names({type:'FIRE',query:'Pikachu'}),[]);
 assert.deepEqual(names({query:'rare'}),[],'An unowned rare print stays hidden even when searched by rarity');
});
test('deck view combines filters with ownership, and fully used copies stay visible for editing',()=>{
 const counts=new Map([['Charmander MEW',4],['Charmander MEW 168',1],['Basic Fire Energy SVE',8]]);
 assert.deepEqual(names({onlyDeck:true,counts}),['Charmander MEW','Basic Fire Energy SVE']);
 assert.deepEqual(names({counts,type:'FIRE'}),['Charmander MEW']);
 assert.deepEqual(names({onlyDeck:true,counts,query:'energy'}),['Basic Fire Energy SVE']);
});
test('quantity edits keep card membership stable, including zero copies, without retaining cards in the saved deck',()=>{
 const retained=['Charmander MEW','Pikachu MEW'],original=['Charmander MEW','Charmander MEW','Charmander MEW','Pikachu MEW'];
 const two=['Charmander MEW','Charmander MEW','Pikachu MEW'],zero=['Pikachu MEW'];
 const membership=deckEditMembership(original,retained);
 assert.equal(deckEditMembership(two,retained),membership,'3 → 2 does not replace list data');
 assert.equal(deckEditMembership(zero,retained),membership,'1 → 0 keeps the row available for undo');
 const visible=names({onlyDeck:true,counts:deckEditCounts(deckEditMembership(zero,retained))});
 assert.deepEqual(visible,['Charmander MEW','Pikachu MEW']);
 assert.deepEqual(zero,['Pikachu MEW'],'display retention never inserts a removed card into the draft');
 assert.deepEqual(names({onlyDeck:true,counts:deckEditCounts(deckEditMembership(zero))}),['Pikachu MEW'],'reopening uses only current deck cards');
 assert.deepEqual(names({onlyDeck:true,counts:deckEditCounts(membership),inventory:{'Pikachu MEW':1}}),['Pikachu MEW'],'retention never bypasses ownership');
 assert.deepEqual(names({onlyDeck:true,counts:deckEditCounts(membership),query:'electric'}),['Pikachu MEW'],'filters still apply');
 assert.deepEqual(original,['Charmander MEW','Charmander MEW','Charmander MEW','Pikachu MEW']);
});
