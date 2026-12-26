import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {prizeChoices, prizeSelection} from '../src/battle/prizes.ts';
const require=createRequire(import.meta.url);
const {Match,C}=require('../../arena/engine.cjs');
const {chooseDemoMove}=require('../../arena/demo-policy.cjs');

const prompt=(count=6)=>({type:'Choose prize',min:1,max:1,options:Array.from({length:count},(_,value)=>({value,label:`Prize ${value+1}`}))});
test('face-down choices match the remaining prize count and never include card identities',()=>{
  for(let count=1;count<=6;count++){
    const p=prompt(count);p.options[0].card={name:'Secret card'};
    const choices=prizeChoices(p);assert.equal(choices.length,count);
    assert.equal(JSON.stringify(choices).includes('Secret'),false);
    assert.equal(JSON.stringify(choices).includes('"card"'),false);
    for(const choice of choices)assert.deepEqual(prizeSelection(p,[choice.value]),[choice.value]);
  }
});
test('selection preserves supplied prize indices and rejects duplicates, stale options and wrong counts',()=>{
  const p={...prompt(),options:[{value:1},{value:4},{value:5}]};
  assert.deepEqual(prizeChoices(p).map(choice=>choice.value),[1,4,5]);
  assert.deepEqual(prizeSelection(p,[4]),[4]);
  assert.equal(prizeSelection(p,[0]),null);assert.equal(prizeSelection(p,[]),null);
  assert.equal(prizeSelection(p,[1,4]),null);
  const two={...p,min:2,max:2};assert.deepEqual(prizeSelection(two,[5,1]),[5,1]);assert.equal(prizeSelection(two,[1,1]),null);
});
test('tapping a face-down option takes that remaining engine prize, including the final card',()=>{
  let seed=31;const match=new Match([{id:1,name:'A',deck:'ember'},{id:2,name:'B',deck:'tide'}],max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;},{classic:true});
  const counts=new Set();let steps=0;
  while(match.state.phase!==C.GamePhase.FINISHED&&steps++<1600){
    const pending=match.state.prompts.find(p=>p.result===undefined),id=pending?.playerId||match.state.players[match.state.activePlayer].id;
    const view=match.view(id),p=view.prompts[0];
    if(p?.type==='Choose prize'){
      const choices=prizeChoices(p),player=match.state.players.find(player=>player.id===id);
      assert.equal(choices.length,view.players.find(player=>player.id===id).prizes);
      assert.ok(p.options.every(option=>!option.card));counts.add(choices.length);
      const value=choices.at(-1).value,selected=player.prizes.filter(prize=>prize.cards.length)[value].cards[0],before=player.hand.cards.length;
      const result=prizeSelection(p,[value]);assert.ok(result);
      match.act(id,{type:'resolve',promptId:p.id,result});
      assert.ok(player.hand.cards.includes(selected));assert.ok(player.hand.cards.length>=before+1);
      assert.equal(player.getPrizeLeft(),choices.length-1);
    }else{const move=chooseDemoMove(view,id);assert.ok(move);match.act(id,move);}
  }
  assert.equal(match.state.phase,C.GamePhase.FINISHED);assert.ok(counts.has(6));assert.ok(counts.has(1));
});

test('modern ex knockout selects and reveals two actual prizes together',()=>{
 const {LIBRARY}=require('../../arena/engine.cjs'),get=name=>LIBRARY.find(c=>c.name===name);
 let seed=5;const m=new Match([{id:1,name:'W',deck:'ember'},{id:2,name:'T',deck:'tide'}],max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;});
 while(m.state.phase===C.GamePhase.SETUP){const q=m.state.prompts.find(p=>p.result===undefined);m.act(q.playerId,chooseDemoMove(m.view(q.playerId),q.playerId));}
 m.state.turn=5;const p=m.state.players[m.state.activePlayer],o=m.state.players.find(x=>x!==p);
 p.active.pokemons.cards=[get('Blastoise ex')];p.active.energies.cards=[get('Basic Water Energy'),get('Basic Water Energy')];p.hand.cards=[get('Basic Water Energy'),get('Basic Water Energy')];o.active.pokemons.cards=[get('Ninetales ex')];
 m.act(p.id,{type:'attack',name:'Twin Cannons'});let q=m.view(p.id).prompts[0];m.act(p.id,{type:'resolve',promptId:q.id,result:q.options.map(o=>o.value)});
 q=m.view(p.id).prompts.find(x=>x.type==='Choose prize');assert.equal(q.min,2);const chosen=prizeChoices(q).slice(-2).map(x=>x.value),expected=chosen.map(i=>p.prizes.filter(x=>x.cards.length)[i].cards[0]);
 m.act(p.id,{type:'resolve',promptId:q.id,result:prizeSelection(q,chosen)});for(const card of expected)assert.ok(p.hand.cards.includes(card));assert.equal(p.getPrizeLeft(),4);
});
