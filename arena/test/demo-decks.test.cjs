const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {DEMO_DECKS,nextDemoDeck}=require('../demo-decks.cjs');
const {Match,C,LIBRARY,validateDeck,catalog}=require('../engine.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs');
const {Rooms}=require('../rooms.cjs');
const {CollectionStore}=require('../collection.cjs');
function rng(seed){return max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};}

test('all ten demo decks are legal, include evolution parents and can pay their printed attack types',()=>{
 assert.equal(DEMO_DECKS.length,10);assert.equal(new Set(DEMO_DECKS.map(d=>d.id)).size,10);
 for(const deck of DEMO_DECKS){
  assert.equal(validateDeck(deck.cards).length,60,deck.name);
  const cards=deck.cards.map(name=>LIBRARY.find(c=>c.fullName===name)),names=new Set(cards.map(c=>c.name));
  const energyTypes=new Set(cards.filter(c=>c instanceof C.EnergyCard).flatMap(c=>c.provides));
  assert.ok(cards.filter(c=>c instanceof C.PokemonCard&&c.stage===C.Stage.BASIC).length>=8,deck.name);
  for(const card of cards.filter(c=>c instanceof C.PokemonCard)){
   if(card.evolvesFrom)assert.ok(names.has(card.evolvesFrom),`${deck.name}: missing ${card.evolvesFrom}`);
   for(const attack of card.attacks)assert.ok(attack.cost.every(t=>t===C.CardType.COLORLESS||energyTypes.has(t)),`${deck.name}: ${card.name} / ${attack.name}`);
  }
 }
});

test('demo rotation visits every deck before repeating and avoids repeats across shuffled cycles',()=>{
 const orders=[];
 for(const seed of [1,20,99]){
  const rotation={},random=rng(seed),chosen=Array.from({length:40},()=>nextDemoDeck(rotation,random).id);orders.push(chosen);
  for(let i=0;i<chosen.length;i+=10)assert.equal(new Set(chosen.slice(i,i+10)).size,10);
  for(let i=1;i<chosen.length;i++)assert.notEqual(chosen[i],chosen[i-1]);
 }
 assert.notDeepEqual(orders[0],orders[1]);
});

test('demo games and phone replays rotate only the practice deck and preserve ownership and privacy',t=>{
 const collections=new CollectionStore();t.after(()=>collections.close());
 const rooms=new Rooms({collections,demoRandom:rng(7)}),room=rooms.create();
 const human=rooms.join(room,'Wesley','ember',randomUUID()),identity=rooms.identify(room,human.token);
 const paired=collections.claim('wesley',collections.initialPairing.wesley);rooms.linkProfile(room,identity,paired.token);
 collections.open('wesley',collections.summary('wesley').packs[0].id);
 const inventory=collections.inventory('wesley'),humanDeck=human.deck;
 rooms.demo(room,identity,{enabled:true,deck:'ember'});
 const demo=room.players.find(p=>p.isDemo),bot=rooms.identify(room,demo.token),first=demo.demoDeckId;
 rooms.demo(room,identity,{enabled:true,deck:'tide'});assert.equal(demo.demoDeckId,first,'retry must not reroll');
 rooms.ready(room,bot);rooms.ready(room,bot);assert.equal(demo.demoDeckId,first);
 rooms.ready(room,identity);assert.equal(demo.demoDeckId,first,'lobby preview matches actual first deck');
 const chosen=[first];
 for(let i=0;i<12;i++){
  const previous=room.match,deckId=demo.demoDeckId;
  rooms.ready(room,identity);assert.equal(demo.demoDeckId,deckId,'ready retry during play is harmless');
  rooms.concede(room,identity);rooms.rematch(room,identity);rooms.rematch(room,identity);
  assert.equal(demo.demoDeckId,deckId,'one vote and retries do not rotate');
  rooms.rematch(room,bot);assert.notEqual(room.match,previous);chosen.push(demo.demoDeckId);
  const mine=rooms.view(room,identity),tv=rooms.view(room,rooms.identify(room,room.hostToken));
  assert.equal(mine.players.find(p=>p.isDemo).deckName,demo.customDeck.name);
  assert.equal(mine.customDeck,null);assert.equal(tv.customDeck,undefined);
  assert.equal(mine.game.players.find(p=>p.id===demo.id).hand,undefined);
  assert.ok(tv.game.players.every(p=>p.hand===undefined));
  assert.equal(human.deck,humanDeck);assert.deepEqual(collections.inventory('wesley'),inventory);
 }
 assert.equal(new Set(chosen.slice(0,10)).size,10);
 for(let i=1;i<chosen.length;i++)assert.notEqual(chosen[i],chosen[i-1]);
 const last=demo.demoDeckId;rooms.concede(room,identity);rooms.lobby(room,identity);
 rooms.ready(room,bot);rooms.ready(room,identity);assert.notEqual(demo.demoDeckId,last,'returning through lobby also rotates');
 assert.throws(()=>rooms.configure(room,identity,{deck:'tide'}),/lobby/);
 rooms.concede(room,identity);rooms.lobby(room,identity);assert.throws(()=>rooms.configure(room,identity,{customDeck:demo.customDeck}),/own/);
});

test('mixed-type demo energy attaches a missing Lightning instead of surplus Water to Dratini',()=>{
 const cards=catalog().cards,card=name=>cards.find(c=>c.name===name);
 const water=card('Basic Water Energy'),lightning=card('Basic Lightning Energy');
 const me={id:1,hand:[water,lightning],active:{card:card('Dratini'),energy:[water,water],conditions:[]},bench:[],deckCount:40};
 const game={phase:'PLAYER_TURN',activePlayer:1,players:[me],prompts:[],waitingFor:[],legalMoves:{plays:[{handIndex:0,slots:[0]},{handIndex:1,slots:[0]}],attacks:[],retreat:[],canPass:true}};
 assert.deepEqual(chooseDemoMove(game,1),{type:'play',handIndex:1,slot:0});
});

for(const deck of DEMO_DECKS)test(`practice deck ${deck.name} completes seeded games using private views`,()=>{
 for(const seed of [13,47]){
  const match=new Match([{id:1,name:'Demo',customDeck:deck},{id:2,name:'Opponent',deck:seed===13?'ember':'tide'}],rng(seed));
  let steps=0,attacks=0;
  while(match.state.phase!==C.GamePhase.FINISHED&&steps++<1800){
   const prompt=match.state.prompts.find(p=>p.result===undefined),id=prompt?.playerId||match.state.players[match.state.activePlayer].id;
   const view=JSON.parse(JSON.stringify(match.view(id))),move=chooseDemoMove(view,id);
   assert.ok(move,`${deck.name} seed ${seed}: no move at ${steps}`);
   if(id===1&&move.type==='attack')attacks++;
   try{match.act(id,move);}catch(error){throw new Error(`${deck.name} seed ${seed} step ${steps} ${JSON.stringify(move)}: ${error.message}`,{cause:error});}
  }
  assert.equal(match.state.phase,C.GamePhase.FINISHED,`${deck.name} seed ${seed} stalled`);assert.ok(attacks,`${deck.name} must attack`);
 }
});
