// Same local-asset policy as fetch-art.cjs; do not redistribute this in the fork.
const fs=require('node:fs/promises'),path=require('node:path');
(async()=>{
 const target=path.join(__dirname,'public/art/brock-leader-lgpe.png');
 const response=await fetch('https://pokemonletsgo.pokemon.com/assets/img/kanto-region/pewter-city-char-brock_2x.png');
 if(!response.ok)throw Error(`Brock artwork request failed: ${response.status}`);
 const bytes=Buffer.from(await response.arrayBuffer());
 if(!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Expected a PNG image');
 await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes);
 console.log('Brock portrait installed locally. Attribution: arena/artwork-sources/illustrated-arenas.md');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
