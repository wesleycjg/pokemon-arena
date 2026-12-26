const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {mkdtempSync,rmSync}=require('node:fs');const {tmpdir}=require('node:os');const path=require('node:path');
const {CollectionStore}=require('../collection.cjs'),{Rooms}=require('../rooms.cjs'),{C}=require('../engine.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs');
const {profile,existingData,finishTurn}=require('./support/gym-fixture.cjs');
function setup(store){const paired=profile(store),rooms=new Rooms({collections:store,demoRandom:n=>n-1}),room=rooms.create(),human=rooms.join(room,'Test','ember',randomUUID()),identity=rooms.identify(room,human.token);rooms.linkProfile(room,identity,paired.token);return {store,paired,rooms,room,human,identity};}
function enter(f){const payload={id:'boulder',requestId:randomUUID(),revision:f.room.revision};f.rooms.challenge(f.room,f.identity,payload);return payload;}
function start(f){const bot=f.room.players.find(p=>p.isDemo);f.bot=f.rooms.identify(f.room,bot.token);f.rooms.ready(f.room,f.bot);f.rooms.ready(f.room,f.identity);}
function win(f){finishTurn(f.room.match);f.rooms.move(f.room,f.identity,{type:'attack',name:'Steady Firebreathing',requestId:randomUUID(),revision:f.room.revision});for(let n=0;n<10&&f.room.match.view().phase!=='FINISHED';n++){const game=f.room.match.view(f.human.id),move=chooseDemoMove(game,f.human.id);assert.ok(move);f.rooms.move(f.room,f.identity,{...move,requestId:randomUUID(),revision:f.room.revision});}assert.equal(f.room.match.view().winner,f.human.id);}

test('additive migration preserves old tables and badges survive restart with no duplicate awards',t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'arena-gym-test-')),file=path.join(dir,'collection.sqlite');let store=new CollectionStore({file});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const f=setup(store),before=existingData(store);
 store.db.exec('DROP TABLE trainer_badges; DROP TABLE gym_results; DROP TABLE arena_migrations;');store.close();store=new CollectionStore({file});f.store=store;f.rooms.collections=store;
 assert.deepEqual(existingData(store),before);assert.equal(store.db.prepare("SELECT count(*) AS n FROM arena_migrations WHERE version='001-kanto-gyms'").get().n,1);
 const selection=enter(f),opponent=f.room.players[1];f.rooms.challenge(f.room,f.identity,selection);assert.equal(f.room.players.length,2);assert.equal(f.room.players[1],opponent);
 start(f);win(f);const result=f.room.match.gymResult;assert.ok(result.badgeAwarded);assert.equal(store.gymProgress('test-ash').badges.length,1);
 for(let i=0;i<3;i++)f.rooms.completeChallenge(f.room);
 assert.equal(store.db.prepare('SELECT count(*) AS n FROM gym_results').get().n,1);
 const again=store.recordGymResult({...f.room.match.gym,outcome:'win'});assert.deepEqual(again,result);
 assert.throws(()=>store.recordGymResult({...f.room.match.gym,profileId:'taryn',outcome:'win'}),/already recorded/);
 f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.bot);assert.equal(f.room.players[1].demoDeckId,'boulder');win(f);assert.equal(f.room.match.gymResult.badgeAwarded,false);
 assert.deepEqual(existingData(store),before);store.close();store=new CollectionStore({file});assert.equal(store.gymProgress('test-ash').badges.length,1);assert.equal(store.gymProgress('test-ash').badges[0].earnedAt,result.earnedAt);assert.equal(store.gymProgress('taryn').badges.length,0);assert.deepEqual(existingData(store),before);
 assert.equal(store.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
});

test('loss, draw and either concession never award a badge, even with a forged result payload',t=>{
 for(const outcome of ['loss','draw','conceded','opponent_conceded']){
  const store=new CollectionStore();t.after(()=>store.close());const f=setup(store);enter(f);start(f);const before=existingData(store);
  if(outcome==='conceded')f.rooms.concede(f.room,f.identity,{winner:f.human.id,badgeAwarded:true});
  else if(outcome==='opponent_conceded')f.rooms.concede(f.room,f.bot);
  else{f.room.match.state.phase=C.GamePhase.FINISHED;f.room.match.state.winner=outcome==='draw'?C.GameWinner.DRAW:1;f.rooms.completeChallenge(f.room);}
  assert.equal(f.room.match.gymResult.outcome,outcome);assert.equal(f.room.match.gymResult.badgeAwarded,false);assert.deepEqual(store.gymProgress('test-ash').badges,[]);assert.deepEqual(existingData(store),before);
 }
});

test('badge and result commit atomically; a storage failure can be retried before replay',t=>{
 const store=new CollectionStore();t.after(()=>store.close());const f=setup(store);enter(f);start(f);
 store.db.exec("CREATE TRIGGER refuse_badge BEFORE INSERT ON trainer_badges BEGIN SELECT RAISE(ABORT,'test disk failure'); END;");
 assert.throws(()=>win(f),/test disk failure/);assert.equal(f.room.match.view().phase,'FINISHED');assert.equal(store.db.prepare('SELECT count(*) AS n FROM gym_results').get().n,0);assert.equal(f.room.match.gymResult,undefined);
 store.db.exec('DROP TRIGGER refuse_badge');f.rooms.completeChallenge(f.room);assert.ok(f.room.match.gymResult.badgeAwarded);f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.bot);assert.equal(store.gymProgress('test-ash').badges.length,1);
});

test('gym selection validates seats, profile, revision and availability; practice rotation and two-human play stay independent',t=>{
 const store=new CollectionStore();t.after(()=>store.close());const f=setup(store),host=f.rooms.identify(f.room,f.room.hostToken);
 assert.throws(()=>f.rooms.challenge(f.room,host,{id:'boulder',requestId:randomUUID(),revision:f.room.revision}),/phone/);
 assert.throws(()=>f.rooms.challenge(f.room,f.identity,{id:'cascade',requestId:randomUUID(),revision:f.room.revision}),/not open/);
 assert.throws(()=>f.rooms.challenge(f.room,f.identity,{id:'boulder',requestId:randomUUID(),revision:-1}),/changed/);assert.equal(f.room.players.length,1);
 f.rooms.demo(f.room,f.identity,{enabled:true});const rotation=structuredClone(f.room.demoRotation);enter(f);assert.deepEqual(f.room.demoRotation,rotation);start(f);
 const secret=JSON.stringify(f.rooms.view(f.room,host));assert.ok(!secret.includes('profile_id'));assert.ok(!secret.includes('test-ash'));assert.ok(!secret.includes(f.human.token));assert.deepEqual(f.rooms.view(f.room,host).game.prompts,[]);assert.ok(f.rooms.view(f.room,host).game.players.every(p=>p.hand===undefined));
 assert.throws(()=>enter(f),/lobby/);f.rooms.concede(f.room,f.identity);f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.bot);assert.equal(f.room.players[1].demoDeckId,'boulder');assert.deepEqual(f.room.demoRotation,rotation);
 f.rooms.concede(f.room,f.identity);f.rooms.lobby(f.room,f.identity);start(f);assert.equal(f.room.players[1].demoDeckId,'boulder');f.rooms.concede(f.room,f.identity);f.rooms.lobby(f.room,f.identity);
 f.rooms.challenge(f.room,f.identity,{id:null,revision:f.room.revision,requestId:randomUUID()});assert.equal(f.room.challenge,null);assert.equal(f.room.players[1].name,'Arena Demo');const deck=f.room.players[1].demoDeckId;start(f);assert.equal(f.room.players[1].demoDeckId,deck);f.rooms.concede(f.room,f.identity);f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.bot);assert.notEqual(f.room.players[1].demoDeckId,deck);
 f.rooms.concede(f.room,f.identity);f.rooms.lobby(f.room,f.identity);f.rooms.demo(f.room,f.identity,{enabled:false});
 const second=profile(store,'test-misty','tide'),p=f.rooms.join(f.room,'Test 2','tide',randomUUID()),identity=f.rooms.identify(f.room,p.token);f.rooms.linkProfile(f.room,identity,second.token);
 assert.throws(()=>enter(f),/two trainers/);f.rooms.ready(f.room,f.identity);f.rooms.ready(f.room,identity);assert.equal(f.room.match.gym,undefined);f.rooms.concede(f.room,identity);assert.equal(f.room.match.view().winner,f.human.id);assert.deepEqual(store.gymProgress('test-ash').badges,[]);
});

test('complete seeded gym battles finish through legal private moves and award only the authoritative winner',t=>{
 const store=new CollectionStore();t.after(()=>store.close());const f=setup(store);enter(f);const before=existingData(store);
 for(let round=0;round<2;round++){
  if(!round)start(f);else{f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.bot);}
  let seed=17+round,steps=0;f.room.match.random=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
  while(f.room.match.view().phase!=='FINISHED'&&steps++<1800){const s=f.room.match.state,id=s.prompts.find(p=>p.result===undefined)?.playerId||s.players[s.activePlayer].id,identity=id===f.human.id?f.identity:f.bot;const move=chooseDemoMove(JSON.parse(JSON.stringify(f.room.match.view(id))),id);assert.ok(move);f.rooms.move(f.room,identity,{...move,revision:f.room.revision,requestId:randomUUID()});}
  assert.equal(f.room.match.view().phase,'FINISHED');assert.equal(f.room.match.gymResult.outcome,f.room.match.view().winner==='draw'?'draw':f.room.match.view().winner===f.human.id?'win':'loss');assert.equal(f.room.players[1].demoDeckId,'boulder');
 }
 assert.deepEqual(existingData(store),before);
});

