const H=require('./helpers.cjs');
const {C,occupied,name,basicEnergy,error,flip,choose,target,show,shuffle,draw,attachFrom,switchTo}=H;
function* trainer(store,state,e){
  const p=e.player,o=C.StateUtils.getOpponent(state,p),c=e.trainerCard;
  if(c.hp){
    if(!e.target||e.target===p.active||e.target.getPokemonCard())error('Place the Fossil on an empty Bench spot.');
    p.hand.moveCardTo(c,e.target.pokemons);e.target.pokemonPlayedTurn=state.turn;e.target.arenaAbilityTurns={};return;
  }
  switch(c.name){
    case "Bill's Transfer":{if(!p.deck.cards.length)error('Your deck is empty.');const top=p.deck.top(8),list=new C.CardList();list.cards=top;yield* show(p,top,'Top 8 cards of your deck.');const cards=yield* choose(p,list,x=>x instanceof C.PokemonCard,0,top.length,'Choose Pokémon to put into your hand.');yield* show(o,cards,'Pokémon your opponent found.');p.deck.moveCardsTo(cards,p.hand);yield* shuffle(p);break;}
    case "Daisy's Help":if(!p.deck.cards.length&&!p.getPrizeLeft())error('There are no cards to draw or look at.');draw(store,state,p,2,c.name);yield* show(p,p.prizes.flatMap(x=>x.cards),'Your remaining Prize cards.');break;
    case 'Energy Sticker':if(!(yield* flip(p)))break;yield* attachFrom(p,p.discard,basicEnergy,1,p.bench.filter(s=>s.getPokemonCard()));break;
    case "Erika's Invitation":{if(o.bench.every(s=>s.getPokemonCard()))error("Your opponent's Bench is full.");if(!o.hand.cards.length)error("Your opponent's hand is empty.");yield* show(p,o.hand.cards,"Opponent's hand");const [card]=yield* choose(p,o.hand,x=>x instanceof C.PokemonCard&&x.stage===C.Stage.BASIC,1,1,'Choose a Basic Pokémon for your opponent.');if(card){const slot=o.bench.find(s=>!s.getPokemonCard());o.hand.moveCardTo(card,slot.pokemons);slot.pokemonPlayedTurn=state.turn;slot.arenaAbilityTurns={};o.switchPokemon(slot);}break;}
    case "Giovanni's Charisma":{if(!o.active.energies.cards.length)error("Your opponent's Active Pokémon has no Energy.");const [energy]=yield* choose(p,o.active.energies,()=>true,1,1,'Return an opposing Energy to their hand.');if(energy){o.active.energies.moveCardTo(energy,o.hand);const [attach]=yield* choose(p,p.hand,x=>x instanceof C.EnergyCard,1,1,'Attach Energy to your Active Pokémon.');if(attach)p.hand.moveCardTo(attach,p.active.energies);}break;}
    case 'Grabber':{if(!o.hand.cards.length)error("Your opponent's hand is empty.");yield* show(p,o.hand.cards,"Opponent's hand");const [card]=yield* choose(p,o.hand,x=>x instanceof C.PokemonCard,1,1,'Put a Pokémon on the bottom of their deck.');if(card)o.hand.moveCardTo(card,o.deck);break;}
    case 'Switch':if(!p.bench.some(s=>s.getPokemonCard()))error('Switch needs a Pokémon on your Bench.');yield* switchTo(p,p);break;
  }
}
function* stadium(store,state,e){
  const p=e.player;if(e.stadium.name!=='Cycling Road')return;
  if(!p.hand.cards.some(c=>basicEnergy(c)))error('Cycling Road needs a Basic Energy in your hand.');
  const previousUse=p.stadiumUsedTurn;
  const [card]=yield* choose(p,p.hand,basicEnergy,1,1,'Cycling Road: discard 1 Basic Energy from your hand to draw 1 card.',{allowCancel:true});
  if(card){p.hand.moveCardTo(card,p.discard);draw(store,state,p,1,e.stadium.name);}
  else p.stadiumUsedTurn=previousUse;
}
function* discardFossil(store,state,e){
  if(!e.target||e.target.getPokemonCard()!==e.trainerCard)error('Choose the Fossil in play.');
  if(yield new C.ConfirmPrompt(e.player.id,'Discard this Fossil and its attached cards?')){e.target.moveTo(e.player.discard);e.target.clearEffects();}
}
module.exports={trainer,stadium,discardFossil};
