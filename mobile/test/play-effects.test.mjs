import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleFeed, choicesBlocked, enqueueCues} from '../src/battle/feedback.ts';
const card = (name, kind='POKEMON') => ({name, fullName:`${name} BS`, kind, types:['FIRE']});
const slot = (name, energy=[]) => ({card:name ? card(name) : null, energy, hp:50, damage:0, conditions:[]});
const initial = () => ({phase:'PLAYER_TURN', turn:4, activePlayer:1, logs:[{id:10,kind:'LOG_TURN',text:'Turn 4.'}],
  players:[{id:1,name:'Wesley',active:slot('Charmander'),bench:[slot('Charmander'),slot(null)],hand:[],discard:[]},
    {id:2,name:'Taryn',active:slot('Squirtle'),bench:[],discard:[]}]});
const observe=(feed,game,me=1)=>feed.observe(structuredClone(game),me,'ABC234',true);

test('attachment effects target the actual duplicate Pokémon and actual newly attached Energy',()=>{
  const game=initial(),feed=new BattleFeed();observe(feed,game);
  game.players[0].bench[0].energy.push(card('Fire Energy','ENERGY'));
  game.logs.push({id:11,kind:'LOG_PLAYER_ATTACHES_CARD',text:'Wesley attaches a Fire Energy to the Charmander.'});
  const [cue]=observe(feed,game);assert.equal(cue.action,'energy');assert.equal(cue.targetSlot,1);
  assert.equal(cue.pokemon.name,'Fire Energy');assert.equal(cue.target.name,'Charmander');assert.equal(cue.incoming,false);
  assert.deepEqual(observe(feed,game),[]);
});
test('evolution preserves the before and after artwork and never masquerades as a retreat',()=>{
  const game=initial(),feed=new BattleFeed();observe(feed,game);
  game.players[0].active.card={...card('Charmeleon'),evolvesFrom:'Charmander'};
  game.logs.push({id:11,kind:'LOG_PLAYER_EVOLVES_POKEMON',text:'Wesley evolves Charmander into Charmeleon.'});
  const cues=observe(feed,game);assert.equal(cues.length,1);assert.equal(cues[0].action,'evolve');assert.equal(cues[0].targetSlot,0);
  assert.equal(cues[0].previousCard.name,'Charmander');assert.equal(cues[0].pokemon.name,'Charmeleon');
});
test('Bench entry identifies its destination and a Trainer reveal uses only its publicly played card',()=>{
  const game=initial(),feed=new BattleFeed();observe(feed,game,2);
  game.players[0].bench[1]=slot('Ponyta');
  game.logs.push({id:11,kind:'LOG_PLAYER_PLAYS_BASIC_POKEMON',text:'Wesley puts Ponyta on the Bench.'});
  const [cue]=observe(feed,game,2);assert.equal(cue.action,'bench');assert.equal(cue.targetSlot,2);assert.equal(cue.pokemon.name,'Ponyta');assert.equal(cue.incoming,true);
  game.players[0].hand=[card('Professor Oak','TRAINER')];
  game.players[0].discard=[card('Bill','TRAINER')];
  game.logs.push({id:12,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Bill.'});
  const [trainer]=observe(feed,game,2);assert.equal(trainer.pokemon.name,'Bill');assert.equal(trainer.action,'trainer');
  game.logs.push({id:13,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Professor Oak.'});
  assert.equal(observe(feed,game,2)[0].pokemon,undefined,'an unseen opposing hand must not supply an animation image');
});
test('retreat waits for payment and animates even when the replacement has the same card name',()=>{
  const game=initial(),feed=new BattleFeed();observe(feed,game);
  game.prompts=[{type:'Choose energy'}];assert.deepEqual(observe(feed,game),[]);
  game.prompts=[];game.logs.push({id:11,kind:'LOG_PLAYER_RETREATS',text:'Wesley retreats Charmander to Charmander.'});
  const [cue]=observe(feed,game);assert.equal(cue.action,'retreat');assert.equal(cue.pokemon.name,'Charmander');
  assert.deepEqual(observe(feed,game),[]);
});
test('promotion animates from the public Active change after the choice, not from the pending choice',()=>{
  const game=initial(),feed=new BattleFeed();game.players[0].active=slot(null);observe(feed,game);
  game.prompts=[{type:'Choose pokemon'}];assert.deepEqual(observe(feed,game),[]);
  game.players[0].active=game.players[0].bench[0];game.players[0].bench[0]=slot(null);game.prompts=[];
  const [cue]=observe(feed,game);assert.equal(cue.action,'promotion');assert.equal(cue.targetSlot,0);
});
test('fresh turn announcements reset on reconnect and cosmetic effects do not block rule prompts',()=>{
  const game=initial(),feed=new BattleFeed();observe(feed,game);
  game.activePlayer=2;game.turn=5;game.logs.push({id:11,kind:'LOG_TURN',text:'Turn 5.'});
  const cues=observe(feed,game);assert.equal(cues[0].action,'turn');assert.equal(cues[0].title,'OPPONENT’S TURN');
  assert.equal(choicesBlocked('ABC234:0','ABC234:0',cues),false);
  feed.observe(game,1,'ABC234',false);assert.deepEqual(observe(feed,game),[]);
});
test('new cosmetic effects cannot interrupt an active effect, duplicate it, or discard attack/KO cues',()=>{
  const active={id:'energy:1',kind:'move'}, attack={id:'attack:2',kind:'attack'}, ko={id:'ko:3',kind:'knockout'};
  const queue=enqueueCues([active,attack,ko],[active,...Array.from({length:20},(_,i)=>({id:`trainer:${i}`,kind:'move'}))]);
  assert.equal(queue[0],active);assert.ok(queue.includes(attack));assert.ok(queue.includes(ko));
  assert.equal(queue.filter(cue=>cue.id===active.id).length,1);assert.ok(queue.filter(cue=>cue.kind==='move').length<=6);
});
