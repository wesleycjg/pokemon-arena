import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {BattleFeed,initialPresentation,consumePresentation,completePresentation,presentedBattle,enqueueCues} from '../src/battle/feedback.ts';
const require=createRequire(import.meta.url),{fixture,get}=require('../../arena/test/support/modern-audit.cjs');
const slot=name=>({card:{name,fullName:name,types:['WATER']},hp:50,damage:0,energy:[],conditions:[]});
const game=()=>({phase:'PLAYER_TURN',turn:5,activePlayer:2,logs:[{id:1,kind:'LOG_TURN',text:'Turn 5'}],players:[{id:1,name:'W',active:slot('Krabby'),bench:[slot('Goldeen')],discard:[]},{id:2,name:'T',active:slot('Goldeen'),bench:[],discard:[]}]});
const view=(state,g,connected=true,room='TEST')=>presentedBattle(state,g,1,room,connected);
const empty={card:null,hp:0,damage:0,energy:[],conditions:[]};

test('Goldeen flips all three authoritative results before Triple Strike, including all tails',()=>{
 for(const outcomes of [[true,false,true],[false,false,false]]){
  const f=fixture(get('Goldeen'),[...outcomes]),feed=new BattleFeed();feed.observe(f.m.view(1),1,'TEST',true);
  f.m.act(1,{type:'attack',name:'Triple Strike'});
  const cues=feed.observe(f.m.view(1),1,'TEST',true);
  assert.deepEqual(cues[0].flips.map(f=>f.result),outcomes.map(x=>x?'heads':'tails'));
  assert.equal(cues[1].kind,'attack');assert.equal(cues[1].damage,outcomes.filter(Boolean).length*10);
  assert.deepEqual(feed.observe(f.m.view(1),1,'TEST',true),[]);
  feed.observe(f.m.view(1),1,'TEST',false);assert.deepEqual(feed.observe(f.m.view(1),1,'TEST',true),[]);
 }
});
test('Salt Water shows the coin before its private Energy picker, and tails still gets an explanation',()=>{
 for(const heads of [true,false]){
  const f=fixture(get('Krabby'),[heads]),feed=new BattleFeed(),before=f.m.view(1);feed.observe(before,1,'TEST',true);
  let state=initialPresentation(before,1,'TEST',true);f.m.act(1,{type:'attack',name:'Salt Water'});
  const latest=f.m.view(1),cues=feed.observe(latest,1,'TEST',true);
  assert.equal(cues[0].kind,'coin');assert.equal(cues[0].flips[0].result,heads?'heads':'tails');
  assert.equal(view(state,latest).blocksChoices,true,'first snapshot blocks the prompt too');
  state=consumePresentation(state,latest,1,'TEST',true,cues);
  assert.equal(view(state,latest).blocksChoices,true);
  while(state.queue.length)state=completePresentation(state,state.queue[0].id);
  assert.equal(view(state,latest).blocksChoices,false);
  if(heads){assert.match(latest.prompts[0].message,/Salt Water/);f.resolve();assert.ok(feed.observe(f.m.view(1),1,'TEST',true).some(c=>c.kind==='attack'));}
  else assert.ok(cues.some(c=>c.kind==='rule'&&/Tails/.test(c.detail)));
 }
});
test('fresh trainer and checkup coin logs animate without requiring an attack or exposing private cards',()=>{
 const f=new BattleFeed(),before=game();f.observe(before,1,'TEST',true);
 for(const kind of ['LOG_PLAYER_FLIPS_HEADS','LOG_PLAYER_FLIPS_TAILS']){
  const next=structuredClone(before);next.logs.push({id:before.logs.at(-1).id+1,kind,text:'T flips a coin.'});
  const cues=f.observe(next,1,'TEST',true);assert.deepEqual(cues.map(c=>c.kind),['coin']);assert.equal(cues[0].pokemon,undefined);
  before.logs=next.logs;
 }
});
test('a KO stays on the board from the first server render through coins, attack and rules; elimination owns the final fade',()=>{
 const before=game(),after=structuredClone(before),feed=new BattleFeed();feed.observe(before,1,'TEST',true);
 let state=initialPresentation(before,1,'TEST',true);
 after.players[0].active=empty;after.phase='ATTACK';after.logs.push(
  {id:2,kind:'LOG_PLAYER_USES_ATTACK',text:'T attacks with Triple Strike.'},
  {id:3,kind:'LOG_PLAYER_FLIPS_HEADS',text:'T flips heads.'},
  {id:4,kind:'LOG_POKEMON_KO',text:'Krabby is KO.'});
 assert.equal(view(state,after).players[0].active.card.name,'Krabby');
 state=consumePresentation(state,after,1,'TEST',true,feed.observe(after,1,'TEST',true));
 for(const kind of ['coin','attack']){
  assert.equal(view(state,after).cue.kind,kind);assert.equal(view(state,after).players[0].active.card.name,'Krabby');
  state=completePresentation(state,state.queue[0].id);
 }
 assert.equal(view(state,after).cue.kind,'knockout');assert.equal(view(state,after).players[0].active.card,null,'overlay replaces held card for the fade');
 assert.equal(view(state,after).cue.target.name,'Krabby');assert.equal(view(state,after).blocksChoices,true);
 state=completePresentation(state,state.queue[0].id);assert.equal(view(state,after).players[0].active.card,null);assert.equal(view(state,after).blocksChoices,false);
});
test('multiple eliminations never resurrect completed cards and release the latest promotion after the sequence',()=>{
 const before=game(),after=structuredClone(before);after.players[0].active=empty;after.players[0].bench=[empty];
 const cues=[0,1].map(i=>({id:`ko:${i}`,kind:'knockout',incoming:true,targetSlot:i,target:(i?before.players[0].bench[0]:before.players[0].active).card}));
 let state=consumePresentation(initialPresentation(before,1,'TEST',true),after,1,'TEST',true,cues);
 state=completePresentation(state,'ko:0');assert.equal(view(state,after).players[0].active.card,null);assert.equal(view(state,after).players[0].bench[0].card,null);
 const promoted=structuredClone(after);promoted.players[0].active=slot('Squirtle');
 state=consumePresentation(state,promoted,1,'TEST',true,[]);assert.equal(view(state,promoted).players[0].active.card,null);
 state=completePresentation(state,'ko:1');assert.equal(view(state,promoted).players[0].active.card.name,'Squirtle');
 assert.equal(before.players[0].active.card.name,'Krabby','never mutate authoritative snapshots');
});
test('room changes, disconnects and new-game setup immediately discard held slots and late completion callbacks',()=>{
 const before=game(),after=structuredClone(before);after.players[0].active=empty;
 const cue={id:'ko:2',kind:'knockout',incoming:true,target:before.players[0].active.card};
 let state=consumePresentation(initialPresentation(before,1,'TEST',true),after,1,'TEST',true,[cue]);
 assert.equal(view(state,after,false).blocksChoices,false);assert.equal(view(state,after,false).players,after.players);
 assert.equal(view(state,after,true,'OTHER').players,after.players);
 const setup={...game(),phase:'SETUP',turn:0};assert.equal(view(state,setup).players,setup.players);
 state=consumePresentation(state,setup,1,'TEST',true,[]);assert.equal(completePresentation(state,'ko:2'),state);
});
test('a long effect backlog never drops authoritative coins or knockouts',()=>{
 const cues=Array.from({length:20},(_,i)=>({id:`ko:${i}`,kind:'knockout'}));
 assert.equal(enqueueCues(cues,[{id:'coins:21',kind:'coin'}]).length,21);
});
