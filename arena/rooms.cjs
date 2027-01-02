const Insights=require('./insights.cjs');
const Presentation=require('./presentation.cjs');
const League=require('./league.cjs');
const Members=require('./room-members.cjs');
const { randomInt, randomUUID } = require('node:crypto');
const { Match, DECKS, validateDeck } = require('./engine.cjs');
const { nextDemoDeck } = require('./demo-decks.cjs');
const {gymDeck}=require('./gym-decks.cjs');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class Rooms {
  constructor({collections=null,demoRandom=randomInt}={}) { this.rooms = new Map();this.collections=collections;this.demoRandom=demoRandom; }
  prepareDemoDeck(room, player) {
    const deck=room.challenge?gymDeck(room.challenge.deckId):nextDemoDeck(room.demoRotation ||= {},this.demoRandom);
    player.deck='custom';player.demoDeckId=deck.id;
    player.customDeck={name:deck.name,cards:deck.cards.slice()};player.demoDeckPending=true;
  }
  startMatch(room) {
    if(room.challenge){const human=room.players.find(p=>!p.isDemo);if(!human?.profileId||!this.collections?.gymProgress(human.profileId).gyms.some(g=>g.id===room.challenge.id&&g.available))throw Error('This gym is not open for this trainer. Complete the expedition first.');}
    room.players.forEach(p=>this.verifyDeck(p,room));
    for(const player of room.players)if(player.isDemo&&!player.demoDeckPending)this.prepareDemoDeck(room,player);
    const match=new Match(room.players);
    if(room.seriesId&&League.series(this.collections,room.seriesId).state!=='active')throw Error('This series is complete. Return to the lobby.');
    if(room.testDeck)match.training={kind:'test-deck',playerId:room.testDeck.playerId};
    if(room.challenge){
      const human=room.players.find(p=>!p.isDemo),demo=room.players.find(p=>p.isDemo);
      if(!this.collections||!human?.profileId||!demo)throw Error('Gym challenges need one paired trainer and a gym opponent.');
      match.gym={matchId:randomUUID(),profileId:human.profileId,playerId:human.id,challengeId:room.challenge.id};
    }
    if(this.collections&&!room.testDeck&&!room.challenge&&room.players.length===2&&room.players.every(p=>!p.isDemo&&p.profileId)){
      const series=room.seriesId?League.series(this.collections,room.seriesId):null;
      if(series&&!series.loadouts.every(x=>room.players.some(p=>p.profileId===x.profileId&&League.deckKey(p.customDeck?.cards||[])===League.deckKey(x.deck.cards))))throw Error('Series trainers and decks must stay the same.');
      match.league={matchId:match.id,seriesId:series?.id||null,round:series?series.games+1:null,players:room.players.map(p=>({profileId:p.profileId,deckName:p.customDeck?.name||DECKS.find(d=>d.id===p.deck).name,deckKey:League.deckKey(p.customDeck?.cards||DECKS.find(d=>d.id===p.deck).cards)}))};
    }
    for(const player of room.players)if(player.isDemo)player.demoDeckPending=false;
    return match;
  }
  verifyDeck(player,room){
    if(this.collections&&!player.isDemo){
      if(!player.profileId)throw Error('Pair your trainer profile and open your Starter Arena Pack first.');
      const cards=player.customDeck?.cards||DECKS.find(d=>d.id===player.deck)?.cards||[];
      if(room?.testDeck){
        if(room.challenge||room.testDeck.playerId!==player.id||room.players.length!==2||!room.players.some(p=>p.isDemo))throw Error('Loan decks can only play a solo test match against the demo.');
        validateDeck(cards);
      }else this.collections.assertDeck(player.profileId,cards);
      player.name=this.collections.summary(player.profileId).name;
    }
  }
  clearTestDeck(room){
    if(!room.testDeck)return;
    const player=room.players.find(p=>p.id===room.testDeck.playerId);
    if(player){player.deck=room.testDeck.original.deck;player.customDeck=room.testDeck.original.customDeck;player.ready=false;}
    room.testDeck=null;
  }
  testDeck(room,identity,input){
    this.requirePlayer(identity);
    if(identity.player.isDemo||!this.collections||!identity.player.profileId)throw Error('Pair your trainer profile to test a deck.');
    if(typeof input.requestId!=='string'||input.requestId.length<16||input.requestId.length>100)throw Error('Please try the test deck again.');
    if(identity.player.requests.has(input.requestId))return;
    this.requireLobby(room);
    if(input.revision!==room.revision)throw Error('The room changed. Please try again.');
    if(input.enabled===false){if(room.testDeck){this.clearTestDeck(room);for(const p of room.players)p.ready=false;this.changed(room);}}
    else {
      if(input.enabled!==true)throw Error('Choose whether to test this deck.');
      if(room.seriesId)throw Error('Close the series before testing loan cards.');
      if(room.challenge)throw Error('Return to Quick Battle before testing loan cards.');
      if(room.players.some(p=>p!==identity.player&&!p.isDemo))throw Error('Test decks are solo practice. Keep owned decks for two trainers.');
      const {name,cards}=input.customDeck||{};
      if(typeof name!=='string'||!name.trim()||name.trim().length>32)throw Error('Name your test deck using 1–32 characters.');
      const legal=validateDeck(cards);
      if(!room.players.some(p=>p.isDemo))this.demo(room,identity,{enabled:true});
      room.testDeck ||= {playerId:identity.playerId,original:{deck:identity.player.deck,customDeck:identity.player.customDeck?{name:identity.player.customDeck.name,cards:[...identity.player.customDeck.cards]}:null}};
      identity.player.deck='custom';identity.player.customDeck={name:name.trim(),cards:[...legal]};
      for(const p of room.players)p.ready=false;
      this.changed(room);
    }
    identity.player.requests.set(input.requestId,true);
    if(identity.player.requests.size>200)identity.player.requests.delete(identity.player.requests.keys().next().value);
  }
  linkProfile(room,identity,token){this.requirePlayer(identity);this.requireLobby(room);if(room.seriesId)throw Error('Series decks and trainers stay fixed.');if(room.testDeck)throw Error('Exit the test deck before changing trainer.');const p=this.collections?.identify(token);if(!p)throw Error('Profiles are not enabled on this arena.');if(room.players.some(x=>x!==identity.player&&x.profileId===p.id))throw Error('That trainer already has a seat in this room.');identity.player.profileId=p.id;identity.player.name=p.name;identity.player.deck=this.collections.summary(p.id).starterDeck;identity.player.customDeck=this.collections.playableDefault(p.id);if(identity.player.customDeck)identity.player.deck='custom';identity.player.ready=false;this.changed(room);}
  createPhone(profileToken, joinKey) {
    if (!this.collections) throw Error('Phone play needs the household collection service.');
    const profile = this.collections.identify(profileToken);
    if (typeof joinKey !== 'string' || joinKey.length < 16 || joinKey.length > 100) throw Error('Please start phone play again.');
    // A lost acknowledgement or app reinstall must recover the trainer's seat,
    // not create another match. Only authenticated profiles can create rooms.
    this.expire();
    for (const room of this.rooms.values()) {
      const player = room.presentation === 'phone' && room.players.find(p => p.profileId === profile.id);
      if (player) return {room, player};
    }
    const room = this.create({presentation:'phone'});
    try {
      const player = this.join(room, profile.name, this.collections.summary(profile.id).starterDeck, joinKey);
      this.linkProfile(room, this.identify(room, player.token), profileToken);
      return {room, player};
    } catch (error) { this.rooms.delete(room.code); throw error; }
  }
  create({trustedHost=false,presentation='tv'}={}) {
    this.expire();
    if (this.rooms.size >= 16) throw new Error('Too many rooms. Restart the server to clear old games.');
    let code;
    do { code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''); }
    while (this.rooms.has(code));
    const room = { code, trustedHost, presentation, hostToken: randomUUID(), players: [], match: null, revision: 0,
      updated: Date.now(), hostOnline: 0, replayPlayerIds: [] };
    this.rooms.set(code, room);
    return room;
  }
  expire() {
    for (const [code, room] of this.rooms) {
      if (!room.hostOnline && !room.players.some(p => p.online) && Date.now() - room.updated > 12 * 60 * 60 * 1000) this.rooms.delete(code);
    }
  }
  get(code) {
    if (typeof code !== 'string') throw new Error('Enter the room code.');
    const room = this.rooms.get(code.toUpperCase());
    if (!room) throw new Error('Room not found. Check the code or create a new phone room.');
    return room;
  }
  identify(room, token) {
    if (typeof token !== 'string') throw new Error('Please join the room again.');
    if (token === room.hostToken) return { role: 'host', playerId: null };
    const player = room.players.find(p => p.token === token);
    if (!player) throw new Error('Your session has expired. Please join again.');
    return { role: 'player', playerId: player.id, player };
  }
  join(room, name, deck, joinKey) {
    if (typeof joinKey !== 'string' || joinKey.length < 16 || joinKey.length > 100) throw new Error('Please start joining again.');
    const existing = room.players.find(p => p.joinKey === joinKey);
    if (existing) return existing;
    if(room.testDeck)throw Error('This room is testing a loan deck. Return to Quick Battle before another trainer joins.');
    if (room.players.length >= 2 || room.match) throw new Error('Both seats are taken. Use your original phone tab to reconnect.');
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 24) throw new Error('Enter a name of 1–24 characters.');
    if (!DECKS.some(d => d.id === deck)) throw new Error('Choose a starter deck.');
    const player = { id: [1, 2].find(id => !room.players.some(p => p.id === id)), seatId:randomUUID(), name: name.trim(), deck, joinKey, token: randomUUID(),
      ready: false, online: 0, requests: new Map() };
    room.players.push(player);
    room.updated = Date.now();
    return player;
  }
  ready(room, identity) {
    if (identity.role !== 'player') throw new Error('Join from a phone to play.');
    if (room.match) return;
    this.verifyDeck(identity.player,room);
    identity.player.ready = true;
    if (room.players.length === 2 && room.players.every(p => p.ready))room.match = this.startMatch(room);
    room.revision++;
    room.updated = Date.now();
  }
  move(room, identity, input) {
    if (identity.role !== 'player' || !room.match) throw new Error('The match has not started.');
    if (!input || typeof input !== 'object' || typeof input.requestId !== 'string' || input.requestId.length > 100) throw new Error('Invalid move.');
    this.completeResults(room);
    if (identity.player.requests.has(input.requestId)) return;
    if(input.type==='presentationComplete'){
      if(Presentation.acknowledge(room.match,identity.playerId,input.receipt))this.changed(room);
      return;
    }
    if (input.revision !== room.revision) throw new Error('The board changed. Please try your move again.');
    if(Presentation.waiting(room.match).length)throw new Error('Waiting for the card animations to finish.');
    room.match.act(identity.playerId, input);
    if(input.presentationVersion===1&&!identity.player.isDemo)identity.player.presentationVersion=1;
    Presentation.begin(room);
    room.revision++;
    room.updated = Date.now();
    identity.player.requests.set(input.requestId, true);
    if (identity.player.requests.size > 200) identity.player.requests.delete(identity.player.requests.keys().next().value);
    this.completeResults(room);
  }
  completeResults(room){room.match?.captureEnding();this.completeChallenge(room);this.completeLeague(room);const match=room.match;if(!match||match.reportSaved)return;
    const report=match.insights.report(match.id,match.view(),!!match.training);if(!report)return;
    if(this.collections&&!match.training)Insights.saveReport(this.collections,report,room.players.filter(p=>!p.isDemo&&p.profileId));
    match.reportSaved=true;
  }
  completeLeague(room){const match=room.match;if(!match?.league||match.training||match.gym||match.leagueResult)return;const game=match.view();if(game.phase!=='FINISHED')return;
    const winner=game.winner==='draw'?null:room.players.find(p=>p.id===game.winner)?.profileId;
    const conceded=match.concededBy?room.players.find(p=>p.id===match.concededBy)?.profileId:null;
    match.leagueResult=League.recordMatch(this.collections,match.league,winner,conceded);
  }
  league(room,identity,input){
    this.requirePlayer(identity);if(!this.collections||identity.player.isDemo||!identity.player.profileId)throw Error('Pair your trainer profile first.');
    if(typeof input.requestId!=='string'||input.requestId.length<16||input.requestId.length>100)throw Error('Choose the series again.');if(identity.player.requests.has(input.requestId))return;
    this.requireLobby(room);if(input.revision!==room.revision)throw Error('The room changed. Try again.');
    if(room.challenge||room.testDeck)throw Error('Return to Quick Battle before starting a series.');
    if(input.enabled===false){if(room.seriesId){League.closeSeries(this.collections,room.seriesId);room.seriesId=null;for(const p of room.players)p.ready=false;this.changed(room);}}
    else {
      if(room.seriesId)throw Error('Finish or close this series first.');
      if(room.players.length!==2||room.players.some(p=>p.isDemo||!p.profileId))throw Error('A league series needs two paired trainers.');
      let series;
      if(input.resumeId){series=League.series(this.collections,input.resumeId);if(series.state!=='active'||![series.p1,series.p2].every(id=>room.players.some(p=>p.profileId===id)))throw Error('Both original trainers must join to resume this series.');
        if([...this.rooms.values()].some(r=>r!==room&&r.seriesId===series.id))throw Error('This series is open in another room. Rejoin that room.');
        for(const p of series.loadouts)this.collections.assertDeck(p.profileId,p.deck.cards);
      }else{if(input.enabled!==true)throw Error('Choose a league mode.');room.players.forEach(p=>this.verifyDeck(p,room));series=League.startSeries(this.collections,room.players.map(p=>({profileId:p.profileId,deck:p.customDeck||DECKS.find(d=>d.id===p.deck)})));}
      for(const p of room.players){const deck=series.loadouts.find(x=>x.profileId===p.profileId).deck;p.customDeck={name:deck.name,cards:[...deck.cards]};p.deck='custom';p.ready=false;}
      room.seriesId=series.id;this.changed(room);
    }
    identity.player.requests.set(input.requestId,true);
    if(identity.player.requests.size>200)identity.player.requests.delete(identity.player.requests.keys().next().value);
  }
  completeChallenge(room){
    const match=room.match,context=match?.gym;
    if(!context||match.gymResult||match.training)return;
    const game=match.view();if(game.phase!=='FINISHED')return;
    const outcome=match.concededBy?match.concededBy===context.playerId?'conceded':'opponent_conceded':game.winner==='draw'?'draw':game.winner===context.playerId?'win':'loss';
    match.gymResult=this.collections.recordGymResult({...context,outcome});
  }
  rematch(room, identity) {
    this.completeResults(room);
    if (room.match && room.match.view().phase !== 'FINISHED') throw new Error('Finish this match first, or create a new room.');
    if(room.seriesId&&League.series(this.collections,room.seriesId).state!=='active')throw Error('This series is complete. Return to the lobby.');
    if (identity.role === 'player') {
      if (!room.match) throw new Error('Ready up for your next match.');
      if (room.replayPlayerIds.includes(identity.playerId)) return;
      const votes = [...room.replayPlayerIds, identity.playerId];
      if (room.players.length === 2 && room.players.every(player => votes.includes(player.id))) {
        const next = this.startMatch(room);
        room.match = next;
        room.replayPlayerIds = [];
        for (const player of room.players) player.requests.clear();
      } else room.replayPlayerIds = votes;
    } else if (identity.role === 'host') {
      room.match = null;
      room.replayPlayerIds = [];
      for (const player of room.players) { player.ready = false; player.requests.clear(); }
    } else throw new Error('Join a room first.');
    room.revision++;
    room.updated = Date.now();
  }
  requirePlayer(identity) {
    if (identity.role !== 'player') throw new Error('Use the phone app to manage this room.');
  }
  requireLobby(room) {
    if (room.match) throw new Error('Return to the lobby before changing players or decks.');
  }
  changed(room) { room.revision++; room.updated = Date.now(); }
  lobby(room, identity) {
    this.requirePlayer(identity);
    if (room.match && room.match.view().phase !== 'FINISHED') throw new Error('Finish or concede this match first.');
    this.completeResults(room);
    room.match = null; room.replayPlayerIds = [];
    this.clearTestDeck(room);
    if(room.seriesId&&League.series(this.collections,room.seriesId).state!=='active')room.seriesId=null;
    for (const player of room.players) {player.ready = false; player.requests.clear();}
    this.changed(room);
  }
  configure(room, identity, input) {
    this.requirePlayer(identity); this.requireLobby(room);
    if(room.testDeck)throw Error('Exit the test deck before choosing an owned deck.');
    if(room.seriesId)throw Error('Series decks stay fixed until the series ends.');
    if(input.customDeck){
      const {name,cards}=input.customDeck;
      if(typeof name!=='string'||!name.trim()||name.trim().length>32)throw Error('Name your deck using 1–32 characters.');
      if(this.collections){if(!identity.player.profileId)throw Error('Pair your trainer profile first.');this.collections.assertDeck(identity.player.profileId,cards);}
      identity.player.customDeck={name:name.trim(),cards:validateDeck(cards)};identity.player.deck='custom';
    }else{
      if (!DECKS.some(deck => deck.id === input.deck)) throw new Error('Choose a deck.');
      if(this.collections){if(!identity.player.profileId)throw Error('Pair your trainer profile first.');this.collections.assertDeck(identity.player.profileId,DECKS.find(d=>d.id===input.deck).cards);}
      identity.player.deck = input.deck;identity.player.customDeck=null;
    }
    identity.player.ready = false;
    this.changed(room);
  }
  demo(room, identity, input) {
    this.requirePlayer(identity); this.requireLobby(room);
    if(room.testDeck&&!input.enabled)throw Error('Exit the test deck before removing its opponent.');
    if(room.seriesId)throw Error('Close the series before changing opponents.');
    if (typeof input.enabled !== 'boolean') throw new Error('Choose whether to play the demo.');
    const demo = room.players.find(player => player.isDemo);
    if (input.enabled) {
      if (demo) return;
      if (room.players.length >= 2) throw new Error('The other seat belongs to a trainer.');
      const player = this.join(room, 'Arena Demo', 'ember', randomUUID());
      player.isDemo = true; player.online = 1;
      this.prepareDemoDeck(room,player);
    } else if (demo) {room.players = room.players.filter(player => player !== demo);room.challenge=null;}
    for (const player of room.players) player.ready = false;
    this.changed(room);
  }
  opponent(room,identity,input){
    this.requirePlayer(identity);this.requireLobby(room);
    if(identity.player.isDemo||room.challenge||room.seriesId||!room.players.some(p=>p.isDemo))throw Error('Choose difficulty in a practice lobby with a demo opponent.');
    if(typeof input.requestId!=='string'||input.requestId.length<16||input.requestId.length>100)throw Error('Choose difficulty again.');
    if(identity.player.requests.has(input.requestId))return;
    if(input.revision!==room.revision)throw Error('The room changed. Choose difficulty again.');
    if(!['gentle','standard','tactical'].includes(input.difficulty))throw Error('Choose Gentle, Standard or Tactical.');
    room.opponentDifficulty=input.difficulty;room.players.forEach(p=>p.ready=false);this.changed(room);identity.player.requests.set(input.requestId,true);
    if(identity.player.requests.size>200)identity.player.requests.delete(identity.player.requests.keys().next().value);
  }
  challenge(room,identity,input){
    this.requirePlayer(identity);
    if(identity.player.isDemo||!this.collections||!identity.player.profileId)throw Error('Pair your trainer profile to enter a gym.');
    if(typeof input.requestId!=='string'||input.requestId.length<16||input.requestId.length>100)throw Error('Please choose the challenge again.');
    if(identity.player.requests.has(input.requestId))return;
    this.requireLobby(room);
    if(input.revision!==room.revision)throw Error('The room changed. Please choose again.');
    if(room.testDeck)throw Error('Exit the test deck before entering a gym.');
    if(room.seriesId)throw Error('Close the series before entering a gym.');
    const gym=input.id===null?null:this.collections.gymProgress(identity.player.profileId).gyms.find(g=>g.id===input.id&&g.available);
    if(input.id!==null&&!gym)throw Error('This gym is not open for this trainer. Complete its expedition first.');
    if(room.players.some(p=>p!==identity.player&&!p.isDemo))throw Error('Gym challenges are solo. Keep Quick Battle for two trainers.');
    const previous=room.challenge;
    if((previous?.id||null)!==(gym?.id||null)){
      let opponent=room.players.find(p=>p.isDemo);
      room.challenge=gym?{...gym}:null;
      if(gym&&!opponent){opponent=this.join(room,gym.leader,'ember',randomUUID());opponent.isDemo=true;opponent.online=1;}
      if(opponent){opponent.name=gym?gym.leader:'Arena Demo';this.prepareDemoDeck(room,opponent);}
      for(const player of room.players)player.ready=false;
      this.changed(room);
    }
    identity.player.requests.set(input.requestId,true);
    if(identity.player.requests.size>200)identity.player.requests.delete(identity.player.requests.keys().next().value);
  }
  concede(room, identity) {
    this.requirePlayer(identity);
    if (!room.match) throw new Error('There is no match to concede.');
    room.match.concede(identity.playerId);
    this.changed(room);
    this.completeResults(room);
  }
  leave(room, identity) {
    this.requirePlayer(identity);
    if (room.match && room.match.view().phase !== 'FINISHED') throw new Error('Finish or concede your match before leaving.');
    this.lobby(room, identity);
    if(room.seriesId){League.closeSeries(this.collections,room.seriesId);room.seriesId=null;}
    room.players = room.players.filter(player => player.id !== identity.playerId);
    if (room.players.every(player => player.isDemo)) {room.players = [];room.challenge=null;}
    if (room.presentation === 'phone' && !room.players.length && !room.hostOnline) this.rooms.delete(room.code);
  }
  kick(room,identity,input){return Members.kick(this,room,identity,input);}
  view(room, identity) {
    return { battlePresentation:Presentation.view(room.match,identity.playerId),insights:Insights.summary(room.match?.insights?.finished),opponentOptions:true,opponentDifficulty:room.challenge?'standard':room.opponentDifficulty||'standard',code: room.code, role: identity.role, playerId: identity.playerId,collections:!!this.collections,gymChallenges:!!this.collections,leagueEnabled:!!this.collections,series:League.publicSeries(this.collections,room),leagueResult:room.match?.leagueResult||null,testDecks:!!this.collections,testDeck:room.testDeck?{playerId:room.testDeck.playerId,mode:'loan'}:null,
      challenge:room.challenge?{...room.challenge,matchId:room.match?.gym?.matchId||null,result:room.match?.gymResult||null}:null,
      profileId:identity.role==='player'?identity.player.profileId:undefined,profilePairing:identity.role==='host'&&room.trustedHost?this.collections?.pairing():undefined,
      presentation:room.presentation||'tv', revision: room.revision, hostOnline: room.hostOnline > 0, canReplayFromPhone: true, phoneControls: true, playerManagement:true,canManagePlayers:Members.canManage(room,identity),managerPlayerId:Members.manager(room)?.id||null, deckBuilder: true, customDeck:identity.role==='player'?identity.player.customDeck||null:undefined, replayPlayerIds: [...room.replayPlayerIds],
      players: room.players.map(p => ({ id: p.id, seatId:p.seatId, name: p.name, ...(!p.isDemo&&['wesley','taryn'].includes(p.profileId)?{avatarId:p.profileId}:{}), deck: p.deck, deckName:p.customDeck?.name||DECKS.find(d=>d.id===p.deck)?.name, ready: p.ready, online: p.online > 0, isDemo: !!p.isDemo })),
      game: room.match?.view(identity.playerId) || null };
  }
}
module.exports = { Rooms };
