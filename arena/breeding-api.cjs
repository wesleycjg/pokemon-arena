const {timingSafeEqual}=require('node:crypto');
const {readFileSync,statSync}=require('node:fs');
const path=require('node:path');
const B=require('./breeding.cjs');
const {LIBRARY}=require('./engine.cjs');
function privateFile(file){if(!file||!statSync(file).isFile()||(statSync(file).mode&0o077))throw Error('Nursery provider files must be private (0600).');return readFileSync(file,'utf8');}
function loadProvider(env=process.env){if(env.ARENA_PIP_BREEDING_ENABLED!=='1')return null;const c=JSON.parse(privateFile(env.ARENA_PIP_BREEDING_CONFIG));
 if(Object.keys(c).sort().join(',')!=='profiles,proxyTokenFile,publicOrigin,tokenFile')throw Error('Invalid Nursery provider configuration.');
 return {kind:'pip-live',profiles:c.profiles,publicOrigin:c.publicOrigin,token:privateFile(c.tokenFile).trim(),proxyToken:privateFile(c.proxyTokenFile).trim()};}
const same=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y);};
function install(app,store,account,route,provider){
 for(const [endpoint,action] of [['create',B.create],['consent',B.consent],['hatch',B.hatch]])app.post(`/api/breeding/${endpoint}`,route(req=>{const id=account(req).id,receipt=action(store,id,req.body);return {receipt,profile:store.summary(id)};}));
 // Old phone/browser/native clients request fullName artwork. New phones also
 // know the base alias, so their existing scan cache works offline immediately.
 const aliases=new Map(LIBRARY.filter(c=>c.arenaShiny).map(c=>[`${c.fullName}.png`,`${c.artworkBase}.png`]));
 app.get('/art/:filename',(req,res,next)=>{const base=aliases.get(req.params.filename);if(!base)return next();res.sendFile(path.join(__dirname,'public/art',base));});
 if(!provider)return;
 const live=provider.kind==='pip-live';
 if(!store||!Array.isArray(provider.profiles)||!provider.profiles.length||new Set(provider.profiles).size!==provider.profiles.length)throw Error('Nursery provider requires explicit trainer scope.');
 if(live){
  let url;try{url=new URL(provider.publicOrigin);}catch{throw Error('Nursery requires HTTPS.');}
  if(store.file===':memory:'||url.protocol!=='https:'||url.pathname!=='/'||url.search||url.hash||url.username||url.password||!/^[a-f0-9]{64}$/.test(provider.token||'')||!/^[a-f0-9]{64}$/.test(provider.proxyToken||'')||provider.token===provider.proxyToken||provider.profiles.some(id=>typeof id!=='string'||id.startsWith('breeding-test-')||!store.db.prepare('SELECT id FROM profiles WHERE id=?').get(id)))throw Error('Invalid live Nursery provider; use persistent storage and private, scoped credentials.');
 }else if(provider.kind!=='synthetic'||store.file!==':memory:'||typeof provider.token!=='string'||provider.token.length<32||provider.profiles.some(id=>!/^breeding-test-[a-z0-9_-]+$/.test(id)))throw Error('Synthetic Nursery progress requires an in-memory database and breeding-test profiles.');
 const scope=new Set(provider.profiles);store.breedingSynthetic=!live;if(live)store.breedingLiveScope=scope;
 const auth=(req,res,next)=>{res.set('Cache-Control','no-store');if(live&&!req.socket.encrypted&&!(req.headers['x-forwarded-proto']==='https'&&same(req.headers['x-arena-breeding-https'],provider.proxyToken)))return res.status(403).json({error:'The authorised HTTPS proxy is required.'});
  if(!same(req.headers.authorization,`Bearer ${provider.token}`))return res.status(401).json({error:'Nursery provider authentication required.'});next();};
 app.get('/api/v1/breeding/enrollments',auth,(_req,res)=>res.json({version:1,source:live?'pip':'synthetic',enrollments:[...scope].flatMap(id=>store.db.prepare('SELECT id AS eggId,profile_id AS trainerId,target,progress AS totalSteps,revision,consent_version AS consentVersion,opted_in AS optedIn,created_at AS startedAt FROM breeding_eggs WHERE profile_id=? AND hatched_at IS NULL').all(id))}));
 app.post('/api/v1/breeding/progress',auth,(req,res)=>{try{res.json(B.receive(store,req.body,scope));}catch(e){res.status(409).json({error:e.message});}});
}
module.exports={install,loadProvider};
