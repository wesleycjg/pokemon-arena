import type {Card,Game,Room} from '../types';
import type {MatchReport} from '../insights';

export type ResultTrainer={id:number;name:string;art:string|null;winner:boolean;you:boolean;pokemon:Card|null};
/** Public placements/discards and explicit server artwork keys only. Never infer identity from a display name. */
export function resultScene(room:Room,game:Game,me:number,report?:MatchReport|null,catalog:Card[]=[]){
 const ordered=[...game.players].sort((a,b)=>Number(b.id===me)-Number(a.id===me));
 const trainers:ResultTrainer[]=ordered.map(p=>{
  const seat=room.players.find(s=>s.id===p.id);
  const profile=p.id===me?room.profileId:seat?.avatarId;
  const art=seat?.isDemo&&room.challenge?room.challenge.id:
   profile==='wesley'||profile==='taryn'?profile:null;
  return {id:p.id,name:p.name,art,winner:game.winner===p.id,you:p.id===me,
   pokemon:p.active.card||p.bench.find(s=>s.card)?.card||p.discard.find(c=>c.kind==='POKEMON')||null};
 });
 const f=report?.finisher,ending=game.ending||report?.ending;
 const valid=game.phase==='FINISHED'&&typeof game.winner==='number'&&report?.winner===game.winner&&
  f?.player===game.winner&&f.turn===ending?.turn&&['prizes','no-pokemon','multiple'].includes(ending.kind)&&
  !!ending.conditions.length&&ending.conditions.every(c=>['prizes','no-pokemon'].includes(c.kind));
 const publicCards=game.players.flatMap(p=>[p.active.card,...p.bench.map(s=>s.card),...p.discard]).filter((c):c is Card=>!!c);
 const finisher=valid&&f?{...f,pokemon:[...publicCards,...catalog].find(c=>c.kind==='POKEMON'&&c.fullName===f.card)||null}:null;
 return {trainers,finisher,winner:trainers.find(p=>p.winner)||null};
}

export function resultMotion(quiet:boolean){return {duration:quiet?0:1050,travel:quiet?0:32,sparks:quiet?0:10};}
