import {test} from 'node:test';
import assert from 'node:assert/strict';
import {availableSlots, emptySetup, endTurnNotice, fanLayout, focusedFanIndex, hitTarget, playBlockedReason, playmatLayout, setupResult, smartDropTarget} from '../src/battle/interaction.ts';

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
test('every hand card can be centred and fully exposed, including the first and last',()=>{
  for(const width of [320,390,428]){
    for(const count of [0,1,7,20,60]){
      const cardWidth=Math.min(146,width*0.4),fan=fanLayout(count,width,cardWidth);
      assert.ok(fan.width>=width);
      assert.equal(fan.width-width,fan.maxOffset);
      fan.cards.forEach((card,i)=>{
        assert.equal(card.offset,i*fan.step);
        assert.ok(card.offset>=0&&card.offset<=fan.maxOffset);
        const centre=card.left-card.offset+cardWidth/2;
        assert.ok(Math.abs(centre-width/2)<0.001);
        // The raised, frontmost card fits without clipping at its largest scale.
        assert.ok(centre-cardWidth*1.06/2>=0);
        assert.ok(centre+cardWidth*1.06/2<=width);
        if(i)assert.ok(card.left-fan.cards[i-1].left>=34-0.001);
      });
    }
  }
});
test('scroll focus follows the nearest card and stays valid when the hand shrinks or empties',()=>{
  const step=fanLayout(7,390,146).step;
  assert.equal(focusedFanIndex(0,step,7),0);
  assert.equal(focusedFanIndex(step*2.4,step,7),2);
  assert.equal(focusedFanIndex(step*2.6,step,7),3);
  assert.equal(focusedFanIndex(-100,step,7),0);
  assert.equal(focusedFanIndex(step*20,step,7),6);
  assert.equal(focusedFanIndex(step*6,step,3),2);
  assert.equal(focusedFanIndex(step*6,step,0),0);
});
test('a deliberate forward lift automatically selects the only legal evolution target',()=>{
  const board={x:0,y:80,width:390,height:300},start={x:195,y:580};
  const targets=[{id:3,rect:{x:250,y:270,width:50,height:90}}];
  assert.equal(smartDropTarget({x:190,y:520},start,board,targets),3);
  assert.equal(smartDropTarget({x:190,y:565},start,board,targets),null,'small lifts return to hand');
  assert.equal(smartDropTarget({x:190,y:600},start,board,targets),null,'returning to hand never commits');
  assert.equal(smartDropTarget({x:600,y:200},start,board,targets),null,'off-screen drags are not plays');
  assert.equal(smartDropTarget({x:190,y:200},start,board,[]),null,'illegal evolutions are never inferred');
});
test('multiple legal targets highlight the nearest Pokémon without guessing between equal options',()=>{
  const board={x:0,y:80,width:390,height:300},start={x:195,y:580};
  const targets=[{id:1,rect:{x:80,y:270,width:50,height:90}},{id:2,rect:{x:220,y:270,width:50,height:90}}];
  assert.equal(smartDropTarget({x:145,y:390},start,board,targets),1,'outside the exact card is still close enough');
  assert.equal(smartDropTarget({x:250,y:390},start,board,targets),2);
  assert.equal(smartDropTarget({x:175,y:390},start,board,targets),null);
  assert.equal(smartDropTarget({x:145,y:500},start,board,targets),null,'hovering in the hand is not a target choice');
});
test('blocked evolution gives a timing or missing-base explanation while legal evolution stays draggable',()=>{
  const evolution={kind:'POKEMON',stage:'STAGE_1',name:'Charmeleon',evolvesFrom:'Charmander'};
  const me={...player,hand:[evolution]};
  const game={phase:'PLAYER_TURN',activePlayer:1,prompts:[],waitingFor:[],legalMoves:{plays:[]}};
  assert.match(playBlockedReason(game,me,0,emptySetup()),/first turn.*entered play/);
  assert.match(playBlockedReason(game,{...me,active:{card:null}},0,emptySetup()),/Put Charmander in play first/);
  const legal={...game,legalMoves:{plays:[{handIndex:0,slots:[0]}]}};
  assert.deepEqual(availableSlots(legal,me,0,emptySetup()),[0]);
  assert.equal(playBlockedReason(legal,me,0,emptySetup()),'');
});
test('end turn only warns about actions the server actually allows',()=>{
  const game={legalMoves:{plays:[],attacks:[],retreat:[],canPass:true}};
  assert.equal(endTurnNotice(game),null);
  assert.match(endTurnNotice({...game,legalMoves:{...game.legalMoves,attacks:['Scratch']}}),/Scratch/);
  const cardOnly=endTurnNotice({...game,legalMoves:{...game.legalMoves,plays:[{handIndex:0,slots:[1]}]}});
  assert.match(cardOnly,/card/);assert.doesNotMatch(cardOnly,/attack|fight/);
  assert.match(endTurnNotice({...game,legalMoves:{...game.legalMoves,retreat:[1]}}),/retreat/);
});
test('Energy badge rows remain above the Bench and inside the playmat on compact layouts',()=>{
  for(const height of [180,200,240,300,420]){
    const layout=playmatLayout(height);
    assert.ok(layout.activeTop+layout.activeHeight+layout.footer<=layout.benchTop-18);
    assert.ok(layout.benchTop+layout.benchHeight+layout.footer<=height-layout.benchBottom+0.001);
  }
});
