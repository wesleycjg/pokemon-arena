// Heuristics use only a player's projected hand, public board and legal actions.
const STRATEGIES={ember:['Charizard ex','Charmeleon'],tide:['Blastoise ex','Wartortle'],verdant:['Venusaur ex','Ivysaur'],thunder:['Zapdos ex','Raichu'],mind:['Alakazam ex','Kadabra'],haunted:['Gengar','Haunter'],boulder:['Machamp','Machoke'],toxic:['Nidoking','Arbok ex'],safari:['Kangaskhan ex','Snorlax'],dragon:['Dragonite','Dragonair']};
function missing(energy,cost){const pool=[...energy];let n=0;for(const t of cost.filter(t=>t!=='COLORLESS')){const i=pool.indexOf(t);if(i<0)n++;else pool.splice(i,1);}return n+Math.max(0,cost.filter(t=>t==='COLORLESS').length-pool.length);}
const types=slot=>(slot.energy||[]).flatMap(c=>c.types);
const damage=a=>Number.parseInt(a?.damage,10)||0;
const SELF_DISCARD={'Thumpalanche':5,'Dragon Pulse':2};
const heavyDecks=new Map();
function heavyStock(deckId){
 if(heavyDecks.has(deckId))return heavyDecks.get(deckId);
 // A trainer knows the list they brought, but never its shuffle or Prize identities.
 const deck=require('./demo-decks.cjs').DEMO_DECKS.find(d=>d.id===deckId);
 if(!deck)return null;
 const library=require('./engine.cjs').LIBRARY,stock=new Map();
 for(const id of deck.cards){const c=library.find(c=>c.fullName===id);if(c?.retreat?.length===4)stock.set(id,(stock.get(id)||0)+1);}
 heavyDecks.set(deckId,stock);return stock;
}
function expectedDamage(attack,me,deckId){
 if(attack?.name!=='Thumpalanche')return damage(attack);
 const stock=heavyStock(deckId);if(!stock)return 20; // uncertain damage, never a guaranteed knockout
 const remaining=new Map(stock);
 for(const card of [...me.hand,...(me.discard||[]),me.active.card,...me.bench.map(s=>s.card)].filter(Boolean))if(remaining.has(card.fullName))remaining.set(card.fullName,Math.max(0,remaining.get(card.fullName)-1));
 const heavy=[...remaining.values()].reduce((a,b)=>a+b,0),unknown=me.deckCount+(me.prizes??6);
 return unknown>0?80*Math.min(5,me.deckCount)*Math.min(1,heavy/unknown):0;
}
function finalKnockout(attack,enemy,me){
 // Do not gamble the deck on a multiplier, coin flip, passive Ability or Tool.
 return !!enemy?.active?.card&&/^\d+$/.test(attack?.damage||'')&&!/flip|if |for each/i.test(attack.text||'')&&
  !(enemy.active.card.powers?.length||enemy.active.tools?.length)&&damage(attack)>=enemy.active.hp&&
  (!(enemy.bench||[]).some(s=>s.card)||me.prizes<=(/ ex$/.test(enemy.active.card.name)?2:1));
}
function deckSafe(attack,me,enemy){const cost=SELF_DISCARD[attack?.name]||0;return !cost||me.deckCount>cost+2||finalKnockout(attack,enemy,me);}
function safeReady(slot,me,enemy,deckId){
 if(!slot?.card||slot.conditions?.some(c=>['ASLEEP','PARALYZED'].includes(c)))return -1;
 return Math.max(-1,...slot.card.attacks.filter(a=>!missing(types(slot),a.cost)&&deckSafe(a,me,enemy)).map(a=>expectedDamage(a,me,deckId)));
}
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
    const reliableOnix=slotIndex===0&&target.name==='Onix'&&attack.name==='Heavy Impact'?30:0;
    const score=(after===0?45:0)+(slotIndex===0?20:0)+Math.min(expectedDamage(attack,me,deckId),150)/10-after*12+favourite+reliableOnix+(target===slot.card?5:0)-(slot.hp<=30?6:0);
    choices.push({score,type:'play',handIndex:p.handIndex,slot:slotIndex});
   }
  }
 }
 choices.sort((a,b)=>b.score-a.score||a.slot-b.slot||a.handIndex-b.handIndex);const best=choices[0];return best?{type:best.type,handIndex:best.handIndex,slot:best.slot}:null;
}
function strategicMove(game,me,options,baseline){
 const legal=game.legalMoves,enemy=game.players.find(p=>p.id!==me.id),hard=options.difficulty==='tactical';
 const candidates=[...legal.attacks.map(name=>({type:'attack',name,card:me.active.card})),...(legal.benchAttacks||[]).map(a=>({type:'attack',name:a.name,slot:a.slot,card:me.bench[a.slot-1].card}))].map(a=>({...a,attack:a.card?.attacks.find(x=>x.name===a.name)}));
 const attacks=candidates.filter(a=>deckSafe(a.attack,me,enemy)&&(a.name!=='Thumpalanche'||expectedDamage(a.attack,me,options.deckId)>0));
 const ko=attacks.find(a=>/^\d+$/.test(a.attack?.damage||'')&&damage(a.attack)>0&&damage(a.attack)>=(enemy?.active.hp||Infinity));
 if(ko){const {name,slot}=ko;return slot?{type:'attack',name,slot}:{type:'attack',name};}
 const unsafeAttack=baseline?.type==='attack'&&!attacks.some(a=>a.name===baseline.name&&(a.slot||0)===(baseline.slot||0));
 if(hard||unsafeAttack){
  const danger=enemy?.active&&readyPower(enemy.active)>=me.active.hp;
  const current=safeReady(me.active,me,enemy,options.deckId),best=legal.retreat.filter(i=>safeReady(me.bench[i],me,enemy,options.deckId)>0&&(unsafeAttack||current<0||danger&&me.bench[i].hp>me.active.hp+30)).sort((a,b)=>safeReady(me.bench[b],me,enemy,options.deckId)-safeReady(me.bench[a],me,enemy,options.deckId));
  if(best.length)return {type:'retreat',index:best[0]};
 }
 // Preserve development before support plays. The server has already checked evolution legality.
 if(baseline?.type==='play'&&me.hand[baseline.handIndex]?.kind==='POKEMON')return baseline;
 const energy=planEnergy(me,legal.plays,options.deckId);if(energy)return energy;
 // Bench attackers such as Alakazam stay protected; healing is used only when useful.
 for(const p of legal.powers||[]){const slot=[me.active,...me.bench][p.slot],power=slot.card?.powers?.find(x=>x.name===p.name);if(slot.damage>0&&/heal/i.test(power?.text||'')&&!options.usedPowers?.includes(`${p.slot}:${p.name}`))return {type:'power',slot:p.slot,name:p.name};}
 if(baseline?.type==='attack'&&attacks.length){attacks.sort((a,b)=>{
  const score=x=>expectedDamage(x.attack,me,options.deckId)-(SELF_DISCARD[x.name]||0)*(me.deckCount<15?10:3)+(/draw/i.test(x.attack?.text||'')&&me.hand.length<3&&me.deckCount>5?35:0)+(x.slot?10:0);
  return score(b)-score(a);
 });const a=attacks[0];return a.slot?{type:'attack',name:a.name,slot:a.slot}:{type:'attack',name:a.name};}
 return unsafeAttack?(legal.canPass?{type:'pass'}:null):baseline;
}
module.exports={STRATEGIES,missing,readyPower,planEnergy,strategicMove,expectedDamage,deckSafe};
