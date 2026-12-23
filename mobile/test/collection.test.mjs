import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectionAfterOpening,packRevealItems,snapshotGate} from '../src/collectionModel.ts';
const starter={id:'starter-1',tier:'starter',cards:[...Array(4).fill('Charmander MEW'),...Array(56).fill('Basic Fire Energy SVE'),'Basic Fire Energy SVE','Charizard ex MEW'],openedAt:'2026-12-23T14:00:00Z'};
const empty={id:'wesley',inventory:{},totalCards:0,uniqueCards:0,packs:[{id:starter.id,tier:'starter'}],decks:[]};
test('an opening populates the collection from its receipt without depending on another fetch',()=>{
 const profile=collectionAfterOpening(empty,starter);
 assert.equal(profile.totalCards,62);assert.equal(profile.uniqueCards,3);assert.equal(profile.inventory['Basic Fire Energy SVE'],57);assert.equal(profile.packs.length,0);assert.deepEqual(profile.openedPacks,[starter]);
 assert.deepEqual(collectionAfterOpening(profile,starter),profile,'A retried or replayed receipt never adds a second copy');
});
test('a delayed poll from before opening cannot replace the awarded collection with an empty one',()=>{
 const gate=snapshotGate(),beforeOpening=gate.begin();gate.invalidate();assert.equal(gate.accepts(beforeOpening),false);
 const current=gate.begin();assert.equal(gate.accepts(current),true);const newer=gate.begin();assert.equal(gate.accepts(current),false);assert.equal(gate.accepts(newer),true);
});
test('starter reveal includes every awarded card, grouping deck duplicates but preserving the bonus pulls',()=>{
 const items=packRevealItems(starter);assert.deepEqual(items.map(i=>i.count),[4,56,1,1]);assert.deepEqual(items.map(i=>i.bonus),[false,false,true,true]);assert.equal(items.reduce((n,i)=>n+i.count,0),62);
 const names=items.flatMap(i=>Array(i.count).fill(i.name)).sort();assert.deepEqual(names,[...starter.cards].sort());
});
test('boosters reveal all eight cards individually, including duplicate pulls',()=>{
 const cards=Array(8).fill('Pikachu MEW'),items=packRevealItems({...starter,tier:'gold',cards});assert.equal(items.length,8);assert.ok(items.every(i=>i.count===1&&!i.bonus));
});
