const C = require('../../packages/common/dist/cjs');
const definitions = require('./cards.json');
const type = name => C.CardType[name === 'Darkness' ? 'DARK' : name.toUpperCase()];
const usable = new Set(['Tranquil Flower', 'Revealing Echo', 'Rocket Call', 'Zooming Draw', 'Mysterious Comet', 'Transformative Start', 'Voraciousness', 'Restart', 'Strange Behavior', 'Balloon Therapy', 'Quick Search']);
function fields(data) {
  return {name:data.name, fullName:data.fullName, set:data.set,
    rarity:data.rarity,shiny:!!data.shiny,arenaShiny:!!data.arenaShiny,artworkBase:data.artworkBase,originalCard:data.originalCard,tera:data.subtypes.includes('Tera'),
    modern151:true, artworkFormat:'png', artworkUrl:data.art, species:data.species, dex:data.dex,
    printedHp:data.hp||0,shinyHpBonus:data.kind==='Pokémon'&&data.shiny?10:0,hp:(data.hp||0)+(data.kind==='Pokémon'&&data.shiny?10:0), cardTypes:data.types.map(type), stage:data.subtypes.includes('Stage 2')?C.Stage.STAGE_2:data.subtypes.includes('Stage 1')?C.Stage.STAGE_1:C.Stage.BASIC,
    evolvesFrom:data.evolvesFrom||'', retreat:Array(data.retreat).fill(C.CardType.COLORLESS),
    weakness:(data.weaknesses||[]).map(w=>({type:type(w.type)})), resistance:(data.resistances||[]).map(r=>({type:type(r.type),value:Number(r.value)})),
    attacks:(data.attacks||[]).map(a=>({name:a.name,cost:a.cost.map(type),damage:a.damage||'',text:a.text||'',useOnBench:a.name==='Dimensional Hand'})),
    powers:(data.abilities||[]).map(p=>({name:p.name,text:p.text,powerType:C.PowerType.ABILITY,useWhenInPlay:usable.has(p.name)})),
    text:(data.rules||[]).join('\n'), tags:data.subtypes.includes('ex')?[C.CardTag.POKEMON_EX]:[]};
}
class ModernPokemon extends C.PokemonCard {constructor(data){super();Object.assign(this,fields(data));} reduceEffect(_store,state){return state;}}
class ModernTrainer extends C.TrainerCard {constructor(data){super();Object.assign(this,fields(data));this.trainerType=data.subtypes.includes('Supporter')?C.TrainerType.SUPPORTER:data.subtypes.includes('Stadium')?C.TrainerType.STADIUM:data.subtypes.includes('Pokémon Tool')?C.TrainerType.TOOL:C.TrainerType.ITEM;this.useWhenInPlay=!!this.hp||this.trainerType===C.TrainerType.STADIUM;} reduceEffect(_store,state){return state;}}
class ModernEnergy extends C.EnergyCard {constructor(data){super();Object.assign(this,fields(data));this.energyType=C.EnergyType.BASIC;this.provides=data.types.map(type);} reduceEffect(_store,state){return state;}}
const cards=[...definitions,...require('../breeding-catalog.cjs').editions(definitions)].map(d=>new (d.kind==='Pokémon'?ModernPokemon:d.kind==='Trainer'?ModernTrainer:ModernEnergy)(d));
const expand=entries=>entries.flatMap(([name,count])=>Array(count).fill(cards.find(c=>c.name===name).fullName));
const trainers=[["Bill's Transfer",4],["Daisy's Help",4],['Switch',4],['Energy Sticker',4],["Giovanni's Charisma",4],['Leftovers',2],['Big Air Balloon',2]];
const decks=[
  {id:'ember',name:'Ember 151',type:'Fire',description:'Charmander, Charizard ex & Magmar',cards:expand([['Charmander',4],['Charmeleon',3],['Charizard ex',2],['Magmar',3],['Ponyta',2],['Rapidash',2],...trainers,['Basic Fire Energy',20]])},
  {id:'tide',name:'Tidal 151',type:'Water',description:'Squirtle, Blastoise ex & Dewgong',cards:expand([['Squirtle',4],['Wartortle',3],['Blastoise ex',2],['Seel',3],['Dewgong',2],['Lapras',2],...trainers,['Basic Water Energy',20]])}
];
module.exports={cards,decks,definitions,type};
