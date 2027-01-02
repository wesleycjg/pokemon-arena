const C=require('../../packages/common/dist/cjs');
const slots=p=>[p.active,...p.bench];
const occupied=p=>slots(p).filter(s=>s.getPokemonCard());
const name=s=>s?.getPokemonCard()?.name;
const modern=s=>!!s?.getPokemonCard()?.modern151;
const has=(p,n)=>occupied(p).some(s=>name(s)===n);
const basicEnergy=(c,t)=>c instanceof C.EnergyCard&&c.energyType===C.EnergyType.BASIC&&(t===undefined||c.provides.includes(t));
const error=message=>{throw new Error(message);};
function run(store,state,generator,complete=()=>{}){
  const step=value=>{const next=generator.next(value);if(!next.done)store.prompt(state,next.value,step);else complete();};
  step();return state;
}
function* flip(player){return yield new C.CoinFlipPrompt(player.id,C.GameMessage.COIN_FLIP);}
function* flips(player,count){let heads=0;for(let i=0;i<count;i++)if(yield* flip(player))heads++;return heads;}
function* untilTails(player){let heads=0;while(yield* flip(player))heads++;return heads;}
function* choose(player,list,predicate,min,max,message='Choose cards.',extra={}){
  const available=list.cards.filter(c=>predicate(c)).length;
  if(!available||!max)return [];
  return (yield new C.ChooseCardsPrompt(player.id,message,list,{}, {min:Math.min(min,available),max:Math.min(max,available),allowCancel:false,
    blocked:list.cards.flatMap((c,i)=>predicate(c)?[]:[i]),...extra}))||[];
}
function* target(player,owner,allowed,min=1,max=1,message='Choose a Pokémon.'){
  if(!allowed.length)return [];
  const side=player===owner?C.PlayerType.BOTTOM_PLAYER:C.PlayerType.TOP_PLAYER;
  const blocked=slots(owner).flatMap((s,i)=>allowed.includes(s)?[]:[{player:side,slot:i===0?C.SlotType.ACTIVE:C.SlotType.BENCH,index:Math.max(0,i-1)}]);
  return (yield new C.ChoosePokemonPrompt(player.id,message,side,[C.SlotType.ACTIVE,C.SlotType.BENCH],{min:Math.min(min,allowed.length),max:Math.min(max,allowed.length),allowCancel:false,blocked}))||[];
}
function* show(player,cards,message='Revealed cards.') {if(cards.length)yield new C.ShowCardsPrompt(player.id,message,cards.slice());}
function* shuffle(player){const order=yield new C.ShuffleDeckPrompt(player.id,C.GameMessage.SHUFFLE_DECK);player.deck.applyOrder(order);}
function* search(state,player,predicate,count,{bench=false,attach=null,reveal=true,differentTypes=false,message='Search your deck.'}={}){
  const empty=player.bench.filter(s=>!s.getPokemonCard());
  const chosen=yield* choose(player,player.deck,predicate,0,Math.min(count,bench?empty.length:count),message,{differentTypes});
  if(reveal&&!bench&&!attach)yield* show(C.StateUtils.getOpponent(state,player),chosen,'Your opponent found these cards.');
  chosen.forEach((c,i)=>{const dest=bench?empty[i].pokemons:attach?attach.energies:player.hand;player.deck.moveCardTo(c,dest);if(bench){empty[i].pokemonPlayedTurn=state.turn;empty[i].arenaAbilityTurns={};}});
  yield* shuffle(player);return chosen;
}
function draw(store,state,player,count,source){
  const actual=Math.min(Math.max(0,count),player.deck.cards.length);
  if(!actual)return;
  player.deck.moveTo(player.hand,actual);
  store.log(state,C.GameLog.LOG_TEXT,{text:`${player.name} draws ${actual} card${actual===1?'':'s'}.`,drawPlayer:player.id,drawCount:actual,drawSource:source});
}
function* discardEnergy(player,slot,count,predicate=()=>true,optional=false,destination=player.discard){
  const chosen=yield* choose(player,slot.energies,predicate,optional?0:count,count,'Choose Energy cards.');
  slot.energies.moveCardsTo(chosen,destination);return chosen;
}
function damage(store,state,base,slot,amount,{counters=false,weakness=false}={}){
  if(!slot?.getPokemonCard())return;
  const e=new (counters?C.PutCountersEffect:weakness?C.DealDamageEffect:C.PutDamageEffect)(base,amount);e.target=slot;store.reduceEffect(state,e);
}
function heal(store,state,player,slot,amount){store.reduceEffect(state,new C.HealEffect(player,slot,amount));}
function condition(store,state,base,slot,...conditions){const e=new C.AddSpecialConditionsEffect(base,conditions.map(c=>C.SpecialCondition[c]));e.target=slot;store.reduceEffect(state,e);}
function mark(slot,key,turn,source){slot.marker.addMarker(`151:${key}:${turn}`,source);}
function marked(slot,key,turn){return slot.marker.hasMarker(`151:${key}:${turn}`);}
function attackMark(store,state,base,slot,key,turn){const e=new C.AddMarkerEffect(base,`151:${key}:${turn}`,base.source.getPokemonCard());e.target=slot;store.reduceEffect(state,e);}
class AttackSwitchEffect extends C.AbstractAttackEffect {
  constructor(base){super(base);this.type='ARENA_ATTACK_SWITCH';this.preventDefault=false;}
}
function* switchTo(player,owner,allowed=owner.bench.filter(s=>s.getPokemonCard()),attackContext=null){
  if(attackContext){
    const {store,state,base}=attackContext,e=new AttackSwitchEffect(base);e.target=owner.active;
    store.reduceEffect(state,e);if(e.preventDefault)return;
  }
  const [s]=yield* target(player,owner,allowed,1,1,'Choose the new Active Pokémon.');if(s)owner.switchPokemon(s);
}
function* attachFrom(player,list,predicate,count,allowed,min=0){
  if(!allowed.length)return;
  const chosen=yield* choose(player,list,predicate,min,count,'Choose Energy to attach.');
  for(const card of chosen){const [s]=yield* target(player,player,allowed,1,1,`Attach ${card.name} to a Pokémon.`);if(s)list.moveCardTo(card,s.energies);}
}
function* counters(store,state,base,allowed,count){for(let i=0;i<count;i++){const [s]=yield* target(base.player,base.opponent,allowed,1,1,`Place damage counter ${i+1} of ${count}.`);if(s)damage(store,state,base,s,10,{counters:true});}}
module.exports={C,slots,occupied,name,modern,has,basicEnergy,error,run,flip,flips,untilTails,choose,target,show,shuffle,search,draw,discardEnergy,damage,heal,condition,mark,marked,attackMark,switchTo,attachFrom,counters};
