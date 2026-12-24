const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,get,setSlot}=require('./support/modern-audit.cjs');
test('Mach Turn deals 90; Guts may repeatedly save Machamp at 10 HP on heads, while tails permits the knockout',()=>{
 for(const [damage,heads] of [[0,false],[90,true],[170,true],[170,false]]){
  const f=fixture(get('Rapidash'),[heads]);setSlot(f.o.active,'Machamp');f.o.active.damage=damage;f.run('Mach Turn');
  const survived=f.o.active.getPokemonCard()?.name==='Machamp';
  if(damage===0){assert.ok(survived);assert.equal(f.o.active.damage,90);}
  else if(heads){assert.ok(survived);assert.equal(f.o.active.damage,170);}
  else{assert.ok(!survived);assert.ok(f.o.discard.cards.some(c=>c.name==='Machamp'));}
 }
});
