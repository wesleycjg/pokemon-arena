// Artwork stays local after deployment; no third-party requests during a game.
export function leaderPresentation(room){
 if(room?.challenge?.id!=='boulder')return null;
 const seat=room.players?.find(p=>p.isDemo);
 return {id:'brock',playerId:seat?.id,name:'Brock',city:'Pewter Gym',specialty:'ROCK-TYPE GYM LEADER',portrait:'/art/brock-leader-lgpe.png',
  intro:'Brock accepts your challenge',message:'A rock-solid team. A badge worth earning.'};
}
