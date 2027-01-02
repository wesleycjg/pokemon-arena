const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID,randomBytes}=require('node:crypto');
const {mkdtempSync,rmSync,writeFileSync,chmodSync}=require('node:fs'),os=require('node:os'),path=require('node:path');
const {CollectionStore,pools}=require('../collection.cjs'),B=require('../breeding.cjs');
const {LIBRARY,C,validateDeck,cardView}=require('../engine.cjs');
const {profile,existingData}=require('./support/gym-fixture.cjs');
const {createArena}=require('../server.cjs');
function setup(t,{file=':memory:'}={}){let gender=0;const store=new CollectionStore({file,genderRandom:()=>gender++%2});t.after(()=>store.close());const a=profile(store,'breeding-test-a'),b=profile(store,'breeding-test-b','tide');return {store,a,b};}
const add=(s,id,card,count)=>s.db.prepare('INSERT INTO inventory VALUES(?,?,?) ON CONFLICT(profile_id,card) DO UPDATE SET count=count+excluded.count').run(id,card,count);
const pair=(s,id,species='Charmander')=>{const p=B.summary(s,id).parents;return {femaleId:p.find(x=>x.species===species&&x.gender==='female')?.id,maleId:p.find(x=>x.species===species&&x.gender==='male')?.id,optedIn:true,requestId:randomUUID()};};
const credit=(s,egg,totalSteps,revision=1,more={})=>B.receive(s,{version:1,receiptId:randomUUID(),eggId:egg.id,consentVersion:egg.consentVersion,revision,totalSteps,...more},new Set(['breeding-test-a','breeding-test-b']));
test('additive gender metadata preserves household data and pack randomness; existing copies never reroll',t=>{
 const {store:s}=setup(t);const before=existingData(s),first=B.summary(s,'breeding-test-a');
 assert.ok(first.parents.length);assert.ok(first.parents.every(p=>B.eligible(LIBRARY.find(c=>c.fullName===p.card))));assert.deepEqual(existingData(s),before);
 B.migrate(s.db,s.now);assert.deepEqual(B.summary(s,'breeding-test-a'),first);assert.deepEqual(existingData(s),before);
 add(s,'breeding-test-a','Charmander MEW',1);const later=B.summary(s,'breeding-test-a');assert.ok(first.parents.every(p=>later.parents.some(x=>x.id===p.id&&x.gender===p.gender)));assert.equal(later.parents.length,first.parents.length+1);
 assert.equal(pools.shiny.length,32);assert.ok(Object.values(pools).every(pool=>pool.every(c=>!c.arenaShiny)));
 const rng=()=>0,a=new CollectionStore({random:rng}),b=new CollectionStore({random:rng});t.after(()=>{a.close();b.close();});assert.deepEqual(a.pull('gold'),b.pull('gold'));a.summary('wesley');assert.deepEqual(a.pull('bronze'),b.pull('bronze'));
});
test('every Pokémon print at every stage has a same-species shiny reward; fallback editions retain original moves and a single +10 HP',()=>{
 for(const card of LIBRARY.filter(B.eligible)){const reward=B.rewardFor(card);assert.ok(B.eligible(reward)&&reward.shiny,card.fullName);assert.equal(reward.dex,card.dex);assert.equal(reward.stage,card.stage);}
 for(const card of LIBRARY.filter(c=>c.arenaShiny)){const base=LIBRARY.find(c=>c.fullName===card.originalCard);assert.deepEqual(card.attacks,base.attacks);assert.deepEqual(card.powers,base.powers);assert.equal(card.hp,base.hp+10);assert.equal(card.name,base.name);assert.equal(card.stage,base.stage);assert.equal(card.artworkBase,base.fullName);}
 assert.equal(B.rewardFor(LIBRARY.find(c=>c.fullName==='Charmander MEW')).fullName,'Charmander PAF 109');
 assert.equal(B.rewardFor(LIBRARY.find(c=>c.fullName==='Squirtle MEW')).fullName,'Squirtle MEW ARENA SHINY');
 assert.throws(()=>validateDeck(['Squirtle MEW','Squirtle MEW ARENA SHINY','Squirtle MEW 170','Squirtle MEW','Squirtle MEW ARENA SHINY',...Array(55).fill('Basic Water Energy SVE')]),/four/);
 validateDeck(['Squirtle MEW ARENA SHINY',...Array(59).fill('Basic Water Energy SVE')]);
});
test('matching owned sexes only, no loans/unowned copies/Trainer fossils; one active egg and retry-safe commands',t=>{
 const {store:s}=setup(t),id='breeding-test-a',p=pair(s,id),before=existingData(s);
 assert.throws(()=>B.create(s,id,{...p,optedIn:false}),/Opt in/);assert.throws(()=>B.create(s,id,{...p,maleId:p.femaleId}),/female and male/);
 assert.throws(()=>B.create(s,id,{...p,maleId:pair(s,'breeding-test-b','Squirtle').maleId}),/own/);
 assert.throws(()=>B.create(s,id,{...p,maleId:B.summary(s,id).parents.find(x=>x.gender==='male'&&x.species==='Magmar').id}),/same/);
 for(const card of ['Charmeleon MEW','Antique Helix Fossil MEW','Basic Fire Energy SVE']){const copy=randomUUID();s.db.prepare('INSERT INTO breeding_copies VALUES(?,?,?,?,?,?)').run(copy,id,card,99,'male',s.now());assert.throws(()=>B.create(s,id,{...p,maleId:copy}),/own/);}
 const egg=B.create(s,id,p);assert.equal(egg.steps,0);assert.equal(egg.target,10000);assert.equal(egg.element,'FIRE');assert.deepEqual(B.create(s,id,p),egg);
 assert.throws(()=>B.create(s,id,{...p,requestId:randomUUID()}),/current egg/);assert.throws(()=>B.create(s,id,{...p,maleId:'forged'}),/already used/);assert.deepEqual(existingData(s),before);
 assert.equal(s.db.prepare('SELECT count(*) n FROM breeding_eggs').get().n,1);
});
test('cumulative progress is private, monotonic, deduplicated and consent-bound; no early or cross-profile hatch',t=>{
 const {store:s}=setup(t),id='breeding-test-a',egg=B.create(s,id,pair(s,id));const before=existingData(s);
 const input={version:1,receiptId:randomUUID(),eggId:egg.id,consentVersion:1,revision:1,totalSteps:4000},scope=new Set([id]);
 assert.throws(()=>B.receive(s,input,new Set(['breeding-test-b'])),/unavailable/);
 const r=B.receive(s,input,scope);assert.deepEqual(B.receive(s,input,scope),r);assert.equal(B.receive(s,{...input,receiptId:randomUUID()},scope).status,'duplicate');
 assert.throws(()=>B.receive(s,{...input,totalSteps:5000},scope),/Conflicting/);assert.throws(()=>B.receive(s,{...input,receiptId:randomUUID(),totalSteps:5000},scope),/Conflicting/);
 credit(s,egg,6000,3);assert.equal(credit(s,egg,5000,2).status,'stale');assert.throws(()=>credit(s,egg,5000,4),/decrease/);
 assert.throws(()=>credit(s,egg,10001,4),/Invalid/);assert.throws(()=>credit(s,egg,1.5,4),/Invalid/);assert.throws(()=>credit(s,egg,7000,4,{rawHealth:[]}),/Invalid/);
 assert.throws(()=>B.hatch(s,id,{eggId:egg.id,requestId:randomUUID()}),/10,000/);assert.throws(()=>B.hatch(s,'breeding-test-b',{eggId:egg.id,requestId:randomUUID()}),/belong/);
 const paused=B.consent(s,id,{eggId:egg.id,optedIn:false,expectedVersion:1,requestId:randomUUID()});assert.equal(paused.steps,6000);assert.throws(()=>credit(s,egg,8000,4),/consent/);
 const resumed=B.consent(s,id,{eggId:egg.id,optedIn:true,expectedVersion:2,requestId:randomUUID()});assert.throws(()=>credit(s,egg,8000,4),/consent/);credit(s,resumed,10000,4);
 assert.equal(B.summary(s,id).egg.status,'ready');assert.deepEqual(existingData(s),before);assert.equal(B.summary(s,'breeding-test-b').egg,null);
});
test('hatch atomically grants one card, keeps parents, changes no points/packs/decks, and cannot credit the next egg',t=>{
 const {store:s}=setup(t),id='breeding-test-a',p=pair(s,id),egg=B.create(s,id,p);credit(s,egg,10000);const before=existingData(s);
 s.db.exec("CREATE TRIGGER abort_hatch BEFORE UPDATE OF hatched_at ON breeding_eggs BEGIN SELECT RAISE(ABORT,'isolated write failure'); END;");
 assert.throws(()=>B.hatch(s,id,{eggId:egg.id,requestId:randomUUID()}),/write failure/);assert.deepEqual(existingData(s),before);assert.equal(B.summary(s,id).egg.status,'ready');s.db.exec('DROP TRIGGER abort_hatch');
 const input={eggId:egg.id,requestId:randomUUID()},receipt=B.hatch(s,id,input);assert.deepEqual(B.hatch(s,id,input),receipt);assert.deepEqual(B.hatch(s,id,{...input,requestId:randomUUID()}),receipt);
 const after=existingData(s);for(const table of Object.keys(before).filter(k=>k!=='inventory'))assert.deepEqual(after[table],before[table],table);
 const inventory=s.inventory(id);for(const row of before.inventory.filter(x=>x.profile_id===id))assert.equal(inventory[row.card],row.count+(row.card===receipt.card?1:0));assert.equal(inventory[receipt.card],1);
 assert.ok(B.summary(s,id).parents.some(x=>x.id===p.femaleId));assert.ok(B.summary(s,id).parents.some(x=>x.id===p.maleId));assert.equal(B.summary(s,id).egg,null);
 const next=B.create(s,id,{...p,requestId:randomUUID()});assert.equal(next.steps,0);assert.notEqual(next.id,egg.id);assert.throws(()=>credit(s,egg,10000,2),/hatched/);assert.equal(B.summary(s,id).egg.steps,0);
});
test('copy attributes, progress and hatch receipt survive a database reopen',t=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'arena-nursery-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'collection.sqlite');let gender=0;
 let s=new CollectionStore({file,genderRandom:()=>gender++%2});profile(s,'breeding-test-a');const egg=B.create(s,'breeding-test-a',pair(s,'breeding-test-a'));credit(s,egg,5000);const first=B.summary(s,'breeding-test-a');s.close();
 s=new CollectionStore({file});assert.deepEqual(B.summary(s,'breeding-test-a'),first);credit(s,egg,10000,2);const receipt=B.hatch(s,'breeding-test-a',{eggId:egg.id,requestId:randomUUID()});s.close();
 s=new CollectionStore({file});assert.deepEqual(B.hatch(s,'breeding-test-a',{eggId:egg.id,requestId:randomUUID()}),receipt);assert.equal(s.inventory('breeding-test-a')[receipt.card],1);s.close();
});
test('trainer and PiP endpoints enforce independent authentication, strict fields, private projection and real artwork fallback',async t=>{
 const {store:s,a,b}=setup(t),token=randomBytes(32).toString('hex');const app=createArena({host:'127.0.0.1',port:0,collections:s,breedingProvider:{kind:'synthetic',token,profiles:['breeding-test-a','breeding-test-b']}});const {port}=await app.start();t.after(()=>app.close());
 const request=async(route,body,auth=a.token)=>{const response=await fetch(`http://127.0.0.1:${port}${route}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bearer ${auth}`}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,data:response.headers.get('content-type')?.includes('application/json')?await response.json():await response.arrayBuffer()};};
 const p=pair(s,'breeding-test-a');assert.equal((await request('/api/breeding/create',p,'')).status,400);assert.equal((await request('/api/breeding/create',{...p,profileId:'breeding-test-b'})).status,400);
 const egg=(await request('/api/breeding/create',p)).data.receipt;
 const input={version:1,eggId:egg.id,receiptId:randomUUID(),revision:1,consentVersion:1,totalSteps:10000};assert.equal((await request('/api/v1/breeding/progress',input)).status,401);assert.equal((await request('/api/v1/breeding/progress',input,token)).status,200);
 const enrolled=(await request('/api/v1/breeding/enrollments',undefined,token)).data;assert.equal(enrolled.enrollments[0].eggId,egg.id);assert.doesNotMatch(JSON.stringify(enrolled),/species|inventory|card|gender|points|health/i);
 const other=(await request('/api/collection',undefined,b.token)).data;assert.doesNotMatch(JSON.stringify(other.breeding),new RegExp(egg.id));
 const h={eggId:egg.id,requestId:randomUUID()};assert.equal((await request('/api/breeding/hatch',h,b.token)).status,400);const [x,y]=await Promise.all([request('/api/breeding/hatch',h),request('/api/breeding/hatch',{...h,requestId:randomUUID()})]);assert.equal(x.status,200);assert.deepEqual(x.data.receipt,y.data.receipt);assert.equal(s.inventory('breeding-test-a')[egg.rewardCard],1);
 const art=await request('/art/'+encodeURIComponent('Squirtle MEW ARENA SHINY')+'.png');assert.equal(art.status,200);assert.equal(Buffer.from(art.data).subarray(1,4).toString(),'PNG');
 const room=app.rooms.create();assert.doesNotMatch(JSON.stringify(app.rooms.view(room,app.rooms.identify(room,room.hostToken))),/breeding|eggId|femaleId|totalSteps/);
});
test('step receivers are absent by default and synthetic scopes cannot use household profiles',async t=>{
 const {store:s}=setup(t),app=createArena({collections:s,host:'127.0.0.1',port:0});const {port}=await app.start();t.after(()=>app.close());assert.equal((await fetch(`http://127.0.0.1:${port}/api/v1/breeding/enrollments`)).status,404);
 assert.throws(()=>createArena({collections:s,breedingProvider:{kind:'synthetic',token:'x'.repeat(32),profiles:['wesley']}}),/Synthetic Nursery/);assert.equal(s.summary('wesley').breeding.activitySync,'disabled');
});
test('live provider requires private scoped credentials and the trusted HTTPS path',async t=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'arena-nursery-live-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const token=randomBytes(32).toString('hex'),proxyToken=randomBytes(32).toString('hex'),tokenFile=path.join(dir,'token'),proxyTokenFile=path.join(dir,'proxy'),configFile=path.join(dir,'config');
 for(const [file,value] of [[tokenFile,token],[proxyTokenFile,proxyToken]])writeFileSync(file,value,{mode:0o600});
 const config={profiles:['isolated-nursery-live'],publicOrigin:'https://arena.example.test',tokenFile,proxyTokenFile};writeFileSync(configFile,JSON.stringify(config),{mode:0o600});
 const {loadProvider}=require('../breeding-api.cjs'),env={ARENA_PIP_BREEDING_ENABLED:'1',ARENA_PIP_BREEDING_CONFIG:configFile};
 assert.equal(loadProvider({}),null);chmodSync(tokenFile,0o644);assert.throws(()=>loadProvider(env),/private/);chmodSync(tokenFile,0o600);
 const provider=loadProvider(env),s=new CollectionStore({file:path.join(dir,'collection.sqlite'),genderRandom:(()=>{let n=0;return()=>n++%2;})()});t.after(()=>s.close());profile(s,'isolated-nursery-live');profile(s,'isolated-nursery-other');
 const app=createArena({collections:s,host:'127.0.0.1',port:0,breedingProvider:provider}),{port}=await app.start();t.after(()=>app.close());
 const request=async(headers={},body)=>fetch(`http://127.0.0.1:${port}/api/v1/breeding/${body?'progress':'enrollments'}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})});
 const headers={Authorization:`Bearer ${token}`,'X-Forwarded-Proto':'https','X-Arena-Breeding-HTTPS':proxyToken};
 assert.equal((await request({Authorization:`Bearer ${token}`})).status,403);
 assert.equal((await request({...headers,'X-Arena-Breeding-HTTPS':'forged'})).status,403);
 assert.equal((await request({...headers,Authorization:'Bearer wrong'})).status,401);
 const egg=B.create(s,'isolated-nursery-live',pair(s,'isolated-nursery-live'));
 const other=B.create(s,'isolated-nursery-other',pair(s,'isolated-nursery-other'));
 const response=await request(headers);assert.equal(response.headers.get('cache-control'),'no-store');const enrollment=await response.json();assert.equal(enrollment.source,'pip');assert.deepEqual(enrollment.enrollments.map(x=>x.eggId),[egg.id]);
 assert.equal(s.summary('isolated-nursery-live').breeding.activitySync,'pip');assert.equal(s.summary('isolated-nursery-other').breeding.activitySync,'disabled');
 const input={version:1,receiptId:randomUUID(),eggId:other.id,consentVersion:1,revision:1,totalSteps:10000};assert.equal((await request(headers,input)).status,409);assert.equal(s.summary('isolated-nursery-other').breeding.egg.steps,0);
 assert.equal((await request(headers,{...input,eggId:egg.id})).status,200);assert.equal(s.summary('isolated-nursery-live').breeding.egg.status,'ready');
});

test('Stage 1 and Stage 2 pairs hatch their own species exactly once without consuming parents or changing rewards',t=>{
 const {store:s}=setup(t),id='breeding-test-a';
 for(const [species,card] of [['Wartortle','Wartortle MEW'],['Blastoise','Blastoise ex MEW']]){
  add(s,id,card,2);const command=pair(s,id,species),before=existingData(s);
  const egg=B.create(s,id,command);assert.equal(egg.species,species);assert.equal(egg.target,10000);
  assert.throws(()=>B.hatch(s,id,{eggId:egg.id,requestId:randomUUID()}),/10,000/);
  credit(s,egg,10000);const receipt=B.hatch(s,id,{eggId:egg.id,requestId:randomUUID()});
  assert.equal(LIBRARY.find(c=>c.fullName===receipt.card).species,species);
  assert.deepEqual(B.hatch(s,id,{eggId:egg.id,requestId:randomUUID()}),receipt);
  assert.equal(s.inventory(id)[card],before.inventory.find(x=>x.profile_id===id&&x.card===card).count);
  assert.equal(s.inventory(id)[receipt.card],1);
  const after=existingData(s);for(const table of Object.keys(before).filter(k=>k!=='inventory'))assert.deepEqual(after[table],before[table],table);
 }
});
test('all-stage expansion preserves existing Basic copy identities and active eggs; evolution chains cannot cross-pair',t=>{
 const {store:s}=setup(t),id='breeding-test-a',egg=B.create(s,id,pair(s,id));credit(s,egg,4000);
 const before=B.summary(s,id),rows=s.db.prepare('SELECT * FROM breeding_copies WHERE profile_id=?').all(id);
 add(s,id,'Wartortle MEW',2);const expanded=B.summary(s,id);
 assert.deepEqual(expanded.egg,before.egg);for(const p of before.parents)assert.deepEqual(expanded.parents.find(x=>x.id===p.id),p);
 assert.equal(s.db.prepare('SELECT count(*) n FROM breeding_copies WHERE profile_id=?').get(id).n,rows.length+2);
 credit(s,egg,10000,2);B.hatch(s,id,{eggId:egg.id,requestId:randomUUID()});
 const charmander=pair(s,id),charmeleon=pair(s,id,'Charmeleon');assert.throws(()=>B.create(s,id,{...charmander,maleId:charmeleon.maleId}),/same Pokémon species/);
 const all=B.summary(s,id).parents;assert.ok(all.some(p=>p.species==='Charmeleon'));assert.ok(all.some(p=>p.species==='Charizard'));
});
