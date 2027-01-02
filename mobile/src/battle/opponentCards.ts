import type {Card, Player, Slot} from '../types';

export type OpponentEntry={key:string;section:string;label:string;card:Card;slot?:Slot;count:number};
// Only public zones belong in this list. Never accept a hand, deck order or Prize identities.
export function opponentCards(player:Player,stadium?:Card|null,revealed=true):OpponentEntry[]{
 if(!revealed)return [];
 const entries:OpponentEntry[]=[];
 const grouped=(cards:Card[],section:string,prefix:string,label:string)=>{
  const counts=new Map<string,{card:Card;count:number}>();
  for(const card of cards){const old=counts.get(card.fullName);if(old)old.count++;else counts.set(card.fullName,{card,count:1});}
  for(const {card,count} of counts.values())entries.push({key:`${prefix}:${card.fullName}`,section,label,card,count});
 };
 [player.active,...player.bench].forEach((slot,index)=>{
  if(!slot.card)return;
  const label=index===0?'Active Pokémon':`Bench ${index}`,prefix=`slot:${index}:${slot.card.fullName}`;
  entries.push({key:prefix,section:'In play',label,card:slot.card,slot,count:1});
  grouped(slot.energy||[],'Attached cards',`${prefix}:energy`,`Energy on ${slot.card.name}`);
  grouped(slot.tools||[],'Attached cards',`${prefix}:tool`,`Tool on ${slot.card.name}`);
 });
 grouped(player.discard||[],'Discard pile','discard','Discarded');
 if(stadium)entries.push({key:`stadium:${stadium.fullName}`,section:'Shared stadium',label:'In play for both trainers',card:stadium,count:1});
 return entries;
}
