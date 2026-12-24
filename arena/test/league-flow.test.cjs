const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{io}=require('socket.io-client');
const {CollectionStore}=require('../collection.cjs'),{createArena}=require('../server.cjs'),{profile,existingData}=require('./support/gym-fixture.cjs');
test('two private phones enter a series, TV receives score only, reconnect preserves round, rematches crown champion and phones return to Quick Battle',async t=>{
 const store=new CollectionStore(),accounts=[profile(store),profile(store,'test-misty','tide')],before=existingData(store),arena=createArena({collections:store,host:'127.0.0.1',port:0}),{port}=await arena.start(),clients=[];
 t.after(async()=>{clients.forEach(s=>s.disconnect());await arena.close();store.close();});
 async function connect(){const s=io(`http://127.0.0.1:${port}`,{autoConnect:false,transports:['websocket'],forceNew:true});clients.push(s);s.on('state',v=>s.state=v);await new Promise((ok,no)=>{s.once('connect',ok);s.once('connect_error',no);s.connect();});return s;}
 const rpc=(s,event,payload={})=>new Promise((ok,no)=>s.timeout(3000).emit(event,payload,(e,r)=>e?no(e):ok(r)));
 const until=async fn=>{const end=Date.now()+5000;while(!fn()){assert.ok(Date.now()<end,'broadcast arrives');await new Promise(r=>setTimeout(r,5));}};
 const tv=await connect(),created=await rpc(tv,'host');assert.ok(created.ok);const code=tv.state.code,phones=[await connect(),await connect()],sessions=[];
 for(let i=0;i<2;i++){sessions.push(await rpc(phones[i],'join',{code,name:'Test',deck:i?'tide':'ember',joinKey:randomUUID(),profileToken:accounts[i].token}));assert.ok(sessions[i].ok);}
 await until(()=>phones[0].state.players.length===2);
 const first={enabled:true,requestId:randomUUID(),revision:phones[0].state.revision};assert.ok((await rpc(phones[0],'league',first)).ok);assert.ok((await rpc(phones[0],'league',first)).ok);assert.equal((await rpc(tv,'league',first)).ok,false);
 for(const p of phones)assert.ok((await rpc(p,'ready')).ok);
 phones[0].disconnect();await new Promise((ok,no)=>{phones[0].once('connect',ok);phones[0].once('connect_error',no);phones[0].connect();});assert.ok((await rpc(phones[0],'resume',{code,token:sessions[0].token})).ok);
 assert.equal(phones[0].state.series.games,0);assert.ok(phones[0].state.game.players.find(p=>p.id===1).hand);assert.equal(phones[0].state.game.players.find(p=>p.id===2).hand,undefined);assert.ok(tv.state.game.players.every(p=>!p.hand));
 assert.ok((await rpc(phones[1],'concede')).ok);await until(()=>phones[0].state.series.players[0].wins===1);assert.equal(phones[0].state.series.players[0].wins,1);assert.ok((await rpc(phones[0],'rematch')).ok);assert.equal(phones[0].state.game.phase,'FINISHED');assert.ok((await rpc(phones[1],'rematch')).ok);await until(()=>phones[0].state.game.phase!=='FINISHED');assert.notEqual(phones[0].state.game.phase,'FINISHED');
 assert.ok((await rpc(phones[1],'concede')).ok);await until(()=>tv.state.series.state==='finished'&&phones[0].state.series.state==='finished');assert.equal(tv.state.series.state,'finished');assert.equal(tv.state.series.winner,1);assert.equal((await rpc(phones[0],'rematch')).ok,false);
 const summary=await fetch(`http://127.0.0.1:${port}/api/collection`,{headers:{Authorization:`Bearer ${accounts[0].token}`}}).then(r=>r.json());assert.equal(summary.league.seriesWins,1);assert.equal(summary.league.opponents[0].wins,2);assert.ok(!JSON.stringify(tv.state).includes('loadouts'));assert.equal(tv.state.leagueResult.matchId,phones[0].state.leagueResult.matchId);
 assert.ok((await rpc(phones[0],'lobby')).ok);assert.equal(phones[0].state.series,null);for(const p of phones)assert.ok((await rpc(p,'ready')).ok);assert.ok((await rpc(phones[0],'concede')).ok);assert.equal(store.summary('test-ash').league.opponents[0].losses,1);assert.deepEqual(existingData(store),before);
});
