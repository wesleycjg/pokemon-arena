// Stores public battle facts only. Private hands, prompts, deck lists and Prize identities never enter a report.
class MatchInsights {
 constructor(players){this.players=players.map(p=>({id:p.id,name:p.name,damage:0,biggestHit:0,knockouts:0,prizes:0,attacks:0,passes:0,evolutions:0}));this.events=[];this.next=0;this.prizes=null;this.finished=null;}
 event(e){const p=this.players.find(p=>p.id===e.player);if(!p)return;
  const safe={id:++this.next,kind:e.kind,turn:e.turn,player:e.player};
  for(const k of ['target','targetSlot','amount','card','name','sourcePlayer','sourceCard','attackName'])if(e[k]!==undefined)safe[k]=e[k];
  if(e.kind==='damage'&&e.target!==e.player){p.damage+=e.amount;p.biggestHit=Math.max(p.biggestHit,e.amount);}
  if(e.kind==='knockout')p.knockouts++;
  if(e.kind==='attack')p.attacks++;
  if(e.kind==='pass')p.passes++;
  if(e.kind==='evolve')p.evolutions++;
  if(e.kind==='prize')p.prizes+=e.amount;
  this.events.push(safe);if(this.events.length>256)this.events.shift();
 }
 // A bounded public hit feed, independent of private hands and saved reports.
 // Includes zero private card identities and survives the target leaving play.
 publicHits(){return this.events.filter(e=>e.kind==='damage'&&e.targetSlot>=0).slice(-32).map(({id,turn,player,target,targetSlot,amount,name})=>({id,turn,player,target,slot:targetSlot,amount,name}));}
 observe(game){const current=game.players.map(p=>({id:p.id,n:p.prizes}));if(this.prizes&&game.phase!=='SETUP')for(const p of current){const old=this.prizes.find(x=>x.id===p.id);if(old&&old.n>p.n)this.event({kind:'prize',player:p.id,amount:old.n-p.n,turn:game.turn});}this.prizes=current;}
 report(matchId,game,practice=false){if(game.phase!=='FINISHED')return null;if(this.finished)return this.finished;
  if(game.ending)this.event({kind:'finish',turn:game.turn,player:this.players.find(p=>p.id===game.winner)?.id||this.players[0]?.id,name:game.ending.text});
  const ranked=this.events.filter(e=>['damage','knockout','prize','evolve'].includes(e.kind)).sort((a,b)=>((b.kind==='knockout'?500:b.kind==='prize'?300:0)+(b.amount||0))-((a.kind==='knockout'?500:a.kind==='prize'?300:0)+(a.amount||0))||b.id-a.id).slice(0,3).sort((a,b)=>a.id-b.id);
  const finisher=finishingBlow(this.events,game);
  this.finished={version:1,matchId,practice,winner:game.winner,turns:game.turn,...(game.ending?{ending:game.ending}:{}),...(finisher?{finisher}:{}),players:this.players.map(p=>({...p,recommendation:p.passes>=3?'Several turns ended without an attack. Try more Energy search or draw support, then test the revised deck.':p.knockouts===0?'Your deck took no knockouts. Check that your evolution chains and attack Energy costs work together.':'Keep the attackers that earned your knockouts. Test one Trainer swap to improve draw or recovery.'})),highlights:ranked,events:[...this.events],truncated:this.next>256};return this.finished;
 }
}
function finishingBlow(events,game){
 if(typeof game.winner!=='number'||!['prizes','no-pokemon','multiple'].includes(game.ending?.kind))return null;
 if(!game.ending.conditions?.every(c=>['prizes','no-pokemon'].includes(c.kind)))return null;
 const last=events.findLast(e=>e.kind==='knockout');
 if(!last||last.turn!==game.ending.turn||last.player!==game.winner||last.sourcePlayer!==game.winner||!last.sourceCard||!last.attackName)return null;
 return {player:last.sourcePlayer,card:last.sourceCard,attack:last.attackName,target:last.card,turn:last.turn};
}
function summary(report){if(!report)return null;const {events,...result}=report;return result;}
function migrateInsights(db,now){db.exec('BEGIN IMMEDIATE');try{db.exec(`CREATE TABLE IF NOT EXISTS match_reports(id TEXT PRIMARY KEY,report TEXT NOT NULL,finished_at TEXT NOT NULL);CREATE TABLE IF NOT EXISTS trainer_reports(profile_id TEXT NOT NULL REFERENCES profiles(id),match_id TEXT NOT NULL REFERENCES match_reports(id) ON DELETE CASCADE,player_id INTEGER NOT NULL,PRIMARY KEY(profile_id,match_id));CREATE INDEX IF NOT EXISTS trainer_reports_profile ON trainer_reports(profile_id);`);db.prepare('INSERT OR IGNORE INTO arena_migrations VALUES(?,?)').run('004-match-insights',now());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
function saveReport(store,report,players){
 if(report.practice||!players.length)return;
 store.transaction(()=>{const json=JSON.stringify(report),prior=store.db.prepare('SELECT report FROM match_reports WHERE id=?').get(report.matchId);if(prior){if(prior.report!==json)throw Error('This match report was already recorded.');return;}
 store.db.prepare('INSERT INTO match_reports VALUES(?,?,?)').run(report.matchId,json,store.now());for(const p of players)store.db.prepare('INSERT INTO trainer_reports VALUES(?,?,?)').run(p.profileId,report.matchId,p.id);
 // Bounded history: retain each trainer's most recent 30 reports, independently of permanent league/gym records.
 for(const p of players)store.db.prepare('DELETE FROM trainer_reports WHERE profile_id=? AND match_id NOT IN (SELECT t.match_id FROM trainer_reports t JOIN match_reports r ON r.id=t.match_id WHERE t.profile_id=? ORDER BY r.rowid DESC LIMIT 30)').run(p.profileId,p.profileId);
 store.db.exec('DELETE FROM match_reports WHERE id NOT IN (SELECT match_id FROM trainer_reports)');});
}
function history(store,id){return store.db.prepare('SELECT r.report,r.finished_at,t.player_id FROM trainer_reports t JOIN match_reports r ON r.id=t.match_id WHERE t.profile_id=? ORDER BY r.rowid DESC LIMIT 30').all(id).map(r=>{const {events,...summary}=JSON.parse(r.report);return {...summary,finishedAt:r.finished_at,playerId:r.player_id};});}
module.exports={summary,MatchInsights,migrateInsights,saveReport,history};
