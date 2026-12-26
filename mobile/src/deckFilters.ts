import type {LibraryCard} from './deckRules';

export const deckTypes=[
 {id:'GRASS',label:'Grass',color:'#9ce484'},
 {id:'FIRE',label:'Fire',color:'#ffab69'},
 {id:'WATER',label:'Water',color:'#68d9ff'},
 {id:'LIGHTNING',label:'Lightning',color:'#ffe374'},
 {id:'PSYCHIC',label:'Psychic',color:'#d1a1fc'},
 {id:'FIGHTING',label:'Fighting',color:'#dbad87'},
 {id:'DARK',label:'Darkness',color:'#a0b4cc'},
 {id:'METAL',label:'Metal',color:'#cbd5df'},
 {id:'DRAGON',label:'Dragon',color:'#e7c76e'},
 {id:'COLORLESS',label:'Colorless',color:'#e2edf7'},
] as const;
export type DeckType='ALL'|typeof deckTypes[number]['id'];
type Filters={inventory:Record<string,number>;kind:LibraryCard['kind'];type:DeckType;query:string;onlyDeck:boolean;counts:ReadonlyMap<string,number>};
const aliases:Record<string,string>={LIGHTNING:'electric',DARK:'darkness',METAL:'steel',COLORLESS:'normal'};

// Quantities must not rebuild the grid. Retain removed rows for this edit session
// so a zero-count card stays under the user's finger and can be added back.
export function deckEditMembership(cards:readonly string[],retained:readonly string[]=[]):string{
 return JSON.stringify([...new Set([...retained,...cards])].sort());
}
export function deckEditCounts(membership:string):ReadonlyMap<string,number>{
 return new Map((JSON.parse(membership) as string[]).map(id=>[id,0]));
}

export function filterDeckCards(cards:LibraryCard[],filters:Filters):LibraryCard[]{
 const {inventory,kind,type,query,onlyDeck,counts}=filters;
 const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return cards.filter(card=>{
  // Ownership belongs to an exact print, not just a Pokémon's name.
  if(!(inventory[card.fullName]>0))return false;
  if(onlyDeck?!counts.has(card.fullName):card.kind!==kind)return false;
  if(type!=='ALL'&&!card.types.includes(type))return false;
  const searchable=[card.name,card.fullName,card.dex?String(card.dex):'',...card.types,...card.types.map(t=>aliases[t]||''),card.rarity||'',card.shiny?'shiny':''].join(' ').toLowerCase();
  return words.every(word=>searchable.includes(word));
 }).sort((a,b)=>(a.dex||999)-(b.dex||999)||a.name.localeCompare(b.name)||a.fullName.localeCompare(b.fullName));
}
