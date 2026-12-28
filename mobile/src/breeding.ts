export type BreedingParent={id:string;card:string;ordinal:number;gender:'female'|'male';species:string;dex:number;element:string;rewardCard:string};
export type HatchReceipt={id:string;eggId:string;card:string;name:string;count:1;hatchedAt:string};
export type BreedingEgg={id:string;femaleId:string;maleId:string;dex:number;species:string;element:string;rewardCard:string;target:number;steps:number;consentVersion:number;optedIn:boolean;createdAt:string;lastSyncedAt:string|null;readyAt:string|null;hatchedAt:string|null;status:'incubating'|'paused'|'ready'|'hatched';receipt:HatchReceipt|null};
export type BreedingProgress={version:1;target:number;activitySync:'disabled'|'synthetic'|'pip';parents:BreedingParent[];egg:BreedingEgg|null;history:BreedingEgg[]};
export function parentGroups(parents:BreedingParent[],gender:'female'|'male',dex?:number,query=''){
 const groups=new Map<string,{parent:BreedingParent;count:number}>();
 for(const p of parents){if(p.gender!==gender||dex!==undefined&&p.dex!==dex||!`${p.species} ${p.card} ${p.dex}`.toLowerCase().includes(query.trim().toLowerCase()))continue;
  const old=groups.get(p.card);if(old)old.count++;else groups.set(p.card,{parent:p,count:1});}
 return [...groups.values()].sort((a,b)=>a.parent.dex-b.parent.dex||a.parent.card.localeCompare(b.parent.card));
}
export function compatiblePair(a:BreedingParent|undefined,b:BreedingParent|undefined){return !!a&&!!b&&a.id!==b.id&&a.gender==='female'&&b.gender==='male'&&a.dex===b.dex;}
export function eggProgress(egg:BreedingEgg){const steps=Math.min(egg.target,Math.max(0,egg.steps));return {ratio:steps/egg.target,remaining:Math.max(0,egg.target-steps),label:`${steps.toLocaleString()} / ${egg.target.toLocaleString()} steps`,ready:egg.status==='ready'&&steps>=egg.target};}
