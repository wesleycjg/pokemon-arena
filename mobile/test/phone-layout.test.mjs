import {test} from 'node:test';
import assert from 'node:assert/strict';
import {phonePlaymatLayout,phoneOpponent,phoneEffectTarget} from '../src/battle/phoneLayout.ts';

test('phone board fits both sides, five bench slots, Energy trays and header without scrolling',()=>{
 for(const width of [320,375,390,430])for(const height of [232,280,340,440,520,600]){
  const layout=phonePlaymatLayout(width,height);
  for(const side of [layout.own,layout.opponent]){
   assert.equal(side.length,6);
   for(const f of side){assert.ok(f.x>=0&&f.x+f.width<=width);assert.ok(f.y>=28&&f.y+f.height+34<=height+.01);}
   for(let i=2;i<6;i++)assert.ok(side[i].x>side[i-1].x+side[i-1].width);
  }
  const rows=[layout.opponent[1],layout.opponent[0],layout.own[1]];
  for(let i=1;i<rows.length;i++)assert.ok(rows[i].y>=rows[i-1].y+rows[i-1].height+34);
  assert.ok(layout.opponent[0].x+layout.activeWidth<layout.own[0].x,'Active cards never overlap');
  assert.equal(layout.own[0].y,layout.opponent[0].y);
  if(height>=340)assert.ok(layout.activeHeight>100,'Active cards remain recognisable');
 }
});
test('phone opponent board includes public placements and counts, never private hand, deck or prize identities',()=>{
 const card=name=>({name,fullName:name}),slot={card:card('Machamp'),hp:10,damage:140,energy:[card('Fighting')],tools:[],conditions:['CONFUSED']};
 const p={name:'Test Rival',active:slot,bench:[slot],discard:[card('Bill')],handCount:7,deckCount:40,prizes:4,hand:[card('secret hand')],deck:[card('secret deck')],prizeCards:[card('secret prize')]};
 const before=structuredClone(p),shown=phoneOpponent(p,true),setup=phoneOpponent(p,false);
 assert.equal(shown.slots.length,6);assert.equal(shown.slots[0].hp,10);assert.equal(shown.slots[1].energy[0].name,'Fighting');
 assert.deepEqual([shown.handCount,shown.deckCount,shown.prizes],[7,40,4]);assert.equal(shown.discard[0].name,'Bill');assert.doesNotMatch(JSON.stringify(shown),/secret/);
 assert.ok(setup.slots.every(s=>s.card===null&&s.energy.length===0));assert.deepEqual(setup.discard,[]);assert.deepEqual(p,before);
});
test('attack, knockout and card-play effects use the correct side and bench slot',()=>{
 const {own,opponent}=phonePlaymatLayout(390,440);
 for(const incoming of [true,false])for(const targetSlot of [0,1,5]){
  for(const kind of ['attack','knockout'])assert.equal(phoneEffectTarget({kind,incoming,targetSlot},own,opponent),(incoming?own:opponent)[targetSlot]);
  assert.equal(phoneEffectTarget({kind:'move',incoming,targetSlot},own,opponent),(incoming?opponent:own)[targetSlot]);
 }
 assert.equal(phoneEffectTarget({kind:'attack',incoming:false,targetSlot:99},own,opponent),opponent[0]);
});
