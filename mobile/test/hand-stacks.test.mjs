import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handStacks} from '../src/battle/handStacks.ts';
import {arrivalCues,pendingHandIndices} from '../src/battle/acquisitions.ts';

const card=(name,set='BS')=>({name,fullName:`${name} ${set}`});
const items=hand=>hand.map((card,index)=>({card,index,playable:true,draggable:true}));

test('five identical Energy cards form one stack with all five physical indices',()=>{
 const hand=[card('Charmander'),...Array.from({length:5},()=>card('Fire Energy')),card('Bill')];
 const stacks=handStacks(items(hand));
 assert.deepEqual(stacks.map(s=>[s.card.name,s.count]),[['Charmander',1],['Fire Energy',5],['Bill',1]]);
 assert.deepEqual(stacks[1].indices,[1,2,3,4,5]);assert.equal(stacks[1].index,1);
 assert.equal(hand.length,7);
});
test('a stack uses a legal copy and never merges different prints or shifts real indices',()=>{
 const hand=[{card:card('Pikachu'),index:2,playable:false,draggable:true},{card:card('Pikachu'),index:6,playable:true,draggable:true},{card:card('Pikachu','JU'),index:9,playable:true,draggable:true}];
 const stacks=handStacks(hand);assert.equal(stacks.length,2);assert.equal(stacks[0].index,6);assert.deepEqual(stacks[0].indices,[2,6]);
});
test('lifting one copy leaves the remaining stack and a cancelled drag restores its count',()=>{
 const hand=items(Array.from({length:5},()=>card('Fire Energy')));
 assert.equal(handStacks(hand,[0])[0].count,4);assert.equal(handStacks(hand,[0])[0].index,1);
 assert.equal(handStacks(hand)[0].count,5);
 assert.equal(handStacks(hand.slice(1).map((c,index)=>({...c,index})))[0].count,4);
});
test('all Bill arrivals are hidden before the first animation, then revealed one at a time',()=>{
 const before={phase:'PLAYER_TURN',turn:3,activePlayer:1,logs:[],players:[{id:1,name:'Wesley',hand:[card('Bill'),card('Fire Energy')],deckCount:40,prizes:6}]};
 const after={...before,logs:[{id:1,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Bill.'}],players:[{...before.players[0],hand:[card('Fire Energy'),card('Charmander'),card('Fire Energy')],deckCount:38}]};
 const pending=arrivalCues(before,after,1,'ABC234'),hand=items(after.players[0].hand);
 const hidden=pendingHandIndices(pending,after.players[0].hand);
 assert.deepEqual(hidden,[1,2]);
 assert.deepEqual(handStacks(hand,hidden).map(s=>s.count),[1,0]);
 assert.deepEqual(handStacks(hand,pendingHandIndices(pending.slice(1),after.players[0].hand)).map(s=>s.count),[1,1]);
 assert.deepEqual(handStacks(hand,[]).map(s=>s.count),[2,1]);
 assert.equal(handStacks(hand,hidden)[0].indices.includes(pending[1].index),true,'Incoming duplicate focuses its existing stack');
});
test('Oak hides the entire new hand even when every card matches the old hand',()=>{
 const old=Array.from({length:7},()=>card('Fire Energy'));
 const before={phase:'PLAYER_TURN',turn:3,activePlayer:1,logs:[],players:[{id:1,name:'Wesley',hand:old,deckCount:40,prizes:6}]};
 const after={...before,logs:[{id:1,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Professor Oak.'}],players:[{...before.players[0],hand:[...old],deckCount:33}]};
 const queue=arrivalCues(before,after,1,'ABC234');
 assert.equal(queue.length,7);assert.equal(handStacks(items(old),pendingHandIndices(queue,old))[0].count,0);
 assert.equal(handStacks(items(old),pendingHandIndices(queue.slice(3),old))[0].count,3);
});
