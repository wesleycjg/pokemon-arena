import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {MulliganChoices,opponentMulligan} from '../src/battle/mulligan.ts';
const require=createRequire(import.meta.url),{Match,C}=require('../../arena/engine.cjs'),{chooseDemoMove}=require('../../arena/demo-policy.cjs');
const prompt={id:1,type:'Show cards',message:'Your opponent has no Basic Pokémon in the hand. Do you want to draw a card?'};
test('bonus prompt is recognised only during setup, never ordinary reveals',()=>{
 assert.equal(opponentMulligan({phase:'SETUP',prompts:[prompt]}),prompt);
 for(const game of [{phase:'PLAYER_TURN',prompts:[prompt]},{phase:'SETUP',prompts:[{...prompt,type:'Alert'}]},{phase:'SETUP',prompts:[{...prompt,message:'Revealed cards'}]}])assert.equal(opponentMulligan(game),undefined);
});
test('remembered draw/decline choices handle separate reshuffles once and reset for a rematch',()=>{
 for(const answer of [true,null]){
  const choice=new MulliganChoices();assert.equal(choice.remembered,undefined);
  assert.equal(choice.begin(1),true);assert.equal(choice.begin(1),false,'rapid double tap is suppressed');
  choice.complete(1,true,answer,true);assert.equal(choice.remembered,answer);
  assert.equal(choice.begin(1),false,'same prompt reprojected on reconnect is not submitted again');
  assert.equal(choice.begin(2),true,'new failed hand has its own optional bonus');
  choice.complete(2,true,answer,true);assert.equal(choice.handled(2),true);
  assert.equal(new MulliganChoices().remembered,undefined,'no preference carries into next match');
 }
});
test('failed requests restore explicit choice and permit manual retry without automatic looping',()=>{
 const c=new MulliganChoices();c.begin(1);c.complete(1,true,true,true);
 c.begin(2);c.complete(2,false,true,true);assert.equal(c.remembered,undefined);assert.equal(c.handled(2),false);
 assert.equal(c.begin(2),true);c.complete(2,true,null,false);assert.equal(c.remembered,undefined);assert.equal(c.handled(2),true);
});
test('actual setup gives exactly one own-deck bonus per accepted mulligan and none when declined',()=>{
 let draws=0,declines=0,repeated=0;
 for(const answer of [true,null])for(let trial=1;trial<=100;trial++){
  let seed=trial,bonuses=0;const choices=new MulliganChoices();
  const match=new Match([{id:1,name:'Test A',deck:'ember'},{id:2,name:'Test B',deck:'tide'}],max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;});
  for(let step=0;match.state.phase===C.GamePhase.SETUP&&step<100;step++){
   const pending=match.state.prompts.find(p=>p.result===undefined);assert.ok(pending);
   const id=pending.playerId,view=match.view(id),bonus=opponentMulligan(view);
   if(!bonus){match.act(id,chooseDemoMove(view,id));continue;}
   const before=view.players.find(p=>p.id===id),hand=before.hand.map(c=>c.fullName),deck=before.deckCount;
   assert.equal(choices.begin(bonus.id),true);match.act(id,{type:'resolve',promptId:bonus.id,result:answer});choices.complete(bonus.id,true,answer,true);
   // The bonus is granted once both sides acknowledge the same failed hand.
   const alert=match.state.prompts.find(p=>p.result===undefined&&p.playerId!==id);
   if(alert)match.act(alert.playerId,{type:'resolve',promptId:alert.id,result:true});
   const after=match.view(id).players.find(p=>p.id===id),gain=answer===true?1:0;
   assert.equal(after.hand.length,hand.length+gain);assert.equal(after.deckCount,deck-gain);
   assert.deepEqual(after.hand.slice(0,hand.length).map(c=>c.fullName),hand);
   assert.equal(choices.begin(bonus.id),false);bonuses++;if(answer===true)draws++;else declines++;
  }
  assert.equal(match.state.phase,C.GamePhase.PLAYER_TURN);if(bonuses>1)repeated++;
 }
 assert.ok(draws>0&&declines>0&&repeated>0,'exercise repeated real mulligans and both choices');
});
