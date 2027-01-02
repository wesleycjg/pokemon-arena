const C=require('../packages/common/dist/cjs');
// Wizards Black Star Promo 9. Display descriptions are paraphrased; rules follow the card.
class Mew extends C.PokemonCard {
 constructor(){super();Object.assign(this,{name:'Mew',fullName:'Mew PR9',set:'PR9',stage:C.Stage.BASIC,hp:50,cardTypes:[C.CardType.PSYCHIC],weakness:[{type:C.CardType.PSYCHIC}],retreat:[C.CardType.COLORLESS],
 attacks:[{name:'Psywave',cost:[C.CardType.PSYCHIC],damage:'10×',text:'Deal 10 damage for every Energy card attached to the opposing Active Pokémon.'},
 {name:'Devolution Beam',cost:[C.CardType.PSYCHIC,C.CardType.PSYCHIC],damage:'',text:'Choose an evolved Pokémon on either side. Return its top Evolution to its owner’s hand and clear its Special Conditions and attack effects.'}]});}
 reduceEffect(store,state,effect){
  if(effect instanceof C.AttackEffect&&effect.attack===this.attacks[0]){effect.damage=10*C.StateUtils.getOpponent(state,effect.player).active.energies.cards.length;}
  if(effect instanceof C.AttackEffect&&effect.attack===this.attacks[1]){
   const blocked=[];let eligible=false;
   for(const p of state.players)p.forEachPokemon(p===effect.player?C.PlayerType.BOTTOM_PLAYER:C.PlayerType.TOP_PLAYER,(slot,card,target)=>{if(slot.getPokemons().length<2)blocked.push(target);else eligible=true;});
   if(!eligible)return state;
   return store.prompt(state,new C.ChoosePokemonPrompt(effect.player.id,C.GameMessage.CHOOSE_POKEMON_TO_DISCARD_CARDS,C.PlayerType.ANY,[C.SlotType.ACTIVE,C.SlotType.BENCH],{min:1,max:1,allowCancel:false,blocked}),result=>{
    const slot=result?.[0];if(!slot)return;const owner=C.StateUtils.findOwner(state,slot),top=slot.getPokemons().at(-1);slot.pokemons.moveCardTo(top,owner.hand);slot.clearEffects();
   });
  }return state;
 }
}
module.exports={Mew};
