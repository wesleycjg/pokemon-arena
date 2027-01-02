import type {SavedDeck} from './deckStorage';
export function selectedSavedDeck(decks:SavedDeck[],selected?:{name:string;cards:string[]}|null){
 if(!selected)return null;
 const key=(cards:string[])=>JSON.stringify([...cards].sort()),cards=key(selected.cards);
 return decks.find(d=>d.name===selected.name&&key(d.cards)===cards)?.id||null;
}
