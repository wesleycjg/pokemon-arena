import {test} from 'node:test';
import assert from 'node:assert/strict';
import {opponentCards} from '../src/battle/opponentCards.ts';
const card=name=>({name,fullName:name,attacks:[],powers:[]});
const slot=(name,hp=100)=>({card:card(name),hp,damage:0,energy:[card('Fire'),card('Fire')],tools:[card('Rigid Band')],conditions:[]});
test('opponent inspector uses only revealed public zones, groups attachments and preserves readable live details',()=>{
 const p={active:slot('Machamp',10),bench:[slot('Geodude')],discard:[card('Bill'),card('Bill')],hand:[card('secret hand')],deck:[card('secret deck')],prizes:[card('secret prize')]};
 p.active.card.powers=[{name:'Guts',text:'Coin flip',usable:false}];p.active.card.attacks=[{name:'Mountain Chopping',damage:'100'}];
 const original=structuredClone(p),entries=opponentCards(p,card('Stadium'));
 assert.equal(entries.find(e=>e.card.name==='Machamp').slot.hp,10);
 assert.equal(entries.find(e=>e.card.name==='Machamp').card.powers[0].name,'Guts');
 assert.equal(entries.filter(e=>e.card.name==='Fire').length,2);assert.ok(entries.filter(e=>e.card.name==='Fire').every(e=>e.count===2));
 assert.equal(entries.find(e=>e.card.name==='Bill').count,2);assert.ok(entries.some(e=>e.card.name==='Rigid Band'));assert.ok(entries.some(e=>e.section==='Shared stadium'));
 assert.doesNotMatch(JSON.stringify(entries),/secret/);assert.equal(new Set(entries.map(e=>e.key)).size,entries.length);assert.deepEqual(p,original);
 assert.deepEqual(opponentCards(p,null,false),[],'setup cards remain hidden');
 p.active.hp=40;assert.equal(opponentCards(p)[0].slot.hp,40,'fresh board HP is used');
 p.active={card:null,energy:[],conditions:[]};assert.ok(!opponentCards(p).some(e=>e.card.name==='Machamp'));
});
