const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fixture,get,dummy,setSlot,C,LIBRARY}=require('./support/modern-audit.cjs');
const attacker=attack=>LIBRARY.find(c=>c.attacks?.some(a=>a.name===attack));
const make=(attack,coins=[])=>fixture(attacker(attack).fullName,coins);
const mark=(slot,key,turn=5)=>slot.marker.addMarker(`151:${key}:${turn}`,slot.getPokemonCard());

for(const attack of ['Collect','Package Deal','Triple Draw','Splashy Splash'])for(const count of [0,1])test(`${attack}: short deck draws only available cards`,()=>{
 const f=make(attack,[true,true,false]);f.p.deck.cards=Array.from({length:count},()=>get('Basic Water Energy'));
 const r=f.run(attack);assert.equal(r.p.hand.cards.length,count);assert.equal(r.p.deck.cards.length,0);
 const logs=f.m.view(1).logs.filter(l=>l.draw);
 assert.equal(logs.length,count?1:0);if(count)assert.deepEqual(logs[0].draw,{player:1,count:1,source:attack});
});
for(const attack of ['Collect','Fly','Twin Cannons','Raging Smash','Poltergeist','Tentacular Panic','Rock Cannon'])test(`${attack}: bonuses cannot turn zero damage into a hit`,()=>{
 const f=make(attack);mark(f.p.active,'bonus120');const r=f.run(attack);assert.equal(r.o.active.damage,0);
});
test('targeted damage applies active-only modifiers once, before weakness',()=>{
 const f=make('Dual Splash');mark(f.p.active,'bonus120');mark(f.p.active,'minus20');
 f.o.active.getPokemonCard().weakness=[{type:f.p.active.getPokemonCard().cardTypes[0]}];
 const r=f.run('Dual Splash');assert.equal(r.o.active.damage,300);assert.equal(r.o.bench[0].damage,50);
});
test('Helpful Slash must attach an available Grass Energy to an existing bench',()=>{
 const f=make('Helpful Slash');f.p.discard.cards=[get('Basic Grass Energy')];f.m.act(1,{type:'attack',name:'Helpful Slash',slot:0});
 const q=f.m.view(1).prompts[0];assert.equal(q.min,1);assert.equal(q.max,1);
 assert.throws(()=>f.m.act(1,{type:'resolve',promptId:q.id,result:[]}));
 f.resolve();assert.equal(f.m.state.players[0].bench[0].energies.cards[0].name,'Basic Grass Energy');
});
for(const mode of ['no Energy','no Bench'])test(`Helpful Slash still deals damage with ${mode}`,()=>{
 const f=make('Helpful Slash');if(mode==='no Bench'){f.p.bench.forEach(s=>s.pokemons.cards=[]);f.p.discard.cards=[get('Basic Grass Energy')];}
 assert.equal(f.run('Helpful Slash').o.active.damage,20);
});
for(const equal of [true,false])test(`Mimic Barrier uses the opposing Active's Energy for a bench attacker: equal=${equal}`,()=>{
 const f=make('Dimensional Hand');f.p.bench[2]=f.p.active;f.p.active=new C.PokemonSlot();setSlot(f.p.active,dummy('Own active'));
 f.p.active.energies.cards=[get('Basic Psychic Energy')];setSlot(f.o.active,'Mr. Mime');f.o.active.getPokemonCard().hp=2000;f.o.active.getPokemonCard().resistance=[];
 f.o.active.energies.cards=Array.from({length:equal?1:2},()=>get('Basic Water Energy'));
 assert.equal(f.run('Dimensional Hand',undefined,3).o.active.damage,equal?0:120);
});
test('protected Bye-Bye Flight target keeps its cards and effects',()=>{
 const f=make('Bye-Bye Flight');setSlot(f.o.bench[0],'Charmeleon PAF 110');mark(f.o.bench[0],'bonus120',7);f.o.bench[0].damage=20;
 const r=f.run('Bye-Bye Flight');assert.equal(r.o.bench[0].getPokemonCard().name,'Charmeleon');assert.equal(r.o.bench[0].damage,20);assert.ok(r.o.bench[0].marker.hasMarker('151:bonus120:7'));
});
for(const protectedSource of [false,true])test(`Reflective Barrier counters respect attack-effect immunity: ${protectedSource}`,()=>{
 const f=fixture(protectedSource?'Charmeleon PAF 110':dummy('Attacker'));const a=f.p.active.getPokemonCard();a.hp=2000;a.attacks=[{name:'Test hit',cost:[],damage:'40',text:''}];mark(f.o.active,'reflect');
 const r=f.run('Test hit');assert.equal(r.o.active.damage,40);assert.equal(r.p.active.damage,protectedSource?0:40);
});
for(const attack of ['Bubble','Super Singe','Withdraw','Defensive Posture','Swim Freely','Agility','Fly'])test(`${attack}: tails does not apply its conditional effect`,()=>{
 const f=make(attack);const r=f.run(attack);assert.equal(r.o.active.specialConditions.length,0);assert.equal(r.p.active.marker.markers.length,0);if(attack==='Fly')assert.equal(r.o.active.damage,0);
});
for(const target of ['Kakuna','Charmeleon PAF 110'])test(`${target}: attack-effect immunity blocks status and Energy discard`,()=>{
 for(const attack of ['Singe','Hyper Beam']){const f=make(attack);setSlot(f.o.active,target);f.o.active.getPokemonCard().hp=2000;f.o.active.energies.cards=[get('Basic Water Energy')];const r=f.run(attack);assert.equal(r.o.active.specialConditions.length,0);assert.equal(r.o.active.energies.cards.length,1);}
});
test('Slow-Acting Acid triggers at the end of the opponent turn',()=>{
 const f=make('Slow-Acting Acid');f.run('Slow-Acting Acid');assert.equal(f.o.active.damage,120);f.m.act(2,{type:'pass'});f.resolve();assert.equal(f.o.active.damage,240);assert.ok(!f.o.active.marker.hasMarker('151:acid:6'));
});
test('Boundless Power blocks the next own attack and then expires',()=>{
 const f=make('Boundless Power');f.p.active.getPokemonCard().hp=2000;f.run('Boundless Power');f.m.act(2,{type:'pass'});f.resolve();assert.equal(f.m.state.turn,7);
 assert.throws(()=>f.m.act(1,{type:'attack',name:'Boundless Power',slot:0}),/cannot attack/);
 f.m.act(1,{type:'pass'});f.resolve();f.m.act(2,{type:'pass'});f.resolve();assert.equal(f.m.state.turn,9);assert.doesNotThrow(()=>f.m.act(1,{type:'attack',name:'Boundless Power',slot:0}));
});
for(const attack of ['Whirlwind','Push Down','Follow Me','Come Here Right Meow'])test(`${attack}: protected Active cannot be switched by an attack effect`,()=>{
 const f=make(attack,[true]);setSlot(f.o.active,'Kakuna');f.o.active.getPokemonCard().hp=2000;
 const r=f.run(attack);assert.equal(r.o.active.getPokemonCard().name,'Kakuna');assert.equal(r.o.bench[0].getPokemonCard().name,'Bench A');
});
