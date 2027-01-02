export type LeagueSeries={id:string;state:'active'|'finished'|'closed';games:number;players:{playerId:number;name:string;wins:number}[];winner:number|null};
export type LeagueProgress={version:number;seriesWins:number;opponents:{id:string;name:string;wins:number;losses:number;draws:number}[];decks:{key:string;name:string;games:number;wins:number;losses:number;draws:number}[];pending:{id:string;opponent:string;wins:number;losses:number;games:number}[]};
export function seriesScore(series:LeagueSeries){return series.players.map(p=>`${p.name} ${p.wins}`).join('  –  ');}
export function canStartSeries(room:{game:unknown;challenge?:unknown;testDeck?:unknown;series?:unknown;players:{isDemo?:boolean}[]}|null){return !!room&&!room.game&&!room.challenge&&!room.testDeck&&!room.series&&room.players.length===2&&room.players.every(p=>!p.isDemo);}

type RivalryProfile={id:string;name:string;league?:LeagueProgress;family?:{members:{id:string;name:string}[]}};
/** Read-only household standings, always ordered Wesley then Taryn on either phone. */
export function householdRivalry(profile:RivalryProfile){
 if(profile.id!=='wesley'&&profile.id!=='taryn')return null;
 const rivalId=profile.id==='wesley'?'taryn':'wesley';
 const record=profile.league?.opponents.find(p=>p.id===rivalId);
 const names=new Map(profile.family?.members.map(p=>[p.id,p.name])||[]);
 names.set(profile.id,profile.name);
 if(record)names.set(rivalId,record.name);
 const known=!!profile.league;
 const players=[{id:'wesley',name:names.get('wesley')||'Wesley'},{id:'taryn',name:names.get('taryn')||'Taryn'}].map(p=>({...p,wins:known?(p.id===profile.id?record?.wins:record?.losses)||0:null}));
 const draws=known?record?.draws||0:null;
 const games=known?players.reduce((n,p)=>n+(p.wins||0),0)+(draws||0):null;
 const difference=(players[0].wins||0)-(players[1].wins||0);
 const leader=known&&difference!==0?players[difference>0?0:1]:null;
 const headline=!known?'Standings not synced yet':games===0?'Your first battle awaits':leader?`${leader.name} leads by ${Math.abs(difference)}`:'All square';
 return {players,draws,games,leaderId:leader?.id||null,headline};
}
