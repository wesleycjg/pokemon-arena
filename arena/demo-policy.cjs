// A practice opponent for the supported Arena decks. It receives only its
// own phone projection, and every move still goes through normal server checks.
function canPay(types, cost) {
  return energyMissing(types,cost)===0;
}
function energyMissing(types, cost) {
  const remaining = [...types];
  let missing=0;
  for (const type of cost.filter(t => t !== 'COLORLESS')) {
    const index = remaining.indexOf(type);
    if (index < 0) missing++;
    else remaining.splice(index, 1);
  }
  return missing+Math.max(0,cost.filter(t=>t==='COLORLESS').length-remaining.length);
}
function attackPower(slot) {
  if (!slot?.card || slot.conditions.some(c => ['ASLEEP', 'PARALYZED'].includes(c))) return -1;
  const energy = slot.energy.flatMap(c => c.types);
  const attacks = slot.card.attacks.filter(a => canPay(energy, a.cost));
  return attacks.length ? Math.max(...attacks.map(a => Number.parseInt(a.damage, 10) || 0)) : -1;
}
function resolveChoice(game, me, prompt) {
  const options = [...prompt.options];
  if (['Confirm', 'Alert', 'Show cards'].includes(prompt.type)) return true;
  if (prompt.type === 'Select') {
    const numeric = options.filter(o => /^\d+$/.test(o.label));
    return (numeric.length ? numeric.sort((a, b) => Number(b.label) - Number(a.label))[0] : options[0])?.value;
  }
  if(prompt.type==='Choose attack')return options[0]?.value ?? (prompt.allowCancel?null:undefined);
  if(prompt.type==='Order cards')return options.map(o=>o.value);
  if(['Attach energy','Move energy','Move damage'].includes(prompt.type)){
    if(prompt.allowCancel)return null;
    return options.slice(0,prompt.min).map(o=>o.value);
  }
  if (prompt.type === 'Choose energy' && prompt.cost.length) {
    const selected = [], remaining = [...options];
    for (const cost of [...prompt.cost.filter(t => t !== 'COLORLESS'), ...prompt.cost.filter(t => t === 'COLORLESS')]) {
      const index = remaining.findIndex(o => cost === 'COLORLESS' || o.card?.types.includes(cost));
      if (index < 0) return prompt.allowCancel ? null : undefined;
      selected.push(remaining.splice(index, 1)[0].value);
    }
    return selected;
  }
  if (prompt.type === 'Choose pokemon') {
    const score = option => {
      const target = option.value;
      const owner = target.player === 2 ? me : game.players.find(p => p.id !== me.id);
      const slot = target.slot === 1 ? owner.active : owner.bench[target.index];
      return attackPower(slot) * 10 + (slot?.hp || 0) + (slot?.energy.length || 0) * 20;
    };
    options.sort((a, b) => score(b) - score(a));
  }
  if (prompt.type === 'Choose cards' && game.phase === 'SETUP') {
    options.sort((a, b) => {
      const score = c => (c?.hp || 0) - Math.min(...(c?.attacks || []).map(attack => attack.cost.length), 4) * 25;
      return score(b.card) - score(a.card);
    });
    return options.slice(0, Math.min(prompt.max, 4)).map(o => o.value);
  }
  if(prompt.type==='Choose cards'&&game.phase!=='SETUP'){const types=new Set();return options.filter(o=>{if(!prompt.differentTypes)return true;const t=o.card?.types||[];if(t.some(x=>types.has(x)))return false;t.forEach(x=>types.add(x));return true;}).slice(0,prompt.max).map(o=>o.value);}
  if (['Choose cards', 'Choose pokemon', 'Choose energy', 'Choose prize'].includes(prompt.type)) {
    return options.slice(0, prompt.min).map(o => o.value);
  }
  return prompt.allowCancel ? null : undefined;
}

function baselineMove(game, playerId) {
  if (!game || game.phase === 'FINISHED') return null;
  const me = game.players.find(p => p.id === playerId);
  if (!me?.hand) return null;
  const prompt = game.prompts[0];
  if (prompt) {
    const result = resolveChoice(game, me, prompt);
    if (result === undefined) throw new Error(`Demo player cannot resolve ${prompt.type}.`);
    return {type: 'resolve', promptId: prompt.id, result};
  }
  if (game.phase !== 'PLAYER_TURN' || game.activePlayer !== playerId || game.waitingFor.length) return null;
  if (!game.legalMoves) throw new Error('Demo player requires the arena server with playable-move hints.');
  const legal = game.legalMoves, plays = legal.plays;
  const play = (candidate, slot = candidate.slots[0]) => ({type: 'play', handIndex: candidate.handIndex, slot});
  const evolution = plays.find(p => me.hand[p.handIndex].kind === 'POKEMON' && me.hand[p.handIndex].stage !== 'BASIC');
  if (evolution) return play(evolution);
  const basic = plays.find(p => me.hand[p.handIndex].kind === 'POKEMON' && me.hand[p.handIndex].stage === 'BASIC');
  if (basic && me.bench.filter(s => s.card).length < 3) return play(basic);
  const energies=plays.filter(p=>me.hand[p.handIndex].kind==='ENERGY');
  if (!(me.active.card?.name==='Blastoise ex'&&me.active.energy.length>=2&&me.hand.filter(c=>c.kind==='ENERGY'&&c.types.includes('WATER')).length<=2)) {
    const slots=[me.active,...me.bench];
    for(let i=0;i<slots.length;i++){
      const slot=slots[i];if(!slot.card)continue;
      const before=slot.energy.flatMap(c=>c.types);
      const energy=energies.find(candidate=>candidate.slots.includes(i)&&slot.card.attacks.some(a=>energyMissing([...before,...me.hand[candidate.handIndex].types],a.cost)<energyMissing(before,a.cost)));
      if(energy)return play(energy,i);
    }
  }
  const bill = plays.find(p => ['Bill',"Bill’s Transfer","Bill's Transfer","Daisy's Help",'Energy Sticker',"Giovanni’s Charisma","Giovanni's Charisma"].includes(me.hand[p.handIndex].name));
  if (bill && me.deckCount > 4 && me.hand.length < 10) return play(bill);
  if(legal.benchAttacks?.length)return {type:'attack',name:legal.benchAttacks[0].name,slot:legal.benchAttacks[0].slot};
  if (legal.attacks.length) {
    const attacks = me.active.card.attacks.filter(a => legal.attacks.includes(a.name));
    attacks.sort((a, b) => (Number.parseInt(b.damage, 10) || 0) - (Number.parseInt(a.damage, 10) || 0));
    return {type: 'attack', name: attacks[0].name};
  }
  const readyBench = me.bench.findIndex(slot => attackPower(slot) >= 0);
  if (readyBench >= 0) {
    const switchCard = plays.find(p => me.hand[p.handIndex].name === 'Switch');
    if (switchCard) return play(switchCard);
    if (legal.retreat.includes(readyBench)) return {type: 'retreat', index: readyBench};
  }
  const oak = plays.find(p => me.hand[p.handIndex].name === 'Professor Oak');
  if (oak && me.hand.length < 3 && me.deckCount > 7) return play(oak);
  return legal.canPass ? {type: 'pass'} : null;
}

function chooseDemoMove(game,playerId,options={}){
 const baseline=baselineMove(game,playerId),me=game?.players.find(p=>p.id===playerId);
 if(!baseline||options.difficulty==='gentle'||game.prompts.length||game.phase!=='PLAYER_TURN')return baseline;
 return require('./opponent-strategy.cjs').strategicMove(game,me,{difficulty:'standard',...options},baseline);
}
module.exports = {chooseDemoMove};
