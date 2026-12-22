import {test} from 'node:test';
import assert from 'node:assert/strict';
import {availableSlots, emptySetup, fanLayout, hitTarget, setupResult} from '../src/battle/interaction.ts';

const basic={name:'Charmander',kind:'POKEMON',stage:'BASIC'};
const energy={name:'Fire Energy',kind:'ENERGY'};
const player={id:1,hand:[basic,basic,energy],active:{card:basic},bench:Array.from({length:5},()=>({card:null}))};
const opening={id:1,type:'Choose cards',message:'Choose Active and Benched Pokémon.',min:1,max:6,options:[{value:0,card:basic},{value:1,card:basic}]};
const setup={phase:'SETUP',prompts:[opening],waitingFor:[1,2]};

test('opening placements require an Active first and never select one physical card twice',()=>{
  const plan=emptySetup();
  assert.deepEqual(availableSlots(setup,player,0,plan),[0]);
  assert.deepEqual(availableSlots(setup,player,2,plan),[]);
  assert.equal(setupResult(plan,opening),null);
  plan[0]=0;
  assert.deepEqual(availableSlots(setup,player,0,plan),[]);
  assert.deepEqual(availableSlots(setup,player,1,plan),[1,2,3,4,5]);
  plan[2]=1;
  assert.deepEqual(setupResult(plan,opening),[0,1]);
  plan[3]=1;
  assert.equal(setupResult(plan,opening),null);
});
test('hand targets follow private legal-move data, turn ownership and pending prompts',()=>{
  const game={phase:'PLAYER_TURN',activePlayer:1,prompts:[],waitingFor:[],legalMoves:{plays:[{handIndex:2,slots:[0]}]}};
  assert.deepEqual(availableSlots(game,player,2,emptySetup()),[0]);
  assert.deepEqual(availableSlots(game,player,0,emptySetup()),[]);
  assert.deepEqual(availableSlots({...game,activePlayer:2},player,2,emptySetup()),[]);
  assert.deepEqual(availableSlots({...game,waitingFor:[1]},player,2,emptySetup()),[]);
  assert.deepEqual(availableSlots({...game,legalMoves:{plays:[]}},player,2,emptySetup()),[]);
});
test('drop hit testing cannot select spaces outside the available target rectangles',()=>{
  const targets=[{id:0,rect:{x:100,y:200,width:80,height:120}},{id:3,rect:{x:220,y:400,width:50,height:70}}];
  assert.equal(hitTarget({x:140,y:240},targets),0);
  assert.equal(hitTarget({x:230,y:450},targets),3);
  assert.equal(hitTarget({x:200,y:350},targets),null);
  assert.equal(hitTarget({x:140,y:240},[]),null);
});
test('fanned cards stay reachable on narrow screens and large hands scroll instead of collapsing',()=>{
  for(const count of [0,1,7,20,60]){
    const fan=fanLayout(count,320,94);
    assert.ok(fan.width>=320);
    fan.cards.forEach((card,i)=>{
      assert.ok(Number.isFinite(card.left)&&Number.isFinite(card.rotation));
      assert.ok(card.left>=0&&card.left+94<=fan.width);
      if(i)assert.ok(card.left-fan.cards[i-1].left>=34-0.001);
    });
  }
});
