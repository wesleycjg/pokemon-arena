const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {mkdtempSync,rmSync}=require('node:fs'),{tmpdir}=require('node:os'),{join}=require('node:path');
const {CollectionStore}=require('../collection.cjs'),{Rooms}=require('../rooms.cjs'),League=require('../league.cjs');
const {profile,existingData,finishTurn}=require('./support/gym-fixture.cjs'),{chooseDemoMove}=require('../demo-policy.cjs');
function pair(rooms,store,accounts){const room=rooms.create(),identities=accounts.map((a,i)=>{const p=rooms.join(room,'Test',i?'tide':'ember',randomUUID());const id=rooms.identify(room,p.token);rooms.linkProfile(room,id,a.token);return id;});return {room,identities};}
function command(rooms,room,id,input){return rooms.league(room,id,{...input,revision:room.revision,requestId:randomUUID()});}
function win(rooms,room,id){finishTurn(room.match);rooms.move(room,id,{type:'attack',name:'Steady Firebreathing',revision:room.revision,requestId:randomUUID()});for(let n=0;n<12&&room.match.view().phase!=='FINISHED';n++)rooms.move(room,id,{...chooseDemoMove(room.match.view(id.playerId),id.playerId),revision:room.revision,requestId:randomUUID()});assert.equal(room.match.view().phase,'FINISHED');}
test('additive league migration, persisted first-to-two, losses, draws, concessions and idempotent authoritative records preserve household data',t=>{
 const dir=mkdtempSync(join(tmpdir(),'arena-league-')),file=join(dir,'test.sqlite');let store=new CollectionStore({file});t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const accounts=[profile(store),profile(store,'test-misty','tide')],before=existingData(store);store.db.exec("DROP TABLE league_entries;DROP TABLE league_matches;DROP TABLE league_series;DELETE FROM arena_migrations WHERE version='003-living-room-league'");store.close();store=new CollectionStore({file});assert.deepEqual(existingData(store),before);let rooms=new Rooms({collections:store}),{room,identities:ids}=pair(rooms,store,accounts);
 const input={enabled:true,revision:room.revision,requestId:randomUUID()};rooms.league(room,ids[0],input);rooms.league(room,ids[0],input);const seriesId=room.seriesId;
 assert.throws(()=>rooms.configure(room,ids[0],{deck:'ember'}),/fixed/);assert.throws(()=>rooms.challenge(room,ids[0],{id:'boulder',revision:room.revision,requestId:randomUUID()}),/series/);
 rooms.ready(room,ids[0]);rooms.ready(room,ids[1]);win(rooms,room,ids[0]);const first=room.match.league;rooms.completeResults(room);assert.equal(League.series(store,seriesId).w1,1);
 assert.throws(()=>League.recordMatch(store,first,'test-misty',null),/already/);assert.equal(League.progress(store,'test-ash').decks[0].wins,1);
 // Draws do not advance either score. Only server-owned state is accepted by completion.
 rooms.rematch(room,ids[0]);rooms.rematch(room,ids[1]);room.match.view=()=>({phase:'FINISHED',winner:'draw'});rooms.completeResults(room);assert.equal(League.series(store,seriesId).games,2);assert.equal(League.series(store,seriesId).w1,1);
 assert.deepEqual(existingData(store),before);store.close();store=new CollectionStore({file});rooms=new Rooms({collections:store});({room,identities:ids}=pair(rooms,store,accounts));
 command(rooms,room,ids[0],{resumeId:seriesId});assert.equal(rooms.view(room,ids[0]).series.players[0].wins,1);assert.equal(League.progress(store,'test-ash').pending.length,1);
 rooms.ready(room,ids[0]);rooms.ready(room,ids[1]);rooms.concede(room,ids[0]);assert.equal(League.series(store,seriesId).w2,1);
 rooms.rematch(room,ids[0]);rooms.rematch(room,ids[1]);rooms.concede(room,ids[1]);rooms.concede(room,ids[1]);assert.equal(League.series(store,seriesId).state,'finished');assert.equal(League.progress(store,'test-ash').seriesWins,1);assert.equal(League.progress(store,'test-ash').opponents[0].draws,1);assert.equal(League.progress(store,'test-ash').opponents[0].losses,1);
 assert.throws(()=>rooms.rematch(room,ids[0]),/complete/);rooms.lobby(room,ids[0]);assert.equal(room.seriesId,null);assert.deepEqual(existingData(store),before);
 assert.equal(store.db.prepare('SELECT count(*) n FROM league_matches').get().n,4);assert.equal(store.gymProgress('test-ash').badges.length,0);
});
test('Quick Battle records, series exclusivity, rollback on storage failure and demo/loan isolation',t=>{
 const store=new CollectionStore();t.after(()=>store.close());const accounts=[profile(store),profile(store,'test-misty','tide')],rooms=new Rooms({collections:store}),{room,identities:ids}=pair(rooms,store,accounts);
 rooms.ready(room,ids[0]);rooms.ready(room,ids[1]);store.db.exec("CREATE TRIGGER reject_test_result BEFORE INSERT ON league_entries BEGIN SELECT RAISE(ABORT,'test failure'); END;");
 assert.throws(()=>rooms.concede(room,ids[1]),/test failure/);assert.equal(store.db.prepare('SELECT count(*) n FROM league_matches').get().n,0);store.db.exec('DROP TRIGGER reject_test_result');rooms.completeResults(room);assert.equal(League.progress(store,'test-ash').decks[0].games,1);
 rooms.lobby(room,ids[0]);command(rooms,room,ids[0],{enabled:true});const other=pair(rooms,store,accounts);assert.throws(()=>command(rooms,other.room,other.identities[0],{enabled:true}),/unfinished/);assert.throws(()=>command(rooms,other.room,other.identities[0],{resumeId:room.seriesId}),/another room/);
 const publicView=rooms.view(room,{role:'host'});assert.equal(JSON.stringify(publicView).includes('loadouts'),false);assert.equal(JSON.stringify(publicView).includes('test-ash'),false);
 rooms.leave(room,ids[1]);assert.equal(League.progress(store,'test-ash').pending.length,0);rooms.demo(room,ids[0],{enabled:true});rooms.ready(room,ids[0]);rooms.ready(room,rooms.identify(room,room.players[1].token));assert.equal(room.match.league,undefined);rooms.concede(room,ids[0]);assert.equal(League.progress(store,'test-ash').decks[0].games,1);
});
