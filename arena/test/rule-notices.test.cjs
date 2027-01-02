const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,get,setSlot}=require('./support/modern-audit.cjs');
test('server explains Guts on the TV after the attack, once, before a knockout; reconnects do not replay it',async()=>{
 const {PublicBattleFeed}=await import('../tv/events.mjs');
 for(const heads of [true,false]){
  const f=fixture(get('Rapidash'),[heads]);setSlot(f.o.active,'Machamp');f.o.active.damage=170;
  const tv=new PublicBattleFeed(),before=f.m.view(f.p.id);
  tv.observe(before,'TEST');
  f.run('Mach Turn');const after=f.m.view(f.p.id),screen=tv.observe(after,'TEST').cues;
  for(const cues of [screen]){
   const a=cues.findIndex(c=>c.kind==='attack'),r=cues.findIndex(c=>c.kind==='rule'),k=cues.findIndex(c=>c.kind==='knockout');
   assert.ok(a>=0&&r>a);assert.equal(cues.filter(c=>c.kind==='rule').length,1);assert.match(cues[r].detail,heads?/Heads.*10 HP/:/Tails.*knockout/);
   if(!heads)assert.ok(k>r);
  }
  assert.deepEqual(tv.observe(after,'TEST').cues,[]);
  tv.reset();assert.deepEqual(tv.observe(after,'TEST').cues,[]);
 }
});
test('ability explanations wait through an attack choice and remain available in the public battle log',async()=>{
 const {PublicBattleFeed}=await import('../tv/events.mjs');
 const f=fixture(get('Rapidash'),[true]);setSlot(f.o.active,'Machamp');f.o.active.damage=170;
 const tv=new PublicBattleFeed();tv.observe(f.m.view(),'TEST');
 f.m.act(f.p.id,{type:'attack',name:'Mach Turn'});assert.equal(f.m.view().phase,'ATTACK');
 assert.deepEqual(tv.observe(f.m.view(),'TEST').cues,[]);
 f.resolve();assert.ok(tv.observe(f.m.view(),'TEST').cues.some(c=>c.kind==='rule'));
 assert.ok(f.m.view().logs.some(l=>l.rule?.name==='Guts'));
});
test('damage reduction is explained without changing outcomes or leaking private cards; legality probes emit no live notices',()=>{
 const f=fixture(get('Rapidash'));setSlot(f.o.active,'Blastoise ex');f.o.active.trainers.cards=[get('Rigid Band')];f.o.hand.cards=[get("Bill's Transfer")];
 const logs=JSON.stringify(f.m.state.logs);f.m.legalMoves(f.p.id);assert.equal(JSON.stringify(f.m.state.logs),logs);
 f.run('Mach Turn');assert.equal(f.o.active.damage,60);
 const publicView=f.m.view(),rule=publicView.logs.find(l=>l.rule?.name==='Solid Shell');assert.match(rule.rule.message,/Reduced attack damage by 30/);
 assert.equal(publicView.players[1].active.tools[0].name,'Rigid Band');assert.ok(publicView.players.every(p=>p.hand===undefined));
 assert.doesNotMatch(JSON.stringify(publicView),/Bill's Transfer/);
});
