const {GamePhase,GameWinner,GameLog}=require('../packages/common/dist/cjs');

// Called only after the authoritative engine has finished resolving a move.
// Counts and engine outcome markers are public; no hidden card identities enter this record.
function matchEnding(state,concededBy){
 if(state.phase!==GamePhase.FINISHED)return null;
 const conditions=[],players=state.players;
 const add=(kind,p)=>conditions.push({kind,player:p.id});
 const conceding=players.find(p=>p.id===concededBy);
 if(conceding)add('concession',conceding);
 else {
  const turnStart=state.logs.findLastIndex(l=>l.message===GameLog.LOG_TURN);
  if(state.logs.slice(Math.max(0,turnStart)).some(l=>l.message===GameLog.LOG_PLAYER_NO_CARDS_IN_DECK))add('deck-out',players[state.activePlayer]);
  else for(const p of players){
   if(p.active.pokemons.cards.length===0&&p.bench.every(s=>s.pokemons.cards.length===0))add('no-pokemon',p);
   if(p.getPrizeLeft()===0)add('prizes',p);
  }
 }
 const draw=state.winner===GameWinner.DRAW;
 const kind=conceding?'concession':draw?'draw':conditions.length>1?'multiple':conditions[0]?.kind||'unknown';
 const title={'deck-out':'Deck exhausted','no-pokemon':'No Pokémon remaining',prizes:'All Prize cards taken',concession:'Match conceded',multiple:'Multiple win conditions',draw:'Simultaneous result',unknown:'Match complete'}[kind];
 const details=conditions.map(c=>{
  const name=players.find(p=>p.id===c.player)?.name||'A trainer';
  return c.kind==='deck-out'?`${name} could not draw a card at the start of their turn.`:
   c.kind==='no-pokemon'?`${name} had no Pokémon left in play.`:
   c.kind==='prizes'?`${name} took all their Prize cards.`:`${name} conceded the match.`;
 });
 const text=details.length?(draw?'Both trainers reached an equal number of win conditions. ':'')+details.join(' '):'The server confirmed this result; no detailed ending reason was recorded.';
 return {kind,title,text,turn:state.turn,conditions};
}
module.exports={matchEnding};
