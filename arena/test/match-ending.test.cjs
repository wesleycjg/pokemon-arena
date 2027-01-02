const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {fixture,get,setSlot,C}=require('./support/modern-audit.cjs');
const {Match}=require('../engine.cjs'),{matchEnding}=require('../match-ending.cjs');
const {MatchInsights,saveReport,history}=require('../insights.cjs'),{CollectionStore}=require('../collection.cjs');
const {profile,existingData}=require('./support/gym-fixture.cjs');
function knockout({bench=true,lastPrize=false}={}){
 const f=fixture('Onix');setSlot(f.o.active,'Magikarp');
 if(!bench)f.o.bench.forEach(s=>s.pokemons.cards=[]);
 if(lastPrize)f.p.prizes.slice(1).forEach(p=>p.cards=[]);
 f.m.act(1,{type:'attack',name:'Heavy Impact'});f.resolve();return f;
}
test('emptying a deck is not an immediate win: ending records the next required draw',()=>{
 const {m,p,o,run}=fixture('Onix');p.name='Brock';p.deck.cards=Array.from({length:5},()=>get('Basic Fighting Energy'));
 run('Thumpalanche');assert.equal(p.deck.cards.length,0);assert.equal(m.view().ending,null);assert.notEqual(m.state.phase,C.GamePhase.FINISHED);
 m.act(o.id,{type:'pass'});assert.equal(m.state.phase,C.GamePhase.FINISHED);assert.equal(m.view().winner,o.id);
 assert.equal(m.ending.kind,'deck-out');assert.match(m.ending.text,/Brock could not draw a card at the start/);assert.equal(p.getPrizeLeft(),6);assert.ok(p.active.getPokemonCard());
 const ending=m.ending,logs=m.state.logs.length;m.captureEnding();assert.equal(m.state.logs.length,logs);assert.deepEqual(m.view(1).ending,ending);assert.deepEqual(m.view(2).ending,ending);assert.match(m.view().logs.at(-1).text,/Match ended: Brock/);
});
test('one knockout with a Bench continues; no Pokémon, last Prize and combined wins are distinguished',()=>{
 const playing=knockout();assert.notEqual(playing.m.state.phase,C.GamePhase.FINISHED);assert.equal(playing.m.ending,undefined);
 const empty=knockout({bench:false});assert.equal(empty.m.ending.kind,'no-pokemon');assert.deepEqual(empty.m.ending.conditions,[{kind:'no-pokemon',player:2}]);
 const prize=knockout({lastPrize:true});assert.equal(prize.m.ending.kind,'prizes');assert.deepEqual(prize.m.ending.conditions,[{kind:'prizes',player:1}]);
 const both=knockout({bench:false,lastPrize:true});assert.equal(both.m.ending.kind,'multiple');assert.match(both.m.ending.text,/took all their Prize cards/);assert.match(both.m.ending.text,/no Pokémon left in play/);
});
test('simultaneous knockouts produce an authoritative draw explanation',()=>{
 const {m,p,o,resolve}=fixture('Onix');for(const player of [p,o]){player.bench.forEach(s=>s.pokemons.cards=[]);player.active.damage=player.active.getPokemonCard().hp;}
 m.act(p.id,{type:'pass'});resolve();m.captureEnding();
 assert.equal(m.view().winner,'draw');assert.equal(m.ending.kind,'draw');assert.equal(m.ending.conditions.filter(c=>c.kind==='no-pokemon').length,2);assert.match(m.ending.text,/Both trainers/);
});
test('concession overrides undealt setup cards; unfinished and historical missing reasons are not invented',()=>{
 const m=new Match([{id:1,name:'Test A',deck:'ember'},{id:2,name:'Test B',deck:'tide'}]);assert.equal(matchEnding(m.state),null);m.concede(1);assert.equal(m.ending.kind,'concession');assert.equal(m.ending.text,'Test A conceded the match.');assert.equal(m.view().winner,2);
 const f=fixture('Onix');f.m.state.phase=C.GamePhase.FINISHED;f.m.state.winner=0;assert.equal(matchEnding(f.m.state).kind,'unknown');
 const old=new MatchInsights([{id:1,name:'Test'}]).report('old',{phase:'FINISHED',winner:1,turn:1});assert.equal(old.ending,undefined);
});
test('end reason and final log persist once across reopen without changing household economy',t=>{
 const {mkdtempSync,rmSync}=require('node:fs'),{tmpdir}=require('node:os'),{join}=require('node:path');const dir=mkdtempSync(join(tmpdir(),'arena-ending-')),file=join(dir,'isolated.sqlite');let store=new CollectionStore({file});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});profile(store);const before=existingData(store);
 const m=new Match([{id:1,name:'Test Ash',deck:'ember'},{id:2,name:'Brock',deck:'tide'}]);m.concede(2);
 const report=m.insights.report(randomUUID(),m.view());assert.equal(report.events.filter(e=>e.kind==='finish').length,1);assert.equal(report.events.at(-1).name,'Brock conceded the match.');assert.equal(m.insights.report(m.id,m.view()),report);
 const players=[{profileId:'test-ash',id:1}];saveReport(store,report,players);saveReport(store,report,players);store.close();store=new CollectionStore({file});
 assert.deepEqual(history(store,'test-ash')[0].ending,m.ending);assert.equal(history(store,'test-ash').length,1);assert.equal(history(store,'wesley').length,0);assert.deepEqual(existingData(store),before);
 const saved=JSON.parse(store.db.prepare('SELECT report FROM match_reports').get().report);assert.equal(saved.events.filter(e=>e.kind==='finish').length,1);
});
