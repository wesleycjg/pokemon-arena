const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {mkdtempSync,rmSync}=require('node:fs'),os=require('node:os'),path=require('node:path');
const {CollectionStore}=require('../collection.cjs'),E=require('../expedition.cjs'),{Rooms}=require('../rooms.cjs');
const {profile,existingData,finishTurn}=require('./support/gym-fixture.cjs'),{get,setSlot}=require('./support/modern-audit.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs'),{C,validateDeck,LIBRARY}=require('../engine.cjs'),{cascade}=require('../gym-decks.cjs');
const routeId='pewter-cerulean',id='expedition-test-ash',other='expedition-test-misty',scope=new Set([id,other]);
const route=s=>s.summary(id).expedition.routes[0];
function badge(s,who=id,badge='boulder'){return s.recordGymResult({matchId:randomUUID(),profileId:who,challengeId:badge,outcome:'win'});}
function enroll(s,mode='steps',who=id){return E.consent(s,who,{routeId,mode,optedIn:true,expectedVersion:0,requestId:randomUUID()});}
function credit(s,total,revision=1,extra={}){const r=route(s);return E.receive(s,{version:1,receiptId:randomUUID(),journeyId:r.journeyId,consentVersion:r.consentVersion,revision,totalUnits:total,...extra},scope);}
function setup(t,options={}){const s=new CollectionStore(options);t.after(()=>s.close());const a=profile(s,id),b=profile(s,other,'tide');return {s,a,b};}
function claim(s,milestoneId,requestId=randomUUID()){return E.claim(s,id,{routeId,milestoneId,requestId});}
function seat(s,a){const rooms=new Rooms({collections:s}),room=rooms.create({presentation:'phone'}),human=rooms.join(room,'Test','ember',randomUUID()),identity=rooms.identify(room,human.token);rooms.linkProfile(room,identity,a.token);return {rooms,room,human,identity};}
function select(f,challengeId){f.rooms.challenge(f.room,f.identity,{id:challengeId,requestId:randomUUID(),revision:f.room.revision});f.bot=f.rooms.identify(f.room,f.room.players.find(p=>p.isDemo).token);}
function start(f){f.rooms.ready(f.room,f.bot);f.rooms.ready(f.room,f.identity);}
function win(f,defender){finishTurn(f.room.match);const m=f.room.match;if(defender){setSlot(m.state.players[1].active,defender);m.state.players[1].active.damage=m.state.players[1].active.getPokemonCard().hp-30;}
 for(const p of m.state.players)p.prizes=Array.from({length:6},()=>{const l=new C.CardList();l.cards=[get('Basic Water Energy')];return l;});
 f.rooms.move(f.room,f.identity,{type:'attack',name:'Steady Firebreathing',requestId:randomUUID(),revision:f.room.revision});
 for(let n=0;n<20&&m.view().phase!=='FINISHED';n++){const move=chooseDemoMove(m.view(f.human.id),f.human.id);assert.ok(move);f.rooms.move(f.room,f.identity,{...move,requestId:randomUUID(),revision:f.room.revision});}
 assert.equal(m.view().phase,'FINISHED');assert.equal(m.gymResult.outcome,'win');}

test('Boulder → five checkpoints → Cerulean → authoritative Misty win; one card only, independent trainers and private TV',t=>{
 const {s,a}=setup(t),f=seat(s,a),before=existingData(s);
 assert.equal(route(s).status,'locked');assert.throws(()=>enroll(s),/previous badge/);assert.throws(()=>select(f,'cascade'),/not open/);
 select(f,'boulder');start(f);win(f);assert.equal(route(s).status,'ready');assert.equal(s.gymProgress(id).badges.length,1);
 f.rooms.lobby(f.room,f.identity);enroll(s);assert.equal(route(s).status,'travelling');
 assert.throws(()=>claim(s,'card'),/Reach/);
 for(let i=0;i<5;i++){
  const amount=(i+1)*10000;credit(s,amount,i+1);const milestone=E.MILESTONES[i].id,requestId=randomUUID(),receipt=claim(s,milestone,requestId);
  assert.deepEqual(claim(s,milestone,requestId),receipt);assert.deepEqual(claim(s,milestone),receipt);
  assert.throws(()=>claim(s,E.MILESTONES[(i+1)%5].id,requestId),/already used/);
  if(i<4)assert.equal(s.gymProgress(id).gyms[1].available,false);
 }
 assert.equal(route(s).status,'arrived');assert.equal(s.gymProgress(id).gyms[1].available,true);assert.equal(s.gymProgress(other).gyms[1].available,false);
 assert.equal(s.summary(other).expedition.routes[0].progress,0);assert.equal(s.gymProgress(id).badges.length,1);
 const card=route(s).milestones[2].receipt.reward.card,after=existingData(s),expected=structuredClone(before);
 const owned=expected.inventory.find(r=>r.profile_id===id&&r.card===card);if(owned)owned.count++;else expected.inventory.push({profile_id:id,card,count:1});
 assert.deepEqual(JSON.parse(JSON.stringify(after)),expected);assert.equal(route(s).milestones[0].receipt.reward.ownedCard,false);
 select(f,'cascade');assert.equal(f.room.players[1].name,'Misty');assert.equal(f.room.players[1].customDeck.name,'Cerulean Current');start(f);
 const host=f.rooms.view(f.room,f.rooms.identify(f.room,f.room.hostToken));assert.equal(host.challenge.venue,'cerulean');assert.equal(host.expedition,undefined);assert.doesNotMatch(JSON.stringify(host),/journeyId|totalUnits|consentVersion|expedition-test-ash/);
 win(f,'Staryu');assert.equal(s.gymProgress(id).badges.length,2);assert.equal(route(s).status,'badge-earned');assert.equal(f.room.match.gymResult.badgeAwarded,true);
 f.rooms.completeChallenge(f.room);assert.equal(s.gymProgress(id).badges.length,2);f.rooms.rematch(f.room,f.identity);f.rooms.rematch(f.room,f.bot);assert.equal(f.room.players[1].demoDeckId,'cascade');win(f,'Staryu');assert.equal(f.room.match.gymResult.badgeAwarded,false);
 assert.deepEqual(existingData(s),after);
});

test('cumulative receipts deduplicate retries, overlapping sources/devices, stale revisions and missing sync; malformed data is rejected',t=>{
 let clock='2026-12-27T00:00:00Z';const {s}=setup(t,{now:()=>clock});badge(s);enroll(s);const receiptId=randomUUID(),first=credit(s,10000,1,{receiptId});
 assert.deepEqual(credit(s,10000,1,{receiptId}),first);assert.equal(credit(s,10000,2).totalUnits,10000);assert.equal(credit(s,15000,4).totalUnits,15000);
 assert.equal(credit(s,12000,3).status,'stale');assert.equal(route(s).progress,15000);
 assert.throws(()=>credit(s,25000,1,{receiptId}),/Conflicting/);assert.throws(()=>credit(s,14000,5),/decrease/);assert.throws(()=>credit(s,50001,5),/exceed/);
 assert.throws(()=>credit(s,15000,5,{rawHealthSamples:[]}),/Invalid/);assert.throws(()=>credit(s,NaN,5),/Invalid/);assert.throws(()=>credit(s,10000.5,5),/Invalid/);
 assert.throws(()=>E.receive(s,{version:1,receiptId:randomUUID(),journeyId:route(s).journeyId,consentVersion:1,revision:5,totalUnits:20000},new Set([other])),/unavailable/);
 clock='2027-02-02T00:00:00Z';assert.equal(route(s).progress,15000);assert.equal(route(s).milestones[0].receipt,null);
});

test('opt-in is per trainer, pausing retains totals, stale consent is rejected and equivalent manual progression uses the same rewards',t=>{
 const {s}=setup(t);badge(s);badge(s,other);const c=enroll(s);credit(s,10000);
 const pause={routeId,mode:'steps',optedIn:false,expectedVersion:c.consentVersion,requestId:randomUUID()},stopped=E.consent(s,id,pause);
 assert.deepEqual(E.consent(s,id,pause),stopped);assert.equal(route(s).status,'paused');assert.throws(()=>credit(s,20000,2),/consent/);
 assert.throws(()=>E.consent(s,id,{...pause,optedIn:true}),/already used/);
 E.consent(s,id,{...pause,mode:'manual',optedIn:true,expectedVersion:stopped.consentVersion,requestId:randomUUID()});
 assert.throws(()=>credit(s,20000,2,{consentVersion:1}),/consent/);assert.throws(()=>credit(s,15000,2),/five equivalent/);
 credit(s,50000,2);assert.equal(route(s).status,'arrived');assert.equal(route(s).progress,50000);assert.equal(s.summary(other).expedition.routes[0].status,'ready');
 const r=claim(s,'card');assert.equal(r.reward.count,1);assert.equal(s.balance(id),0);
});

test('additive migration and journey/claim persistence preserve badges and economy; target changes affect only new journeys',t=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'arena-expedition-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'test.sqlite');let s=new CollectionStore({file});profile(s,id);badge(s);const prior=existingData(s),earned=s.gymProgress(id).badges;
 s.close();s=new CollectionStore({file,expeditionTargets:{[routeId]:75000}});assert.deepEqual(existingData(s),prior);assert.deepEqual(s.gymProgress(id).badges,earned);enroll(s);assert.equal(route(s).target,75000);credit(s,45000);const receipt=claim(s,'card'),after=existingData(s);s.close();
 s=new CollectionStore({file,expeditionTargets:{[routeId]:50000}});t.after(()=>s.close());assert.equal(route(s).target,75000);assert.equal(route(s).progress,45000);assert.deepEqual(claim(s,'card'),receipt);assert.deepEqual(existingData(s),after);assert.equal(s.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 assert.equal(s.db.prepare("SELECT count(*) AS n FROM arena_migrations WHERE version='006-kanto-expedition'").get().n,1);
});

test('checkpoint inventory and receipt commit atomically and cannot grant packs, points or extra cards',t=>{
 const {s}=setup(t);badge(s);enroll(s);credit(s,30000);const before=existingData(s);
 s.db.exec("CREATE TRIGGER reject_expedition_receipt BEFORE INSERT ON expedition_claims BEGIN SELECT RAISE(ABORT,'test write failure'); END;");
 assert.throws(()=>claim(s,'card'),/write failure/);assert.deepEqual(existingData(s),before);s.db.exec('DROP TRIGGER reject_expedition_receipt');assert.equal(claim(s,'card').reward.count,1);
 assert.throws(()=>E.claim(s,id,{routeId,milestoneId:'card',requestId:randomUUID(),count:100}),/Invalid/);assert.throws(()=>E.claim(s,other,{routeId,milestoneId:'card',requestId:randomUUID()}),/Reach/);
 assert.deepEqual(existingData(s).packs,before.packs);assert.deepEqual(existingData(s).ledger,before.ledger);
});

test('Misty access is checked at selection, start/rematch and recording; earned badges survive opt-out and losses/draws/concessions',t=>{
 const {s,a}=setup(t),f=seat(s,a);badge(s);enroll(s);credit(s,50000);select(f,'cascade');
 // Profile substitution in an already selected lobby cannot bypass arrival.
 f.human.profileId=other;assert.throws(()=>f.rooms.startMatch(f.room),/not open/);f.human.profileId=id;
 for(const outcome of ['loss','draw','conceded','opponent_conceded']){
  f.room.players.forEach(p=>p.ready=false);start(f);
  if(outcome==='conceded')f.rooms.concede(f.room,f.identity);else if(outcome==='opponent_conceded')f.rooms.concede(f.room,f.bot);else{f.room.match.state.phase=C.GamePhase.FINISHED;f.room.match.state.winner=outcome==='draw'?C.GameWinner.DRAW:1;f.rooms.completeChallenge(f.room);}
  assert.equal(f.room.match.gymResult.outcome,outcome);assert.equal(f.room.match.gymResult.badgeAwarded,false);assert.equal(s.gymProgress(id).badges.length,1);f.rooms.lobby(f.room,f.identity);
 }
 assert.throws(()=>s.recordGymResult({matchId:randomUUID(),profileId:other,challengeId:'cascade',outcome:'win'}),/expedition/);
 start(f);win(f,'Staryu');E.consent(s,id,{routeId,mode:'steps',optedIn:false,expectedVersion:1,requestId:randomUUID()});assert.equal(s.gymProgress(id).gyms[1].available,true);
});

test('Misty owns a legal 60-card Water deck with full evolution chains, separate from ordinary demo rotation',async()=>{
 const {DEMO_DECKS}=require('../demo-decks.cjs');assert.equal(cascade.cards.length,60);assert.deepEqual(validateDeck(cascade.cards),cascade.cards);assert.equal(DEMO_DECKS.some(d=>d.id==='cascade'),false);
 const cards=cascade.cards.map(n=>require('../engine.cjs').catalog().cards.find(c=>c.fullName===n));for(const c of cards.filter(c=>c.evolvesFrom))assert.ok(cards.some(b=>b.name===c.evolvesFrom),c.name);assert.ok(cards.filter(c=>c.kind==='POKEMON').every(c=>c.types.includes('WATER')));
 const {challengePresentation,selectedVenue}=await import('../tv/gym.mjs'),{locations,qualitySettings}=await import('../tv/presentation.mjs');const room={challenge:{id:'cascade',badge:'Cascade',leader:'Misty',deckName:cascade.name,venue:'cerulean',result:{outcome:'loss'}}};
 assert.match(challengePresentation(room).result,/Misty/);assert.doesNotMatch(challengePresentation(room).result,/Brock/);assert.equal(selectedVenue(room,'moon',locations[0],locations).id,'cerulean');assert.equal(qualitySettings('auto','Amazon Silk').maxWidth,960);
});

test('a complete Misty battle uses only private legal moves and records the actual outcome without expedition side effects',t=>{
 const {s,a}=setup(t),f=seat(s,a);badge(s);enroll(s);credit(s,50000);select(f,'cascade');start(f);const before=existingData(s);let seed=271,turns=0;
 f.room.match.random=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
 while(f.room.match.view().phase!=='FINISHED'&&turns++<2400){const m=f.room.match,state=m.state,actor=state.prompts.find(p=>p.result===undefined)?.playerId||state.players[state.activePlayer].id,who=actor===f.human.id?f.identity:f.bot,move=chooseDemoMove(JSON.parse(JSON.stringify(m.view(actor))),actor);assert.ok(move);f.rooms.move(f.room,who,{...move,revision:f.room.revision,requestId:randomUUID()});}
 assert.equal(f.room.match.view().phase,'FINISHED');assert.equal(f.room.match.gymResult.badgeAwarded,f.room.match.view().winner===f.human.id);assert.deepEqual(existingData(s),before);
});
