const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{io}=require('socket.io-client');
const {createArena}=require('../server.cjs');
test('phone difficulty changes reach public TV, survive reconnect and guide a live solo demo without replacing either human',async t=>{
 const arena=createArena({port:0,host:'127.0.0.1',demoDelayMs:20}),{port}=await arena.start(),clients=[];t.after(async()=>{clients.forEach(s=>s.disconnect());await arena.close();});
 const rpc=(s,event,payload={})=>new Promise((ok,no)=>s.timeout(3000).emit(event,payload,(e,r)=>e?no(e):ok(r)));
 const until=async fn=>{const end=Date.now()+5000;while(!fn()){assert.ok(Date.now()<end);await new Promise(r=>setTimeout(r,5));}};
 async function connect(){const s=io(`http://127.0.0.1:${port}`,{autoConnect:false,transports:['websocket']});clients.push(s);s.on('state',v=>s.state=v);await new Promise((ok,no)=>{s.once('connect',ok);s.once('connect_error',no);s.connect();});return s;}
 const tv=await connect(),phone=await connect(),host=await rpc(tv,'host'),joined=await rpc(phone,'join',{code:host.code,name:'Test',deck:'ember',joinKey:randomUUID()});assert.ok(joined.ok);assert.ok((await rpc(phone,'demo',{enabled:true})).ok);await until(()=>phone.state.players[1]?.ready);
 const input={difficulty:'tactical',revision:phone.state.revision,requestId:randomUUID()};assert.ok((await rpc(phone,'opponent',input)).ok);assert.ok((await rpc(phone,'opponent',input)).ok);await until(()=>tv.state.opponentDifficulty==='tactical');assert.equal((await rpc(tv,'opponent',input)).ok,false);
 phone.disconnect();await new Promise(ok=>{phone.once('connect',ok);phone.connect();});assert.ok((await rpc(phone,'resume',{code:host.code,token:joined.token})).ok);assert.equal(phone.state.opponentDifficulty,'tactical');await until(()=>phone.state.players[1].ready);assert.ok((await rpc(phone,'ready')).ok);await until(()=>phone.state.game?.waitingFor.includes(1)&&!phone.state.game.waitingFor.includes(2));assert.ok(tv.state.game.players.every(p=>!p.hand));assert.equal((await rpc(phone,'opponent',{...input,revision:phone.state.revision,requestId:randomUUID()})).ok,false);
});
