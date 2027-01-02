const {randomUUID,createHash}=require('node:crypto');
function migrateLeague(db,now){db.exec('BEGIN IMMEDIATE');try{db.exec(`
 CREATE TABLE IF NOT EXISTS league_series(id TEXT PRIMARY KEY,p1 TEXT NOT NULL REFERENCES profiles(id),p2 TEXT NOT NULL REFERENCES profiles(id),loadouts TEXT NOT NULL,w1 INTEGER NOT NULL DEFAULT 0,w2 INTEGER NOT NULL DEFAULT 0,games INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL CHECK(state IN ('active','finished','closed')),winner TEXT REFERENCES profiles(id),created_at TEXT NOT NULL,ended_at TEXT,CHECK(p1!=p2));
 CREATE TABLE IF NOT EXISTS league_matches(id TEXT PRIMARY KEY,series_id TEXT REFERENCES league_series(id),round INTEGER,p1 TEXT NOT NULL REFERENCES profiles(id),p2 TEXT NOT NULL REFERENCES profiles(id),winner TEXT REFERENCES profiles(id),conceded_by TEXT REFERENCES profiles(id),finished_at TEXT NOT NULL,UNIQUE(series_id,round));
 CREATE TABLE IF NOT EXISTS league_entries(match_id TEXT NOT NULL REFERENCES league_matches(id),profile_id TEXT NOT NULL REFERENCES profiles(id),opponent_id TEXT NOT NULL REFERENCES profiles(id),deck_key TEXT NOT NULL,deck_name TEXT NOT NULL,outcome TEXT NOT NULL CHECK(outcome IN ('win','loss','draw')),PRIMARY KEY(match_id,profile_id));
 CREATE INDEX IF NOT EXISTS league_entries_profile ON league_entries(profile_id,deck_key);
 CREATE INDEX IF NOT EXISTS league_series_profiles ON league_series(p1,p2,state);`);
 db.prepare('INSERT OR IGNORE INTO arena_migrations VALUES(?,?)').run('003-living-room-league',now());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
const deckKey=cards=>createHash('sha256').update(JSON.stringify([...cards].sort())).digest('hex');
function series(store,id){const row=store.db.prepare('SELECT * FROM league_series WHERE id=?').get(id);if(!row)throw Error('That series is not available.');return {...row,loadouts:JSON.parse(row.loadouts)};}
function startSeries(store,players){
 if(players.length!==2||players[0].profileId===players[1].profileId)throw Error('A series needs two different paired trainers.');
 for(const p of players)store.assertDeck(p.profileId,p.deck.cards);
 return store.transaction(()=>{const [a,b]=players.map(p=>p.profileId);if(store.db.prepare("SELECT id FROM league_series WHERE state='active' AND ((p1=? AND p2=?) OR (p1=? AND p2=?))").get(a,b,b,a))throw Error('Resume your unfinished series before starting another.');
 const id=randomUUID();store.db.prepare("INSERT INTO league_series(id,p1,p2,loadouts,state,created_at) VALUES(?,?,?,?,'active',?)").run(id,a,b,JSON.stringify(players),store.now());return series(store,id);});
}
function closeSeries(store,id){store.db.prepare("UPDATE league_series SET state='closed',ended_at=? WHERE id=? AND state='active'").run(store.now(),id);}
function recordMatch(store,context,winner,concededBy){
 const {matchId,players,seriesId=null,round=null}=context,ids=players.map(p=>p.profileId);
 if(typeof matchId!=='string'||players.length!==2||ids[0]===ids[1]||winner!==null&&!ids.includes(winner)||concededBy!==null&&!ids.includes(concededBy)||concededBy!==null&&(winner===null||winner===concededBy))throw Error('Invalid league result.');
 return store.transaction(()=>{
 const prior=store.db.prepare('SELECT * FROM league_matches WHERE id=?').get(matchId);
 if(prior){if(prior.p1!==ids[0]||prior.p2!==ids[1]||prior.winner!==winner||prior.conceded_by!==concededBy||prior.series_id!==seriesId||prior.round!==round||players.some(p=>{const e=store.db.prepare('SELECT deck_key,deck_name FROM league_entries WHERE match_id=? AND profile_id=?').get(matchId,p.profileId);return !e||e.deck_key!==p.deckKey||e.deck_name!==p.deckName;}))throw Error('That result was already recorded.');return {matchId};}
 let current;
 if(seriesId){current=series(store,seriesId);if(current.state!=='active'||![current.p1,current.p2].every(id=>ids.includes(id))||round!==current.games+1)throw Error('This series has changed. Reconnect before continuing.');}
 store.db.prepare('INSERT INTO league_matches VALUES(?,?,?,?,?,?,?,?)').run(matchId,seriesId,round,ids[0],ids[1],winner,concededBy,store.now());
 for(const p of players)store.db.prepare('INSERT INTO league_entries VALUES(?,?,?,?,?,?)').run(matchId,p.profileId,ids.find(id=>id!==p.profileId),p.deckKey,p.deckName,winner===null?'draw':winner===p.profileId?'win':'loss');
 if(current){const w1=current.w1+Number(winner===current.p1),w2=current.w2+Number(winner===current.p2),done=w1===2||w2===2;store.db.prepare('UPDATE league_series SET w1=?,w2=?,games=games+1,state=?,winner=?,ended_at=? WHERE id=?').run(w1,w2,done?'finished':'active',done?winner:null,done?store.now():null,seriesId);}
 return {matchId};});
}
function progress(store,id){
 const opponents=store.db.prepare("SELECT e.opponent_id AS id,p.name,SUM(e.outcome='win') AS wins,SUM(e.outcome='loss') AS losses,SUM(e.outcome='draw') AS draws FROM league_entries e JOIN profiles p ON p.id=e.opponent_id WHERE e.profile_id=? GROUP BY e.opponent_id ORDER BY p.name").all(id);
 const decks=store.db.prepare("SELECT deck_key AS key,COUNT(*) AS games,SUM(outcome='win') AS wins,SUM(outcome='loss') AS losses,SUM(outcome='draw') AS draws FROM league_entries WHERE profile_id=? GROUP BY deck_key ORDER BY wins DESC,games DESC,deck_key LIMIT 20").all(id).map(d=>({...d,name:store.db.prepare('SELECT deck_name FROM league_entries WHERE profile_id=? AND deck_key=? ORDER BY rowid DESC LIMIT 1').get(id,d.key).deck_name}));
 const pending=store.db.prepare("SELECT id,p1,p2,w1,w2,games FROM league_series WHERE (p1=? OR p2=?) AND state='active' ORDER BY created_at DESC LIMIT 10").all(id,id).map(s=>({id:s.id,opponent:store.db.prepare('SELECT name FROM profiles WHERE id=?').get(s.p1===id?s.p2:s.p1).name,wins:s.p1===id?s.w1:s.w2,losses:s.p1===id?s.w2:s.w1,games:s.games}));
 return {version:1,opponents,decks,pending,seriesWins:store.db.prepare("SELECT count(*) n FROM league_series WHERE winner=? AND state='finished'").get(id).n};
}
function publicSeries(store,room){if(!room.seriesId)return null;const s=series(store,room.seriesId);return {id:s.id,state:s.state,games:s.games,players:room.players.map(p=>({playerId:p.id,name:p.name,wins:p.profileId===s.p1?s.w1:s.w2})),winner:room.players.find(p=>p.profileId===s.winner)?.id||null};}
module.exports={migrateLeague,deckKey,series,startSeries,closeSeries,recordMatch,progress,publicSeries};
