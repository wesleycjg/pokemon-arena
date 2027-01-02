import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {BattleFeed, battleMarker, choicesBlocked, enqueueCues, matchOutcome,ruleBanner} from '../src/battle/feedback.ts';
const require = createRequire(import.meta.url);
const {Match, C} = require('../../arena/engine.cjs');
const {chooseDemoMove} = require('../../arena/demo-policy.cjs');
const {fixture,get,setSlot}=require('../../arena/test/support/modern-audit.cjs');

test('real Guts outcomes wait for Mach Turn choices, explain heads/tails after the attack, and deduplicate',()=>{
 for(const heads of [true,false]){
  const f=fixture(get('Rapidash'),[heads]);setSlot(f.o.active,'Machamp');f.o.active.damage=170;const feed=new BattleFeed();
  feed.observe(f.m.view(f.p.id),f.p.id,'TEST',true);
  f.m.act(f.p.id,{type:'attack',name:'Mach Turn'});
  const first=feed.observe(f.m.view(f.p.id),f.p.id,'TEST',true);
  f.resolve();const last=feed.observe(f.m.view(f.p.id),f.p.id,'TEST',true),cues=[...first,...last];
  const a=cues.findIndex(c=>c.kind==='attack'),r=cues.findIndex(c=>c.kind==='rule'),k=cues.findIndex(c=>c.kind==='knockout');
  assert.ok(r>a&&a>=0);assert.equal(cues.filter(c=>c.kind==='rule').length,1);assert.match(cues[r].detail,heads?/Heads.*10 HP/:/Tails.*knockout/);
  assert.equal(cues.filter(c=>c.kind==='coin').length,1);assert.ok(cues.findIndex(c=>c.kind==='coin')<a);
  if(heads)assert.deepEqual(first.map(c=>c.kind),['coin']);else assert.ok(k>r);
  assert.deepEqual(feed.observe(f.m.view(f.p.id),f.p.id,'TEST',true),[]);
  feed.observe(f.m.view(f.p.id),f.p.id,'TEST',false);assert.deepEqual(feed.observe(f.m.view(f.p.id),f.p.id,'TEST',true),[]);
 }
});

const card = (name, type='FIRE') => ({name, fullName:`${name} BS`, types:[type]});
const slot = (name, damage=0) => ({card:card(name), damage, hp:50-damage, energy:[], conditions:[]});
const initial = () => ({phase:'PLAYER_TURN',turn:4,activePlayer:2,winner:null,logs:[{id:10,kind:'LOG_TURN',text:'Turn 4.'}],
  players:[{id:1,name:'Wesley',active:slot('Charmander')},{id:2,name:'Taryn',active:slot('Squirtle')}]});
const logAttack = (game, id=11) => {game.logs.push({id,kind:'LOG_PLAYER_USES_ATTACK',text:'Taryn attacks with Bubble.'});};
const observe = (feed,game) => feed.observe(structuredClone(game),1,'ABC234',true);

test('rule explanation persists after its cue, stays dismissed, and clears for the next attack or reconnect',()=>{
 const cue={id:'rule:3',kind:'rule',title:'Machamp · Guts',detail:'Heads! Survived with 10 HP.'};
 let banner=ruleBanner({id:'',message:null},cue,true,'PLAYER_TURN');assert.match(banner.message,/Heads/);
 assert.equal(ruleBanner(banner,null,true,'PLAYER_TURN'),banner);
 banner={...banner,message:null};assert.equal(ruleBanner(banner,cue,true,'PLAYER_TURN').message,null);
 banner=ruleBanner(banner,{...cue,id:'rule:4'},true,'PLAYER_TURN');assert.ok(banner.message);
 assert.equal(ruleBanner(banner,{kind:'attack',id:'attack:5'},true,'ATTACK').message,null);
 assert.equal(ruleBanner(banner,null,false,'PLAYER_TURN').message,null);assert.equal(ruleBanner(banner,null,true,'SETUP').message,null);
});

test('only fresh attacks animate once, using the actual HP change and public attack name',()=>{
  const feed=new BattleFeed(),game=initial();
  assert.deepEqual(observe(feed,game),[]);
  logAttack(game);game.players[0].active.damage=20;game.activePlayer=1;
  const [cue]=observe(feed,game);
  assert.equal(cue.kind,'attack');assert.equal(cue.title,'Bubble');assert.equal(cue.incoming,true);assert.equal(cue.damage,20);
  assert.equal(cue.target.name,'Charmander');assert.equal(cue.pokemon.name,'Squirtle');
  assert.deepEqual(observe(feed,game),[],'duplicate revisions / connection presence do not replay attacks');
});
test('initial join, reconnect, room changes and rematches never replay historical attacks',()=>{
  const feed=new BattleFeed(),game=initial();logAttack(game);
  assert.deepEqual(observe(feed,game),[]);
  feed.observe(game,1,'ABC234',false);
  logAttack(game,12);
  assert.deepEqual(observe(feed,game),[]);
  assert.deepEqual(feed.observe(game,1,'XYZ234',true),[]);
  const next=initial();next.phase='SETUP';next.turn=0;
  assert.deepEqual(feed.observe(next,1,'XYZ234',true),[]);
});
test('an attack with a pending Energy payment waits for its outcome without inventing printed damage',()=>{
  const feed=new BattleFeed(),game=initial();observe(feed,game);
  logAttack(game);game.phase='ATTACK';
  assert.deepEqual(observe(feed,game),[]);
  assert.deepEqual(observe(feed,game),[]);
  game.phase='PLAYER_TURN';game.activePlayer=1;game.players[0].active.damage=30;
  const [cue]=observe(feed,game);assert.equal(cue.damage,30);assert.equal(cue.title,'Bubble');
  assert.deepEqual(observe(feed,game),[]);
});
test('knockouts remain visible after the engine clears the target, without a guessed damage total',()=>{
  const feed=new BattleFeed(),game=initial();observe(feed,game);
  logAttack(game);game.players[0].active.card=null;game.players[0].active.damage=0;
  game.logs.push({id:12,kind:'LOG_POKEMON_KO',text:'Charmander is KO.'});game.phase='FINISHED';game.winner=2;
  const [cue,elimination]=observe(feed,game);
  assert.equal(cue.knockedOut,true);assert.equal(cue.target.name,'Charmander');assert.equal(cue.damage,undefined);
  assert.equal(elimination.kind,'knockout');assert.equal(elimination.target.name,'Charmander');assert.equal(elimination.incoming,true);
});
test('prize and replacement choices stay blocked from the incoming snapshot through attack and elimination completion',()=>{
  const feed=new BattleFeed(),game=initial();observe(feed,game);
  const before=battleMarker(game,'ABC234');
  logAttack(game);game.phase='ATTACK';game.players[0].active.card=null;
  game.logs.push({id:12,kind:'LOG_POKEMON_KO',text:'Charmander is KO.'});
  game.prompts=[{id:1,type:'Choose pokemon'}];
  const marker=battleMarker(game,'ABC234');
  assert.equal(choicesBlocked(before,marker,[]),true,'do not flash the prompt before effects consume the snapshot');
  const cues=observe(feed,game);assert.deepEqual(cues.map(cue=>cue.kind),['attack','knockout']);
  assert.equal(game.phase,'ATTACK','the engine can still be waiting for replacement/prize choices');
  assert.equal(choicesBlocked(marker,marker,cues),true);
  assert.equal(choicesBlocked(marker,marker,cues.slice(1)),true,'attack ending must not release the replacement picker');
  assert.equal(choicesBlocked(marker,marker,[]),false,'only elimination completion releases the picker');
  const appended=enqueueCues(cues,[{id:'move:13',kind:'move'}]);
  assert.deepEqual(appended.slice(0,2),cues,'a later network event must not discard an in-progress elimination');
  assert.deepEqual(observe(feed,game),[],'neither attack nor elimination replays on duplicate state');
});
test('a knockout from checkup also animates before promotion, without inventing an attack',()=>{
  const feed=new BattleFeed(),game=initial();observe(feed,game);
  game.players[0].active.card=null;game.phase='BETWEEN_TURNS';
  game.logs.push({id:11,kind:'LOG_POKEMON_KO',text:'Charmander is KO.'});
  assert.deepEqual(observe(feed,game).map(cue=>cue.kind),['knockout']);
});
test('zero-damage attacks animate, but poison/checkup damage alone does not invent an attack',()=>{
  const feed=new BattleFeed(),game=initial();observe(feed,game);
  game.players[0].active.damage=10;assert.deepEqual(observe(feed,game),[]);
  logAttack(game);const [cue]=observe(feed,game);assert.equal(cue.damage,0);assert.equal(cue.kind,'attack');
  assert.doesNotMatch(cue.detail,/\d+ damage/);
});
test('both trainers get play effects while opponent private draws stay private',()=>{
  const feed=new BattleFeed(),game=initial();observe(feed,game);
  game.logs.push({id:11,kind:'LOG_PLAYER_ATTACHES_CARD',text:'Taryn attaches a Water Energy to the Squirtle.'});
  const [cue]=observe(feed,game);assert.equal(cue.kind,'move');assert.match(cue.detail,/Water Energy/);
  game.logs.push({id:12,kind:'LOG_PLAYER_DRAWS_CARD',text:'Taryn draws a card.'});assert.deepEqual(observe(feed,game),[]);
  game.activePlayer=1;observe(feed,game);
  game.logs.push({id:13,kind:'LOG_PLAYER_PLAYS_ITEM',text:'Wesley plays Bill.'});
  const [own]=observe(feed,game);assert.equal(own.action,'trainer');assert.equal(own.incoming,false);
});
test('win, loss and draw are explicit and only appear when the engine finishes',()=>{
  const game=initial();assert.equal(matchOutcome(game,1),null);
  game.phase='FINISHED';game.winner=1;assert.equal(matchOutcome(game,1).kind,'win');
  assert.equal(matchOutcome(game,2).kind,'loss');
  game.winner='draw';assert.equal(matchOutcome(game,1).kind,'draw');
});
test('real supported-deck matches animate every knockout before its prize/replacement choices resolve',()=>{
  let total=0,ko=0,outgoing=0,choicesDuringAttack=0;
  for(const decks of [['ember','tide'],['tide','ember']]){
    let seed=31;
    const match=new Match([{id:1,name:'A',deck:decks[0]},{id:2,name:'B',deck:decks[1]}],max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;});
    const feeds=[new BattleFeed(),new BattleFeed()];let steps=0,attacks=0;
    feeds.forEach((feed,i)=>feed.observe(match.view(i+1),i+1,'ABC234',true));
    while(match.state.phase!==C.GamePhase.FINISHED&&steps++<1600){
      const prompt=match.state.prompts.find(p=>p.result===undefined);
      const id=prompt?.playerId||match.state.players[match.state.activePlayer].id;
      const move=chooseDemoMove(match.view(id),id);assert.ok(move);
      const lastLog=match.state.logs.at(-1)?.id||0;match.act(id,move);
      const kos=match.state.logs.filter(log=>log.id>lastLog&&log.message==='LOG_POKEMON_KO');
      for(let index=0;index<feeds.length;index++){
        const view=match.view(index+1),cues=feeds[index].observe(view,index+1,'ABC234',true);
        assert.equal(cues.filter(cue=>cue.kind==='knockout').length,kos.length,'KO must be emitted immediately, before choosing prizes or promotion');
        if(kos.length&&view.phase==='ATTACK'&&view.waitingFor.length)choicesDuringAttack++;
        for(const cue of cues)if(cue.kind==='attack'&&index===0){
          attacks++;total++;ko+=!!cue.knockedOut;outgoing+=!cue.incoming;assert.ok(cue.title);assert.ok(cue.pokemon);assert.ok(cue.target);
        }
      }
    }
    assert.equal(match.state.phase,C.GamePhase.FINISHED);
    assert.equal(attacks,match.state.logs.filter(log=>log.message==='LOG_PLAYER_USES_ATTACK').length);
    assert.ok(matchOutcome(match.view(1),1));
  }
  assert.ok(total&&ko&&outgoing&&choicesDuringAttack);
});
