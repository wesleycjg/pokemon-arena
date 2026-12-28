const League=require('./league.cjs');

// Arrival order, not the reusable numeric seat ID, determines the phone manager.
const manager=room=>room.players.find(p=>!p.isDemo);
const canManage=(room,identity)=>identity?.role==='player'&&!!identity.player&&manager(room)===identity.player;
function kick(rooms,room,identity,input){
 if(!canManage(room,identity))throw Error('Only the room manager can remove another player.');
 if(!input||!Number.isInteger(input.playerId)||typeof input.seatId!=='string'||input.seatId.length<16||input.seatId.length>100||typeof input.requestId!=='string'||input.requestId.length<16||input.requestId.length>100||!Number.isInteger(input.revision))throw Error('Choose the player to remove again.');
 const key=`${identity.player.seatId}:${input.requestId}`,body=JSON.stringify([input.playerId,input.seatId,input.revision]);
 const prior=room.removalRequests?.get(key);
 if(prior){if(prior.body!==body)throw Error('This removal request was already used.');return prior.seatId;}
 if(input.revision!==room.revision)throw Error('The room changed. Choose the player to remove again.');
 const target=room.players.find(p=>p.id===input.playerId&&p.seatId===input.seatId);
 if(!target)throw Error('That player has already left. Refresh the room.');
 if(target===identity.player)throw Error('Use Leave room to free your own seat.');
 // Completed results are retained. Cancelling an unfinished match creates no
 // winner, concession, badge or league result, even during a pending animation.
 if(room.match?.view().phase==='FINISHED')rooms.completeResults(room);
 if(room.seriesId){League.closeSeries(rooms.collections,room.seriesId);room.seriesId=null;}
 rooms.clearTestDeck(room);
 room.match=null;room.challenge=null;room.replayPlayerIds=[];
 room.players=room.players.filter(p=>p!==target);
 target.online=0;
 for(const p of room.players){p.ready=false;p.requests.clear();}
 room.removalRequests ||= new Map();room.removalRequests.set(key,{body,seatId:target.seatId});
 if(room.removalRequests.size>100)room.removalRequests.delete(room.removalRequests.keys().next().value);
 rooms.changed(room);
 return target.seatId;
}
module.exports={manager,canManage,kick};
