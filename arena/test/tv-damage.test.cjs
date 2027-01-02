const {test}=require('node:test'),assert=require('node:assert/strict');
const {Match,C}=require('../engine.cjs'),{finishTurn}=require('./support/gym-fixture.cjs'),{setSlot}=require('./support/modern-audit.cjs');
const slot=card=>({card,damage:0,hp:50,energy:[],conditions:[]});
const card={name:'Charmander',fullName:'Charmander BS',types:['FIRE']},water={name:'Squirtle',fullName:'Squirtle BS',types:['WATER']};
const board=()=>({phase:'PLAYER_TURN',turn:3,activePlayer:1,logs:[],hits:[],players:[{id:1,name:'Wesley',active:slot(card),bench:[],discard:[]},{id:2,name:'Taryn',active:slot(water),bench:[],discard:[]}]});
test('TV counter keeps actual knockout damage, excludes bench/recoil/older hits and deduplicates snapshots',async()=>{
 const {PublicBattleFeed}=await import('../tv/events.mjs'),feed=new PublicBattleFeed(),before=board();before.hits=[{id:3,player:1,target:2,slot:0,amount:200,name:'Ember'}];feed.observe(before,'TEST');
 const payment=structuredClone(before);payment.phase='ATTACK';payment.logs=[{id:1,kind:'LOG_PLAYER_USES_ATTACK',text:'Wesley attacks with Ember.'}];assert.deepEqual(feed.observe(payment,'TEST').cues,[]);
 const after=structuredClone(payment);after.hits.push(...[{id:4,player:1,target:2,slot:1,amount:70,name:'Ember'},{id:5,player:1,target:1,slot:0,amount:20,name:'Ember'},{id:6,player:1,target:2,slot:0,amount:90,name:'Ember'}]);after.logs.push({id:2,kind:'LOG_POKEMON_KO',text:'Squirtle is KO.'});after.players[1].active=slot(null);after.players[1].discard=[water];
 const cues=feed.observe(after,'TEST').cues;assert.deepEqual(cues.map(c=>c.kind),['attack','knockout']);assert.equal(cues[0].damage,90);assert.equal(cues[0].knockedOut,true);assert.deepEqual(feed.observe(after,'TEST').cues,[]);feed.reset();assert.deepEqual(feed.observe(after,'TEST').cues,[]);
});
test('live public hits honor weakness, identify bench targets, exclude private data and remain bounded',()=>{
 const m=new Match([{id:1,name:'A',deck:'ember'},{id:2,name:'B',deck:'tide'}]);finishTurn(m);const s=m.state,p=s.players[0],enemy=s.players[1];setSlot(enemy.active,'Bulbasaur');
 const attack=new C.AttackEffect(p,enemy,{name:'Test hit',damage:'20',cost:[],text:''},p.active);m.store.reduceEffect(s,new C.DealDamageEffect(attack,20));assert.equal(m.view().hits.at(-1).amount,40);assert.equal(m.view().hits.at(-1).slot,0);
 setSlot(enemy.bench[0],'Bulbasaur');const bench=new C.DealDamageEffect(attack,20);bench.target=enemy.bench[0];m.store.reduceEffect(s,bench);assert.equal(m.view().hits.at(-1).slot,1);
 const count=m.view().hits.length;enemy.active.marker.addMarker(`151:shield:${s.turn}`,enemy.active.getPokemonCard());m.store.reduceEffect(s,new C.DealDamageEffect(attack,20));assert.equal(m.view().hits.length,count);
 const before=JSON.stringify(m.view().hits);m.legalMoves(1);assert.equal(JSON.stringify(m.view().hits),before);assert.deepEqual(m.view(1).hits,m.view(2).hits);
 for(let i=0;i<50;i++)m.insights.event({kind:'damage',turn:3,player:1,target:2,targetSlot:0,amount:10,name:'Public move',hand:'PRIVATE',card:'DO NOT COPY'});
 const hits=m.view().hits;assert.equal(hits.length,32);assert.ok(!JSON.stringify(hits).includes('PRIVATE'));assert.ok(!JSON.stringify(hits).includes('DO NOT COPY'));assert.deepEqual(Object.keys(hits[0]).sort(),['id','turn','player','target','slot','amount','name'].sort());
});
test('legacy servers retain snapshot damage and unknown knockout hits remain unknown',async()=>{
 const {PublicBattleFeed}=await import('../tv/events.mjs');for(const ko of [false,true]){const feed=new PublicBattleFeed(),before=board();delete before.hits;feed.observe(before,'TEST');const after=structuredClone(before);after.logs=[{id:1,kind:'LOG_PLAYER_USES_ATTACK',text:'Wesley attacks with Ember.'}];if(ko){after.logs.push({id:2,kind:'LOG_POKEMON_KO',text:'Squirtle is KO.'});after.players[1].active=slot(null);after.players[1].discard=[water];}else after.players[1].active.damage=30;assert.equal(feed.observe(after,'TEST').cues[0].damage,ko?null:30);}
});
test('real TCG knockout reaches the public TV feed with its final applied hit',async()=>{
 const {PublicBattleFeed}=await import('../tv/events.mjs'),{chooseDemoMove}=require('../demo-policy.cjs');
 const m=new Match([{id:1,name:'A',deck:'ember'},{id:2,name:'B',deck:'tide'}]);finishTurn(m);const feed=new PublicBattleFeed();feed.observe(m.view(),'ISOLATED');
 m.act(1,{type:'attack',name:'Steady Firebreathing'});const cues=feed.observe(m.view(),'ISOLATED').cues;
 for(let n=0;n<10&&m.view().phase!=='FINISHED';n++){const waiting=m.view().waitingFor[0]||1;m.act(waiting,chooseDemoMove(m.view(waiting),waiting));cues.push(...feed.observe(m.view(),'ISOLATED').cues);}
 const hit=cues.find(c=>c.kind==='attack');assert.ok(hit);assert.equal(hit.damage,30);assert.equal(hit.knockedOut,true);assert.equal(m.view().players[1].active.card,null);assert.equal(cues.filter(c=>c.kind==='attack').length,1);assert.deepEqual(feed.observe(m.view(),'ISOLATED').cues,[]);
});
