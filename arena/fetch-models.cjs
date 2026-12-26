// Download the original 151 models for the local stadium.
// Assets stay outside git. Source/ownership is recorded in MODEL_CREDITS.md.
const {mkdir, writeFile, rename, readFile} = require('node:fs/promises');
const path = require('node:path');
const models = require('./kanto.json');
async function main() {
  const out=path.join(__dirname,'public/models'); await mkdir(out,{recursive:true});
  let failed=0;
  let cursor=0;
  await Promise.all(Array.from({length:6},async()=>{while(cursor<models.length){
    const {name,id,slug}=models[cursor++];
    const modelSlug=({'nidoran-f':'nidoran-female','nidoran-m':'nidoran-male',farfetchd:'farfetch-d'})[slug]||slug;
    const file=path.join(out,`${name}.glb`);
    try {
      try {const b=await readFile(file);if(b.readUInt32LE(0)===0x46546c67)continue;} catch {}
      const url=`https://cdn.nostalgia64.xyz/assets/pokemon-stadium/models/import-pokemon-stadium-${String(id).padStart(3,'0')}-${modelSlug}.glb`;
      const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`HTTP ${r.status}`);
      const b=Buffer.from(await r.arrayBuffer());if(b.length<20||b.readUInt32LE(0)!==0x46546c67)throw Error('Invalid GLB');
      const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
      if(!json.meshes?.length)throw Error('Missing geometry');
      await writeFile(`${file}.tmp`,b);await rename(`${file}.tmp`,file);
      console.log(`${name}: ${(b.length/1048576).toFixed(2)} MB, ${(json.animations||[]).length} animations`);
    } catch(e){failed++;console.error(`${name}: ${e.message}`);}
  }}));
  if(failed)process.exitCode=1;
}
main();
