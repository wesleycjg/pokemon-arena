// Compatibility assets for older TV/native clients which resolve fullName locally.
// Reuse the already installed card scan; the phone adds its labelled foil and HP UI.
// Never download, overwrite or delete an existing artwork file.
const fs=require('node:fs'),path=require('node:path');
const {editions}=require('./breeding-catalog.cjs');
const aliases=()=>editions(require('./modern151/cards.json')).map(c=>({from:c.artworkBase+'.png',to:c.fullName+'.png'}));
function install(root){let created=0;for(const {from,to} of aliases()){
 const source=path.join(root,from),destination=path.join(root,to);
 if(!fs.existsSync(source))throw Error('Missing installed artwork: '+from);
 if(fs.existsSync(destination)){if(!fs.readFileSync(source).equals(fs.readFileSync(destination)))throw Error('Existing shiny artwork differs: '+to);continue;}
 fs.copyFileSync(source,destination,fs.constants.COPYFILE_EXCL);created++;
 }return {aliases:aliases().length,created};}
if(require.main===module){const root=process.argv[2];if(!root)throw Error('Provide the installed card-art directory.');console.log(JSON.stringify(install(path.resolve(root))));}
module.exports={aliases,install};
