// Arena Shiny editions reuse the original artwork, attacks, names and evolution
// rules. The catalog applies the shared +10 shiny HP rule. Never in booster pools.
function editions(definitions){
 const pokemon=d=>d.kind==='Pokémon';
 const shinySpecies=new Set(definitions.filter(d=>pokemon(d)&&d.shiny).map(d=>d.dex));
 return definitions.filter(d=>pokemon(d)&&!d.shiny&&!shinySpecies.has(d.dex)).map(d=>({...structuredClone(d),
  id:`arena-shiny-${d.id}`,fullName:`${d.fullName} ARENA SHINY`,set:'ARENA',rarity:'Arena Shiny',shiny:true,
  arenaShiny:true,artworkBase:d.fullName,originalCard:d.fullName}));
}
module.exports={editions};
