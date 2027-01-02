const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {chooseDemoMove}=require('../demo-policy.cjs'),{planEnergy}=require('../opponent-strategy.cjs'),{catalog,Match,C}=require('../engine.cjs');
const {DEMO_DECKS}=require('../demo-decks.cjs'),{Rooms}=require('../rooms.cjs');
const cards=catalog().cards,card=name=>cards.find(c=>c.name===name),slot=(name,energies=[],hp=100)=>({card:card(name),energy:energies.map(card),hp,damage:0,conditions:[]});
const game=me=>({phase:'PLAYER_TURN',turn:5,activePlayer:1,players:[me,{id:2,active:slot('Magmar',['Basic Fire Energy','Basic Fire Energy'],90),bench:[]}],prompts:[],waitingFor:[],legalMoves:{plays:[],attacks:[],retreat:[],canPass:true}});
test('Brock reserves draw turns, develops Heavy Impact and retreats to a safer attacker',()=>{
 const me={id:1,hand:[],active:slot('Onix',['Basic Fighting Energy','Basic Fighting Energy'],120),bench:[],deckCount:7,prizes:6};
 const g=game(me);g.legalMoves.attacks=['Thumpalanche'];const choose=()=>chooseDemoMove(g,1,{difficulty:'standard',deckId:'boulder'});
 assert.deepEqual(choose(),{type:'pass'});
 me.hand=[card('Basic Fighting Energy')];g.legalMoves.plays=[{handIndex:0,slots:[0]}];assert.deepEqual(choose(),{type:'play',handIndex:0,slot:0});
 me.hand=[];g.legalMoves.plays=[];me.active.energy.push(card('Basic Fighting Energy'),card('Basic Fighting Energy'));g.legalMoves.attacks.push('Heavy Impact');assert.deepEqual(choose(),{type:'attack',name:'Heavy Impact'});
 g.legalMoves.attacks=['Thumpalanche'];me.active.energy=me.active.energy.slice(0,2);me.bench=[slot('Hitmonchan',['Basic Fighting Energy','Basic Fighting Energy'],120)];g.legalMoves.retreat=[0];assert.deepEqual(choose(),{type:'retreat',index:0});
});
test('Thumpalanche uses known deck composition rather than treating 80× as a guaranteed knockout',()=>{
 const {expectedDamage}=require('../opponent-strategy.cjs');const me={id:1,hand:[card('Basic Fighting Energy')],active:slot('Onix',['Basic Fighting Energy','Basic Fighting Energy'],120),bench:[],discard:[],deckCount:35,prizes:6};
 const g=game(me);g.players[1].active.hp=70;g.legalMoves.attacks=['Thumpalanche'];g.legalMoves.plays=[{handIndex:0,slots:[0]}];
 const expected=expectedDamage(me.active.card.attacks[0],me,'boulder');assert.ok(expected>0&&expected<80);
 Object.defineProperty(g.players[1],'hand',{get(){throw Error('Enemy secrets');}});Object.defineProperty(me,'deck',{get(){throw Error('Hidden order');}});Object.defineProperty(me,'prizeCards',{get(){throw Error('Hidden Prizes');}});
 assert.deepEqual(chooseDemoMove(g,1,{deckId:'boulder'}),{type:'play',handIndex:0,slot:0});
 const heavies=DEMO_DECKS.find(d=>d.id==='boulder').cards.map(id=>cards.find(c=>c.fullName===id)).filter(c=>c.retreat===4);me.discard=heavies;me.hand=[];g.legalMoves.plays=[];
 assert.equal(expectedDamage(me.active.card.attacks[0],me,'boulder'),0);assert.deepEqual(chooseDemoMove(g,1,{deckId:'boulder'}),{type:'pass'});
});
test('self-discard safeguards allow a reliable immediate win but reject risky multipliers and Abilities',()=>{
 const {deckSafe}=require('../opponent-strategy.cjs');const me={deckCount:2,prizes:6},enemy={active:slot('Magmar',[],90),bench:[]};
 const attack={name:'Dragon Pulse',damage:'100',text:'Discard the top 2 cards of your deck.'};assert.equal(deckSafe(attack,me,enemy),true);
 enemy.bench=[slot('Magmar')];assert.equal(deckSafe(attack,me,enemy),false);me.prizes=1;assert.equal(deckSafe(attack,me,enemy),true);
 enemy.active=slot('Machamp',[],10);assert.equal(deckSafe(attack,me,enemy),false);assert.equal(deckSafe({name:'Thumpalanche',damage:'80×'},me,enemy),false);
});
test('Energy planning preserves mixed-type costs, develops future evolutions and retains Blastoise ammunition',()=>{
 const me={id:1,hand:[card('Basic Water Energy'),card('Basic Lightning Energy')],active:slot('Dratini',['Basic Water Energy','Basic Water Energy']),bench:[],deckCount:40};
 assert.deepEqual(planEnergy(me,[{handIndex:0,slots:[0]},{handIndex:1,slots:[0]}],'dragon'),{type:'play',handIndex:1,slot:0});
 me.active=slot('Blastoise ex',['Basic Water Energy','Basic Water Energy']);me.hand=[card('Basic Water Energy')];assert.equal(planEnergy(me,[{handIndex:0,slots:[0]}],'tide'),null);
 me.active=slot('Pikachu',['Basic Lightning Energy']);me.hand=[card('Raichu'),card('Basic Lightning Energy')];assert.ok(planEnergy(me,[{handIndex:1,slots:[0]}],'thunder'));
});
test('Tactical retreats from visible danger, takes a knockout first and never reads enemy secrets',()=>{
 const me={id:1,hand:[],active:slot('Charmander',[],10),bench:[slot('Magmar',['Basic Fire Energy','Basic Fire Energy'],90)],deckCount:30};const g=game(me);g.legalMoves.retreat=[0];
 const move=chooseDemoMove(g,1,{difficulty:'tactical',deckId:'ember'});assert.deepEqual(move,{type:'retreat',index:0});
 Object.defineProperty(g.players[1],'hand',{get(){throw Error('Opponent hand read');}});Object.defineProperty(g,'deckOrder',{get(){throw Error('Future deck read');}});assert.deepEqual(chooseDemoMove(g,1,{difficulty:'tactical'}),move);
 me.active=slot('Magmar',['Basic Fire Energy','Basic Fire Energy'],10);g.players[1].active.hp=10;g.legalMoves.attacks=[me.active.card.attacks[0].name];assert.equal(chooseDemoMove(g,1,{difficulty:'tactical'}).type,'attack');
});
test('difficulty is lobby-only, idempotent, persists on replay, and cannot replace gym or human opponents',()=>{
 const rooms=new Rooms(),r=rooms.create(),p=rooms.join(r,'Test','ember',randomUUID()),id=rooms.identify(r,p.token);assert.throws(()=>rooms.opponent(r,id,{difficulty:'tactical'}),/practice/);
 rooms.demo(r,id,{enabled:true});const input={difficulty:'tactical',revision:r.revision,requestId:randomUUID()};rooms.opponent(r,id,input);rooms.opponent(r,id,input);assert.equal(rooms.view(r,id).opponentDifficulty,'tactical');assert.throws(()=>rooms.opponent(r,id,{...input,requestId:randomUUID(),revision:r.revision,difficulty:'cheat'}),/Gentle/);
 const bot=rooms.identify(r,r.players[1].token);rooms.ready(r,id);rooms.ready(r,bot);assert.throws(()=>rooms.opponent(r,id,input),/lobby/);rooms.concede(r,id);rooms.rematch(r,id);rooms.rematch(r,bot);assert.equal(r.opponentDifficulty,'tactical');
});
for(const difficulty of ['gentle','tactical'])test(`${difficulty} opponents complete diverse seeded battles through legal private moves`,()=>{
 for(const deck of DEMO_DECKS.filter(d=>['dragon','mind','boulder'].includes(d.id))){let seed=42;const rng=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};const match=new Match([{id:1,name:'Bot',customDeck:deck},{id:2,name:'Test',deck:'ember'}],rng);
 let steps=0;while(match.state.phase!==C.GamePhase.FINISHED&&steps++<1800){const id=match.state.prompts.find(p=>p.result===undefined)?.playerId||match.state.players[match.state.activePlayer].id;const move=chooseDemoMove(match.view(id),id,{difficulty,deckId:deck.id});assert.ok(move);match.act(id,move);}assert.equal(match.state.phase,C.GamePhase.FINISHED,deck.name);
 }
});
