const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Match, DECKS, C } = require('../engine.cjs');
const { Rooms } = require('../rooms.cjs');
const { randomUUID } = require('node:crypto');
const players = [{id:1,name:'Wesley',deck:'ember'},{id:2,name:'Taryn',deck:'tide'}];
function rng(seed) { return max => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed % max; }; }
function choose(match) {
  for (let n=0;n<100;n++) {
    const raw=match.state.prompts.find(p=>p.result===undefined);
    if(!raw)return;
    const p=match.view(raw.playerId).prompts[0];
    let result=true;
    if(['Choose cards','Choose energy','Choose prize','Choose pokemon'].includes(p.type)) {
      const count=p.type==='Choose cards'&&match.state.phase===C.GamePhase.SETUP?Math.min(3,p.options.length):p.min;
      result=p.options.slice(0,count).map(o=>o.value);
    } else if(p.type==='Select')result=0;
    match.act(raw.playerId,{type:'resolve',promptId:p.id,result});
  }
  throw new Error('Prompts did not settle.');
}
function readyMatch(seed=1) {const match=new Match(players,rng(seed),{classic:true});choose(match);return match;}

test('starter decks are valid 60-card decks and each instance has isolated state',()=>{
  for(const deck of DECKS){assert.equal(deck.cards.length,60);assert.ok(new C.DeckAnalyser(deck.cards).isValid());}
  const a=readyMatch(),b=readyMatch();
  a.state.players[0].active.damage=20;
  assert.equal(b.state.players[0].active.damage,0);
});
test('TV and opponent projections never include hidden hand, deck order, prizes or prompts',()=>{
  const match=new Match(players,rng(5),{classic:true});
  const own=match.view(1),tv=JSON.parse(JSON.stringify(match.view()));
  assert.ok(own.players[0].hand.length>=7);assert.equal(own.players[1].hand,undefined);
  for(const player of tv.players){assert.equal(player.hand,undefined);assert.equal(player.deck,undefined);assert.equal(typeof player.prizes,'number');}
  assert.deepEqual(tv.prompts,[]);assert.equal(tv.cardNames,undefined);
  assert.equal(own.prompts.length,1);
  assert.throws(()=>match.act(2,{type:'resolve',promptId:own.prompts[0].id,result:[0]}),/not yours/);
});
test('setup rejects duplicate choices without mutating the game',()=>{
  const match=new Match(players,rng(5),{classic:true});
  const p=match.view(1).prompts[0],before=JSON.stringify(match.view(1));
  assert.throws(()=>match.act(1,{type:'resolve',promptId:p.id,result:[p.options[0].value,p.options[0].value]}),/only once/);
  assert.equal(JSON.stringify(match.view(1)),before);
});
test('out-of-turn moves and double energy attachments are rejected',()=>{
  const match=readyMatch(8),id=match.state.players[match.state.activePlayer].id,player=match.state.players.find(p=>p.id===id);
  assert.throws(()=>match.act(id===1?2:1,{type:'pass'}),/your turn/);
  // Bring two basic energy cards to hand for this rule fixture.
  while(player.hand.cards.filter(c=>c.superType===C.SuperType.ENERGY).length<2){const card=player.deck.cards.find(c=>c.superType===C.SuperType.ENERGY);player.deck.moveCardTo(card,player.hand);}
  let index=player.hand.cards.findIndex(c=>c.superType===C.SuperType.ENERGY);
  match.act(id,{type:'play',handIndex:index,slot:0});
  const before=JSON.stringify(match.view(id));
  index=match.state.players.find(p=>p.id===id).hand.cards.findIndex(c=>c.superType===C.SuperType.ENERGY);
  assert.throws(()=>match.act(id,{type:'play',handIndex:index,slot:0}),error=>error.message==='ENERGY_ALREADY_ATTACHED');
  assert.equal(JSON.stringify(match.view(id)),before);
});
test('playable-card hints use isolated engine probes and remain private',()=>{
  const match=readyMatch(8),id=match.state.players[match.state.activePlayer].id;
  const player=match.state.players.find(p=>p.id===id);
  const card=name=>C.CardManager.getInstance().getCardByName(`${name} BS`);
  player.active.pokemons.cards=[card('Charmander')];
  player.active.pokemonPlayedTurn=match.state.turn;
  player.active.energies.cards=[];
  player.bench.forEach(slot=>{slot.pokemons.cards=[];slot.energies.cards=[];});
  player.hand.cards=[card('Fire Energy'),card('Fire Energy'),card('Ponyta'),card('Charmeleon'),card('Switch'),card('Bill')];
  const before=JSON.stringify(match.state);
  const hints=match.view(id).legalMoves;
  assert.equal(JSON.stringify(match.state),before,'probing must not draw, discard, log or mutate cards');
  assert.deepEqual(hints.plays.find(p=>p.handIndex===0).slots,[0]);
  assert.deepEqual(hints.plays.find(p=>p.handIndex===2).slots,[1,2,3,4,5]);
  assert.ok(!hints.plays.some(p=>p.handIndex===3),'cannot evolve a Pokémon played this turn');
  assert.ok(!hints.plays.some(p=>p.handIndex===4),'Switch needs a benched Pokémon');
  assert.ok(hints.plays.some(p=>p.handIndex===5),'Bill is playable when the deck has cards');
  assert.deepEqual(match.view(id===1?2:1).legalMoves.plays,[]);
  assert.equal(match.view().legalMoves,undefined,'TV must not receive hand indices');
  match.act(id,{type:'play',handIndex:0,slot:0});
  const afterEnergy=match.view(id).legalMoves;
  assert.ok(!afterEnergy.plays.some(p=>p.handIndex===0),'remaining Energy is no longer highlighted');
  assert.ok(afterEnergy.attacks.includes('Scratch'));
  match.act(id,{type:'play',handIndex:1,slot:1});
  assert.ok(match.view(id).legalMoves.plays.some(p=>p.handIndex===2),'Switch becomes playable with a Bench');
});
test('supported evolutions target matching Active and Benched Pokémon after their first turn in play',()=>{
  for(const [basic,evolution] of [['Charmander','Charmeleon'],['Squirtle','Wartortle'],['Seel','Dewgong']]){
    for(const target of [0,2]){
      const match=readyMatch(8),player=match.state.players[match.state.activePlayer];
      const card=name=>C.CardManager.getInstance().getCardByName(`${name} BS`);
      match.state.turn=5;
      const slots=[player.active,...player.bench];
      slots.forEach((slot,i)=>{slot.pokemons.cards=i===0?[card('Magmar')]:[];});
      slots[target].pokemons.cards=[card(basic)];slots[target].pokemonPlayedTurn=5;
      player.hand.cards=[card(evolution)];
      assert.deepEqual(match.view(player.id).legalMoves.plays,[],'same-turn evolution is blocked');
      slots[target].pokemonPlayedTurn=3;
      assert.deepEqual(match.view(player.id).legalMoves.plays,[{handIndex:0,slots:[target]}]);
      match.act(player.id,{type:'play',handIndex:0,slot:target});
      const projected=match.view(player.id).players.find(p=>p.id===player.id);
      assert.equal([projected.active,...projected.bench][target].card.name,evolution);
    }
  }
});
test('room credentials, retries and revision checks protect each player seat',()=>{
  const rooms=new Rooms(),room=rooms.create();
  const key=randomUUID(),a=rooms.join(room,'Wesley','ember',key),b=rooms.join(room,'Taryn','tide',randomUUID());
  assert.equal(rooms.join(room,'Wesley','ember',key),a);
  assert.throws(()=>rooms.join(room,'Third','ember',randomUUID()),/Both seats/);
  assert.throws(()=>rooms.identify(room,randomUUID()),/expired/);
  const host=rooms.identify(room,room.hostToken),pa=rooms.identify(room,a.token),pb=rooms.identify(room,b.token);
  rooms.ready(room,pa);rooms.ready(room,pb);
  assert.throws(()=>rooms.move(room,host,{requestId:randomUUID(),revision:room.revision,type:'pass'}));
  assert.throws(()=>rooms.move(room,pa,{requestId:randomUUID(),revision:-1,type:'pass'}),/board changed/);
  const before=JSON.stringify(rooms.view(room,pa));
  const prompt=room.match.view(1).prompts[0];
  const result=prompt.type==='Choose cards'?[prompt.options[0].value]:true;
  const action={type:'resolve',promptId:prompt.id,result,requestId:randomUUID(),revision:room.revision};
  rooms.move(room,pa,action);const revision=room.revision;rooms.move(room,pa,action);
  assert.equal(room.revision,revision);assert.notEqual(JSON.stringify(rooms.view(room,pa)),before);
  const publicView=JSON.stringify(rooms.view(room,host));
  assert.ok(!publicView.includes(a.token));assert.ok(!publicView.includes(a.joinKey));
});
test('complete matches run through setup, attacks, knockouts, prizes and victory',()=>{
  let sawAttack=false,sawKO=false,sawPrize=false;
  for(const seed of [11,23,35,47]){
    const match=readyMatch(seed);
    for(let step=0;step<400&&match.state.phase!==C.GamePhase.FINISHED;step++){
      choose(match);
      if(match.state.phase===C.GamePhase.FINISHED)break;
      let player=match.state.players[match.state.activePlayer],id=player.id;
      const tryAct=input=>{try{match.act(id,input);return true;}catch{return false;}};
      for(let i=0;i<player.hand.cards.length;i++){
        const c=player.hand.cards[i];
        if(c.superType===C.SuperType.POKEMON){
          const slot=c.stage===C.Stage.BASIC?player.bench.findIndex(b=>!b.getPokemonCard())+1:
            [player.active,...player.bench].findIndex(s=>s.getPokemonCard()?.name===c.evolvesFrom);
          if(slot>=0&&!(c.stage===C.Stage.BASIC&&slot===0)&&tryAct({type:'play',handIndex:i,slot})){i--;}
        }
        player=match.state.players.find(p=>p.id===id);
      }
      let energy=player.hand.cards.findIndex(c=>c.superType===C.SuperType.ENERGY);
      if(energy>=0)tryAct({type:'play',handIndex:energy,slot:0});
      player=match.state.players.find(p=>p.id===id);
      let attacked=false;
      for(const attack of [...player.active.getPokemonCard().attacks].reverse()){
        if(tryAct({type:'attack',name:attack.name})){attacked=true;sawAttack=true;break;}
      }
      if(!attacked)tryAct({type:'pass'});
      if(match.state.prompts.some(p=>p instanceof C.ChoosePrizePrompt&&p.result===undefined))sawPrize=true;
      choose(match);
      sawKO ||= match.state.logs.some(l=>l.message===C.GameLog.LOG_POKEMON_KO);
    }
    assert.equal(match.state.phase,C.GamePhase.FINISHED,`seed ${seed} must finish`);
    assert.ok(match.view().winner);
  }
  assert.ok(sawAttack&&sawKO&&sawPrize);
});

test('phone replays need both votes, keep seats and cannot interrupt an unfinished match',()=>{
  const rooms=new Rooms(),room=rooms.create();
  const a=rooms.join(room,'Wesley','ember',randomUUID()),b=rooms.join(room,'Taryn','tide',randomUUID());
  const pa=rooms.identify(room,a.token),pb=rooms.identify(room,b.token),host=rooms.identify(room,room.hostToken);
  rooms.ready(room,pa);rooms.ready(room,pb);
  assert.throws(()=>rooms.rematch(room,pa),/Finish this match/);
  room.match.state.phase=C.GamePhase.FINISHED;
  const previous=room.match;
  rooms.rematch(room,pa);const revision=room.revision;
  assert.equal(room.match,previous);assert.deepEqual(rooms.view(room,pb).replayPlayerIds,[1]);
  rooms.rematch(room,pa);assert.equal(room.revision,revision,'a retry is idempotent');
  rooms.rematch(room,pb);
  assert.notEqual(room.match,previous);assert.equal(room.match.view().phase,'SETUP');
  assert.deepEqual(room.replayPlayerIds,[]);assert.equal(rooms.identify(room,a.token).playerId,1);
  assert.equal(rooms.identify(room,b.token).playerId,2);
  assert.ok(rooms.view(room,pa).game.players[0].hand.length>=7);
  assert.equal(rooms.view(room,pa).game.players[1].hand,undefined);
  assert.throws(()=>rooms.rematch(room,pa),/Finish this match/);
  room.match.state.phase=C.GamePhase.FINISHED;rooms.rematch(room,host);
  assert.equal(room.match,null);assert.ok(room.players.every(player=>!player.ready));
});
