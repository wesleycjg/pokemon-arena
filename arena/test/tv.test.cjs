const {test}=require('node:test');const assert=require('node:assert/strict');
test('TV opens, resumes and replaces only expired rooms without a click',async()=>{
 const {TVSession}=await import('../tv/session.mjs');
 for(const scenario of ['fresh','resume','expired','network']){
  const events={},calls=[],saved=new Map(),errors=[];
  if(scenario!=='fresh')saved.set('arena-session-host',JSON.stringify({code:'ABC234',token:'old-host'}));
  const socket={on(n,h){events[n]=h;},timeout(){return this;},emit(event,payload,ack){calls.push(event);ack(null,event==='resume'&&['expired','network'].includes(scenario)?{ok:false,error:scenario==='expired'?'Room not found.':'Connection interrupted'}:{ok:true,code:'NEW234',token:'new-host'});}};
  const tv=new TVSession(socket,{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},()=>{},()=>{},e=>errors.push(e));
  await tv.connected();assert.deepEqual(calls,scenario==='fresh'?['host']:scenario==='expired'?['resume','host']:['resume']);
  if(scenario==='network'){assert.equal(tv.session.code,'ABC234');assert.equal(errors.length,1);}
 }
});
test('TV effects wait for attack payments and put knockout before promotion; reconnects skip history',async()=>{
 const {PublicBattleFeed}=await import('../tv/events.mjs');const feed=new PublicBattleFeed();
 const card={name:'Charmander',fullName:'Charmander BS',types:['FIRE']},water={name:'Squirtle',fullName:'Squirtle BS',types:['WATER']};
 const slot=c=>({card:c,damage:0,hp:50,energy:[],conditions:[]});
 const before={phase:'PLAYER_TURN',turn:3,activePlayer:1,logs:[],players:[{id:1,name:'Wesley',active:slot(card),bench:[],discard:[]},{id:2,name:'Taryn',active:slot(water),bench:[],discard:[]} ]};
 assert.equal(feed.observe(before,'ABC234').reset,true);
 const payment=structuredClone(before);payment.phase='ATTACK';payment.logs.push({id:1,kind:'LOG_PLAYER_USES_ATTACK',text:'Wesley attacks with Ember.'});
 assert.equal(feed.observe(payment,'ABC234').cues.length,0);
 const ko=structuredClone(payment);ko.logs.push({id:2,kind:'LOG_POKEMON_KO',text:'Squirtle is KO.'});ko.players[1].active=slot(null);ko.players[1].discard=[water];
 const cues=feed.observe(ko,'ABC234').cues;assert.deepEqual(cues.map(c=>c.kind),['attack','knockout']);assert.equal(cues[0].style,'fire');assert.equal(cues[0].damage,null);assert.equal(cues[0].knockedOut,true);
 assert.deepEqual(feed.observe(ko,'ABC234').cues,[]);feed.reset();assert.deepEqual(feed.observe(ko,'ABC234').cues,[]);
});
test('TV keeps cosmetic backlog bounded while retaining attack and knockout order',async()=>{
 const {enqueue}=await import('../tv/events.mjs');const attacks=[{id:'a',kind:'attack'},{id:'k',kind:'knockout'}];const cues=enqueue(attacks,Array.from({length:20},(_,i)=>({id:`e${i}`,kind:'energy'})));
 assert.deepEqual(cues.slice(0,2),attacks);assert.equal(cues.length,6);
});
