import type {Card} from './types';
export type LibraryCard=Card&{dex:number|null;basicEnergy:boolean};
export function deckIssues(cards:string[],catalog:LibraryCard[]):string[]{
 const byId=new Map(catalog.map(c=>[c.fullName,c])),issues:string[]=[],counts=new Map<string,number>();
 if(cards.length!==60)issues.push(`${cards.length}/60 cards · ${cards.length<60?`${60-cards.length} to add`:`remove ${cards.length-60}`}`);
 if(cards.some(id=>!byId.has(id)))issues.push('Some cards are not in this server’s library.');
 if(!cards.some(id=>{const c=byId.get(id);return c?.kind==='POKEMON'&&c.stage==='BASIC';}))issues.push('Add at least one Basic Pokémon.');
 for(const id of cards){const c=byId.get(id);if(c&&!c.basicEnergy)counts.set(c.name,(counts.get(c.name)||0)+1);}
 for(const [name,n] of counts)if(n>4)issues.push(`${name}: maximum four copies.`);
 return issues;
}
export function missingEvolutions(cards:string[],catalog:LibraryCard[]){
 const included=catalog.filter(c=>cards.includes(c.fullName));return included.filter(c=>c.evolvesFrom&&!included.some(base=>base.name===c.evolvesFrom)).map(c=>`${c.name} needs ${c.evolvesFrom}`);
}

export function savedDeckIssue(deck:{cards:string[]},catalog:LibraryCard[],inventory:Record<string,number>){
 const issue=deckIssues(deck.cards,catalog)[0];if(issue)return issue;
 const counts:Record<string,number>={};
 for(const card of deck.cards){counts[card]=(counts[card]||0)+1;if(counts[card]>(inventory[card]||0))return 'Includes cards you do not own.';}
 return null;
}
