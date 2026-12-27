const {LIBRARY,validateDeck}=require('./engine.cjs');
const {DEMO_DECKS}=require('./demo-decks.cjs');
const counts=[['Staryu',4],['Starmie',3],['Psyduck',3],['Golduck',2],['Goldeen',2],['Seaking',2],
 ["Bill's Transfer",4],["Daisy's Help",4],['Switch',4],['Energy Sticker',4],["Giovanni's Charisma",4],['Leftovers',2],['Big Air Balloon',2],['Basic Water Energy',20]];
const cascade={id:'cascade',name:'Cerulean Current',cards:validateDeck(counts.flatMap(([name,n])=>{const c=LIBRARY.find(c=>c.name===name&&c.set!=='PAF');if(!c)throw Error('Unknown gym card: '+name);return Array(n).fill(c.fullName);} ))};
function gymDeck(id){return id==='cascade'?cascade:DEMO_DECKS.find(d=>d.id===id);}
module.exports={gymDeck,cascade};
