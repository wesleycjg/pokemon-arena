const {build} = require('esbuild');
const path = require('node:path');
build({entryPoints:[path.join(__dirname,'tv/main.mjs')],bundle:true,format:'esm',target:'es2020',
  outfile:path.join(__dirname,'public/dist/tv.js'),minify:true,sourcemap:true,legalComments:'linked'}).catch(()=>process.exit(1));
