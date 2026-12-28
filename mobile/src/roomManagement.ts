import type {Room} from './types';
export function removablePlayers(room:Room|null){
 return room?.playerManagement&&room.canManagePlayers&&room.role==='player'
  ?room.players.filter(p=>p.id!==room.playerId&&!!p.seatId):[];
}
export function roomRemoval(room:Room,seatId:string){
 const player=removablePlayers(room).find(p=>p.seatId===seatId);
 if(!player)return null;
 const live=!!room.game&&room.game.phase!=='FINISHED';
 return {title:`Remove ${player.name}?`,message:[
  `${player.name} will leave this room. Their cards, decks and points stay unchanged.`,
  live?'This cancels the current match without a winner or new rewards.':room.game?'The completed match result will be kept.':'The other seat will become available.',
  room.series?'This closes the series; completed rounds stay in your records.':'',
 ].filter(Boolean).join('\n\n'),payload:{playerId:player.id,seatId:player.seatId,revision:room.revision}};
}
