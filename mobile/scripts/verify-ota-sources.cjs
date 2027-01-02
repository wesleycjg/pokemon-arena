// Run after `expo export --platform ios --source-maps --clear` and before EAS
// --skip-bundler publishing. Shared node_modules can retain another Router root
// in Metro's cache; a successful export/fingerprint alone does not detect that.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const dist=path.join(root,'dist'),meta=JSON.parse(fs.readFileSync(path.join(dist,'metadata.json'),'utf8')).fileMetadata.ios;
const map=JSON.parse(fs.readFileSync(path.join(dist,meta.bundle+'.map'),'utf8'));
let checked=0;
for(let i=0;i<map.sources.length;i++){
 const source=map.sources[i].replaceAll('\\','/'),marker='/src/',at=source.lastIndexOf(marker);
 if(at<0||source.includes('/node_modules/'))continue;
 const relative=source.slice(at+marker.length),file=path.resolve(root,'src',relative);
 if(!file.startsWith(path.join(root,'src')+path.sep)||!fs.existsSync(file))continue;
 assert.equal(map.sourcesContent[i],fs.readFileSync(file,'utf8'),`Export contains stale source: ${relative}. Clear Metro's cache and set EXPO_ROUTER_APP_ROOT=./src/app.`);
 checked++;
}
assert(checked>=20,'Expected Arena app sources in the exported source map');
for(const name of ['battle/BattleBoard.tsx','ExpeditionPanel.tsx','expeditionSync.ts']){
 const found=map.sources.filter(s=>s.replaceAll('\\','/').endsWith('/src/'+name));
 assert.equal(found.length,1,`Missing or duplicated app source: ${name}`);
}
console.log(`OTA_SOURCE_VERIFICATION_OK ${checked} app files match the staged source exactly.`);
