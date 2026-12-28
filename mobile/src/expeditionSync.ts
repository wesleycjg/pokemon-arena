import type {ExpeditionRoute} from './expedition';

// Provider availability is not proof of personal PiP consent or a received total.
export function expeditionSyncNotice(route:ExpeditionRoute,provider?:string){
 if(provider==='synthetic')return {title:'Synthetic preview',detail:'Test progress only. No real activity or household rewards.'};
 if(route.status==='ready'&&!route.journeyId)return {title:'Start your expedition',detail:'Your journey has not started yet. Opt in below so PiP can apply your authorised steps to this route.'};
 if(route.status==='locked'||route.status==='coming-soon')return {title:'Journey not started',detail:route.status==='locked'?'Earn the previous badge to begin counting steps on this route.':'This route is a preview. Steps are not being counted towards it yet.'};
 if(route.status==='arrived'||route.status==='badge-earned')return {title:'Destination reached',detail:'Your completed journey is saved. These are journey steps, not today’s Apple Health total.'};
 if(route.status==='paused'||!route.optedIn)return {title:'Journey paused',detail:'Your progress is saved. Resume this expedition to receive new PiP steps.'};
 if(provider!=='pip')return {title:'PiP connection unavailable',detail:'Your saved progress is safe. New step totals will appear when the Arena connection is enabled.'};
 if(!route.lastSyncedAt)return {title:'Waiting for first PiP sync',detail:'Connect this trainer in PiP’s Kanto Expedition and refresh Apple Health there. Arena updates automatically when PiP sends your journey total.'};
 return {title:'Steps received from PiP',detail:'This is your cumulative expedition progress, not today’s Apple Health total. Open PiP to sync new activity; Arena refreshes automatically.'};
}
