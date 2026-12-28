import {boundedQueue} from './cinematic.mjs';
// Public snapshots only. The renderer never requests either player's private projection.
export const emptySlot = () => ({card:null,hp:0,damage:0,energy:[],conditions:[]});
const slots = p => [p.active,...p.bench];
export function attackStyle(name, type) {
  if (/ember|flame|fire/i.test(name)) return 'fire';
  if (/water|bubble|surf|hydro/i.test(name)) return 'water';
  if (/ice|aurora|blizzard/i.test(name)) return 'ice';
  if (/thunder|lightning|spark|electric/i.test(name)) return 'lightning';
  if (/psy|confuse|dream|mind/i.test(name)) return 'psychic';
  if (/leaf|vine|solar|spore|powder/i.test(name)) return 'grass';
  if (/scratch|slash|claw/i.test(name)) return 'slash';
  if (/smog|poison|gas/i.test(name)) return 'poison';
  return 'impact';
}
export class PublicBattleFeed {
  previous=null; room=''; pending=null; rules=[];
  reset() {this.previous=null;this.pending=null;this.rules=[];}
  observe(game,room) {
    const before=this.previous;this.previous=game;
    const reset=!before||this.room!==room||!game||!before||game.turn<before.turn||game.phase==='SETUP'&&before.phase!=='SETUP';
    this.room=room;
    if(reset){this.pending=null;this.rules=[];return {reset:true,cues:[]};}
    const fresh=game.logs.filter(l=>l.id>Math.max(0,...before.logs.map(l=>l.id))),cues=[],kos=[];
    for(const log of fresh){
      if(log.kind==='LOG_PLAYER_USES_ATTACK'){
        const actor=before.players.find(p=>p.id===before.activePlayer),prefix=`${actor?.name} attacks with `;
        if(actor&&log.text.startsWith(prefix))this.pending={id:log.id,before,actor,name:log.text.slice(prefix.length).replace(/\.$/,'')};
      }
      if(log.kind==='LOG_POKEMON_KO'){
        const candidates=before.players.flatMap(p=>slots(p).map((slot,index)=>({player:p.id,slot,index}))).filter(x=>x.slot.card&&log.text===`${x.slot.card.name} is KO.`);
        const found=candidates.find(x=>{
          const p=game.players.find(p=>p.id===x.player),s=slots(p)[x.index];
          return !kos.some(k=>k.player===x.player&&k.slot===x.index)&&(!s.card||s.card.fullName!==x.slot.card.fullName||p.discard.filter(c=>c.fullName===x.slot.card.fullName).length>before.players.find(p=>p.id===x.player).discard.filter(c=>c.fullName===x.slot.card.fullName).length);
        });
        if(found)kos.push({id:`ko:${log.id}`,kind:'knockout',player:found.player,slot:found.index,card:found.slot.card,title:`${found.slot.card.name} is knocked out`,before,after:game,duration:1600});
      }
    }
    for(const log of fresh)if(log.rule){const r=log.rule;this.rules.push({id:`rule:${log.id}`,kind:'rule',player:r.player,title:`${r.pokemon} · ${r.name}`,detail:r.message,coin:r.coin,before,after:game,duration:2800});}
    if(this.pending&&(game.phase!=='ATTACK'||kos.length)){
      const p=this.pending;this.pending=null;
      const defender=p.before.players.find(x=>x.id!==p.actor.id),after=game.players.find(x=>x.id===defender.id);
      const ko=kos.some(x=>x.player===defender.id&&x.slot===0);
      // Use applied damage (after weakness/shields), not remaining HP or printed
      // attack text. A knocked-out card is already absent from the next board.
      const since=Math.max(0,...(p.before.hits||[]).map(h=>h.id));
      const hits=(game.hits||[]).filter(h=>h.id>since&&h.player===p.actor.id&&h.target===defender.id&&h.slot===0&&h.name===p.name);
      const damage=hits.length?hits.reduce((n,h)=>n+h.amount,0):!ko&&defender.active.card?.fullName===after.active.card?.fullName?Math.max(0,after.active.damage-defender.active.damage):null;
      cues.push({id:`attack:${p.id}`,kind:'attack',player:p.actor.id,target:defender.id,title:p.name,card:p.actor.active.card,
        style:attackStyle(p.name,p.actor.active.card?.types[0]),damage,knockedOut:ko,before:p.before,after:game,duration:2500});
    }
    if(!this.pending){const board=kos.length?before:game;cues.push(...this.rules.map(c=>({...c,before:board,after:board})));this.rules=[];}
    cues.push(...kos);
    for(const p of game.players){
      const old=before.players.find(x=>x.id===p.id);if(!old)continue;
      const trainer=fresh.find(l=>['LOG_PLAYER_PLAYS_ITEM','LOG_PLAYER_PLAYS_SUPPORTER'].includes(l.kind)&&l.text.startsWith(`${p.name} plays `));
      if(trainer){
        const card=p.discard.find(c=>trainer.text===`${p.name} plays ${c.name}.`);
        cues.push({id:`trainer:${trainer.id}`,kind:'trainer',player:p.id,card,title:card?.name||trainer.text,before,after:game,duration:1100});
      }
      // Deck/hand counts are public. Card identities remain exclusively on the owner's phone.
      const drawn=Math.min(Math.max(0,old.deckCount-p.deckCount),Math.max(0,p.handCount-old.handCount+(trainer?1:0)));
      const oak=trainer&&trainer.text===`${p.name} plays Professor Oak.`;
      const count=oak?Math.min(p.handCount,Math.max(0,old.deckCount-p.deckCount)):drawn;
      if(count>0&&before.phase!=='SETUP'&&game.phase!=='SETUP')
        cues.push({id:`draw:${p.id}:${fresh.at(-1)?.id}:${p.deckCount}`,kind:'draw',player:p.id,count,title:`${p.name} draws ${count}`,before,after:game,duration:650+count*160});
      for(const [index,s] of slots(p).entries()){
        const was=slots(old)[index];
        if(s.card&&was.card&&s.card.evolvesFrom===was.card.name&&s.card.fullName!==was.card.fullName)
          cues.push({id:`evolve:${p.id}:${index}:${fresh.at(-1)?.id}`,kind:'evolve',player:p.id,slot:index,card:s.card,title:`${was.card.name} evolved into ${s.card.name}`,before,after:game,duration:1500});
        else if(s.card&&s.card.fullName===was.card?.fullName&&s.energy.length>was.energy.length)
          cues.push({id:`energy:${p.id}:${index}:${fresh.at(-1)?.id}`,kind:'energy',player:p.id,slot:index,card:s.card,title:`Energy attached to ${s.card.name}`,before,after:game,duration:850});
      }
      if(p.active.card&&before.phase!=='SETUP'&&game.phase!=='SETUP'&&p.active.card.evolvesFrom!==old.active.card?.name&&
        (p.active.card.fullName!==old.active.card?.fullName||fresh.some(l=>l.kind==='LOG_PLAYER_RETREATS'&&l.text.startsWith(`${p.name} retreats `))))
        cues.push({id:`send:${p.id}:${fresh.at(-1)?.id}`,kind:'entrance',player:p.id,card:p.active.card,title:`${p.name} sends out ${p.active.card.name}`,before,after:game,duration:1800});
    }
    if(before.phase==='SETUP'&&game.phase!=='SETUP'){
      let stage={...game,players:game.players.map(p=>({...p,active:emptySlot()}))};
      for(const p of game.players){
        if(!p.active.card)continue;
        const after={...stage,players:stage.players.map(x=>x.id===p.id?{...x,active:p.active}:x)};
        cues.push({id:`opening:${p.id}:${game.turn}`,kind:'entrance',player:p.id,card:p.active.card,title:`${p.name} sends out ${p.active.card.name}`,before:stage,after,duration:1800});
        stage=after;
      }
    }
    if(game.phase==='FINISHED'&&before.phase!=='FINISHED')cues.push({id:`result:${game.turn}`,kind:'result',title:game.winner==='draw'?'An even match':`${game.players.find(p=>p.id===game.winner)?.name||'Trainer'} wins`,player:game.winner,before,after:game,duration:3000});
    return {reset:false,cues};
  }
}
export function enqueue(previous,fresh){
 const seen=new Set();const all=[...previous,...fresh].filter(c=>{if(seen.has(c.id))return false;seen.add(c.id);return true;});
 const cosmetics=all.filter(c=>['energy','entrance','evolve'].includes(c.kind));const keep=new Set([all[0]?.id,...cosmetics.slice(-4).map(c=>c.id)]);
 return boundedQueue(all.filter(c=>!cosmetics.includes(c)||keep.has(c.id)));
}
