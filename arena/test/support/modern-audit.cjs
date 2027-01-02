const assert=require('node:assert/strict');
const {Match,C,LIBRARY}=require('../../engine.cjs');
const {ArenaStore}=require('../../modern151/store.cjs');
const get=n=>{const card=LIBRARY.find(c=>c.fullName===n)||LIBRARY.find(c=>c.name===n);assert.ok(card,`Unknown fixture card: ${n}`);return C.deepClone(card);};
const names=list=>list.cards.map(c=>c.fullName);
function dummy(name='Target'){const c=get('Chansey');Object.assign(c,{name,fullName:name,hp:2000,cardTypes:[C.CardType.COLORLESS],weakness:[],resistance:[],powers:[],tags:[],attacks:[{name:'Test hit',cost:[],damage:'40',text:''}]});return c;}
function setSlot(slot,card){slot.pokemons.cards=[typeof card==='string'?get(card):card];slot.damage=0;slot.energies.cards=[];slot.trainers.cards=[];slot.marker.markers=[];slot.specialConditions=[];slot.pokemonPlayedTurn=1;return slot;}
function fixture(card,coins=[]){
 const m=Object.create(Match.prototype);m.store=new ArenaStore({onStateChange(){}});m.random=max=>max===2?(coins.length?(coins.shift()?0:1):1):max-1;
 const s=m.state;s.rules=new C.Rules({formatName:'Arena 151'});s.phase=C.GamePhase.PLAYER_TURN;s.turn=5;s.activePlayer=0;
 for(const [id,name]of [[1,'W'],[2,'T']]){const p=new C.Player();p.id=id;p.name=name;p.bench=Array.from({length:5},()=>new C.PokemonSlot());p.prizes=Array.from({length:6},()=>{const l=new C.CardList();l.cards=[get('Basic Fire Energy')];return l;});p.deck.cards=Array.from({length:30},()=>get('Basic Water Energy'));setSlot(p.active,id===1?card:dummy());setSlot(p.bench[0],dummy('Bench A'));setSlot(p.bench[1],dummy('Bench B'));s.players.push(p);}
 const [p,o]=s.players;
 p.active.energies.cards=Array.from({length:4},()=>LIBRARY.filter(c=>c instanceof C.EnergyCard&&c.set==='SVE').map(c=>C.deepClone(c))).flat();
 const reduce=m.store.reduceEffect.bind(m.store);let atEnd;
 m.store.reduceEffect=(state,e)=>{if(e instanceof C.EndTurnEffect&&state.phase===C.GamePhase.ATTACK&&!atEnd)atEnd=C.deepClone(state);return reduce(state,e);};
 function resolve(selector=()=>undefined){
  for(let n=0;n<150;n++){
   const q=m.state.prompts.find(p=>p.result===undefined);if(!q)return;
   const v=m.view(q.playerId).prompts[0];let result=selector(v,q);
   if(result===undefined){
    if(v.type==='Show cards'||v.type==='Alert'||v.type==='Confirm')result=true;
    else if(v.type==='Select')result=v.options[0].value;
    else if(v.type==='Choose attack')result=v.options.find(x=>x.label!=='Genome Hacking')?.value||v.options[0].value;
    else{let options=v.options;if(v.differentTypes){const seen=new Set();options=options.filter(x=>{const ts=x.card?.types||[];if(ts.some(t=>seen.has(t)))return false;ts.forEach(t=>seen.add(t));return true;});}result=options.slice(0,v.max).map(x=>x.value);}
   }
   m.act(q.playerId,{type:'resolve',promptId:v.id,result});
  }throw Error('Unresolved prompts');
 }
 return {m,p,o,run(attack,selector,slot=0){m.act(p.id,{type:'attack',name:attack,slot});resolve(selector);assert.ok(atEnd,'Attack must reach turn completion');return {state:atEnd,p:atEnd.players[0],o:atEnd.players[1]};},resolve};
}
module.exports={fixture,get,dummy,setSlot,names,C,LIBRARY};
