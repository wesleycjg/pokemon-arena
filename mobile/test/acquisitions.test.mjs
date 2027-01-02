import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {AcquisitionFeed, acquisitionMarker, activeCandidates, addedCards, isActiveChoice} from '../src/battle/acquisitions.ts';
const require = createRequire(import.meta.url);
const {Match, C} = require('../../arena/engine.cjs');
const {chooseDemoMove} = require('../../arena/demo-policy.cjs');
const card = name => ({name, fullName: `${name} BS`, types: ['FIRE']});
const initial = () => ({phase: 'PLAYER_TURN', turn: 3, activePlayer: 2, logs: [{id: 10, kind: 'LOG_TURN'}],
  players: [{id: 1, name: 'Wesley', hand: [card('Charmander'), card('Fire Energy')], prizes: 6},
    {id: 2, name: 'Taryn', prizes: 6}]});
const observe = (feed, game) => feed.observe(structuredClone(game), 1, 'ABC234', true);

test('new copies of an existing card still arrive at their actual hand index', () => {
  const a = card('Fire Energy'), b = card('Charmander');
  assert.deepEqual(addedCards([a, b, a], [a, b, a, a]), [{card: a, index: 3}]);
  assert.deepEqual(addedCards([a, b, a], [b, a]), []);
});
test('Bill draws both actual cards in order, including a duplicate of the played Trainer', () => {
  const feed=new AcquisitionFeed(),game=initial();game.activePlayer=1;
  game.players[0].deckCount=40;game.players[0].hand=[card('Bill'),card('Fire Energy')];observe(feed,game);
  game.players[0].deckCount=38;game.players[0].hand=[card('Fire Energy'),card('Bill'),card('Fire Energy')];
  game.logs.push({id:11,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Bill.'});
  const cues=observe(feed,game);assert.deepEqual(cues.map(c=>[c.card.name,c.index]),[['Bill',1],['Fire Energy',2]]);
  assert.match(cues[0].caption,/Bill.*1 OF 2/);assert.deepEqual(observe(feed,game),[]);
});
test('Professor Oak animates the new hand even when some names match discarded cards', () => {
  const feed=new AcquisitionFeed(),game=initial();game.activePlayer=1;game.players[0].deckCount=40;observe(feed,game);
  game.players[0].deckCount=33;game.players[0].hand=Array.from({length:7},()=>card('Fire Energy'));
  game.logs.push({id:11,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Professor Oak.'});
  const cues=observe(feed,game);assert.equal(cues.length,7);assert.deepEqual(cues.map(c=>c.index),[0,1,2,3,4,5,6]);
});
test('only a confirmed own turn draw animates, once, without inventing a draw when the deck is empty', () => {
  const feed = new AcquisitionFeed(), game = initial(); observe(feed, game);
  game.turn++; game.activePlayer = 1; game.players[0].hand.push(card('Fire Energy'));
  game.logs.push({id: 11, kind: 'LOG_PLAYER_DRAWS_CARD', text: 'Wesley draws a card.'});
  const [cue] = observe(feed, game);
  assert.equal(cue.kind, 'draw'); assert.equal(cue.index, 2); assert.equal(cue.card.name, 'Fire Energy');
  assert.deepEqual(observe(feed, game), []);
  game.turn += 2; game.logs.push({id: 12, kind: 'LOG_PLAYER_DRAWS_CARD', text: 'Wesley draws a card.'});
  game.phase = 'FINISHED'; assert.deepEqual(observe(feed, game), []);
});
test('initial joins, reconnections, another room and rematches skip old hand arrivals', () => {
  const feed = new AcquisitionFeed(), game = initial();
  game.logs.push({id: 11, kind: 'LOG_PLAYER_DRAWS_CARD', text: 'Wesley draws a card.'});
  assert.deepEqual(observe(feed, game), []);
  feed.observe(game, 1, 'ABC234', false); game.players[0].hand.push(card('Potion'));
  assert.deepEqual(observe(feed, game), []);
  assert.deepEqual(feed.observe(game, 1, 'XYZ234', true), []);
  game.phase = 'SETUP'; game.turn = 0; game.players[0].prizes = 0;
  assert.deepEqual(feed.observe(game, 1, 'XYZ234', true), []);
});
test('opponent draws and ordinary Trainer effects do not reveal or invent turn cards', () => {
  const feed = new AcquisitionFeed(), game = initial(); observe(feed, game);
  game.logs.push({id: 11, kind: 'LOG_PLAYER_DRAWS_CARD', text: 'Taryn draws a card.'});
  assert.deepEqual(observe(feed, game), []);
  game.players[0].hand.push(card('Potion')); assert.deepEqual(observe(feed, game), []);
});
test('prize identity comes only from the new private hand, including the winning last prize', () => {
  const feed = new AcquisitionFeed(), game = initial(); game.players[0].prizes = 1;
  game.phase = 'ATTACK'; game.prompts = [{type: 'Choose prize', options: [{value: 0}]}]; observe(feed, game);
  assert.deepEqual(observe(feed, game), [], 'unselected prizes have no reveal');
  const marker = acquisitionMarker(game, 1, 'ABC234');
  game.players[0].prizes = 0; game.players[0].hand.push(card('Potion')); game.phase = 'FINISHED'; game.prompts = [];
  assert.notEqual(acquisitionMarker(game, 1, 'ABC234'), marker, 'hold result screen on the first arrival snapshot');
  const [cue] = observe(feed, game); assert.equal(cue.kind, 'prize'); assert.equal(cue.card.name, 'Potion');
  assert.deepEqual(observe(feed, game), []);
});
test('Active candidates preserve distinct live HP and Energy for duplicate Pokémon and either player id', () => {
  const prompt = {type: 'Choose pokemon', message: 'You have no Active Pokémon. Choose the new one.', min: 1, max: 1,
    options: [0, 2].map(index => ({value: {player: 2, slot: 2, index}, card: card('Charmander')}))};
  const bench = [{card: card('Charmander'), hp: 40, energy: []}, {card: null},
    {card: card('Charmander'), hp: 20, energy: [card('Fire Energy'), card('Fire Energy')]}];
  for (const id of [1, 2]) {
    const choices = activeCandidates(prompt, {id, bench}); assert.equal(choices.length, 2);
    assert.deepEqual(choices.map(choice => [choice.target.index, choice.slot.hp, choice.slot.energy.length]), [[0,40,0], [2,20,2]]);
    assert.equal(activeCandidates({...prompt, options: [{value: {player: 1, slot: 2, index: 0}}]}, {id, bench}).length, 0);
  }
  assert.equal(isActiveChoice({...prompt, message: 'Choose a Pokémon to damage.'}), false);
});
test('real supported-deck games reveal every taken prize and actual turn draw only to its owner', () => {
  let seed = 31, draws = 0, prizes = 0, promotions = 0;
  const match = new Match([{id:1, name:'A', deck:'ember'}, {id:2, name:'B', deck:'tide'}], max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % max;
  },{classic:true});
  const feeds = [new AcquisitionFeed(), new AcquisitionFeed()];
  let previous = [match.view(1), match.view(2)], steps = 0;
  feeds.forEach((feed, i) => feed.observe(previous[i], i + 1, 'ABC234', true));
  while (match.state.phase !== C.GamePhase.FINISHED && steps++ < 1600) {
    const pending = match.state.prompts.find(prompt => prompt.result === undefined);
    const id = pending?.playerId || match.state.players[match.state.activePlayer].id;
    const view = match.view(id), prompt = view.prompts[0];
    if (isActiveChoice(prompt)) {
      const candidates = activeCandidates(prompt, view.players.find(player => player.id === id));
      assert.equal(candidates.length, prompt.options.length); promotions++;
    }
    match.act(id, chooseDemoMove(view, id));
    const next = [match.view(1), match.view(2)];
    for (let i = 0; i < 2; i++) {
      const old = previous[i].players[i], player = next[i].players[i];
      const cues = feeds[i].observe(next[i], i + 1, 'ABC234', true);
      const prizeCount = previous[i].phase !== 'SETUP' ? Math.max(0, old.prizes - player.prizes) : 0;
      assert.equal(cues.filter(cue => cue.kind === 'prize').length, prizeCount);
      for (const cue of cues) {
        assert.equal(cue.card.fullName, player.hand[cue.index].fullName);
        assert.equal(next[1-i].players[i].hand, undefined, 'opponent view keeps this card private');
        if (cue.kind === 'draw') {draws++; assert.equal(next[i].activePlayer, i + 1);}
        else prizes++;
      }
      const lastId = Math.max(0, ...previous[i].logs.map(log => log.id));
      const drew = next[i].logs.some(log => log.id > lastId && log.kind === 'LOG_PLAYER_DRAWS_CARD' && log.text === `${player.name} draws a card.`);
      if (drew && addedCards(old.hand, player.hand).length && !prizeCount)
        assert.equal(cues.filter(cue => cue.kind === 'draw').length, 1);
    }
    previous = next;
  }
  assert.equal(match.state.phase, C.GamePhase.FINISHED); assert.ok(draws > 10 && prizes >= 6 && promotions > 0);
});

const {fixture,get}=require('../../arena/test/support/modern-audit.cjs');
for(const [pokemon,attack,count,coins]of [['Ponyta','Collect',1,[]],["Farfetch'd",'Package Deal' ,2,[]],['Kangaskhan ex','Triple Draw',3,[]],['Magikarp','Splashy Splash',2,[true,true,false]]])test(`modern ${attack} animates every drawn copy after the turn ends`,()=>{
 const f=fixture(pokemon,coins),feed=new AcquisitionFeed();f.p.hand.cards=[get('Basic Water Energy')];
 feed.observe(f.m.view(1),1,'ABC234',true);f.run(attack);
 const view=f.m.view(1),cues=feed.observe(view,1,'ABC234',true);
 assert.equal(view.activePlayer,2);assert.equal(cues.length,count);assert.deepEqual(cues.map(c=>c.index),Array.from({length:count},(_,i)=>i+1));
 assert.ok(cues.every(c=>c.card.name==='Basic Water Energy'&&c.caption.startsWith(attack)));
 assert.deepEqual(feed.observe(view,1,'ABC234',true),[]);assert.equal(f.m.view(2).players[0].hand,undefined);
 assert.ok(f.m.view(null).logs.every(log=>!log.draw||Object.keys(log.draw).every(k=>['player','count','source'].includes(k))));
});
for(const [pokemon,power,count]of [['Mew ex','Restart',2],['Dodrio','Zooming Draw',1]])test(`${power} uses actual draw receipts`,()=>{
 const f=fixture(pokemon),feed=new AcquisitionFeed();f.p.hand.cards=[get('Basic Water Energy')];feed.observe(f.m.view(1),1,'ABC234',true);
 f.m.act(1,{type:'power',name:power,slot:0});f.resolve();const cues=feed.observe(f.m.view(1),1,'ABC234',true);
 assert.equal(cues.length,count);assert.ok(cues.every(c=>c.caption.startsWith(power)));
});
test("Daisy's Help animates both cards, including a copy of the played Supporter",()=>{
 const f=fixture('Ponyta'),feed=new AcquisitionFeed();f.p.hand.cards=[get("Daisy's Help")];f.p.deck.cards=[get("Daisy's Help"),get('Basic Water Energy'),...f.p.deck.cards];
 feed.observe(f.m.view(1),1,'ABC234',true);f.m.act(1,{type:'play',handIndex:0,slot:0});f.resolve();
 const cues=feed.observe(f.m.view(1),1,'ABC234',true);assert.deepEqual(cues.map(c=>c.card.name),["Daisy's Help",'Basic Water Energy']);
});
test('empty-deck Collect never invents an arrival',()=>{
 const f=fixture('Ponyta'),feed=new AcquisitionFeed();f.p.deck.cards=[];feed.observe(f.m.view(1),1,'ABC234',true);f.run('Collect');assert.deepEqual(feed.observe(f.m.view(1),1,'ABC234',true),[]);
});
test('Collect also animates against a pre-update host without structured receipts',()=>{
 const f=fixture('Ponyta'),feed=new AcquisitionFeed();feed.observe(f.m.view(1),1,'ABC234',true);f.run('Collect');const view=f.m.view(1);view.logs.forEach(log=>delete log.draw);
 const cues=feed.observe(view,1,'ABC234',true);assert.equal(cues.length,1);assert.equal(cues[0].card.name,'Basic Water Energy');
});
