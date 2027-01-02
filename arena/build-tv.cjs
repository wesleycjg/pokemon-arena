const {build} = require('esbuild');
const path = require('node:path');
const fs=require('node:fs/promises');
async function buildTV(){
 const out=path.join(__dirname,'public/dist');
 await fs.rm(out,{recursive:true,force:true});
 const result=await build({entryPoints:{tv:path.join(__dirname,'tv/main.mjs'),'gym-gallery':path.join(__dirname,'tv/gym-gallery-page.mjs')},bundle:true,format:'esm',target:'es2020',splitting:true,metafile:true,
  outdir:out,chunkNames:'chunks/[name]-[hash]',minify:true,sourcemap:true,legalComments:'linked'});
 // Keep the stylesheet and still scenery in the same atomic browser release.
 await fs.copyFile(path.join(__dirname,'public/stadium.css'),path.join(out,'stadium.css'));
 await fs.copyFile(path.join(__dirname,'public/gyms.html'),path.join(out,'gyms.html'));
 await fs.cp(path.join(__dirname,'public/scenes'),path.join(out,'scenes'),{recursive:true});
 await fs.cp(path.join(__dirname,'public/badges'),path.join(out,'badges'),{recursive:true});
 const entry=Object.entries(result.metafile.outputs).find(([,v])=>v.entryPoint?.endsWith('tv/main.mjs'));
 const eager=new Set();function visit(name){if(eager.has(name))return;eager.add(name);for(const item of result.metafile.outputs[name]?.imports||[])if(item.kind!=='dynamic-import'&&!item.external)visit(item.path);}
 visit(entry[0]);
 const inputs=[...eager].flatMap(name=>Object.keys(result.metafile.outputs[name]?.inputs||{}));
 if(inputs.some(name=>name.includes('/three/')||name.endsWith('/stadium.mjs')||name.endsWith('/models.mjs')))throw Error('Illustrated entry must not eagerly load the 3D renderer');
 console.log(`TV entry + static dependencies: ${[...eager].reduce((n,name)=>n+(result.metafile.outputs[name]?.bytes||0),0)} bytes; 3D code loads only when selected.`);
 const gallery=Object.entries(result.metafile.outputs).find(([,v])=>v.entryPoint?.endsWith('tv/gym-gallery-page.mjs'));
 eager.clear();visit(gallery[0]);
 const galleryInputs=[...eager].flatMap(name=>Object.keys(result.metafile.outputs[name]?.inputs||{}));
 if(galleryInputs.some(name=>!['gym-gallery-page.mjs','gym-gallery.mjs','gym-art.mjs','scenery-motion.mjs'].includes(path.basename(name))))throw Error('Standalone gym gallery must remain presentation-only');
 console.log(`Standalone gallery + static dependencies: ${[...eager].reduce((n,name)=>n+(result.metafile.outputs[name]?.bytes||0),0)} bytes; no match connection or 3D renderer.`);
}
buildTV().catch(error=>{console.error(error);process.exitCode=1;});
