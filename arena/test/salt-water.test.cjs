const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,get}=require('./support/modern-audit.cjs');

test('Salt Water heads offers only Basic Water Energy from the deck and attaches the chosen two to Krabby',()=>{
 const f=fixture(get('Krabby'),[true]);
 f.p.deck.cards=['Basic Fire Energy','Basic Water Energy','Basic Water Energy','Basic Water Energy','Goldeen'].map(get);
 const initial=f.p.active.energies.cards.length;
 f.m.act(f.p.id,{type:'attack',name:'Salt Water'});
 const view=f.m.view(f.p.id),q=view.prompts[0];
 assert.match(q.message,/Salt Water.*up to 2 Basic Water Energy/);
 assert.equal(q.min,0);assert.equal(q.max,2);assert.equal(q.options.length,3);
 assert.ok(q.options.every(x=>x.card.name==='Basic Water Energy'));
 assert.equal(f.m.view(f.o.id).prompts.length,0,'deck search stays private');
 f.m.act(f.p.id,{type:'resolve',promptId:q.id,result:q.options.slice(0,2).map(x=>x.value)});f.resolve();
 assert.equal(f.p.active.energies.cards.length,initial+2);
 assert.equal(f.p.deck.cards.filter(c=>c.name==='Basic Water Energy').length,1);
 assert.match(f.m.view(f.p.id).logs.find(x=>x.rule?.name==='Salt Water').rule.message,/Heads! Attached 2/);
});
test('Salt Water tails skips the search and explains why no Energy is attached',()=>{
 const f=fixture(get('Krabby'),[false]),initial=f.p.active.energies.cards.length;
 f.m.act(f.p.id,{type:'attack',name:'Salt Water'});
 assert.equal(f.m.view(f.p.id).prompts.length,0);assert.equal(f.p.active.energies.cards.length,initial);
 assert.match(f.m.view(f.p.id).logs.find(x=>x.rule?.name==='Salt Water').rule.message,/Tails.*only attaches Energy on heads/);
});
test('Salt Water supports one available Energy, choosing none, and no eligible Energy without blocking the match',()=>{
 for(const [available,take]of [[1,1],[2,0],[0,0]]){
  const f=fixture(get('Krabby'),[true]),initial=f.p.active.energies.cards.length;
  f.p.deck.cards=[...Array.from({length:available},()=>get('Basic Water Energy')),get('Basic Fire Energy')];
  f.m.act(f.p.id,{type:'attack',name:'Salt Water'});
  const q=f.m.view(f.p.id).prompts[0];
  if(available){assert.equal(q.max,available);f.m.act(f.p.id,{type:'resolve',promptId:q.id,result:q.options.slice(0,take).map(x=>x.value)});}
  else assert.equal(q,undefined);
  f.resolve();assert.equal(f.p.active.energies.cards.length,initial+take);
  assert.ok(f.m.view(f.p.id).logs.some(x=>x.rule?.name==='Salt Water'));
 }
});
