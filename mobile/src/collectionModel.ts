import type {MatchReport} from './insights';
import type {LeagueProgress} from './league';
import type {DiscoveryProgress,FamilyProgress,Wishlist} from './pokedex';
import type {GymProgress} from './gym';
import type {ExpeditionProgress} from './expedition';
import type {SavedDeck} from './deckStorage';
import type {BreedingProgress} from './breeding';
export type Tier={id:string;name:string;cost:number;kind?:'energy'|'booster';cardCount?:number;guaranteed?:'rare'|'ex';odds:{rare:number;art:number;shiny:number}};
export type Pack={id:string;tier:string};
export type Receipt=Pack&{cards:string[];openedAt:string};
export type Collection={breeding?:BreedingProgress;expedition?:ExpeditionProgress;matches?:MatchReport[];league?:LeagueProgress;pokedex?:DiscoveryProgress;family?:FamilyProgress;wishlist?:Wishlist;gym?:GymProgress;id:string;name:string;starterDeck:string;defaultDeckId?:string|null;points:number;inventory:Record<string,number>;totalCards:number;uniqueCards:number;packs:Pack[];openedPacks?:Receipt[];decks:SavedDeck[];tiers:Tier[];rewardPerTask:number;history:{delta:number;reason:string;createdAt:string}[];rewardsSince:string};

// A poll started before a purchase/open must never restore an older inventory.
export function snapshotGate(){
 let revision=0;
 return {begin:()=>++revision,invalidate:()=>{revision++;},accepts:(ticket:number)=>ticket===revision};
}

// Compatibility with older arenas: a saved receipt is enough to show the reveal,
// even if a later collection refresh fails. Only apply a still-unopened pack once.
export function collectionAfterOpening(profile:Collection,receipt:Receipt):Collection{
 const inventory={...profile.inventory};
 if(profile.packs.some(p=>p.id===receipt.id))for(const name of receipt.cards)inventory[name]=(inventory[name]||0)+1;
 return {...profile,inventory,totalCards:Object.values(inventory).reduce((a,b)=>a+b,0),uniqueCards:Object.keys(inventory).filter(k=>inventory[k]>0).length,
  packs:profile.packs.filter(p=>p.id!==receipt.id),openedPacks:[receipt,...(profile.openedPacks||[]).filter(p=>p.id!==receipt.id)].slice(0,20)};
}

export function packRevealItems(receipt:Receipt){
 if(receipt.tier!=='starter')return receipt.cards.map(name=>({name,count:1,bonus:false}));
 const groups=new Map<string,number>();
 for(const name of receipt.cards.slice(0,60))groups.set(name,(groups.get(name)||0)+1);
 return [...Array.from(groups,([name,count])=>({name,count,bonus:false})),...receipt.cards.slice(60).map(name=>({name,count:1,bonus:true}))];
}
