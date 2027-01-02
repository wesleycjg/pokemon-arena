// Display-only public catalog metadata. No profile, hand, collection or room data.
const {writeFileSync}=require('node:fs');
const path=require('node:path');
const {catalog,CLASSIC_LIBRARY,cardView}=require('./engine.cjs');
const cards=[...catalog().cards,...CLASSIC_LIBRARY.map(cardView)]
 .map(({name,fullName,artworkFormat,kind,set})=>({name,fullName,artworkFormat,kind,set}));
const unique=[...new Map(cards.map(card=>[card.fullName,card])).values()];
writeFileSync(path.join(__dirname,'native/card_art.json'),JSON.stringify(unique,null,2)+'\n');
console.log(`Prepared ${unique.length} public native card-art entries.`);
