const {timingSafeEqual}=require('node:crypto');
const expedition=require('./expedition.cjs');
/** Live provider wiring is intentionally absent. Only an explicit, isolated synthetic fixture can install the receiver. */
function install(app,collections,account,collectionRoute,provider){
 app.post('/api/expedition/consent',collectionRoute(req=>{const id=account(req).id,receipt=expedition.consent(collections,id,req.body);return {receipt,profile:collections.summary(id)};}));
 app.post('/api/expedition/claim',collectionRoute(req=>{const id=account(req).id,receipt=expedition.claim(collections,id,req.body);return {receipt,profile:collections.summary(id)};}));
 if(!provider)return;
 if(provider.kind!=='synthetic'||collections.file!==':memory:'||!provider.token||provider.token.length<32||!Array.isArray(provider.profiles)||!provider.profiles.length||provider.profiles.some(id=>!/^expedition-test-/.test(id)))throw Error('Expedition provider requires isolated synthetic profiles and an in-memory database. Live activity sync is disabled.');
 const scope=new Set(provider.profiles),expected=Buffer.from(`Bearer ${provider.token}`);
 collections.expeditionSynthetic=true;
 function auth(req,res,next){res.set('Cache-Control','no-store');const received=Buffer.from(String(req.headers.authorization||''));if(received.length!==expected.length||!timingSafeEqual(received,expected))return res.status(401).json({error:'Expedition provider authentication required.'});next();}
 app.get('/api/v1/expedition/enrollments',auth,(_req,res)=>res.json({version:1,source:'synthetic',enrollments:[...scope].flatMap(id=>collections.db.prepare('SELECT id AS journeyId,profile_id AS trainerId,route_id AS routeId,target,progress AS totalUnits,mode,opted_in AS optedIn,consent_version AS consentVersion,revision FROM expedition_journeys WHERE profile_id=?').all(id))}));
 app.post('/api/v1/expedition/progress',auth,(req,res)=>{try{res.json(expedition.receive(collections,req.body,scope));}catch(e){res.status(409).json({error:e.message});}});
}
module.exports={install};
