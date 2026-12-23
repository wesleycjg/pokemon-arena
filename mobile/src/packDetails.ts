// Shared by the shop, unopened packs and the reveal, including cached receipts.
export const packName=(tier:string)=>tier==='starter'?'Starter Arena Pack':tier==='energy'?'Energy Pack':`${tier[0].toUpperCase()+tier.slice(1)} booster`;
export const packAccent=(tier:string)=>({energy:'#69e1cc',bronze:'#c89261',silver:'#c9d4e1',gold:'#f5f81c'}[tier]||'#69e1cc');
export const packContents=(tier:string)=>tier==='starter'?'Your own 60-card battle deck, one bonus Energy and one bonus rare, artwork or shiny card.':tier==='energy'?'10 random Basic Energy cards from all eight types. Duplicates are possible.':'8 cards · 4 common, 2 uncommon, 1 Energy and 1 rare slot.';
