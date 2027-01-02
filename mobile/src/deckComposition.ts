import type {LibraryCard} from './deckRules';

export type DeckComposition={pokemon:number;trainers:number;energy:number;basics:number;unknown:number};

// Count physical copies in the complete draft, independently of browsing filters.
export function deckComposition(cards:string[],catalog:LibraryCard[]):DeckComposition{
 const byId=new Map(catalog.map(card=>[card.fullName,card]));
 const result:DeckComposition={pokemon:0,trainers:0,energy:0,basics:0,unknown:0};
 for(const id of cards){
  const card=byId.get(id);
  if(!card){result.unknown++;continue;}
  if(card.kind==='POKEMON'){result.pokemon++;if(card.stage==='BASIC')result.basics++;}
  else if(card.kind==='TRAINER')result.trainers++;
  else if(card.kind==='ENERGY')result.energy++;
 }
 return result;
}
