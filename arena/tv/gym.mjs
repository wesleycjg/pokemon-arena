// Pure presentation derived from the authoritative, public room projection.
export function challengePresentation(room){
 const challenge=room?.challenge;
 if(!challenge)return null;
 const result=challenge.result;
 return {venue:challenge.venue,title:`${challenge.badge} Badge Challenge`,opponent:`${challenge.leader} · ${challenge.deckName}`,
  result:!result?'':result.outcome==='win'?(result.badgeAwarded?`${challenge.badge} Badge earned!`:`${challenge.badge} Challenge complete`):result.outcome==='draw'?'A draw · try the challenge again':result.outcome.includes('conceded')?'Challenge conceded · no badge awarded':`${challenge.leader} holds the badge · try again`,
  replay:'Rematch the same opponent or return to Quick Battle from your phone.'};
}
export function selectedVenue(room,preference,tour,locations){return locations.find(p=>p.id===room?.challenge?.venue)||locations.find(p=>p.id===preference)||tour;}
