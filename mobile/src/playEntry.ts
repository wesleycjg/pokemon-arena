import type {Room} from './types';

export type PlayMode='tv'|'phone';
export function roomPlayMode(room:Room):PlayMode{return room.presentation==='phone'?'phone':'tv';}
/** Choosing a display is navigation only. A connected seat must be explicitly left before switching rooms. */
export function playEntryView(mode:PlayMode|null,room:Room|null){
 const current=room?roomPlayMode(room):null;
 return {current,showLobby:!!room&&mode===current,showJoin:!room&&!!mode,switchBlocked:!!room&&!!mode&&mode!==current};
}
/** Re-check recovered seats before converting an idle solo gym into ordinary practice. */
export function friendlyEntry(room:Room|null,connected:boolean,profileId?:string,online=false):{action:'create'|'open'|'resume'|'clearChallenge'|'blocked';issue?:string}{
 const blocked=(issue:string)=>({action:'blocked' as const,issue});
 if(!profileId)return blocked('Pair your trainer profile to play.');
 if(!room)return online?{action:'create'}:blocked('Reconnect to start an App Game.');
 if(roomPlayMode(room)!=='phone')return blocked('Leave your TV room before starting an App Game.');
 if(!connected)return blocked('Reconnect to your room before continuing.');
 if(room.profileId!==profileId)return blocked('Wait for your trainer profile to connect to this room.');
 if(room.game)return {action:'resume'};
 if(room.series)return blocked('Finish or close your series before starting a friendly battle.');
 if(room.testDeck)return blocked('Exit the loan-card test before starting a friendly battle.');
 if(room.challenge){
  if(room.players.some(p=>p.id!==room.playerId&&!p.isDemo))return blocked('Another trainer is here. Keep this room or leave to start a new game.');
  return {action:'clearChallenge'};
 }
 return {action:'open'};
}
