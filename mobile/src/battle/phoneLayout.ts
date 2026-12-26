import type {Player, Slot} from '../types';
import type {Rect} from './interaction';
import type {BattleCue} from './feedback';

// Four fixed rows; Energy trays have their own space. The arena never scrolls.
export function phonePlaymatLayout(width:number,height:number) {
  const benchHeight=Math.max(20,Math.min(76,(height-132)/5));
  const activeHeight=benchHeight*1.5, energy=20, gap=8;
  const rivalBenchTop=28, rivalActiveTop=rivalBenchTop+benchHeight+energy+gap;
  const activeTop=rivalActiveTop+activeHeight+energy+gap;
  const benchTop=activeTop+activeHeight+energy+gap;
  const activeWidth=activeHeight/1.4,benchWidth=Math.min(benchHeight/1.4,(width-48)/5);
  const row=(top:number):Rect[]=>Array.from({length:5},(_,i)=>({x:16+i*(width-32-benchWidth)/4,y:top,width:benchWidth,height:benchHeight}));
  return {activeTop,activeHeight,activeWidth,benchTop,benchHeight,benchWidth,rivalActiveTop,rivalBenchTop,
    own:[{x:(width-activeWidth)/2,y:activeTop,width:activeWidth,height:activeHeight},...row(benchTop)],
    opponent:[{x:(width-activeWidth)/2,y:rivalActiveTop,width:activeWidth,height:activeHeight},...row(rivalBenchTop)]};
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
