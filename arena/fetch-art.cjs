const {mkdir,writeFile,rename,stat}=require('node:fs/promises');
const path=require('node:path');
const {LIBRARY,ROSTER}=require('./engine.cjs');
async function main(){
 const directory=path.join(__dirname,'public/art');await mkdir(directory,{recursive:true});
 const files=[...LIBRARY.map(c=>({name:`${c.fullName}.${c.artworkFormat||'jpg'}`,url:c.artworkUrl||(c.fullName==='Mew PR9'?'https://images.pokemontcg.io/basep/9_hires.png':`https://ptcg.ryuu.eu/scans/${c.set}/${encodeURIComponent(c.fullName)}.jpg`)})),
 ...ROSTER.map(p=>({name:`${p.name}.png`,url:`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`}))];
 let cursor=0,failed=0,saved=0;
 await Promise.all(Array.from({length:6},async()=>{while(cursor<files.length){const file=files[cursor++],dest=path.join(directory,file.name);try{
  try{if((await stat(dest)).size>0)continue;}catch{}
  const r=await fetch(file.url,{signal:AbortSignal.timeout(30000)});if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw Error(`HTTP ${r.status}`);
  await writeFile(`${dest}.tmp`,Buffer.from(await r.arrayBuffer()));await rename(`${dest}.tmp`,dest);saved++;
 }catch(e){failed++;console.error(`${file.name}: ${e.message}`);}}}));
 console.log(`${files.length} library assets checked; ${saved} downloaded; ${failed} unavailable.`);if(failed)process.exitCode=1;
}main();
