import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {discoveryProgress,speciesEntries,filterSpecies,filterPrints,printWish,dexLabel} from '../src/pokedex.ts';
const require=createRequire(import.meta.url),{catalog}=require('../../arena/engine.cjs'),{collectionProgress}=require('../../arena/pokedex.cjs'),library=catalog();
const cards=library.cards,full=Object.fromEntries(cards.map(c=>[c.fullName,4]));
test('phone Pokédex matches authoritative progress across all prints and 151 species',()=>{
 assert.deepEqual(discoveryProgress(library,full),collectionProgress(full));const rows=speciesEntries(library,full);assert.equal(rows.length,151);assert.ok(rows.every(r=>r.prints.length&&r.ownedPrints===r.prints.length));
 for(const row of rows){assert.ok(row.prints.every(p=>p.kind==='POKEMON'&&p.dex===row.id));assert.equal(row.copies,row.prints.length*4);}
 assert.equal(dexLabel(4),'#004');
});
test('multiple shiny/rare/ex versions discover one species and prefer an owned print for artwork',()=>{
 const names=['Charizard ex MEW 199','Charizard ex PAF 234'],inv=Object.fromEntries(names.map(n=>[n,7]));const p=discoveryProgress(library,inv),row=speciesEntries(library,inv).find(r=>r.id===6);
 assert.deepEqual(p.species,[6]);assert.equal(p.prints,2);assert.equal(p.shinyPrints,1);assert.equal(p.rarePrints,2);assert.equal(row.copies,14);assert.equal(row.representative.fullName,names[0]);
});
test('collection filters separate species wishes, exact prints, numbers, owned and missing entries',()=>{
 const inv={'Charmander MEW':3,'Basic Fire Energy SVE':8},rows=speciesEntries(library,inv),wishes=['species:151','print:Charmander MEW 168'];
 assert.deepEqual(filterSpecies(rows,'#004','All',[]).map(s=>s.id),[4]);assert.equal(filterSpecies(rows,'4','All',[]).length,1);
 assert.deepEqual(filterSpecies(rows,'','Owned',[]).map(s=>s.id),[4]);assert.equal(filterSpecies(rows,'','Missing',[]).length,150);
 assert.deepEqual(filterSpecies(rows,'','Wishlist',wishes).map(s=>s.id),[4,151]);assert.equal(filterPrints(cards,inv,'','Wishlist',wishes).length,1);
 assert.ok(filterPrints(cards,inv,'Energy','All',[]).every(c=>c.name.includes('Energy')));
 assert.ok(filterPrints(cards,inv,'#006','Shiny',[]).every(c=>c.dex===6&&c.shiny));
 assert.equal(filterPrints(cards,inv,'','Owned',[]).filter(c=>c.kind==='POKEMON').length,1);
 assert.equal(filterSpecies(rows,'not a card','All',[]).length,0);assert.equal(printWish(cards[0]),`print:${cards[0].fullName}`);
});
test('family filters use combined discoveries without turning them into owned cards',()=>{
 const inv={'Charmander MEW':1},rows=speciesEntries(library,inv);assert.deepEqual(filterSpecies(rows,'','Owned',[],[4,7]).map(s=>s.id),[4,7]);
 assert.equal(filterSpecies(rows,'','Missing',[],[4,7]).length,149);assert.deepEqual(discoveryProgress(library,inv).species,[4]);
});
