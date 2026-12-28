const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const {Match,DECKS,C,catalog,validateDeck}=require('../engine.cjs');const {Rooms}=require('../rooms.cjs');
const get=name=>C.CardManager.getInstance().getCardByName(name);
function ready(){const m=new Match([{id:1,name:'Wesley',deck:'ember'},{id:2,name:'Taryn',deck:'tide'}],max=>Math.floor(max/2),{classic:true});for(let i=0;i<80;i++){const raw=m.state.prompts.find(p=>p.result===undefined);if(!raw)break;const p=m.view(raw.playerId).prompts[0];const result=p.type==='Choose cards'?p.options.slice(0,p.min).map(o=>o.value):p.type==='Select'?0:true;m.act(raw.playerId,{type:'resolve',promptId:p.id,result});}m.state.phase=C.GamePhase.PLAYER_TURN;m.state.turn=5;return m;}
test('library has one playable card for every original species and enforces physical deck limits',()=>{
 const c=catalog(),pokemon=c.cards.filter(x=>x.kind==='POKEMON');assert.equal(pokemon.filter(c=>!c.arenaShiny).length,217);assert.equal(new Set(pokemon.map(p=>p.dex)).size,151);assert.deepEqual([...new Set(pokemon.map(c=>c.dex))].sort((a,b)=>a-b),Array.from({length:151},(_,i)=>i+1));
 for(const card of pokemon){const deck=[card.fullName,'Charmander MEW',...Array(58).fill('Basic Fire Energy SVE')];assert.equal(validateDeck(deck).length,60);}
 assert.throws(()=>validateDeck([...Array(5).fill('Pikachu MEW'),...Array(55).fill('Basic Lightning Energy SVE')]),/four/);assert.throws(()=>validateDeck(Array(60).fill('Basic Fire Energy SVE')),/Basic/);assert.throws(()=>validateDeck(['Unknown',...Array(59).fill('Basic Fire Energy SVE')]),/library/);
});
test('custom decks stay private, survive rematches and cannot change during play',()=>{
 const rooms=new Rooms(),r=rooms.create(),a=rooms.join(r,'Wesley','ember',randomUUID()),b=rooms.join(r,'Taryn','tide',randomUUID()),ia=rooms.identify(r,a.token),ib=rooms.identify(r,b.token),host=rooms.identify(r,r.hostToken);
 const custom={name:'Kanto favourites',cards:['Pikachu MEW',...Array(59).fill('Basic Lightning Energy SVE')]};rooms.configure(r,ia,{customDeck:custom});custom.cards[0]='Unknown';assert.equal(a.customDeck.cards[0],'Pikachu MEW');
 assert.equal(rooms.view(r,ia).customDeck.cards.length,60);assert.equal(rooms.view(r,ib).customDeck,null);assert.equal(rooms.view(r,host).customDeck,undefined);assert.ok(!JSON.stringify(rooms.view(r,host)).includes('Basic Lightning Energy SVE'));
 rooms.ready(r,ia);rooms.ready(r,ib);assert.throws(()=>rooms.configure(r,ia,{deck:'ember'}),/lobby/);rooms.concede(r,ia);rooms.rematch(r,ia);rooms.rematch(r,ib);assert.equal(a.customDeck.cards[0],'Pikachu MEW');
});
test('Rain Dance projects only legal Energy destinations and rejects reusing one card',()=>{
 const m=ready(),p=m.state.players[m.state.activePlayer];p.active.pokemons.cards=[get('Blastoise BS')];p.bench[0].pokemons.cards=[get('Squirtle BS')];p.bench[1].pokemons.cards=[get('Charmander BS')];p.hand.cards=[get('Water Energy BS'),get('Fire Energy BS')];
 const before=JSON.stringify(m.state);assert.ok(m.view(p.id).legalMoves.powers.some(x=>x.name==='Rain Dance'));assert.equal(JSON.stringify(m.state),before);
 m.act(p.id,{type:'power',name:'Rain Dance',slot:0});const choice=m.view(p.id).prompts[0];assert.equal(choice.type,'Attach energy');assert.equal(choice.options.length,2);assert.ok(choice.options.every(o=>o.card.name==='Water Energy'));
 const pending=JSON.stringify(m.state);assert.throws(()=>m.act(p.id,{type:'resolve',promptId:choice.id,result:choice.options.map(o=>o.value)}),/once/);assert.equal(JSON.stringify(m.state),pending);
 m.act(p.id,{type:'resolve',promptId:choice.id,result:[choice.options[0].value]});assert.equal(p.hand.cards.length,1);assert.equal(p.active.energies.cards.length,1);
});
test('Mew Psywave counts cards and Devolution Beam returns only the top Evolution',()=>{
 let m=ready(),p=m.state.players[m.state.activePlayer],op=m.state.players.find(x=>x!==p);p.active.pokemons.cards=[get('Mew PR9')];p.active.energies.cards=[get('Psychic Energy BS'),get('Psychic Energy BS')];op.active.pokemons.cards=[get('Squirtle BS'),get('Wartortle BS')];op.active.energies.cards=[get('Double Colorless Energy BS')];
 m.act(p.id,{type:'attack',name:'Psywave'});assert.equal(op.active.damage,10);
 m=ready();p=m.state.players[m.state.activePlayer];op=m.state.players.find(x=>x!==p);p.active.pokemons.cards=[get('Mew PR9')];p.active.energies.cards=[get('Psychic Energy BS'),get('Psychic Energy BS')];op.active.pokemons.cards=[get('Squirtle BS'),get('Wartortle BS')];
 m.act(p.id,{type:'attack',name:'Devolution Beam'});const q=m.view(p.id).prompts[0];const target=q.options.find(o=>o.card.name==='Wartortle');m.act(p.id,{type:'resolve',promptId:q.id,result:[target.value]});assert.equal(op.active.getPokemonCard().name,'Squirtle');assert.ok(op.hand.cards.some(c=>c.name==='Wartortle'));
});
test('damage transfer cannot knock out a target protected by the Power limit',()=>{
 const m=ready(),p=m.state.players[m.state.activePlayer];p.active.pokemons.cards=[get('Alakazam BS')];p.active.damage=20;p.bench[0].pokemons.cards=[get('Charmander BS')];p.bench[0].damage=30;
 m.act(p.id,{type:'power',name:'Damage Swap',slot:0});const q=m.view(p.id).prompts[0];const route=q.options.find(o=>o.value.to.slot===C.SlotType.BENCH);assert.ok(route);
 const before=JSON.stringify(m.state);assert.throws(()=>m.act(p.id,{type:'resolve',promptId:q.id,result:[route.value,route.value]}));assert.equal(JSON.stringify(m.state),before);m.act(p.id,{type:'resolve',promptId:q.id,result:[route.value]});assert.equal(p.bench[0].damage,40);
});
test('Fossil and Doll cards enter an empty Bench, can be discarded, and Fossils evolve',()=>{
 for(const name of ['Mysterious Fossil FO','Clefairy Doll BS']){
  const m=ready(),p=m.state.players[m.state.activePlayer];p.hand.cards=[get(name)];for(const slot of p.bench)slot.pokemons.cards=[];
  const legal=m.view(p.id).legalMoves.plays.find(x=>x.handIndex===0);assert.deepEqual(legal.slots,[1,2,3,4,5]);
  m.act(p.id,{type:'play',handIndex:0,slot:1});assert.equal(p.bench[0].getPokemonCard().fullName,name);
  assert.equal(m.view(p.id).players.find(x=>x.id===p.id).bench[0].card.playsAsPokemon,true);
  assert.ok(m.view(p.id).legalMoves.powers.some(x=>x.slot===1&&x.name==='Discard from play'));
  m.act(p.id,{type:'power',slot:1,name:'Discard from play'});let q=m.view(p.id).prompts[0];assert.equal(q.type,'Confirm');
  m.act(p.id,{type:'resolve',promptId:q.id,result:false});assert.ok(p.bench[0].getPokemonCard());
  m.act(p.id,{type:'power',slot:1,name:'Discard from play'});q=m.view(p.id).prompts[0];m.act(p.id,{type:'resolve',promptId:q.id,result:true});assert.equal(p.bench[0].getPokemonCard(),undefined);
  assert.ok(p.discard.cards.some(c=>c.fullName===name));
 }
 const m=ready(),p=m.state.players[m.state.activePlayer];p.bench[0].pokemons.cards=[get('Mysterious Fossil FO')];p.bench[0].pokemonPlayedTurn=1;p.hand.cards=[get('Kabuto FO')];
 assert.ok(m.view(p.id).legalMoves.plays.some(x=>x.handIndex===0&&x.slots.includes(1)));m.act(p.id,{type:'play',handIndex:0,slot:1});assert.equal(p.bench[0].getPokemonCard().name,'Kabuto');
 assert.ok(!m.view(p.id).legalMoves.powers.some(x=>x.slot===1&&x.name==='Discard from play'));
});
