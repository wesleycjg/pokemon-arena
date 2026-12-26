const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,get}=require('./support/modern-audit.cjs');
function road(){const f=fixture(get('Krabby'));f.p.stadium.cards=[get('Cycling Road')];f.p.hand.cards=['Basic Water Energy','Basic Fire Energy','Goldeen'].map(get);return f;}
test('Cycling Road discards one chosen Basic Energy, draws one, and can only be used once that turn',()=>{
 const f=road(),attached=f.p.active.energies.cards.length,deck=f.p.deck.cards.length;
 assert.equal(f.m.view(1).legalMoves.canUseStadium,true);
 f.m.act(1,{type:'stadium'});const q=f.m.view(1).prompts[0];
 assert.match(q.message,/Cycling Road.*from your hand.*draw 1 card/);assert.equal(q.allowCancel,true);
 assert.equal(q.options.length,2);assert.equal(f.m.view(2).prompts.length,0);
 const energy=q.options.find(x=>x.card.name==='Basic Fire Energy');
 f.m.act(1,{type:'resolve',promptId:q.id,result:[energy.value]});
 assert.equal(f.p.discard.cards.at(-1).name,'Basic Fire Energy');assert.equal(f.p.deck.cards.length,deck-1);
 assert.equal(f.p.hand.cards.length,3);assert.equal(f.p.active.energies.cards.length,attached);
 assert.equal(f.m.view(1).legalMoves.canUseStadium,false);
 assert.throws(()=>f.m.act(1,{type:'stadium'}));
});
test('cancelling Cycling Road preserves cards and its once-per-turn use; opponent and unavailable states are rejected',()=>{
 const f=road(),names=list=>list.cards.map(c=>c.fullName),hand=names(f.p.hand),deck=names(f.p.deck),used=f.p.stadiumUsedTurn;
 assert.throws(()=>f.m.act(2,{type:'stadium'}));
 f.m.act(1,{type:'stadium'});const q=f.m.view(1).prompts[0];
 f.m.act(1,{type:'resolve',promptId:q.id,result:null});
 assert.deepEqual(names(f.p.hand),hand);assert.deepEqual(names(f.p.deck),deck);assert.equal(f.p.discard.cards.length,0);
 assert.equal(f.p.stadiumUsedTurn,used);assert.equal(f.m.view(1).legalMoves.canUseStadium,true);
 f.p.hand.cards=[get('Goldeen')];assert.equal(f.m.view(1).legalMoves.canUseStadium,false);assert.throws(()=>f.m.act(1,{type:'stadium'}));
});
