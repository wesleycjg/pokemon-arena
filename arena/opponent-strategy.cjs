// Heuristics use only a player's projected hand, public board and legal actions.
const STRATEGIES={ember:['Charizard ex','Charmeleon'],tide:['Blastoise ex','Wartortle'],verdant:['Venusaur ex','Ivysaur'],thunder:['Zapdos ex','Raichu'],mind:['Alakazam ex','Kadabra'],haunted:['Gengar','Haunter'],boulder:['Machamp','Machoke'],toxic:['Nidoking','Arbok ex'],safari:['Kangaskhan ex','Snorlax'],dragon:['Dragonite','Dragonair']};
function missing(energy,cost){const pool=[...energy];let n=0;for(const t of cost.filter(t=>t!=='COLORLESS')){const i=pool.indexOf(t);if(i<0)n++;else pool.splice(i,1);}return n+Math.max(0,cost.filter(t=>t==='COLORLESS').length-pool.length);}
const types=slot=>(slot.energy||[]).flatMap(c=>c.types);
const damage=a=>Number.parseInt(a?.damage,10)||0;
function readyPower(slot){if(!slot?.card||slot.conditions?.some(c=>['ASLEEP','PARALYZED'].includes(c)))return -1;return Math.max(-1,...slot.card.attacks.filter(a=>!missing(types(slot),a.cost)).map(damage));}
function planEnergy(me,plays,deckId){
 const choices=[];
 for(const p of plays){const card=me.hand[p.handIndex];if(card.kind!=='ENERGY')continue;
  // Twin Cannons discards Water from the hand: keep ammunition once powered.
  if(me.active.card?.name==='Blastoise ex'&&types(me.active).length>=2&&card.types.includes('WATER')&&me.hand.filter(c=>c.kind==='ENERGY'&&c.types.includes('WATER')).length<=2)continue;
  for(const slotIndex of p.slots){const slot=[me.active,...me.bench][slotIndex];if(!slot?.card)continue;
   const evolution=me.hand.find(c=>c.kind==='POKEMON'&&c.evolvesFrom===slot.card.name);
   for(const target of [slot.card,...(evolution?[evolution]:[])])for(const attack of target.attacks){const before=missing(types(slot),attack.cost),after=missing([...types(slot),...card.types],attack.cost);if(after>=before)continue;
    const favourite=STRATEGIES[deckId]?.includes(target.name)?8:0;
    const score=(after===0?45:0)+(slotIndex===0?20:0)+Math.min(damage(attack),150)/10-after*12+favourite+(target===slot.card?5:0)-(slot.hp<=30?6:0);
    choices.push({score,type:'play',handIndex:p.handIndex,slot:slotIndex});
   }
  }
 }
 choices.sort((a,b)=>b.score-a.score||a.slot-b.slot||a.handIndex-b.handIndex);const best=choices[0];return best?{type:best.type,handIndex:best.handIndex,slot:best.slot}:null;
}
function strategicMove(game,me,options,baseline){
 const legal=game.legalMoves,enemy=game.players.find(p=>p.id!==me.id),hard=options.difficulty==='tactical';
 const attacks=[...legal.attacks.map(name=>({type:'attack',name,card:me.active.card})),...(legal.benchAttacks||[]).map(a=>({type:'attack',name:a.name,slot:a.slot,card:me.bench[a.slot-1].card}))].map(a=>({...a,attack:a.card?.attacks.find(x=>x.name===a.name)}));
 const ko=attacks.find(a=>damage(a.attack)>0&&damage(a.attack)>=(enemy?.active.hp||Infinity));
 if(ko){const {name,slot}=ko;return slot?{type:'attack',name,slot}:{type:'attack',name};}
 if(hard){
  const danger=enemy?.active&&readyPower(enemy.active)>=me.active.hp;
  const current=readyPower(me.active),best=legal.retreat.filter(i=>readyPower(me.bench[i])>0&&(current<0||danger&&me.bench[i].hp>me.active.hp+30)).sort((a,b)=>readyPower(me.bench[b])-readyPower(me.bench[a]));
  if(best.length)return {type:'retreat',index:best[0]};
 }
 // Preserve development before support plays. The server has already checked evolution legality.
 if(baseline?.type==='play'&&me.hand[baseline.handIndex]?.kind==='POKEMON')return baseline;
 const energy=planEnergy(me,legal.plays,options.deckId);if(energy)return energy;
 // Bench attackers such as Alakazam stay protected; healing is used only when useful.
 for(const p of legal.powers||[]){const slot=[me.active,...me.bench][p.slot],power=slot.card?.powers?.find(x=>x.name===p.name);if(slot.damage>0&&/heal/i.test(power?.text||'')&&!options.usedPowers?.includes(`${p.slot}:${p.name}`))return {type:'power',slot:p.slot,name:p.name};}
 if(baseline?.type==='attack'&&attacks.length){attacks.sort((a,b)=>{
  const score=x=>damage(x.attack)+(/draw/i.test(x.attack?.text||'')&&me.hand.length<3&&me.deckCount>5?35:0)+(x.slot?10:0);
  return score(b)-score(a);
 });const a=attacks[0];return a.slot?{type:'attack',name:a.name,slot:a.slot}:{type:'attack',name:a.name};}
 return baseline;
}
module.exports={STRATEGIES,missing,readyPower,planEnergy,strategicMove};
