const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,get,setSlot,C}=require('./support/modern-audit.cjs');
const {cardView,LIBRARY}=require('../engine.cjs');
const {checkState}=require('../../packages/common/dist/cjs/store/effect-reducers/check-effect');
const hp=(m,p,slot=p.active)=>{const e=new C.CheckHpEffect(p,slot);m.store.reduceEffect(m.state,e);return e.hp;};
test('all shiny prints receive precisely ten extra HP, with unmodified normal print stats',()=>{
 const data=require('../modern151/cards.json');for(const d of data.filter(d=>d.kind==='Pokémon')){const card=LIBRARY.find(c=>c.fullName===d.fullName);assert.equal(card.hp,d.hp+(d.shiny?10:0),d.fullName);assert.equal(cardView(card).printedHp,d.hp);}
});
test('a shiny Basic retains one HP bonus through two normal evolutions, damage and retreat; projections agree',()=>{
 const {m,p,o}=fixture('Squirtle MEW ARENA SHINY');assert.equal(hp(m,p),70);p.active.damage=30;
 p.hand.cards=[get('Wartortle')];m.act(p.id,{type:'play',handIndex:0,slot:0});assert.equal(hp(m,p),110);assert.equal(p.active.damage,30);let v=m.view(p.id).players[0].active;assert.equal(v.hp,80);assert.equal(v.card.hp,110);assert.equal(v.card.shinyHpBonus,10);assert.equal(v.card.inheritedShinyBonus,true);
 m.state.turn+=2;p.hand.cards=[get('Blastoise ex')];m.act(p.id,{type:'play',handIndex:0,slot:0});assert.equal(hp(m,p),340);assert.equal(p.active.damage,30);assert.equal(m.view().players[0].active.card.hp,340);
 p.switchPokemon(p.bench[0]);assert.equal(hp(m,p,p.bench[0]),340);assert.equal(m.view().players[0].bench[0].card.shinyHpBonus,10);assert.equal(m.view().players[0].active.card.shinyHpBonus,0);assert.equal(m.view(o.id).players[0].bench[0].hp,310);
 setSlot(p.bench[0],'Squirtle');assert.equal(hp(m,p,p.bench[0]),60);assert.equal(m.view().players[0].bench[0].card.shinyHpBonus,0);
});
test('shiny evolution stages never stack and removed evolution stacks cannot leak their bonus',()=>{
 const {m,p}=fixture('Charmander PAF 109');p.hand.cards=[get('Charmeleon PAF 110')];m.act(p.id,{type:'play',handIndex:0,slot:0});assert.equal(hp(m,p),get('Charmeleon PAF 110').printedHp+10);
 m.state.turn+=2;p.hand.cards=[get('Charizard ex PAF 234')];m.act(p.id,{type:'play',handIndex:0,slot:0});assert.equal(hp(m,p),340);assert.equal(m.view().players[0].active.card.shinyHpBonus,10);
 setSlot(p.active,'Charmander');assert.equal(hp(m,p),70);assert.equal(m.view().players[0].active.card.shinyHpBonus,0);
});
test('authoritative knockout checks respect the extra ten HP and still knock out at the new maximum',()=>{
 const {m,p}=fixture('Squirtle MEW ARENA SHINY');p.active.damage=60;checkState(m.store,m.state);assert.equal(p.active.getPokemonCard().name,'Squirtle');assert.equal(m.view().players[0].active.hp,10);
 p.active.damage=70;checkState(m.store,m.state);assert.equal(p.active.getPokemonCard(),undefined);assert.ok(p.discard.cards.some(c=>c.fullName==='Squirtle MEW ARENA SHINY'));
});
