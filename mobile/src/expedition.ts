export type ExpeditionReward={kind:'encounter'|'item'|'card'|'collectible'|'arrival';name:string;card?:string;count?:number;ownedCard?:boolean;cosmetic?:boolean};
export type ExpeditionReceipt={version:1;id:string;routeId:string;milestoneId:string;location:string;claimedAt:string;reward:ExpeditionReward};
export type ExpeditionMilestone={id:string;fraction:number;kind:ExpeditionReward['kind'];title:string;at:number;location:string;reached:boolean;receipt:ExpeditionReceipt|null};
export type ExpeditionRoute={id:string;from:string;to:string;name:string;environment:string;theme:string;art:string;ready:boolean;target:number;progress:number;status:'locked'|'coming-soon'|'ready'|'paused'|'travelling'|'arrived'|'badge-earned';journeyId:string|null;mode:'steps'|'manual'|null;optedIn:boolean;consentVersion:number;startedAt:string|null;lastSyncedAt:string|null;arrivedAt:string|null;milestones:ExpeditionMilestone[]};
export type ExpeditionProgress={version:1;activitySync:'disabled'|'synthetic'|'connected';privacy:'private';routes:ExpeditionRoute[]};
export function expeditionView(route:ExpeditionRoute){
 const notStarted=route.status==='ready'&&!route.journeyId;
 const ratio=Math.max(0,Math.min(1,route.progress/route.target)),remaining=Math.max(0,route.target-route.progress);
 const upcoming=route.milestones.find(m=>!m.reached)||null,claimable=route.milestones.filter(m=>m.reached&&!m.receipt);
 return {ratio,remaining,upcoming,claimable,journal:route.milestones.filter(m=>m.receipt),
  label:notStarted?'Expedition not started':route.mode==='manual'?`${route.milestones.filter(m=>m.reached).length} / 5 journey stages`:`${route.progress.toLocaleString()} / ${route.target.toLocaleString()} steps`,
  remainingLabel:notStarted?`${route.target.toLocaleString()}-step journey`:route.mode==='manual'?`${route.milestones.filter(m=>!m.reached).length} stages remaining`:`${remaining.toLocaleString()} steps remaining`,
  stateLabel:({'locked':'EARN THE PREVIOUS BADGE','coming-soon':'ROUTE PREVIEW','ready':'READY TO DEPART','paused':'JOURNEY PAUSED','travelling':'ON THE TRAIL','arrived':'CHALLENGE AVAILABLE','badge-earned':'BADGE EARNED'} as const)[route.status]};
}
