const BONUS=10;
// The evolution stack is authoritative. No marker can leak into a replacement
// Pokémon, and several shiny stages still earn only one ten-point bonus.
function bonusFor(slot){return slot.getPokemonCard()?.modern151&&slot.pokemons.cards.some(c=>c.modern151&&c.shiny)?BONUS:0;}
module.exports={BONUS,bonusFor};
