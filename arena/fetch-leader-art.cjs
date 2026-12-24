// Same local-asset policy as fetch-art.cjs; do not redistribute this in the fork.
const fs=require('node:fs/promises'),path=require('node:path');
const {createHash}=require('node:crypto');
const portraits=require('./artwork-sources/leader-portraits.json');
(async()=>{
 for(const portrait of portraits){
  const target=path.join(__dirname,'public/art',portrait.filename);
  const existing=await fs.readFile(target).catch(()=>null);
  if(existing&&createHash('sha256').update(existing).digest('hex')===portrait.sha256){console.log(`${portrait.id}: already installed`);continue;}
  const response=await fetch(portrait.source,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error(`${portrait.id} artwork request failed: ${response.status}`);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Expected a PNG image');
  if(createHash('sha256').update(bytes).digest('hex')!==portrait.sha256)throw Error(`${portrait.id}: source image changed; review before replacing it`);
  await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target+'.tmp',bytes);await fs.rename(target+'.tmp',target);
  console.log(`${portrait.id}: portrait installed locally`);
 }
 console.log('Sources and attribution: arena/artwork-sources/leader-portraits.json');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
