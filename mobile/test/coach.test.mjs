import {test} from 'node:test';import assert from 'node:assert/strict';import {coachTip} from '../src/battle/coach.ts';
const me={id:1,hand:[{kind:'ENERGY',name:'Water Energy'},{kind:'POKEMON',name:'Wartortle',evolvesFrom:'Squirtle'}]};
const base=()=>({phase:'PLAYER_TURN',activePlayer:1,waitingFor:[],prompts:[],players:[me,{id:2}],legalMoves:{plays:[],attacks:[],retreat:[],canPass:true}});
test('coach explains only server-listed legal choices and never reads opponent secrets',()=>{
 const g=base();Object.defineProperty(g.players[1],'hand',{get(){throw Error('hidden hand');}});Object.defineProperty(g,'deckOrder',{get(){throw Error('hidden deck');}});
 assert.match(coachTip(g,1),/No attack/);g.legalMoves.plays=[{handIndex:1,slots:[0]}];assert.match(coachTip(g,1),/Wartortle can evolve Squirtle/);g.legalMoves.plays=[{handIndex:0,slots:[0]}];assert.match(coachTip(g,1),/attach Water/);g.legalMoves.plays=[];g.legalMoves.attacks=['Splash'];assert.match(coachTip(g,1),/Splash is legal/);g.activePlayer=2;assert.match(coachTip(g,1),/opponent is playing/);
});
test('coach handles choices, match completion and older servers without inventing actions',()=>{
 const g=base();g.prompts=[{type:'Choose prize'}];assert.match(coachTip(g,1),/face-down/);g.prompts=[{type:'Choose cards',min:0,max:2}];assert.match(coachTip(g,1),/0–2/);g.prompts=[];g.legalMoves=undefined;assert.equal(coachTip(g,1),null);g.phase='FINISHED';assert.equal(coachTip(g,1),null);assert.equal(coachTip(base(),99),null);
});
