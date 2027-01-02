const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {MatchInsights,saveReport,history}=require('../insights.cjs'),{CollectionStore}=require('../collection.cjs'),{Rooms}=require('../rooms.cjs'),{Match,C}=require('../engine.cjs');
const {profile,existingData,finishTurn}=require('./support/gym-fixture.cjs'),{chooseDemoMove}=require('../demo-policy.cjs');
const {get,setSlot}=require('./support/modern-audit.cjs');
test('live damage hooks record applied damage, knockouts and prizes exactly once; probes and duplicate requests add nothing',t=>{
 const store=new CollectionStore();t.after(()=>store.close());const a=profile(store),b=profile(store,'test-misty','tide'),before=existingData(store),rooms=new Rooms({collections:store}),room=rooms.create();
 const ids=[a,b].map((account,i)=>{const p=rooms.join(room,'Test',i?'tide':'ember',randomUUID()),id=rooms.identify(room,p.token);rooms.linkProfile(room,id,account.token);return id;});ids.forEach(id=>rooms.ready(room,id));finishTurn(room.match);
 const match=room.match;const n=match.insights.events.length;match.legalMoves(1);assert.equal(match.insights.events.length,n);
 const input={type:'attack',name:'Steady Firebreathing',requestId:randomUUID(),revision:room.revision};rooms.move(room,ids[0],input);while(match.view().phase!=='FINISHED')rooms.move(room,ids[0],{...chooseDemoMove(match.view(1),1),requestId:randomUUID(),revision:room.revision});rooms.move(room,ids[0],input);rooms.completeResults(room);
 const report=rooms.view(room,ids[0]).insights;assert.equal(report.players[0].damage,30);assert.equal(report.players[0].biggestHit,30);assert.equal(report.players[0].knockouts,1);assert.equal(history(store,'test-ash').length,1);assert.equal(history(store,'test-misty').length,1);assert.equal(history(store,'wesley').length,0);assert.deepEqual(existingData(store),before);
 const json=JSON.stringify(report);for(const field of ['hand','deckOrder','prompt','requestId','token','profileId'])assert.ok(!json.includes(`"${field}"`));assert.equal(history(store,'test-ash')[0].events,undefined);
 const count=store.db.prepare('SELECT count(*) n FROM match_reports').get().n;saveReport(store,match.insights.finished,room.players);assert.equal(store.db.prepare('SELECT count(*) n FROM match_reports').get().n,count);
});
test('damage totals honor weakness and shields; counters stay separate from attack damage',()=>{
 const m=new Match([{id:1,name:'A',deck:'ember'},{id:2,name:'B',deck:'tide'}]);finishTurn(m);const s=m.state,p=s.players[0],enemy=s.players[1];setSlot(enemy.active,'Bulbasaur');enemy.active.damage=0;
 const attack=new C.AttackEffect(p,enemy,{name:'Test hit',damage:'20',cost:[],text:''},p.active);m.store.reduceEffect(s,new C.DealDamageEffect(attack,20));assert.equal(m.insights.players[0].damage,40);
 const counters=new C.PutCountersEffect(attack,30);m.store.reduceEffect(s,counters);assert.equal(m.insights.players[0].damage,40);assert.equal(m.insights.events.at(-1).kind,'counters');
 enemy.active.arenaMarkers={};enemy.active.marker.addMarker(`151:shield:${s.turn}`,enemy.active.getPokemonCard());m.store.reduceEffect(s,new C.DealDamageEffect(attack,20));assert.equal(m.insights.players[0].damage,40);
});
test('reports are bounded, private, additive, recoverable after write failure and loan practice never persists',t=>{
 const store=new CollectionStore();t.after(()=>store.close());profile(store);const before=existingData(store);store.db.exec("DROP TABLE trainer_reports;DROP TABLE match_reports;DELETE FROM arena_migrations WHERE version='004-match-insights'");require('../insights.cjs').migrateInsights(store.db,store.now);assert.deepEqual(existingData(store),before);
 const make=(practice=false)=>{const i=new MatchInsights([{id:1,name:'Test'}]);for(let n=0;n<300;n++)i.event({kind:'damage',turn:1,player:1,target:2,amount:10,name:'Public move',hand:'SECRET'});return i.report(randomUUID(),{phase:'FINISHED',winner:1,turn:2},practice);};
 const report=make();assert.equal(report.events.length,256);assert.equal(report.players[0].damage,3000);assert.equal(report.truncated,true);assert.ok(!JSON.stringify(report).includes('SECRET'));
 store.db.exec("CREATE TRIGGER fail_report BEFORE INSERT ON trainer_reports BEGIN SELECT RAISE(ABORT,'test failure');END");assert.throws(()=>saveReport(store,report,[{profileId:'test-ash',id:1}]),/test failure/);assert.equal(store.db.prepare('SELECT count(*) n FROM match_reports').get().n,0);store.db.exec('DROP TRIGGER fail_report');saveReport(store,report,[{profileId:'test-ash',id:1}]);
 for(let n=0;n<35;n++)saveReport(store,make(),[{profileId:'test-ash',id:1}]);assert.equal(history(store,'test-ash').length,30);assert.equal(store.db.prepare('SELECT count(*) n FROM match_reports').get().n,30);saveReport(store,make(true),[{profileId:'test-ash',id:1}]);assert.equal(history(store,'test-ash').length,30);assert.deepEqual(existingData(store),before);
});
test('TV recap is bounded and reduced motion shows a static summary',async()=>{const {reelFrame}=await import('../tv/insights.mjs');const r={players:[{id:1,name:'Test'}],highlights:[{kind:'damage',player:1,name:'Surf',amount:100},{kind:'knockout',player:1,name:'Onix'}]};assert.match(reelFrame(r,0).text,/100 damage/);assert.match(reelFrame(r,2900).text,/knocked out/);assert.equal(reelFrame(r,90000).index,1);assert.ok(reelFrame(r,0,true).done);assert.equal(reelFrame(null,0),null);});

test('Prize accounting uses public count changes and does not disclose card identities',()=>{
 const i=new MatchInsights([{id:1,name:'Test'},{id:2,name:'Other'}]);i.observe({phase:'SETUP',players:[{id:1,prizes:6},{id:2,prizes:6}]});i.observe({phase:'PLAYER_TURN',turn:3,players:[{id:1,prizes:4},{id:2,prizes:6}]});i.observe({phase:'PLAYER_TURN',turn:3,players:[{id:1,prizes:4},{id:2,prizes:6}]});assert.equal(i.players[0].prizes,2);assert.equal(i.events.length,1);
});
test('saved reports survive reopening while unrelated profiles receive no history',t=>{
 const {mkdtempSync,rmSync}=require('node:fs'),{tmpdir}=require('node:os'),{join}=require('node:path');const dir=mkdtempSync(join(tmpdir(),'arena-insights-')),file=join(dir,'test.sqlite');let store=new CollectionStore({file});t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});profile(store);const before=existingData(store),i=new MatchInsights([{id:1,name:'Test'}]),report=i.report(randomUUID(),{phase:'FINISHED',winner:'draw',turn:9});saveReport(store,report,[{profileId:'test-ash',id:1}]);store.close();store=new CollectionStore({file});assert.equal(history(store,'test-ash')[0].winner,'draw');assert.equal(history(store,'taryn').length,0);assert.deepEqual(existingData(store),before);
});
