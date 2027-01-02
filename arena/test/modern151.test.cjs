const {test}=require('node:test');const assert=require('node:assert/strict');
const {Match,C,LIBRARY,catalog,DECKS,validateDeck}=require('../engine.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs');
const get=name=>LIBRARY.find(c=>c.fullName===name)||LIBRARY.find(c=>c.name===name);
function rng(seed){return max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};}
function ready(){const m=new Match([{id:1,name:'W',deck:'ember'},{id:2,name:'T',deck:'tide'}],rng(123));for(let i=0;i<100&&m.state.phase===C.GamePhase.SETUP;i++){const p=m.state.prompts.find(p=>p.result===undefined);m.act(p.playerId,chooseDemoMove(m.view(p.playerId),p.playerId));}m.state.turn=5;return m;}
function field(m,own,other='Blastoise ex'){
 const p=m.state.players[m.state.activePlayer],o=m.state.players.find(x=>x!==p);
 p.active.pokemons.cards=[get(own)];o.active.pokemons.cards=[get(other)];
 for(const player of [p,o]){player.active.damage=0;player.active.specialConditions=[];player.active.marker.markers=[];player.active.energies.cards=[];
  player.hand.cards=[];player.discard.cards=[];player.bench.forEach((s,i)=>{s.pokemons.cards=i<2?[get(i?'Pikachu':'Chansey')]:[];s.damage=0;s.energies.cards=[];});}
 return {p,o};
}
function settle(m,selector){for(let i=0;i<200;i++){const q=m.state.prompts.find(p=>p.result===undefined);if(!q)return;const view=m.view(q.playerId),p=view.prompts[0];let result=selector?.(p,view);if(result===undefined)result=chooseDemoMove(view,q.playerId)?.result;assert.notEqual(result,undefined,`Unhandled ${p.type}`);m.act(q.playerId,{type:'resolve',promptId:p.id,result});}throw Error('Too many card choices');}
test('catalog includes all 151 species, actual rare prints and shiny Kanto statistics',()=>{
 const c=catalog();assert.equal(c.cards.filter(x=>!x.arenaShiny).length,247);assert.equal(new Set(c.cards.filter(x=>x.kind==='POKEMON').map(x=>x.dex)).size,151);assert.equal(c.cards.filter(x=>x.shiny&&!x.arenaShiny).length,32);
 assert.equal(get('Bulbasaur').hp,70);assert.equal(get('Charizard ex').hp,330);assert.equal(get('Charmeleon PAF 110').printedHp,90);assert.equal(get('Charmeleon PAF 110').hp,100);assert.equal(get('Charmeleon').hp,100);
 for(const deck of DECKS)assert.equal(validateDeck(deck.cards).length,60);
 assert.throws(()=>validateDeck(['Charmander MEW','Charmander MEW 168','Charmander PAF 109','Charmander MEW','Charmander PAF 109',...Array(55).fill('Basic Fire Energy SVE')]),/four/);
});
test('modern first-turn rules block attacks and evolution but allow second-player Spearow evolution',()=>{
 const m=ready(),{p}=field(m,'Spearow');m.state.turn=1;p.active.pokemonPlayedTurn=0;p.hand.cards=[get('Fearow')];p.active.energies.cards=[get('Basic Fire Energy')];
 assert.throws(()=>m.act(p.id,{type:'attack',name:p.active.getPokemonCard().attacks[0].name}),/first/);
 assert.throws(()=>m.act(p.id,{type:'play',handIndex:0,slot:0}));
 // Failed dispatch restores the store state; refresh the player reference.
 m.state.turn=2;const fresh=m.state.players[m.state.activePlayer];assert.ok(m.view(fresh.id).legalMoves.plays.some(x=>x.handIndex===0));
 m.act(fresh.id,{type:'play',handIndex:0,slot:0});assert.equal(fresh.active.getPokemonCard().name,'Fearow');
});
test('Leech Seed heals exactly 20 and damage reduction applies after weakness',()=>{
 const m=ready(),{p,o}=field(m,'Bulbasaur');p.active.damage=40;p.active.energies.cards=[get('Basic Grass Energy'),get('Basic Grass Energy')];
 m.act(p.id,{type:'attack',name:'Leech Seed'});assert.equal(p.active.damage,20);assert.equal(o.active.damage,0);
 p.active.pokemons.cards=[get('Raichu')];const attack=new C.AttackEffect(p,o,get('Raichu').attacks[0]);
 m.store.reduceEffect(m.state,new C.DealDamageEffect(attack,40));assert.equal(o.active.damage,50); // 40 × Lightning weakness 2, then Solid Shell −30
});
test('Alakazam uses its own Bench energy without moving the Active Pokémon',()=>{
 const m=ready(),{p,o}=field(m,'Chansey','Charizard ex');p.bench[0].pokemons.cards=[get('Alakazam ex')];p.bench[0].energies.cards=[get('Basic Psychic Energy'),get('Basic Psychic Energy')];
 assert.ok(m.view(p.id).legalMoves.benchAttacks.some(x=>x.slot===1&&x.name==='Dimensional Hand'));
 m.act(p.id,{type:'attack',name:'Dimensional Hand',slot:1});assert.equal(o.active.damage,120);assert.equal(p.active.getPokemonCard().name,'Chansey');
});
test('Twin Cannons discards chosen Water Energy from the hand and ex awards two prizes',()=>{
 const m=ready(),{p,o}=field(m,'Blastoise ex','Ninetales ex');p.active.energies.cards=[get('Basic Water Energy'),get('Basic Water Energy')];p.hand.cards=[get('Basic Water Energy'),get('Basic Water Energy')];
 m.act(p.id,{type:'attack',name:'Twin Cannons'});const q=m.view(p.id).prompts[0];assert.equal(q.max,2);m.act(p.id,{type:'resolve',promptId:q.id,result:q.options.map(x=>x.value)});
 assert.equal(p.discard.cards.filter(c=>c.name==='Basic Water Energy').length,2);assert.ok(o.discard.cards.some(c=>c.name==='Ninetales ex'));assert.equal(m.view(p.id).prompts.find(q=>q.type==='Choose prize').min,2);
});
test('once-per-turn powers are per Pokémon and cannot be reused after switching',()=>{
 const m=ready(),{p}=field(m,'Dodrio');p.bench[0].pokemons.cards=[get('Dodrio')];
 m.act(p.id,{type:'power',name:'Zooming Draw',slot:0});assert.equal(p.active.damage,10);
 assert.ok(!m.view(p.id).legalMoves.powers.some(x=>x.slot===0&&x.name==='Zooming Draw'));
 assert.ok(m.view(p.id).legalMoves.powers.some(x=>x.slot===1&&x.name==='Zooming Draw'));
 p.switchPokemon(p.bench[0]);assert.ok(!m.view(p.id).legalMoves.powers.some(x=>x.slot===1&&x.name==='Zooming Draw'));
});
test('every distinct modern printed attack resolves through real engine prompts',()=>{
 const seen=new Set();let checked=0;
 for(const card of LIBRARY.filter(c=>c instanceof C.PokemonCard))for(const move of card.attacks){
  const key=JSON.stringify([card.name,card.hp,move]);if(seen.has(key))continue;seen.add(key);
  const m=ready(),{p,o}=field(m,card.fullName);p.active.energies.cards=Array.from({length:4},()=>LIBRARY.filter(c=>c instanceof C.EnergyCard&&c.set==='SVE')).flat();
  p.hand.cards=[...Array(3).fill(get('Basic Water Energy')),...Array(3).fill(get('Basic Fire Energy'))];p.discard.cards=[get('Basic Grass Energy'),get('Basic Fire Energy'),get('Basic Water Energy'),get('Pikachu')];
  o.active.energies.cards=[get('Basic Water Energy')];o.hand.cards=[get('Basic Fire Energy'),get('Pikachu'),get("Daisy's Help")];
  try{m.act(p.id,{type:'attack',name:move.name});settle(m);assert.ok([C.GamePhase.PLAYER_TURN,C.GamePhase.FINISHED].includes(m.state.phase));checked++;}
  catch(e){throw new Error(`${card.fullName} / ${move.name}: ${e.message}`,{cause:e});}
 }
 assert.ok(checked>200);
});
