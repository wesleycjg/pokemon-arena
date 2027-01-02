import type {Room} from './types';
export type Gym={id:string;badge:string;city:string;leader:string;theme:string;available:boolean;contentReady?:boolean;deckId?:string;deckName?:string;venue?:string};
export type GymResult={matchId:string;outcome:'win'|'loss'|'draw'|'conceded'|'opponent_conceded';badgeAwarded:boolean;earnedAt:string|null};
export type GymProgress={version:number;gyms:Gym[];badges:{id:string;earnedAt:string}[];eliteFour:{available:boolean;requiredBadges:number}};
export type Challenge=Gym&{matchId:string|null;result:GymResult|null};
/** Presentation only: availability and earned badges always come from the server snapshot. */
export function gymHomePreview(progress?:GymProgress){
 const gyms=progress?.gyms||[];
 const earnedIds=[...new Set((progress?.badges||[]).filter(b=>gyms.some(g=>g.id===b.id)).map(b=>b.id))];
 const remaining=gyms.filter(g=>!earnedIds.includes(g.id));
 const next=remaining.find(g=>g.available)||remaining[0]||null;
 const rematch=gyms.find(g=>g.available&&earnedIds.includes(g.id))||null;
 const kind: 'loading'|'ready'|'expedition'|'coming-soon'|'complete'=!gyms.length?'loading':!next?'complete':next.available?'ready':next.contentReady?'expedition':'coming-soon';
 return {next,rematch,earnedIds,kind,total:gyms.length||8};
}
export type GymPageChoice={progressKey:string;id:string};
/** A manual revisit lasts only for this trainer and earned-badge snapshot. A new badge advances the page. */
export function gymChallengeView(progress:GymProgress|undefined,trainerId:string|undefined,choice:GymPageChoice|null=null){
 const journey=gymHomePreview(progress),gyms=progress?.gyms||[];
 const progressKey=JSON.stringify([trainerId||'',journey.earnedIds.slice().sort()]);
 const manual=choice?.progressKey===progressKey?gyms.find(g=>g.id===choice.id):null;
 const selected=manual||journey.next||journey.rematch||gyms[0]||null;
 const earned=!!selected&&journey.earnedIds.includes(selected.id);
 const completed=gyms.filter(g=>journey.earnedIds.includes(g.id));
 return {...journey,progressKey,selected,earned,completed,
  isNext:!!selected&&selected.id===journey.next?.id,
  canChallenge:!!selected?.available,
  heading:earned?'BADGE EARNED · REMATCH':selected?.available?'NEXT CHALLENGE':selected?.contentReady?'EXPEDITION · GYM LOCKED':'NEXT STOP · COMING LATER',
 };
}
export function gymEntry(room:Room|null,connected:boolean,profileId?:string,online=false){
 if(!profileId)return 'Pair your trainer profile on Play first.';
 if(!room)return online?null:'Reconnect to begin a Gym Challenge on this phone.';
 if(!connected)return 'Reconnect to the stadium to enter a gym.';
 if(!room.gymChallenges)return 'This stadium needs the Gym Challenge server update. Quick Battle is still available.';
 if(room.game)return 'Finish your match and return to the lobby first.';
 if(room.series)return 'Finish or close your best-of-three series before entering a gym.';
 if(room.testDeck)return 'Exit the loan-card test before entering a gym.';
 if(room.profileId!==profileId)return 'Wait for your trainer profile to connect to this stadium.';
 if(room.players.some(p=>p.id!==room.playerId&&!p.isDemo))return 'Another trainer is here. Use Quick Battle together, or join a separate stadium for a solo challenge.';
 return null;
}
/** A restored or newly selected gym enters preparation without changing the room. */
export function gymPreparationKey(room:Room|null,profileId?:string){
 return room?.challenge&&!room.game&&profileId&&room.profileId===profileId?`${room.code}:${room.challenge.id}`:'';
}
export function gymStartIssue(room:Room,connected:boolean,profileId?:string,totalCards=0){
 const blocked=gymEntry(room,connected,profileId);
 if(blocked)return blocked;
 if(!room.challenge)return 'Choose a Gym Challenge first.';
 if(!totalCards)return 'Open your Starter Arena Pack from Home, then choose a deck for this challenge.';
 if(!room.players.some(p=>p.id!==room.playerId&&p.isDemo&&p.ready))return `Preparing ${room.challenge.leader}’s team…`;
 return null;
}
export function gymResultText(challenge:Challenge){
 const result=challenge.result;
 if(!result)return 'Confirming your challenge result…';
 if(result.outcome==='win')return result.badgeAwarded?`${challenge.badge} Badge earned! Saved to your trophy cabinet.`:`Challenge won! Your ${challenge.badge} Badge is already in your cabinet.`;
 if(result.outcome==='draw')return 'A draw. Rematch the same opponent to try for your badge.';
 if(result.outcome==='conceded'||result.outcome==='opponent_conceded')return 'Challenge ended by concession. No badge awarded.';
 return 'Keep training. Rematch the same opponent for another attempt.';
}
