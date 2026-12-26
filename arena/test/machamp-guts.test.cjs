const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,get,setSlot}=require('./support/modern-audit.cjs');
test('Mach Turn deals 90; Guts may repeatedly save Machamp at 10 HP on heads, while tails permits the knockout',()=>{
 for(const [damage,heads] of [[0,false],[90,true],[170,true],[170,false]]){
  const f=fixture(get('Rapidash'),[heads]);setSlot(f.o.active,'Machamp');f.o.active.damage=damage;f.run('Mach Turn');
  const survived=f.o.active.getPokemonCard()?.name==='Machamp';
  const notices=f.m.view().logs.filter(l=>l.rule?.name==='Guts');
  assert.equal(notices.length,damage===0?0:1);
  if(notices.length){assert.equal(notices[0].rule.coin,heads?'heads':'tails');assert.equal(notices[0].rule.player,f.o.id);assert.equal(notices[0].rule.pokemon,'Machamp');assert.match(notices[0].text,heads?/Survived.*10 HP/:/did not prevent/);}
  if(damage===0){assert.ok(survived);assert.equal(f.o.active.damage,90);}
  else if(heads){assert.ok(survived);assert.equal(f.o.active.damage,170);}
  else{assert.ok(!survived);assert.ok(f.o.discard.cards.some(c=>c.name==='Machamp'));}
 }
});
