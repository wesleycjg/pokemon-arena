const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,setSlot,get}=require('./support/modern-audit.cjs');
const takePrizes=(m,id)=>{const prompt=m.view(id).prompts.find(p=>p.type==='Choose prize');assert.ok(prompt);m.act(id,{type:'resolve',promptId:prompt.id,result:prompt.options.slice(0,prompt.max).map(o=>o.value)});};
for(const attacker of [1,2])test(`player ${attacker}'s last prize finishes without asking the other trainer to promote`,()=>{
 const f=fixture('Onix'),m=f.m,s=m.state;
 const p=s.players[attacker-1],o=s.players[2-attacker];s.activePlayer=attacker-1;
 setSlot(p.active,'Onix');p.active.energies.cards=Array.from({length:4},()=>get('Basic Fighting Energy'));
 setSlot(o.active,'Magikarp');p.prizes.slice(1).forEach(x=>x.cards=[]);
 m.act(attacker,{type:'attack',name:'Heavy Impact'});
 assert.equal(m.view(o.id).prompts.length,0);assert.equal(o.active.getPokemonCard(),undefined);
 takePrizes(m,attacker);
 assert.equal(m.view().phase,'FINISHED');assert.equal(m.view().winner,attacker);assert.equal(m.view().ending.kind,'prizes');
 assert.equal(m.view(o.id).prompts.length,0);assert.ok(o.bench[0].getPokemonCard(),'Bench is untouched by unnecessary promotion');
});
test('a non-final prize is revealed before replacement selection and the match continues',()=>{
 const {m,p,o}=fixture('Onix');setSlot(o.active,'Magikarp');m.act(p.id,{type:'attack',name:'Heavy Impact'});
 assert.equal(m.view(o.id).prompts.length,0);takePrizes(m,p.id);
 const choice=m.view(o.id).prompts[0];assert.match(choice.message,/Active/i);assert.notEqual(m.view().phase,'FINISHED');
 m.act(o.id,{type:'resolve',promptId:choice.id,result:[choice.options[0].value]});assert.ok(o.active.getPokemonCard());assert.equal(m.view().activePlayer,o.id);
});
test('simultaneous final prizes resolve both sides before declaring a draw, with no redundant promotions',()=>{
 const {m,p,o}=fixture('Onix');
 for(const player of [p,o]){player.prizes.slice(1).forEach(x=>x.cards=[]);player.active.damage=player.active.getPokemonCard().hp;}
 m.act(p.id,{type:'pass'});takePrizes(m,p.id);assert.notEqual(m.view().phase,'FINISHED');takePrizes(m,o.id);
 assert.equal(m.view().winner,'draw');assert.equal(m.view(p.id).prompts.length,0);assert.equal(m.view(o.id).prompts.length,0);
});
