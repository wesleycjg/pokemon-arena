const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Match,C}=require('../engine.cjs'),{MatchInsights,saveReport,history}=require('../insights.cjs');
const {CollectionStore}=require('../collection.cjs'),{Rooms}=require('../rooms.cjs');
const {finishTurn,profile,existingData}=require('./support/gym-fixture.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs');
const {get}=require('./support/modern-audit.cjs');
const match=()=>{const m=new Match([{id:1,name:'Test',deck:'ember'},{id:2,name:'Other',deck:'tide'}]);finishTurn(m);for(const p of m.state.players)p.prizes=Array.from({length:6},()=>{const l=new C.CardList();l.cards=[get('Basic Fire Energy')];return l;});return m;};
const finish=m=>{for(let n=0;n<12&&m.view().phase!=='FINISHED';n++){const move=chooseDemoMove(m.view(1),1);assert.ok(move);m.act(1,move);}assert.equal(m.view().phase,'FINISHED');m.captureEnding();return m.insights.report(m.id,m.view());};

test('a real winning attack records the source print and move, survives report save, and never changes the economy',t=>{
 const m=match(),source=m.view().players[0].active.card.fullName;m.act(1,{type:'attack',name:'Steady Firebreathing'});const report=finish(m);
 assert.deepEqual(report.finisher,{player:1,card:source,attack:'Steady Firebreathing',target:m.view().players[1].discard.find(c=>c.name==='Onix').fullName,turn:5});
 assert.equal(m.insights.report(m.id,m.view()),report);
 const store=new CollectionStore();t.after(()=>store.close());profile(store);const before=existingData(store);
 saveReport(store,report,[{id:1,profileId:'test-ash'}]);assert.deepEqual(history(store,'test-ash')[0].finisher,report.finisher);assert.deepEqual(existingData(store),before);
});
test('checkup poison after attack damage has no falsely credited finishing Pokémon',()=>{
 const m=match(),p=m.state.players[0],o=m.state.players[1];o.active.damage=100;o.active.specialConditions=[C.SpecialCondition.POISONED];
 const attack=new C.AttackEffect(p,o,{name:'Earlier hit',damage:'10',cost:[],text:''},p.active);
 m.store.reduceEffect(m.state,new C.DealDamageEffect(attack,10));assert.equal(o.active.damage,110);
 m.act(1,{type:'pass'});const report=finish(m);assert.equal(report.finisher,undefined);assert.equal(report.ending.kind,'no-pokemon');
});
test('finisher survives a source-slot swap but is omitted for stale, unproven, self-inflicted and non-knockout endings',()=>{
 const m=match(),p=m.state.players[0],o=m.state.players[1],source=p.active.getPokemonCard().fullName;
 m.state.phase=C.GamePhase.ATTACK;const attack=new C.AttackEffect(p,o,{name:'Test pivot',damage:'30',cost:[],text:''},p.active);
 m.store.reduceEffect(m.state,new C.DealDamageEffect(attack,30));const old=p.active;p.active=p.bench[0];p.bench[0]=old;
 // The immutable source print was captured at damage time, not inferred from the new Active slot.
 m.store.reduceEffect(m.state,new C.KnockOutEffect(o,o.active));
 assert.equal(m.insights.events.findLast(e=>e.kind==='knockout').sourceCard,source);
 const ko={kind:'knockout',turn:5,player:1,target:2,card:'Target',sourcePlayer:1,sourceCard:source,attackName:'Test pivot'};
 const game={phase:'FINISHED',winner:1,turn:5,ending:{kind:'no-pokemon',turn:5,conditions:[{kind:'no-pokemon',player:2}]}};
 const report=(event=ko,g=game)=>{const i=new MatchInsights([{id:1,name:'Test'},{id:2,name:'Other'}]);i.event(event);return i.report(randomUUID(),g);};
 assert.ok(report().finisher);
 for(const kind of ['concession','deck-out','draw','unknown'])assert.equal(report(ko,{...game,ending:{...game.ending,kind}}).finisher,undefined);
 for(const event of [{...ko,turn:4},{...ko,sourcePlayer:2},{...ko,sourceCard:undefined},{...ko,kind:'damage'},{...ko,attackName:undefined}])assert.equal(report(event).finisher,undefined);
 assert.equal(report(ko,{...game,winner:'draw'}).finisher,undefined);
 assert.equal(report(ko,{...game,ending:{kind:'multiple',turn:5,conditions:[{kind:'deck-out',player:2}]}}).finisher,undefined);
});
test('room portraits use a public artwork key tied to the paired profile, never its display name or credentials',t=>{
 const store=new CollectionStore();t.after(()=>store.close());const a=store.claim('wesley',store.initialPairing.wesley),b=store.claim('taryn',store.initialPairing.taryn),rooms=new Rooms({collections:store}),room=rooms.create();
 const ids=[a,b].map(a=>{const p=rooms.join(room,'Renamed','ember',randomUUID()),id=rooms.identify(room,p.token);rooms.linkProfile(room,id,a.token);return id;});
 const before=existingData(store);ids.forEach(id=>{const view=rooms.view(room,id);assert.deepEqual(view.players.map(p=>p.avatarId),['wesley','taryn']);for(const p of view.players){assert.equal(p.token,undefined);assert.equal(p.profileId,undefined);assert.equal(p.inventory,undefined);}});assert.deepEqual(existingData(store),before);
 const guest=rooms.create(),p=rooms.join(guest,'Wesley','ember',randomUUID());assert.equal(rooms.view(guest,rooms.identify(guest,p.token)).players[0].avatarId,undefined);
});
