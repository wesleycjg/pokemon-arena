const {randomUUID}=require('node:crypto');

// Presentation receipts contain no card information. Updated phones acknowledge
// only after their attack, knockout and card-arrival queues have finished.
// Legacy phones/TVs never opt in and retain their existing command protocol.
function waiting(match){return match?.view().phase==='FINISHED'?[]:[...(match?.presentationReceipts?.keys()||[])];}
function begin(room){
  const match=room.match;
  match.presentationReceipts=new Map();
  if(match.view().phase==='FINISHED')return;
  for(const player of room.players)if(!player.isDemo&&player.presentationVersion===1)
    match.presentationReceipts.set(player.id,randomUUID());
}
function acknowledge(match,playerId,receipt){
  if(typeof receipt!=='string'||match.presentationReceipts?.get(playerId)!==receipt)return false;
  match.presentationReceipts.delete(playerId);return true;
}
function view(match,playerId){return {version:1,waitingFor:waiting(match),
  receipt:match?.view().phase==='FINISHED'?null:match?.presentationReceipts?.get(playerId)||null};}
module.exports={waiting,begin,acknowledge,view};
