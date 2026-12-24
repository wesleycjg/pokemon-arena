const {test}=require('node:test');const assert=require('node:assert/strict');
const {fixture,get,dummy,setSlot,names,C,LIBRARY}=require('./support/modern-audit.cjs');
const definitions=require('../modern151/cards.json');
const scenarios=new Map();
const add=(names,fn)=>names.split('|').forEach(n=>scenarios.set(n,fn));
const printed=a=>Number(a.damage.replace(/\D/g,''))||0;
const checks=(damage,extra=()=>{})=>({check:(r,f)=>{assert.equal(r.o.active.damage,damage,'Attack damage');extra(r,f);}});
const slots=p=>[p.active,...p.bench];
const source=(r,f)=>slots(r.p).find(s=>s.getPokemonCard()?.fullName===f.card.fullName);
const marker=(slot,key,turn=6)=>slot.marker.hasMarker(`151:${key}:${turn}`);
for(const [names,conditions]of [
 ['Dangerous Toxwhip',['CONFUSED','POISONED']],['Poison Horn|Venomous Impact|Poisonous Whip',['POISONED']],
 ['Heat Wave|Singe',['BURNED']],['Spore Ball|Icy Wind',['ASLEEP']],['Perplexing Powder|Suspicious Gas',['CONFUSED']]
])add(names,a=>checks(printed(a),r=>{for(const c of conditions)assert.ok(r.o.active.specialConditions.includes(C.SpecialCondition[c]));if(a.name==='Perplexing Powder')assert.equal(r.o.arenaNoItemsTurn,6);}));
for(const [names,condition]of [['Super Singe','BURNED'],['Bubble|Bubble Beam','PARALYZED']])add(names,a=>({...checks(printed(a),r=>assert.ok(r.o.active.specialConditions.includes(C.SpecialCondition[condition]))),coins:[true]}));
for(const [name,bonus]of [['Frog Hop',60],['Heroic Punch',150],['Tumbling Attack',20]])add(name,a=>({...checks(printed(a)+bonus),coins:[true]}));
for(const [name,number,each]of [['Stompy Stomp',2,20],['Hit Twice',2,10],['Incessant Punching',4,100],['Triple Strike',3,10],['Double Scratch',2,70]])add(name,()=>({...checks((number-1)*each),coins:[...Array(number-1).fill(true),false]}));
for(const [name,each]of [['Rock Cannon',40],['Ball Roll',30]])add(name,()=>({...checks(2*each),coins:[true,true,false]}));
for(const [name,amount]of [['Thunder',50],['Big Explosion',60],['Reckless Charge',10],['Thudding Press',30],['Monkey Beatdown',10],['Raging Punch',20]])add(name,a=>checks(printed(a),(r,f)=>assert.equal(source(r,f).damage,amount)));
for(const [name,amount]of [['Collect',1],['Package Deal',2],['Triple Draw',3]])add(name,()=>checks(0,r=>{assert.equal(r.p.hand.cards.length,amount);assert.equal(r.p.deck.cards.length,30-amount);}));
for(const [name,amount]of [['Leech Seed',20],['Spiral Drain',30],['Draining Blade',30],['Bubble Drain',30],['Sea Bathing',30],['Rest',30]])add(name,a=>({...checks(printed(a),r=>{assert.equal(r.p.active.damage,40-amount);if(name==='Rest')assert.ok(r.p.active.specialConditions.includes(C.SpecialCondition.ASLEEP));if(name==='Sea Bathing')assert.deepEqual(r.p.active.specialConditions,[]);}),setup:f=>{f.p.active.damage=40;if(name==='Sea Bathing')f.p.active.specialConditions=[C.SpecialCondition.POISONED];}}));
for(const [name,amount]of [['Fire Blast',1],['Explosive Vortex',3],['Psyslash',2],['Dynamite Fang',2]])add(name,a=>checks(printed(a),(r,f)=>{assert.equal(r.p.active.energies.cards.length,f.energy-amount);assert.equal(r.p.discard.cards.length,amount);if(name==='Dynamite Fang')assert.ok(r.p.discard.cards.every(c=>c.provides.includes(C.CardType.FIRE)));}));
for(const [name,count]of [['Mountain Mashing',1],['Mountain Ramming',1],['Mountain Chopping',2],['Hammer Arm',1]])add(name,a=>checks(printed(a),r=>{assert.equal(r.o.deck.cards.length,30-count);assert.equal(r.o.discard.cards.length,count);}));
for(const [name,amount]of [['Stiffen',30],['Shell Press',30],['Protect Charge',80]])add(name,a=>checks(printed(a),r=>assert.ok(marker(r.p.active,`reduce${amount}`))));
add('Withdraw|Defensive Posture|Swim Freely|Agility',a=>({...checks(printed(a),r=>assert.ok(marker(r.p.active,['Agility','Swim Freely'].includes(a.name)?'immune':'shield'))),coins:[true]}));
add('Teleportation Attack|Mach Turn',a=>({check:(r,f)=>{assert.equal(r.o.active.damage,printed(a));assert.equal(r.p.active.getPokemonCard().name,'Bench A');assert.equal(r.p.bench[0].getPokemonCard().fullName,f.card.fullName);}}));
add('Whirlwind|Push Down',a=>({check:r=>{assert.equal(r.o.active.getPokemonCard().name,'Bench A');assert.equal(r.o.bench[0].damage,printed(a));}}));
add('Follow Me|Come Here Right Meow',()=>({coins:[true],check:r=>assert.equal(r.o.active.getPokemonCard().name,'Bench A')}));
add('Acid Spray|Vaporize|Hyper Beam|Destructive Flame|Tentacular Return',a=>({...checks(printed(a),r=>{assert.equal(r.o.active.energies.cards.length,1);assert.equal(r.o[a.name==='Tentacular Return'?'hand':'discard'].cards[0].name,'Basic Water Energy');}),coins:[true],setup:f=>{f.o.active.energies.cards=[get('Basic Water Energy'),get('Basic Fire Energy')];}}));
for(const [name,eligible,max]of [['Free Diving',['Basic Water Energy','Basic Water Energy','Basic Water Energy'],3],['Aquatic Rescue',['Pikachu','Charmander','Ivysaur','Charizard ex'],4],['Junk Magnet',['Switch','Energy Sticker'],2]])add(name,()=>({...checks(0,r=>{assert.equal(r.p.hand.cards.length,max);assert.equal(r.p.discard.cards.length,1);assert.deepEqual(r.p.hand.cards.map(c=>c.name),eligible);}),setup:f=>{f.p.discard.cards=[...eligible.map(get),get('Basic Fire Energy')];}}));
for(const [name,amount]of [['Skill Dive',40],['Linear Attack',30],['Blazing Flight',120]])add(name,()=>({check:(r,f)=>{assert.equal(r.o.active.damage,name==='Blazing Flight'?0:amount);assert.equal(r.o.bench[0].damage,name==='Blazing Flight'?amount:0);assert.equal(r.p.active.energies.cards.length,f.energy-(name==='Blazing Flight'?2:0));}}));
const searches={
 'Call for Family':[['Pikachu','Charmander'],2,'bench'],
 'Beak Catch':[['Pikachu','Basic Fire Energy','Switch'],3,'hand'],
 'Charge':[['Basic Lightning Energy'],1,'energy'],
 'Fetch Family':[['Pikachu','Ivysaur','Charizard ex'],3,'hand'],
 'Moon-Viewing Invitation':[['Clefairy','Clefairy','Clefairy'],3,'bench'],
 'Lead':[["Daisy's Help"],1,'hand'],
 'Spread Filaments':[['Ivysaur','Bulbasaur'],2,'bench'],
 'Salt Water':[['Basic Water Energy','Basic Water Energy'],2,'energy'],
 'Gather the Crew':[['Pikachu'],1,'bench'],
 'Hop on My Back':[['Pikachu','Ivysaur'],2,'hand'],
 'Colorful Friends':[['Pikachu','Bulbasaur','Charmander'],3,'hand']
};
for(const [name,[eligible,count,dest]]of Object.entries(searches))add(name,a=>({coins:[true,true],setup:f=>{f.p.deck.cards=[...eligible.map(get),get('Switch'),get('Basic Psychic Energy')];},check:(r,f)=>{
 assert.equal(r.o.active.damage,printed(a));assert.equal(r.p.deck.cards.length,eligible.length+2-count);
 if(dest==='hand')assert.deepEqual(r.p.hand.cards.map(c=>c.name),eligible);
 if(dest==='energy')assert.equal(r.p.active.energies.cards.length,f.energy+count);
 if(dest==='bench'){const newSlots=r.p.bench.filter(s=>s.pokemonPlayedTurn===5);assert.deepEqual(newSlots.map(s=>s.getPokemonCard().name),eligible);}
 assert.ok(f.m.state.prompts.some(p=>p instanceof C.ShuffleDeckPrompt),'Search shuffles deck');
}}));
add('Growl',()=>checks(0,r=>assert.ok(marker(r.o.active,'minus20'))));
add('Blustery Wind|Blazing Destruction',a=>({...checks(printed(a),r=>{assert.equal(r.o.stadium.cards.length,0);assert.equal(r.o.discard.cards[0].name,'Cycling Road');}),setup:f=>{f.o.stadium.cards=[get('Cycling Road')];}}));
add('Burning Darkness',a=>({...checks(printed(a)+60),setup:f=>{f.o.prizes[0].cards=[];f.o.prizes[1].cards=[];}}));
add('Brave Wing',a=>({...checks(printed(a)+100),setup:f=>{f.p.active.damage=10;}}));
add('Twin Cannons',()=>({...checks(280,r=>{assert.equal(r.p.hand.cards.length,0);assert.equal(r.p.discard.cards.length,2);}),setup:f=>{f.p.hand.cards=[get('Basic Water Energy'),get('Basic Water Energy')];}}));
add('Leaf Munch',a=>({...checks(printed(a)+30),setup:f=>{f.o.active.getPokemonCard().cardTypes=[C.CardType.GRASS];}}));
add('Bye-Bye Flight',()=>({setup:f=>{f.o.bench[0].energies.cards=[get('Basic Fire Energy')];},check:(r,f)=>{assert.equal(r.o.bench[0].pokemons.cards.length,0);assert.equal(r.o.deck.cards.length,32);assert.equal(r.p.active.pokemons.cards.length,0);assert.equal(r.p.deck.cards.length,31+f.energy);}}));
add('Nadir Needle',a=>checks(printed(a)+120,r=>assert.deepEqual(new Set(r.o.active.specialConditions),new Set([C.SpecialCondition.PARALYZED,C.SpecialCondition.POISONED]))));
add('Fly',a=>({...checks(printed(a),r=>assert.ok(marker(r.p.active,'immune'))),coins:[true]}));
add('Gnaw the Wound|Second Bite|Spike Rend',a=>({setup:f=>{f.o.active.damage=20;},check:r=>assert.equal(r.o.active.damage,20+printed(a)+(a.name==='Second Bite'?60:a.name==='Spike Rend'?100:20))}));
add('Bind Down|Rumble',a=>checks(printed(a),r=>assert.ok(marker(r.o.active,'noRetreat'))));
add('Menacing Fangs',a=>({...checks(printed(a),r=>{assert.equal(r.o.hand.cards.length,1);assert.equal(r.o.discard.cards.length,2);}),setup:f=>{f.o.hand.cards=[get('Pikachu'),get('Basic Fire Energy'),get('Switch')];}}));
add('Queen Press',a=>checks(printed(a),r=>assert.ok(marker(r.p.active,'basicShield'))));
add('More Moon',a=>({...checks(printed(a)),extra:f=>{const at=f.m.state.prompts.filter(q=>q instanceof C.ChoosePrizePrompt);assert.equal(at[0].options.count,2);},setup:f=>{f.o.active.getPokemonCard().hp=50;}}));
add('Mirrored Flames',a=>checks(printed(a)+140));
add('Friend Tackle|Charismatic Drill|Tactful Tangling',a=>({...checks(printed(a)+({'Friend Tackle':90,'Charismatic Drill':140,'Tactful Tangling':60}[a.name])),setup:f=>{f.p.supporter.cards=[get(a.name==='Tactful Tangling'?"Erika's Invitation":"Giovanni's Charisma")];}}));
add('Overthink',()=>checks(0,r=>assert.equal(r.o.arenaTailsTurn,6)));
add('Thrash',a=>({...checks(printed(a)+20),coins:[true]}));
add('Rant and Rave',a=>checks(printed(a),r=>assert.ok(r.p.active.specialConditions.includes(C.SpecialCondition.CONFUSED))));
add('Raging Smash',a=>({...checks(printed(a)),coins:[true],setup:f=>{f.p.active.specialConditions=[C.SpecialCondition.CONFUSED];}}));
add('Torrid Torrent',a=>({...checks(printed(a),(r,f)=>{assert.equal(r.p.active.energies.cards.length,f.energy+2);assert.equal(r.p.discard.cards.length,1);}),setup:f=>{f.p.discard.cards=[get('Basic Fire Energy'),get('Basic Fire Energy'),get('Basic Water Energy')];}}));
add('Mind Jack',a=>checks(printed(a)+60));
add('Dimensional Hand',a=>({...checks(printed(a)),setup:f=>{f.p.bench[2]=f.p.active;f.p.active=new C.PokemonSlot();setSlot(f.p.active,dummy('Own active'));},slot:3}));
add('Slow-Acting Acid',a=>checks(printed(a),r=>assert.ok(marker(r.o.active,'acid'))));
add('Tentacular Panic',()=>({...checks(180),coins:[true,true,false]}));
add('Dynamic Roll',a=>checks(printed(a),r=>assert.ok(marker(r.p.active,'bonus120',7))));
add('Rock Blaster',a=>({...checks(printed(a)),setup:f=>{f.o.active.getPokemonCard().resistance=[{type:f.card.cardTypes[0],value:-30}];}}));
add('Big Yawn',()=>checks(0,r=>{assert.ok(r.p.active.specialConditions.includes(C.SpecialCondition.ASLEEP));assert.ok(r.o.active.specialConditions.includes(C.SpecialCondition.ASLEEP));}));
add('Laid-Back Tackle',a=>checks(printed(a)));
add('Ballistic Beak|Rage',a=>({...checks(printed(a)+(a.name==='Ballistic Beak'?60:20)),setup:f=>{f.p.active.damage=20;}}));
add('Dual Splash',()=>({check:r=>{assert.equal(r.o.active.damage,50);assert.equal(r.o.bench[0].damage,50);assert.equal(r.o.bench[1].damage,0);}}));
add('Gummy Press|Sticky Jail',a=>checks(printed(a),r=>{assert.ok(marker(r.o.active,'retreatPlus1'));if(a.name==='Sticky Jail')assert.ok(marker(r.o.active,'attackPlus1'));}));
add('Poltergeist',()=>({...checks(100),setup:f=>{f.o.hand.cards=[get('Switch'),get("Daisy's Help"),get('Pikachu')];}}));
add('Hollow Dive',a=>checks(printed(a),r=>assert.equal(r.o.bench[0].damage,30)));
add('Thumpalanche',()=>({...checks(160,r=>assert.equal(r.p.discard.cards.length,5)),setup:f=>{f.p.deck.cards=[get('Golem ex'),get('Snorlax'),get('Pikachu'),get('Switch'),get('Basic Fire Energy'),...f.p.deck.cards];}}));
add('Bang Boom Chain',a=>({...checks(printed(a)+80,r=>assert.equal(r.p.discard.cards.length,2)),setup:f=>{f.p.active.trainers.cards=[get('Leftovers')];f.p.bench[0].trainers.cards=[get('Rigid Band')];}}));
add('Psychic',a=>({...checks(printed(a)+60),setup:f=>{f.o.active.energies.cards=[get('Basic Fire Energy'),get('Basic Water Energy')];}}));
add('Bone Throw|Aqua Split',a=>checks(printed(a),r=>{assert.equal(r.o.bench[0].damage,30);assert.equal(r.o.bench[1].damage,a.name==='Aqua Split'?30:0);}));
add('Boundless Power|Aqua Slash',a=>checks(printed(a),r=>assert.ok(marker(r.p.active,'noAttack',7))));
add('Excited Punch',a=>checks(printed(a),r=>assert.ok(marker(r.p.active,'excited60',7))));
add('Tongue-Tied',a=>checks(printed(a),r=>assert.ok(marker(r.o.active,'noAttack'))));
add('Twister Kick',()=>({check:r=>{assert.equal(r.o.active.damage,10);assert.equal(r.o.bench[0].damage,10);assert.equal(r.o.bench[1].damage,10);assert.equal(r.p.active.getPokemonCard().name,'Bench A');}}));
add('Spinning Fumes|Blizzard',a=>checks(printed(a),r=>{assert.equal(r.o.bench[0].damage,10);assert.equal(r.o.bench[1].damage,10);}));
add('Blinding Ink',a=>checks(printed(a),r=>assert.ok(marker(r.o.active,'twoHeads'))));
add('Aqua Horn',a=>({...checks(printed(a)+60),setup:f=>{f.p.active.energies.cards=[get('Basic Water Energy'),get('Basic Water Energy'),get('Basic Fire Energy')];}}));
add('Swift',a=>({...checks(printed(a)),setup:f=>{f.o.active.getPokemonCard().weakness=[{type:f.card.cardTypes[0]}];f.o.active.getPokemonCard().resistance=[{type:f.card.cardTypes[0],value:-30}];f.o.active.marker.addMarker('151:shield:5',f.card);}}));
add('Psypower',()=>checks(30));
add('Helpful Slash',a=>({...checks(printed(a),r=>{assert.equal(r.p.bench[0].energies.cards[0].name,'Basic Grass Energy');assert.equal(r.p.discard.cards.length,0);}),setup:f=>{f.p.discard.cards=[get('Basic Grass Energy')];}}));
add('Heart-Stopping Kiss',()=>({setup:f=>{f.o.active.specialConditions=[C.SpecialCondition.ASLEEP];f.o.active.getPokemonCard().hp=50;},check:r=>assert.equal(r.o.active.damage,50),extra:f=>assert.ok(f.o.discard.cards.some(c=>c.name==='Target'))}));
add('Electro Combo|Flare Combo',a=>({...checks(printed(a)+(a.name==='Electro Combo'?40:80)),setup:f=>setSlot(f.p.bench[0],a.name==='Electro Combo'?'Magmar':'Electabuzz')}));
add('Reckless Throw',a=>({...checks(printed(a)+90),setup:f=>{f.o.prizes[0].cards=[];}}));
add('Splashy Splash',()=>({...checks(0,r=>{assert.equal(r.p.hand.cards.length,2);assert.equal(r.p.deck.cards.length,28);}),coins:[true,true,false]}));
add('Fighting Whirlpool|Fighting Lightning|Fighting Blaze',a=>({...checks(printed(a)+90),setup:f=>{f.o.active.getPokemonCard().tags=[C.CardTag.POKEMON_EX];}}));
add('Conversion 4',()=>({setup:f=>{f.o.active.getPokemonCard().weakness=[{type:C.CardType.FIRE}];},check:r=>assert.ok(marker(r.o.active,'weakness0',0))}));
add('Devolution Ray',a=>({...checks(printed(a),r=>{assert.equal(r.o.active.getPokemonCard().name,'Wartortle');assert.equal(r.o.hand.cards[0].name,'Blastoise ex');}),setup:f=>{f.o.active.pokemons.cards=[get('Squirtle'),get('Wartortle'),get('Blastoise ex')];f.o.active.getPokemonCard().powers=[];}}));
add('Multishot Lightning',a=>({...checks(printed(a),r=>{assert.equal(r.o.bench[0].damage,100);assert.equal(r.o.bench[1].damage,0);}),setup:f=>{f.o.bench[0].damage=10;}}));
add('Dragon Pulse',a=>checks(printed(a),r=>{assert.equal(r.p.discard.cards.length,2);assert.equal(r.p.deck.cards.length,28);}));
add('Reflective Barrier',a=>checks(printed(a),r=>assert.ok(marker(r.p.active,'reflect'))));
add('Genome Hacking',()=>({setup:f=>setSlot(f.o.active,get('Ponyta')),check:r=>{assert.equal(r.p.hand.cards.length,1);assert.equal(r.p.deck.cards.length,29);assert.equal(r.o.active.damage,0);}}));
const seen=new Set();
for(const card of definitions)for(const attack of card.attacks||[]){
 if(!attack.text)continue;const key=JSON.stringify(attack);if(seen.has(key))continue;seen.add(key);
 test(`${card.fullName}: ${attack.name} follows its printed effect`,()=>{
  const factory=scenarios.get(attack.name);assert.ok(factory,`Missing outcome assertions for ${attack.name}`);
  const spec=factory(attack),f=fixture(card.fullName,spec.coins?.slice());f.card=get(card.fullName);spec.setup?.(f);f.energy=(spec.slot?f.p.bench[spec.slot-1]:f.p.active).energies.cards.length;
  f.m.insights=new (require('../insights.cjs').MatchInsights)(f.m.state.players);f.m.store.onBattleEvent=e=>f.m.insights.event(e);f.m.insights.observe(f.m.view());
  const result=f.run(attack.name,spec.select,spec.slot);spec.check(result,f);spec.extra?.(f,result);
 });
}
test('audit covers every distinct printed attack with effect text',()=>assert.equal(seen.size,156));
