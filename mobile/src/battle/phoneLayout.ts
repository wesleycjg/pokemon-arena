import type {Player, Slot} from '../types';
import type {Rect} from './interaction';
import type {BattleCue} from './feedback';

// Two benches frame a shared Active row. Using the otherwise empty horizontal
// space doubles the Active card size on a phone; names and Energy stay visible.
export function phonePlaymatLayout(width:number,height:number) {
  const tray=34,gap=8,available=Math.max(60,height-28-3*tray-2*gap);
  const benchHeight=Math.min(88,available*.23);
  const activeHeight=Math.min(available-2*benchHeight,(width-120)*.7);
  const rivalBenchTop=28,rivalActiveTop=rivalBenchTop+benchHeight+tray+gap;
  const activeTop=rivalActiveTop,benchTop=activeTop+activeHeight+tray+gap;
  const activeWidth=activeHeight/1.4,benchWidth=(width-48)/5;
  const row=(top:number):Rect[]=>Array.from({length:5},(_,i)=>({x:16+i*(width-32-benchWidth)/4,y:top,width:benchWidth,height:benchHeight}));
  return {activeTop,activeHeight,activeWidth,benchTop,benchHeight,benchWidth,rivalActiveTop,rivalBenchTop,
    own:[{x:width-52-activeWidth,y:activeTop,width:activeWidth,height:activeHeight},...row(benchTop)],
    opponent:[{x:52,y:rivalActiveTop,width:activeWidth,height:activeHeight},...row(rivalBenchTop)]};
}
export type PhoneLayout=ReturnType<typeof phonePlaymatLayout>;
export function phoneEffectTarget(cue:BattleCue,own:Rect[],opponent:Rect[]):Rect {
  const onOpponent=cue.kind==='move'?cue.incoming:!cue.incoming;
  const frames=onOpponent?opponent:own;
  return frames[cue.targetSlot??0]||frames[0];
}
const empty=():Slot=>({card:null,hp:0,damage:0,energy:[],tools:[],conditions:[]});
// Explicitly project public zones, even if a test fixture contains private data.
export function phoneOpponent(player:Player,revealed:boolean) {
  const publicSlot=(slot?:Slot):Slot=>!revealed||!slot?.card?empty():{
    card:slot.card,hp:slot.hp,damage:slot.damage,energy:slot.energy||[],tools:slot.tools||[],conditions:slot.conditions||[]};
  return {name:player.name,handCount:player.handCount,deckCount:player.deckCount,prizes:player.prizes,
    discard:revealed?player.discard:[],slots:[publicSlot(player.active),...Array.from({length:5},(_,i)=>publicSlot(player.bench[i]))]};
}
