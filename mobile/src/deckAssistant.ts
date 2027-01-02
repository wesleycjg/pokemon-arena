import type {LibraryCard} from './deckRules';
export type DeckPlan={cards:string[];name:string;reasons:string[];warnings:string[];energy:{type:string;recommended:number;included:number}[];complete:boolean};
export type DeckSwap={out:string;into:string;reason:string};
const count=(ids:string[])=>{const m=new Map<string,number>();for(const id of ids)m.set(id,(m.get(id)||0)+1);return m;};
const battleCard=(c:LibraryCard)=>c.kind==='POKEMON'||c.playsAsPokemon;
const pretty=(v:string)=>v==='DARK'?'Darkness':v[0]+v.slice(1).toLowerCase();
export const loanInventory=(library:LibraryCard[])=>Object.fromEntries(library.map(c=>[c.fullName,c.basicEnergy?60:4]));
export function loanCards(ids:string[],owned:Record<string,number>){return [...count(ids)].flatMap(([card,n])=>n>(owned[card]||0)?[{card,count:n-(owned[card]||0)}]:[]);}
function attackCost(card:LibraryCard){
 const damaging=card.attacks.filter(a=>parseInt(a.damage)>0),options=damaging.length?damaging:card.attacks;
 return [...options].sort((a,b)=>a.cost.length-b.cost.length)[0]?.cost||[];
}
function trainerScore(c:LibraryCard){const text=c.text.toLowerCase();return (text.includes('draw')?80:0)+(text.includes('search')?60:0)+(text.includes('discard pile')?30:0)+(text.includes('switch')?20:0)+(c.trainerType==='SUPPORTER'?10:0);}
function energyPlan(chosen:LibraryCard[],library:LibraryCard[],stock:Record<string,number>){
 const weights=new Map<string,number>();let largest=0;
 for(const c of chosen.filter(c=>c.kind==='POKEMON')){const cost=attackCost(c);largest=Math.max(largest,cost.length);for(const t of cost)if(t!=='COLORLESS')weights.set(t,(weights.get(t)||0)+1);}
 const energies=library.filter(c=>c.basicEnergy);
 if(!weights.size){const preferred=[...energies].sort((a,b)=>(stock[b.fullName]||0)-(stock[a.fullName]||0))[0];if(preferred)weights.set(preferred.types[0],1);}
 const target=Math.min(20,Math.max(14,12+largest*2)),allocated=new Map<string,number>([...weights.keys()].sort().map(t=>[t,0]));
 for(let n=0;n<target;n++){const type=[...allocated.keys()].sort((a,b)=>(allocated.get(a)!/weights.get(a)!)-(allocated.get(b)!/weights.get(b)!)||a.localeCompare(b))[0];if(type)allocated.set(type,allocated.get(type)!+1);}
 return [...allocated].map(([type,recommended])=>({type,recommended,included:0}));
}
export function generateDeck(library:LibraryCard[],owned:Record<string,number>,favourites:string[]):DeckPlan{
 const selected=[...new Set(favourites)].slice(0,2).map(id=>library.find(c=>c.fullName===id&&c.kind==='POKEMON')).filter((c):c is LibraryCard=>!!c);
 const cards:string[]=[],names=new Map<string,number>(),copies=new Map<string,number>(),warnings:string[]=[],reasons:string[]=[];
 const stock=(c:LibraryCard)=>Math.max(0,Math.floor(owned[c.fullName]||0));
 const available=(c:LibraryCard)=>(copies.get(c.fullName)||0)<stock(c)&&(c.basicEnergy||(names.get(c.name)||0)<4)&&cards.length<60;
 function add(c:LibraryCard){if(!available(c))return false;cards.push(c.fullName);copies.set(c.fullName,(copies.get(c.fullName)||0)+1);names.set(c.name,(names.get(c.name)||0)+1);return true;}
 function addName(c:LibraryCard){return [c,...library.filter(p=>p.name===c.name&&p.fullName!==c.fullName).sort((a,b)=>stock(b)-stock(a)||a.fullName.localeCompare(b.fullName))].some(add);}
 function chain(c:LibraryCard,seen=new Set<string>()):LibraryCard[]|null{
  if(seen.has(c.name)||!stock(c))return null;if(!c.evolvesFrom)return [c];
  const visited=new Set([...seen,c.name]);
  for(const parent of library.filter(p=>p.name===c.evolvesFrom&&battleCard(p)).sort((a,b)=>stock(b)-stock(a)||a.fullName.localeCompare(b.fullName))){const path=chain(parent,visited);if(path)return [...path,c];}
  return null;
 }
 if(!selected.length)return {cards:[],name:'My Kanto deck',reasons:[],warnings:['Choose one or two favourite Pokémon.'],energy:[],complete:false};
 const cores:LibraryCard[][]=[];
 for(const favourite of selected){const path=chain(favourite);if(!path){warnings.push(`Cannot build ${favourite.name} yet: collect this print and its full evolution chain${favourite.evolvesFrom?` (including ${favourite.evolvesFrom})`:''}.`);continue;}cores.push(path);for(const c of path)if(!(copies.get(c.fullName)||0))add(c);reasons.push(`${favourite.name}: ${path.map(c=>c.name).join(' → ')}${path.length>1?'. Parents are included.':'. Ready to start as a Basic Pokémon.'}`);}
 if(!cores.length)return {cards:[],name:`${selected[0].name} plan`.slice(0,32),reasons,warnings,energy:[],complete:false};
 // Increase consistency across owned artwork variants without exceeding four of a name.
 for(const path of cores)for(let i=0;i<path.length;i++){const c=path[i],target=path.length===1?3:Math.max(2,4-i);while((names.get(c.name)||0)<target&&addName(c)){} }
 const coreCosts=cores.flatMap(path=>attackCost(path.at(-1)!)).filter(t=>t!=='COLORLESS');
 const compatible=(c:LibraryCard)=>attackCost(c).every(t=>t==='COLORLESS'||!coreCosts.length||coreCosts.includes(t));
 const options=library.filter(c=>c.kind==='POKEMON'&&stock(c)>0&&compatible(c)).sort((a,b)=>Number(selected.some(s=>s.name===b.name))-Number(selected.some(s=>s.name===a.name))||Number(b.stage==='BASIC')-Number(a.stage==='BASIC')||(b.hp||0)-(a.hp||0)||a.fullName.localeCompare(b.fullName));
 const pokemonCount=()=>cards.filter(id=>library.find(c=>c.fullName===id)?.kind==='POKEMON').length;
 // Fossil-only cores still need an actual Basic Pokémon for the opening hand.
 if(!cards.some(id=>{const c=library.find(x=>x.fullName===id)!;return c.kind==='POKEMON'&&c.stage==='BASIC';})){
  const basic=options.find(c=>c.stage==='BASIC')||library.find(c=>c.kind==='POKEMON'&&c.stage==='BASIC'&&stock(c)>0);if(basic)add(basic);else warnings.push('You need an owned Basic Pokémon to start a match. Fossil Items cannot be your opening Basic.');
 }
 function addPokemon(){return options.some(c=>(!c.evolvesFrom||(names.get(c.evolvesFrom)||0)>0)&&add(c));}
 while(pokemonCount()<18&&addPokemon()){}
 const plan=energyPlan(cards.map(id=>library.find(c=>c.fullName===id)!),library,owned);
 const energyOptions=(type:string)=>library.filter(c=>c.basicEnergy&&c.types.includes(type)).sort((a,b)=>Number(a.shiny)-Number(b.shiny)||stock(b)-stock(a)||a.fullName.localeCompare(b.fullName));
 for(const target of plan)for(let n=0;n<target.recommended;n++)if(energyOptions(target.type).some(add))target.included++;
 const trainers=library.filter(c=>c.kind==='TRAINER'&&!c.playsAsPokemon&&stock(c)>0).sort((a,b)=>trainerScore(b)-trainerScore(a)||a.fullName.localeCompare(b.fullName));
 while(cards.length<60&&trainers.some(add)){}
 while(cards.length<60&&addPokemon()){}
 // Fill with useful Basic Energy only, keeping unsupported colour types out.
 while(cards.length<60){const target=[...plan].sort((a,b)=>a.included/a.recommended-b.included/b.recommended).find(p=>energyOptions(p.type).some(available));if(!target)break;if(energyOptions(target.type).some(add))target.included++;}
 for(const target of plan)if(target.included<target.recommended)warnings.push(`${pretty(target.type)} Energy: ${target.included} included; aim for ${target.recommended}. Collect more of this type.`);
 if(cards.length<60)warnings.push(`${60-cards.length} more usable owned cards are needed. This remains a draft; no cards have been added to your collection.`);
 if(plan.length>2)warnings.push('This plan needs more than two Energy types. Consider a simpler favourite pairing.');
 reasons.push(`Energy follows printed attack costs, including mixed-type costs: ${plan.map(p=>`${p.recommended} ${pretty(p.type)}`).join(', ')} recommended.`);
 reasons.push('Trainer choices favour draw, search and recovery. This is a starting point to test and refine, not a promise of the strongest deck.');
 const basics=cards.filter(id=>{const c=library.find(x=>x.fullName===id)!;return c.kind==='POKEMON'&&c.stage==='BASIC';}).length;
 if(basics<6)warnings.push(`${basics} Basic Pokémon: adding more can reduce opening-hand reshuffles.`);
 return {cards,name:`${selected.map(c=>c.name).join(' & ')} team`.slice(0,32),reasons,warnings,energy:plan,complete:cards.length===60&&basics>0&&cores.length===selected.length};
}
export function deckAdvice(ids:string[],library:LibraryCard[],owned:Record<string,number>){
 const byId=new Map(library.map(c=>[c.fullName,c])),cards=ids.map(id=>byId.get(id)).filter((c):c is LibraryCard=>!!c),counts=count(ids),names=count(cards.map(c=>c.name)),warnings:string[]=[],swaps:DeckSwap[]=[];
 const energy=energyPlan(cards,library,owned).map(p=>({...p,included:cards.filter(c=>c.basicEnergy&&c.types.includes(p.type)).length}));
 const missing=[...new Set(cards.flatMap(c=>c.evolvesFrom&&!names.has(c.evolvesFrom)?[c.evolvesFrom]:[]))];
 for(const name of missing)warnings.push(`Evolution chain needs ${name}.`);
 for(const p of energy)if(p.included<p.recommended)warnings.push(`${pretty(p.type)} Energy: ${p.included} in the deck; about ${p.recommended} recommended.`);
 const candidates=[...missing.flatMap(name=>library.filter(c=>c.name===name)),...energy.filter(p=>p.included<p.recommended).flatMap(p=>library.filter(c=>c.basicEnergy&&c.types.includes(p.type)))];
 const removable=cards.filter(c=>c.kind==='TRAINER'&&!c.playsAsPokemon||c.basicEnergy&&!energy.some(p=>c.types.includes(p.type))).sort((a,b)=>Number(b.basicEnergy)-Number(a.basicEnergy)||trainerScore(a)-trainerScore(b));
 if(ids.length===60)for(const into of candidates){
  if((counts.get(into.fullName)||0)>=(owned[into.fullName]||0)||(!into.basicEnergy&&(names.get(into.name)||0)>=4))continue;
  if(into.evolvesFrom&&!names.has(into.evolvesFrom))continue;
  const out=removable.find(c=>c.fullName!==into.fullName&&!cards.some(child=>child.evolvesFrom===c.name));if(!out)continue;
  if(swaps.some(s=>s.into===into.fullName))continue;
  swaps.push({out:out.fullName,into:into.fullName,reason:missing.includes(into.name)?`Complete the ${into.name} evolution chain.`:`Add ${pretty(into.types[0])} Energy for the deck’s attacks.`});if(swaps.length===3)break;
 }
 return {warnings,energy,swaps};
}
