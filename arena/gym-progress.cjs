// Versioned, additive progression only. No inventory, pack or points writes.
const GYMS = [
 {id:'boulder',badge:'Boulder',city:'Pewter City',leader:'Brock',theme:'Rock & resolve',deckId:'boulder',deckName:'Boulder Brawlers',venue:'moon',available:true},
 {id:'cascade',badge:'Cascade',city:'Cerulean City',leader:'Misty',theme:'Water',contentReady:true,deckId:'cascade',deckName:'Cerulean Current',venue:'cerulean',available:false},
 {id:'thunder',badge:'Thunder',city:'Vermilion City',leader:'Lt. Surge',theme:'Lightning',available:false},
 {id:'rainbow',badge:'Rainbow',city:'Celadon City',leader:'Erika',theme:'Grass',available:false},
 {id:'soul',badge:'Soul',city:'Fuchsia City',leader:'Koga',theme:'Poison',available:false},
 {id:'marsh',badge:'Marsh',city:'Saffron City',leader:'Sabrina',theme:'Psychic',available:false},
 {id:'volcano',badge:'Volcano',city:'Cinnabar Island',leader:'Blaine',theme:'Fire',available:false},
 {id:'earth',badge:'Earth',city:'Viridian City',leader:'Giovanni',theme:'Ground',available:false},
];
function migrateGym(db,now){
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec(`CREATE TABLE IF NOT EXISTS arena_migrations(version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS gym_results(match_id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),challenge_id TEXT NOT NULL,outcome TEXT NOT NULL CHECK(outcome IN ('win','loss','draw','conceded','opponent_conceded')),finished_at TEXT NOT NULL,badge_awarded INTEGER NOT NULL CHECK(badge_awarded IN (0,1)));
   CREATE TABLE IF NOT EXISTS trainer_badges(profile_id TEXT NOT NULL REFERENCES profiles(id),badge_id TEXT NOT NULL,earned_at TEXT NOT NULL,match_id TEXT NOT NULL UNIQUE REFERENCES gym_results(match_id),PRIMARY KEY(profile_id,badge_id));`);
  db.prepare('INSERT OR IGNORE INTO arena_migrations VALUES(?,?)').run('001-kanto-gyms',now());
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
}
function gymProgress(db,id){return {version:1,gyms:GYMS.map(g=>({...g,contentReady:!!(g.contentReady||g.available),available:require('./expedition.cjs').canChallenge(db,id,g)})),badges:db.prepare('SELECT badge_id AS id,earned_at AS earnedAt FROM trainer_badges WHERE profile_id=? ORDER BY earned_at').all(id),eliteFour:{available:false,requiredBadges:8}};}
function recordGymResult(store,{matchId,profileId,challengeId,outcome}){
 if(typeof matchId!=='string'||!matchId||!GYMS.some(g=>g.id===challengeId&&(g.available||g.contentReady))||!['win','loss','draw','conceded','opponent_conceded'].includes(outcome))throw Error('Invalid gym result.');
 return store.transaction(()=>{
  const prior=store.db.prepare('SELECT * FROM gym_results WHERE match_id=?').get(matchId);
  if(prior&&(prior.profile_id!==profileId||prior.challenge_id!==challengeId||prior.outcome!==outcome))throw Error('This gym result is already recorded.');
  let awarded=prior?.badge_awarded===1;
  if(!prior){
   if(!require('./expedition.cjs').canChallenge(store.db,profileId,GYMS.find(g=>g.id===challengeId)))throw Error('Complete the expedition before entering this gym.');
   const now=store.now();
   awarded=outcome==='win'&&!store.db.prepare('SELECT 1 FROM trainer_badges WHERE profile_id=? AND badge_id=?').get(profileId,challengeId);
   store.db.prepare('INSERT INTO gym_results VALUES(?,?,?,?,?,?)').run(matchId,profileId,challengeId,outcome,now,Number(awarded));
   if(awarded)store.db.prepare('INSERT INTO trainer_badges VALUES(?,?,?,?)').run(profileId,challengeId,now,matchId);
  }
  const badge=store.db.prepare('SELECT earned_at AS earnedAt FROM trainer_badges WHERE profile_id=? AND badge_id=?').get(profileId,challengeId);
  return {matchId,outcome,badgeAwarded:awarded,earnedAt:badge?.earnedAt||null};
 });
}
module.exports={GYMS,migrateGym,gymProgress,recordGymResult};
