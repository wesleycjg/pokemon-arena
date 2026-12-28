const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Rooms}=require('../rooms.cjs'),{createArena}=require('../server.cjs'),{io}=require('socket.io-client');
const {CollectionStore}=require('../collection.cjs'),{profile,existingData}=require('./support/gym-fixture.cjs');
const command=(room,p)=>({playerId:p.id,seatId:p.seatId,revision:room.revision,requestId:randomUUID()});
test('manager authority follows arrival order; retries and stale seat IDs cannot remove a replacement',()=>{
 const rooms=new Rooms(),r=rooms.create(),a=rooms.join(r,'A','ember',randomUUID()),b=rooms.join(r,'B','tide',randomUUID()),pa=rooms.identify(r,a.token),pb=rooms.identify(r,b.token);
 assert.equal(rooms.view(r,pa).canManagePlayers,true);assert.equal(rooms.view(r,pb).canManagePlayers,false);
 assert.throws(()=>rooms.kick(r,pb,command(r,a)),/manager/);assert.throws(()=>rooms.kick(r,{role:'host'},command(r,b)),/manager/);
 assert.throws(()=>rooms.kick(r,pa,command(r,a)),/own seat/);assert.throws(()=>rooms.kick(r,pa,{...command(r,b),revision:-1}),/room changed/);
 const request=command(r,b);rooms.kick(r,pa,request);assert.equal(r.players.length,1);assert.throws(()=>rooms.identify(r,b.token),/expired/);
 const replacement=rooms.join(r,'C','tide',randomUUID());assert.equal(replacement.id,b.id);assert.notEqual(replacement.seatId,b.seatId);
 const revision=r.revision;rooms.kick(r,pa,request);assert.equal(r.players.length,2);assert.equal(r.revision,revision);
 assert.throws(()=>rooms.kick(r,pa,{...command(r,b)}),/already left/);
 assert.throws(()=>rooms.kick(r,pa,{...request,seatId:replacement.seatId}),/already used/);
 rooms.leave(r,pa);const pc=rooms.identify(r,replacement.token);assert.equal(rooms.view(r,pc).canManagePlayers,true);
 const newer=rooms.join(r,'D','ember',randomUUID());assert.equal(newer.id,1);assert.equal(rooms.view(r,rooms.identify(r,newer.token)).canManagePlayers,false);
 assert.throws(()=>rooms.kick(r,pa,command(r,replacement)),/manager/);
});
test('cancelling gym and loan-deck matches restores the lobby without household rewards or records',()=>{
 const store=new CollectionStore();try{
  const p=profile(store),rooms=new Rooms({collections:store}),{room:r,player:a}=rooms.createPhone(p.token,randomUUID()),pa=rooms.identify(r,a.token),before=existingData(store);
  rooms.challenge(r,pa,{id:'boulder',revision:r.revision,requestId:randomUUID()});let b=r.players.find(x=>x.isDemo);
  rooms.ready(r,pa);rooms.ready(r,rooms.identify(r,b.token));assert.ok(r.match.gym);
  rooms.kick(r,pa,command(r,b));assert.equal(r.match,null);assert.equal(r.challenge,null);assert.equal(a.ready,false);
  assert.equal(store.gymProgress(a.profileId).badges.length,0);assert.deepEqual(existingData(store),before);
  assert.equal(store.db.prepare('SELECT count(*) n FROM gym_results').get().n,0);
  const original={deck:a.deck,customDeck:a.customDeck};rooms.testDeck(r,pa,{enabled:true,customDeck:{name:'Loan',cards:require('../engine.cjs').DECKS[1].cards},revision:r.revision,requestId:randomUUID()});b=r.players.find(x=>x.isDemo);
  rooms.ready(r,pa);rooms.ready(r,rooms.identify(r,b.token));rooms.kick(r,pa,command(r,b));
  assert.equal(r.testDeck,null);assert.deepEqual({deck:a.deck,customDeck:a.customDeck},original);assert.deepEqual(existingData(store),before);
 }finally{store.close();}
});
for(const cancelNextRound of [false,true])test(`series removal preserves completed rounds${cancelNextRound?' while cancelling the next round':''}`,()=>{
 const store=new CollectionStore();try{
  const a=profile(store),b=profile(store,'test-other','tide'),rooms=new Rooms({collections:store}),{room:r,player:p}=rooms.createPhone(a.token,randomUUID()),q=rooms.join(r,'B','tide',randomUUID()),pa=rooms.identify(r,p.token),pb=rooms.identify(r,q.token);
  rooms.linkProfile(r,pb,b.token);const before=existingData(store);
  rooms.league(r,pa,{enabled:true,revision:r.revision,requestId:randomUUID()});const series=r.seriesId;
  rooms.ready(r,pa);rooms.ready(r,pb);rooms.concede(r,pb);
  const rows=store.db.prepare('SELECT * FROM league_matches').all();assert.equal(rows.length,1);
  if(cancelNextRound){rooms.rematch(r,pa);rooms.rematch(r,pb);assert.notEqual(r.match.view().phase,'FINISHED');}
  rooms.kick(r,pa,command(r,q));assert.equal(r.seriesId,null);assert.equal(r.match,null);
  assert.deepEqual(store.db.prepare('SELECT * FROM league_matches').all(),rows);
  const saved=store.db.prepare('SELECT state,games,w1,w2 FROM league_series WHERE id=?').get(series);
  assert.deepEqual({...saved},{state:'closed',games:1,w1:1,w2:0});assert.deepEqual(existingData(store),before);
 }finally{store.close();}
});
for(const presentation of ['tv','phone'])test(`real ${presentation} room removal revokes every target session, preserves TV and permits a fresh join`,async t=>{
 const store=new CollectionStore(),a=profile(store),b=profile(store,'test-other','tide'),before=existingData(store);
 const arena=createArena({collections:store,port:0,host:'127.0.0.1'}),{port}=await arena.start(),clients=[];
 t.after(async()=>{clients.forEach(s=>s.disconnect());await arena.close();store.close();});
 const rpc=(s,event,payload={})=>new Promise((ok,no)=>s.timeout(3000).emit(event,payload,(e,r)=>e?no(e):ok(r)));
 async function client(){const s=io(`http://127.0.0.1:${port}`,{transports:['websocket'],forceNew:true,autoConnect:false});clients.push(s);s.states=[];s.ended=[];s.on('state',v=>{s.state=v;s.states.push(v)});s.on('seat-ended',v=>s.ended.push(v));await new Promise((ok,no)=>{s.once('connect',ok);s.once('connect_error',no);s.connect()});return s;}
 const tv=await client(),owner=await client(),guest=await client(),otherGuest=await client(),stranger=await client();
 const created=presentation==='phone'?await rpc(owner,'createPhone',{profileToken:a.token,joinKey:randomUUID()}):await rpc(tv,'host');
 if(presentation==='tv')assert.ok((await rpc(owner,'join',{code:created.code,name:'A',deck:'ember',joinKey:randomUUID(),profileToken:a.token})).ok);
 const joined=await rpc(guest,'join',{code:created.code,name:'B',deck:'tide',joinKey:randomUUID(),profileToken:b.token});assert.ok(joined.ok);assert.ok((await rpc(otherGuest,'resume',{code:created.code,token:joined.token})).ok);
 const room=arena.rooms.get(created.code),target=room.players[1];
 assert.equal((await rpc(guest,'kick',command(room,room.players[0]))).ok,false);assert.equal((await rpc(stranger,'kick',command(room,target))).ok,false);
 assert.ok((await rpc(owner,'ready')).ok);assert.ok((await rpc(guest,'ready')).ok);assert.ok(room.match.league);
 const req=command(room,target);assert.ok((await rpc(owner,'kick',req)).ok);
 await new Promise(r=>setTimeout(r,20));
 assert.equal(guest.ended[0]?.reason,'removed');assert.equal(otherGuest.ended[0]?.reason,'removed');assert.equal(owner.state.game,null);assert.equal(owner.state.players.length,1);
 assert.equal((await rpc(guest,'ready')).ok,false);assert.equal((await rpc(otherGuest,'move',{type:'pass'})).ok,false);assert.equal((await rpc(guest,'resume',{code:created.code,token:joined.token})).ok,false);
 const count=guest.states.length;assert.ok((await rpc(owner,'configure',{deck:'ember'})).ok);await new Promise(r=>setTimeout(r,20));assert.equal(guest.states.length,count,'removed sockets receive no private state');
 assert.ok((await rpc(guest,'join',{code:created.code,name:'B',deck:'tide',joinKey:randomUUID(),profileToken:b.token})).ok);assert.ok((await rpc(owner,'kick',req)).ok);assert.equal(room.players.length,2,'old retry cannot kick new seat');
 if(presentation==='tv'){assert.equal(tv.state.code,created.code);assert.equal(tv.state.game,null);assert.equal(tv.state.canManagePlayers,false);}
 assert.deepEqual(existingData(store),before);assert.equal(store.db.prepare('SELECT count(*) n FROM league_matches').get().n,0);
});
