import type {LibraryCard} from './deckRules';
import type {CardCatalog} from './cardCatalog';

export type Wishlist={version:1;keys:string[]};
export type DiscoveryProgress={species:number[];totalSpecies:number;prints:number;totalPrints:number;pokemonPrints:number;shinyPrints:number;rarePrints:number};
export type FamilyProgress={version:1;totalSpecies:number;species:number[];members:(DiscoveryProgress&{id:string;name:string})[]};
export type SpeciesEntry={id:number;name:string;prints:LibraryCard[];ownedPrints:number;copies:number;representative:LibraryCard|undefined};
export const speciesWish=(id:number)=>`species:${id}`;
export const printWish=(card:LibraryCard)=>`print:${card.fullName}`;
export const dexLabel=(id:number)=>`#${String(id).padStart(3,'0')}`;
export function speciesEntries(catalog:CardCatalog,inventory:Record<string,number>):SpeciesEntry[]{
 const grouped=new Map<number,LibraryCard[]>();
 for(const card of catalog.cards)if(card.kind==='POKEMON'&&card.dex){const list=grouped.get(card.dex)||[];list.push(card);grouped.set(card.dex,list);}
 return catalog.species.map(s=>{const prints=grouped.get(s.id)||[],owned=prints.filter(c=>(inventory[c.fullName]||0)>0);
  return {...s,prints,ownedPrints:owned.length,copies:prints.reduce((n,c)=>n+(inventory[c.fullName]||0),0),representative:owned[0]||prints[0]};});
}
export function discoveryProgress(catalog:CardCatalog,inventory:Record<string,number>):DiscoveryProgress{
 const owned=catalog.cards.filter(c=>(inventory[c.fullName]||0)>0);
 return {species:speciesEntries(catalog,inventory).filter(s=>s.ownedPrints>0).map(s=>s.id),totalSpecies:catalog.species.length,
  prints:owned.length,totalPrints:catalog.cards.length,pokemonPrints:owned.filter(c=>c.kind==='POKEMON').length,
  shinyPrints:owned.filter(c=>c.shiny).length,rarePrints:owned.filter(c=>/Rare/.test(c.rarity||'')).length};
}
function matches(name:string,id:number|null,query:string){const q=query.trim().toLowerCase();if(!q)return true;
 if(/^#?\d+$/.test(q))return id===Number(q.replace('#',''));
 return name.toLowerCase().includes(q);
}
export function filterSpecies(rows:SpeciesEntry[],query:string,filter:string,wishes:string[],discovered?:number[]){
 const found=discovered?new Set(discovered):null,wanted=new Set(wishes);
 return rows.filter(s=>matches(s.name,s.id,query)&&(filter==='All'||filter==='Wishlist'&&(wanted.has(speciesWish(s.id))||s.prints.some(c=>wanted.has(printWish(c))))||filter==='Owned'&&(found?found.has(s.id):s.ownedPrints>0)||filter==='Missing'&&!(found?found.has(s.id):s.ownedPrints>0)));
}
export function filterPrints(cards:LibraryCard[],inventory:Record<string,number>,query:string,filter:string,wishes:string[]){
 const wanted=new Set(wishes);
 return cards.filter(c=>matches(`${c.name} ${c.rarity||''} ${c.fullName}`,c.dex,query)&&(filter==='All'||filter==='Owned'&&(inventory[c.fullName]||0)>0||filter==='Rare'&&/Rare/.test(c.rarity||'')||filter==='Shiny'&&c.shiny||filter==='Wishlist'&&wanted.has(printWish(c))));
}
