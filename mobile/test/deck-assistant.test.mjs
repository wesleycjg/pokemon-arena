import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {generateDeck,deckAdvice,loanInventory,loanCards} from '../src/deckAssistant.ts';
import {deckIssues,missingEvolutions} from '../src/deckRules.ts';
const require=createRequire(import.meta.url),{catalog,validateDeck,DECKS}=require('../../arena/engine.cjs'),library=catalog(),cards=library.cards;
const inventory=ids=>ids.reduce((m,id)=>(m[id]=(m[id]||0)+1,m),{});
const assertOwned=(ids,owned)=>{for(const [id,n] of Object.entries(inventory(ids)))assert.ok(n<=(owned[id]||0),id+' not owned');};
test('every Kanto species can generate a legal, complete, connected loan-deck plan',()=>{
 const stock=loanInventory(cards);
 for(const species of library.species){const favourite=cards.find(c=>c.dex===species.id&&c.kind==='POKEMON');const plan=generateDeck(cards,stock,[favourite.fullName]);assert.equal(plan.complete,true,species.name+': '+plan.warnings.join(' '));assert.equal(plan.cards.length,60,species.name);assert.ok(plan.cards.includes(favourite.fullName));assert.deepEqual(deckIssues(plan.cards,cards),[],species.name);assert.deepEqual(missingEvolutions(plan.cards,cards),[],species.name);validateDeck(plan.cards);assertOwned(plan.cards,stock);assert.ok(plan.reasons.length>=3);}
});
test('owned starter collections build usable decks around their evolved favourite without minting cards',()=>{
 for(const [id,name] of [['ember','Charizard ex'],['tide','Blastoise ex']]){const deck=DECKS.find(d=>d.id===id),stock=inventory(deck.cards),snapshot=JSON.stringify(stock),favourite=cards.find(c=>c.name===name);const plan=generateDeck(cards,stock,[favourite.fullName]);assert.equal(plan.complete,true,plan.warnings.join(' '));validateDeck(plan.cards);assertOwned(plan.cards,stock);assert.equal(JSON.stringify(stock),snapshot);assert.deepEqual(missingEvolutions(plan.cards,cards),[]);}
});
test('alternate prints share the four-copy name limit while selected artwork remains included',()=>{
 const stock=loanInventory(cards),selected='Charmander PAF 109';stock['Charmander MEW']=1;stock['Charmander MEW 168']=2;stock[selected]=1;
 const plan=generateDeck(cards,stock,[selected,'Charmeleon MEW']);assert.ok(plan.cards.includes(selected));assert.ok(plan.cards.filter(id=>cards.find(c=>c.fullName===id).name==='Charmander').length<=4);validateDeck(plan.cards);
});
test('missing ownership, broken evolution chains and insufficient cards produce explicit drafts, never loans',()=>{
 const parentless={'Charizard ex MEW':1};let plan=generateDeck(cards,parentless,['Charizard ex MEW']);assert.equal(plan.complete,false);assert.equal(plan.cards.length,0);assert.match(plan.warnings.join(' '),/evolution chain/);
 plan=generateDeck(cards,{'Charmander MEW':1},['Charmander MEW']);assert.equal(plan.complete,false);assert.deepEqual(plan.cards,['Charmander MEW']);assert.match(plan.warnings.join(' '),/59 more/);assertOwned(plan.cards,{'Charmander MEW':1});
 assert.equal(generateDeck(cards,{},['not-a-card']).cards.length,0);assert.equal(generateDeck(cards,loanInventory(cards),[]).complete,false);
});
test('Dragonite plans Water and Lightning from printed attacks; fossils include their item and an opening Basic',()=>{
 const stock=loanInventory(cards),dragon=generateDeck(cards,stock,['Dragonite MEW']);assert.deepEqual(dragon.energy.map(e=>e.type).sort(),['LIGHTNING','WATER']);assert.ok(dragon.energy.every(e=>e.included>=e.recommended));assert.ok(!dragon.energy.some(e=>e.type==='DRAGON'));
 const fossil=generateDeck(cards,stock,['Omastar MEW']);assert.ok(fossil.cards.includes('Antique Helix Fossil MEW'));assert.ok(fossil.cards.includes('Omanyte MEW'));assert.deepEqual(deckIssues(fossil.cards,cards),[]);
});
test('mixed favourites stay legal and scarcity never exceeds any owned print or card-name limit',()=>{
 const stock=loanInventory(cards);for(const pair of [['Charizard ex MEW','Blastoise ex MEW'],['Dragonite MEW','Alakazam ex MEW'],['Mew ex MEW','Venusaur ex MEW']]){const plan=generateDeck(cards,stock,pair);validateDeck(plan.cards);assert.ok(pair.every(id=>plan.cards.includes(id)));assertOwned(plan.cards,stock);}
 for(let round=0;round<25;round++){const owned=Object.fromEntries(cards.map((c,i)=>[c.fullName,c.basicEnergy?(i+round)%18:(i+round)%5]));const favourite=cards.find(c=>c.kind==='POKEMON'&&c.stage==='BASIC'&&owned[c.fullName]);const plan=generateDeck(cards,owned,[favourite.fullName]);assertOwned(plan.cards,owned);assert.deepEqual(missingEvolutions(plan.cards,cards),[]);if(plan.complete)validateDeck(plan.cards);}
});
test('suggested swaps use owned spares, maintain 60 cards and repair Energy or evolution gaps',()=>{
 const stock=loanInventory(cards),deck=generateDeck(cards,stock,['Charizard ex MEW']).cards;const energy=deck.findIndex(id=>cards.find(c=>c.fullName===id).basicEnergy);deck[energy]='Basic Water Energy SVE';
 const advice=deckAdvice(deck,cards,stock);assert.ok(advice.swaps.length);for(const swap of advice.swaps){const next=[...deck];next[next.indexOf(swap.out)]=swap.into;assert.equal(next.length,60);assertOwned(next,stock);validateDeck(next);assert.deepEqual(missingEvolutions(next,cards),[]);assert.ok(swap.reason.length);}
 assert.deepEqual(deckAdvice(deck,cards,inventory(deck)).swaps,[]);
});
test('temporary loan counts never mutate either the plan or real ownership',()=>{
 const ids=['Charmander MEW','Charmander MEW','Basic Fire Energy SVE'],owned={'Charmander MEW':1};assert.deepEqual(loanCards(ids,owned),[{card:'Charmander MEW',count:1},{card:'Basic Fire Energy SVE',count:1}]);assert.deepEqual(owned,{'Charmander MEW':1});assert.equal(ids.length,3);
});
