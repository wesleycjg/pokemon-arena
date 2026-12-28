const {test}=require('node:test'),assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');const {io}=require('socket.io-client');
const {CollectionStore}=require('../collection.cjs'),{createArena}=require('../server.cjs');const {profile,existingData,finishTurn}=require('./support/gym-fixture.cjs');
const {chooseDemoMove}=require('../demo-policy.cjs');
test('phone → gym map → Boulder lobby → battle → badge → reconnect/rematch → Quick Battle → two humans, with public TV state',async t=>{
 const store=new CollectionStore(),paired=profile(store),second=profile(store,'test-misty','tide');
 const before=existingData(store),arena=createArena({collections:store,port:0,host:'127.0.0.1',demoDelayMs:5}),{port}=await arena.start(),url=`http://127.0.0.1:${port}`,clients=[];
 t.after(async()=>{clients.forEach(s=>s.disconnect());await arena.close();store.close();});
 const rpc=(s,event,payload={})=>new Promise((ok,no)=>s.timeout(3000).emit(event,payload,(e,r)=>e?no(e):ok(r)));
 async function until(fn){const end=Date.now()+6000;while(!fn()){assert.ok(Date.now()<end,'state arrives');await new Promise(r=>setTimeout(r,5));}}
 function client(){const s=io(url,{autoConnect:false,transports:['websocket'],forceNew:true});clients.push(s);s.on('state',v=>s.state=v);return s;}
 async function connect(s){await new Promise((ok,no)=>{s.once('connect',ok);s.once('connect_error',no);s.connect();});return s;}
 const {TVSession}=await import('../tv/session.mjs'),{selectedVenue,challengePresentation}=await import('../tv/gym.mjs'),{locations,qualitySettings}=await import('../tv/presentation.mjs');
 const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 const tv=client();new TVSession(tv,storage,v=>{tv.state=v;},()=>{},e=>assert.fail(e));await connect(tv);await until(()=>tv.state?.code);const code=tv.state.code;
 const phone=await connect(client()),join=await rpc(phone,'join',{code,name:'Test',deck:'ember',joinKey:randomUUID(),profileToken:paired.token});assert.ok(join.ok);
 const summary=await fetch(`${url}/api/collection`,{headers:{Authorization:`Bearer ${paired.token}`}}).then(r=>r.json());assert.equal(summary.gym.gyms.length,8);assert.equal(summary.gym.gyms.filter(g=>g.available).length,1);assert.equal(summary.gym.eliteFour.available,false);
 const choice={id:summary.gym.gyms[0].id,revision:phone.state.revision,requestId:randomUUID(),winner:phone.state.playerId};assert.ok((await rpc(phone,'challenge',choice)).ok);assert.ok((await rpc(phone,'challenge',choice)).ok);
 await until(()=>phone.state.players.find(p=>p.isDemo)?.ready);assert.equal(tv.state.challenge.id,'boulder');assert.equal(selectedVenue(tv.state,'cinnabar',locations[0],locations).id,'moon');assert.equal(challengePresentation(tv.state).opponent,'Brock · Boulder Brawlers');assert.equal(qualitySettings('auto','Amazon Silk').maxWidth,960);
 assert.equal((await rpc(tv,'challenge',{id:null,revision:tv.state.revision,requestId:randomUUID()})).ok,false);
 assert.ok((await rpc(phone,'ready')).ok);await until(()=>phone.state.game?.waitingFor.includes(phone.state.playerId)&&!phone.state.game.waitingFor.includes(2));
 const hand=phone.state.game.players[0].hand,room=arena.rooms.get(code),firstMatch=room.match,matchId=phone.state.challenge.matchId;
 phone.disconnect();await connect(phone);assert.ok((await rpc(phone,'resume',{code,token:join.token})).ok);assert.deepEqual(phone.state.game.players[0].hand,hand);assert.equal(phone.state.challenge.matchId,matchId);
 tv.disconnect();await connect(tv);await until(()=>tv.state.challenge?.matchId===matchId);assert.equal(tv.state.code,code);assert.ok(tv.state.game.players.every(p=>!p.hand));assert.deepEqual(tv.state.game.prompts,[]);
 // Drive opening selection with precisely the same private legal choices as the phone.
 for(let n=0;n<30&&room.match.view().phase==='SETUP';n++){
  const view=room.match.view(1),move=chooseDemoMove(view,1);
  if(move){const result=await rpc(phone,'move',{...move,revision:room.revision,requestId:randomUUID()});assert.ok(result.ok||/board changed/i.test(result.error),result.error);}else await new Promise(r=>setTimeout(r,10));
 }
 assert.notEqual(room.match.view().phase,'SETUP');
 // A deterministic final-turn fixture still resolves through the actual attack engine and socket command.
 finishTurn(room.match);const attack={type:'attack',name:'Steady Firebreathing',revision:room.revision,requestId:randomUUID()};assert.ok((await rpc(phone,'move',attack)).ok);
 for(let n=0;n<10&&room.match.view().phase!=='FINISHED';n++){const move=chooseDemoMove(room.match.view(1),1);assert.ok((await rpc(phone,'move',{...move,revision:room.revision,requestId:randomUUID()})).ok);}
 assert.ok((await rpc(phone,'move',attack)).ok);await until(()=>phone.state.challenge?.result&&tv.state.challenge?.result);
 assert.equal(phone.state.challenge.result.badgeAwarded,true);assert.match(challengePresentation(tv.state).result,/Badge earned/);assert.equal(store.gymProgress('test-ash').badges.length,1);assert.equal(store.gymProgress('test-misty').badges.length,0);
 phone.disconnect();await connect(phone);assert.ok((await rpc(phone,'resume',{code,token:join.token})).ok);assert.equal(phone.state.challenge.result.matchId,matchId);assert.equal(store.db.prepare('SELECT count(*) AS n FROM gym_results').get().n,1);
 assert.ok((await rpc(phone,'rematch')).ok);await until(()=>room.match!==firstMatch&&phone.state.challenge?.matchId&&phone.state.challenge.matchId!==matchId);assert.equal(phone.state.challenge.id,'boulder');assert.notEqual(phone.state.challenge.matchId,matchId);assert.equal(phone.state.players[1].deckName,'Boulder Brawlers');
 assert.ok((await rpc(phone,'concede')).ok);assert.equal(phone.state.challenge.result.outcome,'conceded');assert.ok((await rpc(phone,'lobby')).ok);
 // The demo's lobby-ready command advances the revision. Let that queued
 // transition finish before submitting a revision-bound challenge change.
 await until(()=>phone.state.game===null&&phone.state.players.find(p=>p.isDemo)?.ready);
 assert.ok((await rpc(phone,'challenge',{id:null,revision:room.revision,requestId:randomUUID()})).ok);await until(()=>tv.state.challenge===null);assert.equal(selectedVenue(tv.state,'cinnabar',locations[0],locations).id,'cinnabar');
 await until(()=>phone.state.players[1]?.ready);const deck=room.players[1].demoDeckId;assert.ok((await rpc(phone,'ready')).ok);const practice=room.match;assert.equal(practice.gym,undefined);assert.ok((await rpc(phone,'concede')).ok);assert.ok((await rpc(phone,'rematch')).ok);await until(()=>room.match!==practice);assert.notEqual(room.players[1].demoDeckId,deck);
 assert.ok((await rpc(phone,'concede')).ok);assert.ok((await rpc(phone,'lobby')).ok);assert.ok((await rpc(phone,'demo',{enabled:false})).ok);
 const other=await connect(client());assert.ok((await rpc(other,'join',{code,name:'Test 2',deck:'tide',joinKey:randomUUID(),profileToken:second.token})).ok);
 assert.equal((await rpc(phone,'challenge',{id:'boulder',revision:room.revision,requestId:randomUUID()})).ok,false);assert.ok((await rpc(phone,'ready')).ok);assert.ok((await rpc(other,'ready')).ok);assert.equal(room.match.gym,undefined);assert.ok((await rpc(other,'concede')).ok);assert.equal(room.match.view().winner,1);assert.equal(store.gymProgress('test-ash').badges.length,1);assert.deepEqual(existingData(store),before);
 const noAward=await fetch(`${url}/api/collection/badges`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${paired.token}`},body:JSON.stringify({badge:'boulder',winner:1})});assert.equal(noAward.status,404);
});
