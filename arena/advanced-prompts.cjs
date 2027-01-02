const C=require('../packages/common/dist/cjs');
const key=x=>JSON.stringify(x),same=(a,b)=>a.player===b.player&&a.slot===b.slot&&a.index===b.index;
function targets(prompt,state){return state.players.flatMap(p=>{
 const side=p.id===prompt.playerId?C.PlayerType.BOTTOM_PLAYER:C.PlayerType.TOP_PLAYER;
 if(prompt.playerType!==C.PlayerType.ANY&&prompt.playerType!==side)return [];
 return [p.active,...p.bench].flatMap((slot,i)=>{const target={player:side,slot:i===0?C.SlotType.ACTIVE:C.SlotType.BENCH,index:i===0?0:i-1};return slot.getPokemonCard()&&prompt.slots.includes(target.slot)?[{target,slot,label:`${p.name} · ${i===0?'Active':`Bench ${i}`} ${slot.getPokemonCard().name}`}]:[];});
});}
function advancedOptions(p,state,view){
 if(p instanceof C.OrderCardsPrompt)return p.cards.cards.map((c,i)=>({value:i,card:view(c),label:c.name}));
 if(p instanceof C.ChooseAttackPrompt)return p.cards.flatMap((c,index)=>[
  ...(p.options.enableAttack?c.attacks:[]),...c.powers.filter(a=>Object.entries(p.options.enableAbility).some(([flag,on])=>on&&a[flag]))
 ].filter(a=>!p.options.blocked.some(b=>b.index===index&&b.name===a.name)).map(a=>({value:{index,name:a.name},label:`${c.name} · ${a.name}`,card:view(c)})));
 if(p instanceof C.MoveEnergyPrompt||p instanceof C.MoveDamagePrompt||p instanceof C.AttachEnergyPrompt){
  const all=targets(p,state),options=[],to=all.filter(t=>!(p.options.blockedTo||[]).some(b=>same(b,t.target)));
  if(p instanceof C.AttachEnergyPrompt){
   p.cardList.cards.forEach((c,index)=>{if(p.options.blocked.includes(index)||!C.FilterUtils.match(c,p.filter))return;for(const t of to)options.push({value:{index,to:t.target},card:view(c),label:`${c.name} → ${t.label}`});});
  }else for(const f of all.filter(t=>!(p.options.blockedFrom||[]).some(b=>same(b,t.target))))for(const t of to.filter(t=>!same(t.target,f.target))){
   if(p instanceof C.MoveDamagePrompt){const limit=p.maxAllowedDamage.find(x=>same(x.target,t.target))?.damage??Infinity;if(f.slot.damage>=10&&t.slot.damage+10<=limit)options.push({value:{from:f.target,to:t.target},card:view(t.slot.getPokemonCard()),label:`10 damage: ${f.label} → ${t.label}`});}
   else f.slot.energies.cards.forEach((c,index)=>{const blocked=p.options.blockedMap.find(b=>same(b.source,f.target))?.blocked||[];if(!blocked.includes(index)&&C.FilterUtils.match(c,p.filter))options.push({value:{from:f.target,to:t.target,index},card:view(c),label:`${c.name}: ${f.label} → ${t.label}`});});
  }return options;
 }
 return null;
}
function validateAdvanced(p,result,options,state){
 if(p instanceof C.ChooseAttackPrompt){if(!result||!options.some(o=>key(o.value)===key(result)))throw Error('Choose an available attack.');return true;}
 if(p instanceof C.MoveEnergyPrompt||p instanceof C.MoveDamagePrompt||p instanceof C.AttachEnergyPrompt){
  if(!Array.isArray(result)||result.length<(p.options.min??0)||result.length>(p.options.max??1)||result.length>60)throw Error('Choose the required number of transfers.');
  if(result.some(v=>!options.some(o=>key(o.value)===key(v))))throw Error('Choose an available transfer.');
  if(p instanceof C.MoveDamagePrompt){
   const damage=new Map(targets(p,state).map(t=>[key(t.target),t.slot.damage]));
   for(const v of result){const from=key(v.from),to=key(v.to),limit=p.maxAllowedDamage.find(x=>same(x.target,v.to))?.damage??Infinity;if(damage.get(from)<10||damage.get(to)+10>limit)throw Error('That damage transfer is not allowed.');damage.set(from,damage.get(from)-10);damage.set(to,damage.get(to)+10);}
  }else{const seen=new Set();for(const v of result){const id=`${v.from?key(v.from):'list'}:${v.index}`;if(seen.has(id))throw Error('Move each Energy card only once.');seen.add(id);}}
  return true;
 }return false;
}
module.exports={advancedOptions,validateAdvanced};
