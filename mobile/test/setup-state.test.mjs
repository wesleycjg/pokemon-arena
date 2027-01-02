import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {isNewMatch,openingHandStamp,validOpeningDraft,ownMulligan} from '../src/battle/setupState.ts';
const require=createRequire(import.meta.url);
const {Match,C}=require('../../arena/engine.cjs');
const {chooseDemoMove}=require('../../arena/demo-policy.cjs');
const room=(phase,turn=0)=>({code:'ABC234',game:{phase,turn,prompts:[]}});
const basic={name:'Charmander',fullName:'Charmander BS',stage:'BASIC'};
const energy={name:'Fire Energy',fullName:'Fire Energy BS'};
const player={hand:[basic,energy,basic],active:{card:null}};
const prompt={id:4,type:'Choose cards',message:'Choose Active and Benched Pokémon.',options:[{value:0},{value:2}]};
const draft={promptId:4,handStamp:openingHandStamp(player),slots:[0,2,null,null,null,null]};

test('replay remounts the board even when the opening prompt ID is reused',()=>{
 assert.equal(isNewMatch(room('FINISHED',14),room('SETUP')),true);
 assert.equal(isNewMatch(room('FINISHED'),room('SETUP')),true);
 assert.equal(isNewMatch({...room('SETUP'),game:null},room('SETUP')),true);
 assert.equal(isNewMatch(room('PLAYER_TURN',10),room('SETUP')),true);
 assert.equal(isNewMatch(room('SETUP'),room('SETUP')),false);
 assert.equal(isNewMatch(room('PLAYER_TURN',10),room('PLAYER_TURN',10)),false);
 assert.equal(isNewMatch(room('PLAYER_TURN',10),room('PLAYER_TURN',11)),false);
});
test('opening placements only survive the exact hand and allowed Basic card indices',()=>{
 const game={phase:'SETUP',prompts:[prompt]};
 assert.equal(validOpeningDraft(draft,game,player,prompt),true);
 assert.equal(validOpeningDraft(draft,game,{...player,hand:[energy,basic,basic]},prompt),false);
 assert.equal(validOpeningDraft(draft,game,player,{...prompt,id:7}),false);
 assert.equal(validOpeningDraft({...draft,slots:[1,null,null,null,null,null]},game,player,prompt),false);
 assert.equal(validOpeningDraft(draft,{phase:'SETUP',prompts:[]},player),true,'Keep confirmed preview while waiting for the opponent');
 assert.equal(validOpeningDraft(draft,{phase:'SETUP',prompts:[{type:'Alert'}]},player),false);
 assert.equal(validOpeningDraft(draft,{phase:'PLAYER_TURN',prompts:[]},player),false);
});
test('automatic reshuffle only acknowledges the owner’s informational mulligan alert',()=>{
 const own={id:1,type:'Alert',message:'You have no Basic Pokémon in the hand.'};
 assert.equal(ownMulligan({phase:'SETUP',prompts:[own]}),own);
 assert.equal(ownMulligan({phase:'PLAYER_TURN',prompts:[own]}),undefined);
 assert.equal(ownMulligan({phase:'SETUP',prompts:[{...own,type:'Confirm'}]}),undefined);
 assert.equal(ownMulligan({phase:'SETUP',prompts:[{...own,message:'Your opponent has no Basic Pokémon in the hand. Do you want to draw a card?'}]}),undefined);
});

test('real opening hands reshuffle until a Basic is available across repeated rematches',()=>{
 let mulligans=0,openings=0,previous=null;
 for(let trial=1;trial<=40;trial++){
  let seed=trial;
  const match=new Match([{id:1,name:'Wesley',deck:'ember'},{id:2,name:'Taryn',deck:'tide'}],max=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;
  });
  const next={code:'ABC234',game:match.view(1)};
  assert.equal(isNewMatch(previous,next),true);
  let steps=0;
  while(match.state.phase===C.GamePhase.SETUP&&steps++<100){
   const pending=match.state.prompts.find(p=>p.result===undefined);
   assert.ok(pending,'Setup must provide a resolvable choice');
   const id=pending.playerId,view=match.view(id),self=view.players.find(p=>p.id===id);
   const mulligan=ownMulligan(view);
   if(mulligan){
    assert.equal(self.hand.some(c=>c.kind==='POKEMON'&&c.stage==='BASIC'),false);
    match.act(id,{type:'resolve',promptId:mulligan.id,result:true});mulligans++;
   }else{
    const opening=view.prompts.find(p=>p.type==='Choose cards'&&p.message==='Choose Active and Benched Pokémon.');
    if(opening){
     assert.ok(opening.options.length>0);
     for(const option of opening.options)assert.equal(self.hand[option.value].stage,'BASIC');
     openings++;
    }
    match.act(id,chooseDemoMove(view,id));
   }
  }
  assert.equal(match.state.phase,C.GamePhase.PLAYER_TURN);
  for(const player of match.view(1).players)assert.equal(player.active.card.stage,'BASIC');
  match.concede(1);previous={code:'ABC234',game:match.view(1)};
 }
 assert.ok(mulligans>0,'Exercise actual empty-Basic opening hands');
 assert.equal(openings,80);
});
