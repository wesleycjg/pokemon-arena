const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID,randomBytes}=require('node:crypto'),{io}=require('socket.io-client');
const {createArena}=require('../server.cjs'),{CollectionStore}=require('../collection.cjs');
const {profile,existingData}=require('./support/gym-fixture.cjs');
const E=require('../expedition.cjs');
const id='expedition-test-api',other='expedition-test-other',routeId='pewter-cerulean';
async function setup(t,enabled=true){
 const s=new CollectionStore(),a=profile(s,id),b=profile(s,other,'tide'),providerToken=randomBytes(32).toString('hex');
 const arena=createArena({collections:s,host:'127.0.0.1',port:0,...(enabled?{expeditionProvider:{kind:'synthetic',token:providerToken,profiles:[id,other]}}:{})});
 const {port}=await arena.start(),url=`http://127.0.0.1:${port}`;t.after(async()=>{await arena.close();s.close();});
 async function request(path,body,token=a.token){const res=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,body:res.headers.get('content-type')?.includes('application/json')?await res.json():null};}
 return {s,a,b,arena,url,providerToken,request};
}
test('live progress receiver is absent by default; synthetic provider cannot be enabled for household profiles',async t=>{
 const f=await setup(t,false);assert.equal((await f.request('/api/v1/expedition/progress',{version:1})).status,404);
 assert.equal(f.s.summary(id).expedition.activitySync,'disabled');
 assert.throws(()=>createArena({collections:f.s,expeditionProvider:{kind:'pip',token:f.providerToken,profiles:[id]}}),/Live activity sync is disabled/);
 assert.throws(()=>createArena({collections:f.s,expeditionProvider:{kind:'synthetic',token:f.providerToken,profiles:['wesley']}}),/isolated synthetic/);
 assert.equal(f.s.summary(id).expedition.activitySync,'disabled');
});
test('authenticated synthetic receipts and player checkpoint claims are distinct; retries, forged fields and another trainer cannot bypass access',async t=>{
 const f=await setup(t),{s,request,providerToken}=f;
 assert.equal((await request('/api/expedition/consent',{routeId,mode:'steps',optedIn:true,expectedVersion:0,requestId:randomUUID()},'')).status,400);
 s.recordGymResult({matchId:randomUUID(),profileId:id,challengeId:'boulder',outcome:'win'});
 const start=await request('/api/expedition/consent',{routeId,mode:'steps',optedIn:true,expectedVersion:0,requestId:randomUUID()});assert.equal(start.status,200);
 const journeyId=start.body.receipt.journeyId,receipt={version:1,receiptId:randomUUID(),journeyId,consentVersion:1,revision:1,totalUnits:30000};
 assert.equal((await request('/api/v1/expedition/progress',receipt)).status,401);assert.equal((await request('/api/v1/expedition/enrollments',undefined)).status,401);
 const received=await request('/api/v1/expedition/progress',receipt,providerToken);assert.equal(received.status,200);assert.equal(received.body.totalUnits,30000);
 assert.deepEqual((await request('/api/v1/expedition/progress',receipt,providerToken)).body,received.body);
 assert.equal((await request('/api/v1/expedition/progress',{...receipt,receiptId:randomUUID()},providerToken)).body.status,'duplicate');
 const enrollment=await request('/api/v1/expedition/enrollments',undefined,providerToken);assert.equal(enrollment.body.enrollments[0].journeyId,journeyId);assert.doesNotMatch(JSON.stringify(enrollment.body),/inventory|points|name|health/i);
 const before=existingData(s),claim={routeId,milestoneId:'card',requestId:randomUUID()};
 assert.equal((await request('/api/expedition/claim',claim,f.b.token)).status,400);assert.equal((await request('/api/expedition/claim',{...claim,profileId:id},f.b.token)).status,400);assert.deepEqual(existingData(s),before);
 const card=await request('/api/expedition/claim',claim);assert.equal(card.status,200);assert.equal(card.body.receipt.reward.count,1);const after=existingData(s);
 assert.deepEqual((await request('/api/expedition/claim',claim)).body.receipt,card.body.receipt);assert.deepEqual(existingData(s),after);
 assert.equal((await request('/api/expedition/claim',claim,providerToken)).status,400);
 const otherSummary=(await request('/api/collection',undefined,f.b.token)).body;assert.equal(otherSummary.expedition.routes[0].progress,0);assert.doesNotMatch(JSON.stringify(otherSummary.expedition),new RegExp(journeyId));
});
test('phone-only and TV gym entry honour the same arrival gate; reconnect keeps access, and public sockets never expose private progress',async t=>{
 const f=await setup(t),clients=[];t.after(()=>clients.forEach(c=>c.disconnect()));
 async function client(){const s=io(f.url,{transports:['websocket'],forceNew:true});clients.push(s);s.on('state',v=>s.state=v);await new Promise((ok,no)=>{s.once('connect',ok);s.once('connect_error',no);});return s;}
 const rpc=(s,event,data={})=>new Promise((ok,no)=>s.timeout(3000).emit(event,data,(e,r)=>e?no(e):ok(r)));
 const phone=await client();const joined=await rpc(phone,'createPhone',{profileToken:f.a.token,joinKey:randomUUID()});assert.ok(joined.ok,JSON.stringify(joined));
 const code=phone.state.code,room=f.arena.rooms.get(code),payload=()=>({id:'cascade',revision:phone.state.revision,requestId:randomUUID()});
 assert.equal((await rpc(phone,'challenge',payload())).ok,false);
 f.s.recordGymResult({matchId:randomUUID(),profileId:id,challengeId:'boulder',outcome:'win'});E.consent(f.s,id,{routeId,mode:'steps',optedIn:true,expectedVersion:0,requestId:randomUUID()});
 const j=f.s.summary(id).expedition.routes[0];await f.request('/api/v1/expedition/progress',{version:1,receiptId:randomUUID(),journeyId:j.journeyId,consentVersion:1,revision:1,totalUnits:50000},f.providerToken);
 assert.ok((await rpc(phone,'challenge',payload())).ok);assert.equal(phone.state.challenge.leader,'Misty');
 const publicView=f.arena.rooms.view(room,f.arena.rooms.identify(room,room.hostToken));assert.equal(publicView.challenge.venue,'cerulean');assert.equal(publicView.expedition,undefined);
 phone.disconnect();await new Promise((ok,no)=>{phone.once('connect',ok);phone.once('connect_error',no);phone.connect();});assert.ok((await rpc(phone,'resume',{code,token:joined.token})).ok);assert.equal(phone.state.challenge.id,'cascade');
 assert.doesNotMatch(JSON.stringify(phone.state),/journeyId|totalUnits|consentVersion/);assert.equal(f.s.summary(id).expedition.routes[0].progress,50000);
});
