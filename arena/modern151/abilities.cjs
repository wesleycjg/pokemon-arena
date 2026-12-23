const H=require('./helpers.cjs');
const {C,occupied,name,basicEnergy,error,flip,choose,target,show,shuffle,search,draw,heal,attachFrom}=H;
function* power(store,state,e){
  const p=e.player,o=C.StateUtils.getOpponent(state,p),s=e.target,a=e.power.name;
  if(!s||s.getPokemonCard()!==e.card)error('Choose the Pokémon using this Ability.');
  const unlimited=a==='Strange Behavior'||a==='Balloon Therapy';
  const used=s.arenaAbilityTurns?.[a]===state.turn;
  if(used&&!unlimited)error('This Pokémon has already used that Ability this turn.');
  if(['Tranquil Flower','Revealing Echo','Transformative Start'].includes(a)&&s!==p.active)error('This Ability needs the Active Spot.');
  if(a==='Transformative Start'&&state.turn>2)error('Transformative Start is only available on your first turn.');
  if(a==='Restart'&&p.hand.cards.length>=3)error('Restart needs fewer than 3 cards in your hand.');
  if(a==='Tranquil Flower'&&!occupied(p).some(x=>x.damage))error('None of your Pokémon need healing.');
  if(a==='Strange Behavior'&&!occupied(p).some(x=>x!==s&&x.damage))error('None of your other Pokémon have damage to move.');
  if(a==='Balloon Therapy'&&!p.hand.cards.some(c=>c.name==='Therapeutic Energy'))error('You need Therapeutic Energy in your hand.');
  if(a==='Voraciousness'&&!p.discard.cards.some(c=>c.name==='Leftovers'))error('There are no Leftovers in your discard pile.');
  if(a==='Quick Search'&&p.arenaQuickSearchTurn===state.turn)error('You have already used Quick Search this turn.');
  if(['Rocket Call','Quick Search','Transformative Start'].includes(a)&&!p.deck.cards.length)error('Your deck is empty.');
  s.arenaAbilityTurns={...s.arenaAbilityTurns,[a]:state.turn};
  switch(a){
    case 'Tranquil Flower':{const [picked]=yield* target(p,p,occupied(p).filter(x=>x.damage));heal(store,state,p,picked,60);break;}
    case 'Revealing Echo':yield* show(p,o.hand.cards,"Opponent's hand");break;
    case 'Rocket Call':yield* search(state,p,c=>c.name==="Giovanni's Charisma",1);break;
    case 'Zooming Draw':s.damage+=10;draw(store,state,p,1,a);break;
    case 'Mysterious Comet':{const [picked]=yield* target(p,o,occupied(o));if(picked&&name(picked)!=='Antique Old Amber'){picked.damage+=20;s.moveTo(p.discard);s.clearEffects();}break;}
    case 'Transformative Start':{const [card]=yield* choose(p,p.deck,c=>c instanceof C.PokemonCard&&c.stage===C.Stage.BASIC&&c.name!=='Ditto',0,1,'Choose a Basic Pokémon.');if(card){s.moveTo(p.discard);s.clearEffects();p.deck.moveCardTo(card,s.pokemons);s.pokemonPlayedTurn=state.turn;s.arenaAbilityTurns={};}yield* shuffle(p);break;}
    case 'Voraciousness':{const cards=yield* choose(p,p.discard,c=>c.name==='Leftovers',0,2,'Return Leftovers to your hand.');p.discard.moveCardsTo(cards,p.hand);break;}
    case 'Restart':draw(store,state,p,3-p.hand.cards.length,a);break;
    case 'Strange Behavior':{const [picked]=yield* target(p,p,occupied(p).filter(x=>x!==s&&x.damage));if(picked){picked.damage-=10;s.damage+=10;}break;}
    case 'Balloon Therapy':yield* attachFrom(p,p.hand,c=>c.name==='Therapeutic Energy',1,occupied(p));break;
    case 'Quick Search':p.arenaQuickSearchTurn=state.turn;yield* search(state,p,()=>true,1,{reveal:false});break;
    default:error(`No rules implementation for Ability ${a}.`);
  }
}
function* evolved(store,state,e){
  const p=e.player,o=C.StateUtils.getOpponent(state,p),s=e.target;
  for(const a of e.pokemonCard.powers||[]){
    if(a.name==='Untamed One'){p.deck.moveTo(p.discard,5);continue;}
    if(!['Semi-Blooming Energy','Fully Blooming Energy','Spirit Return','Here for Hypnosis','Infernal Reign'].includes(a.name))continue;
    const confirmed=yield new C.ConfirmPrompt(p.id,`Use ${a.name}?`);if(!confirmed)continue;
    if(a.name==='Here for Hypnosis'){if(name(o.active)!=='Antique Old Amber')o.active.addSpecialCondition(C.SpecialCondition.ASLEEP);}
    if(a.name==='Spirit Return'){const cards=yield* choose(p,o.discard,c=>c instanceof C.TrainerCard&&c.trainerType===C.TrainerType.SUPPORTER,0,1,'Return a Supporter to your opponent.');o.discard.moveCardsTo(cards,o.hand);}
    if(a.name==='Infernal Reign'){yield* attachFrom(p,p.deck,c=>basicEnergy(c,C.CardType.FIRE),3,occupied(p));yield* shuffle(p);}
    if(a.name==='Semi-Blooming Energy'||a.name==='Fully Blooming Energy'){
      const top=p.deck.top(a.name==='Semi-Blooming Energy'?3:8),list=new C.CardList();list.cards=top.slice();
      yield* show(p,top,'Cards from the top of your deck.');
      const chosen=yield* choose(p,list,basicEnergy,0,top.length,'Choose Basic Energy to attach.');
      for(const card of chosen){const [dest]=yield* target(p,p,occupied(p));p.deck.moveCardTo(card,dest.energies);}yield* shuffle(p);
    }
  }
}
function* luckyPrize(store,state,player,cards){
  if(player!==state.players[state.activePlayer]||state.phase===C.GamePhase.BETWEEN_TURNS)return;
  for(const card of cards){
    if(!card.modern151||!card.powers?.some(a=>a.name==='Lucky Bonus')||!player.hand.cards.includes(card))continue;
    const bench=player.bench.find(s=>!s.getPokemonCard());if(!bench)continue;
    if(!(yield new C.ConfirmPrompt(player.id,'Use Lucky Bonus to put Chansey onto your Bench?')))continue;
    player.hand.moveCardTo(card,bench.pokemons);bench.pokemonPlayedTurn=state.turn;bench.arenaAbilityTurns={};
    if((yield* flip(player))&&player.getPrizeLeft()){
      const prizes=yield new C.ChoosePrizePrompt(player.id,C.GameMessage.CHOOSE_PRIZE_CARD,{count:1});
      // ArenaStore's prize callback moves and resolves any further Lucky Bonus.
      for(const prize of prizes)prize.moveTo(player.hand);
    }
  }
}
module.exports={power,evolved,luckyPrize};
