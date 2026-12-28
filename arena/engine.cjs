const {MatchInsights}=require('./insights.cjs');
const {matchEnding}=require('./match-ending.cjs');
const C = require('../packages/common/dist/cjs');
const { baseSets, exSets } = require('../packages/sets/dist/cjs');
const { randomInt,randomUUID } = require('node:crypto');
const modern151 = require('./modern151/catalog.cjs');
const {ArenaStore}=require('./modern151/store.cjs');
const {advancedOptions,validateAdvanced}=require('./advanced-prompts.cjs');
const language = require('../packages/play/src/assets/i18n/en.json');

const manager = C.CardManager.getInstance();
const {Mew}=require('./mew.cjs');
const ROSTER=require('./kanto.json');
const SET_CARDS=[...baseSets.setBase,...baseSets.setJungle,...baseSets.setFossil,exSets.setFireredAndLeafgreen.find(c=>c.name==='Ditto'),new Mew()];
manager.defineFormat('Arena Classics', [SET_CARDS]);
manager.defineFormat('Arena 151', [modern151.cards]);
const SPECIES=new Map(ROSTER.map(p=>[p.name,p.id]));
const CLASSIC_LIBRARY=SET_CARDS.filter((card,index,list)=>card.superType!==C.SuperType.POKEMON||list.findIndex(c=>c.name===card.name)===index);
const LIBRARY=modern151.cards;
const LIBRARY_NAMES=new Set(LIBRARY.map(c=>c.fullName));
const CLASSIC_NAMES=new Set(CLASSIC_LIBRARY.map(c=>c.fullName));
const playsAsPokemon = card => card instanceof C.TrainerCard && card.hp > 0 && card.stage === C.Stage.BASIC;
const cardTarget = slot => ({player:C.PlayerType.BOTTOM_PLAYER,slot:slot===0?C.SlotType.ACTIVE:C.SlotType.BENCH,index:Math.max(0,slot-1)});
function powerAction(playerId,slot,index,name){
 const card=slot?.getPokemonCard();
 if(playsAsPokemon(card)&&card.useWhenInPlay){
  if(name!=='Discard from play')throw Error('Choose an available card action.');
  return new C.UseTrainerInPlayAction(playerId,cardTarget(index),card.name);
 }
 return new C.UseAbilityAction(playerId,name,cardTarget(index));
}
function validateDeck(cards,{classic=false}={}){
 const names=classic?CLASSIC_NAMES:LIBRARY_NAMES;
 if(!Array.isArray(cards)||cards.length!==60||cards.some(n=>typeof n!=='string'||!names.has(n)))throw Error('Choose exactly 60 cards from the Arena library.');
 if(!new C.DeckAnalyser(cards).isValid())throw Error('Include a Basic Pokémon and no more than four cards with the same name (except Basic Energy).');
 return cards.slice();
}
function catalog(){return {version:2,format:'Scarlet & Violet—151',species:ROSTER,cards:LIBRARY.map(c=>({...cardView(c),dex:c.dex||SPECIES.get(c.name)||null,basicEnergy:c instanceof C.EnergyCard&&c.energyType===C.EnergyType.BASIC})),starters:DECKS};}
const expand = entries => entries.flatMap(([name, count]) => Array(count).fill(`${name} BS`));
const trainers = [['Bill', 4], ['Professor Oak', 3], ['Switch', 3]];
const CLASSIC_DECKS = [
  { id: 'ember', name: 'Ember Club', type: 'Fire', description: 'Charmander, Charmeleon & Magmar',
    cards: expand([['Charmander', 4], ['Charmeleon', 3], ['Ponyta', 4], ['Growlithe', 3], ['Magmar', 4], ...trainers, ['Fire Energy', 32]]) },
  { id: 'tide', name: 'Tidal Club', type: 'Water', description: 'Squirtle, Wartortle & Dewgong',
    cards: expand([['Squirtle', 4], ['Wartortle', 3], ['Seel', 4], ['Dewgong', 3], ['Staryu', 4], ...trainers, ['Water Energy', 32]]) }
];
const DECKS=modern151.decks;

function explain(key, params = {}, section = 'GAME_MESSAGES') {
  return (language[section][key] || key || '').replace(/\{\{(\w+)\}\}/g, (_, name) => String(params[name] ?? ''));
}

function cardView(card) {
  if (!card) return null;
  return { name: card.name, fullName: card.fullName, species:card.species||card.name, artworkFormat:card.artworkFormat||'jpg', rarity:card.rarity,shiny:card.shiny,arenaShiny:card.arenaShiny,artworkBase:card.artworkBase,originalCard:card.originalCard,set:card.set,kind: C.SuperType[card.superType],
    stage: C.Stage[card.stage], evolvesFrom: card.evolvesFrom, hp: card.hp, printedHp:card.printedHp,shinyHpBonus:card.shinyHpBonus||0,playsAsPokemon:playsAsPokemon(card),
    types: (card.cardTypes || card.provides || []).map(t => C.CardType[t]),
    powers: playsAsPokemon(card)&&card.useWhenInPlay?[{name:'Discard from play',text:'Discard this card and its attachments. You will confirm before it leaves the arena.',usable:true}]:(card.powers || []).map(p=>({name:p.name,text:p.text,usable:!!p.useWhenInPlay})),
    attacks: (card.attacks || []).map(a => ({ name: a.name, damage: a.damage, text: a.text,
      cost: a.cost.map(t => C.CardType[t]),useOnBench:!!a.useOnBench })), text: card.text || '',
    trainerType: card instanceof C.TrainerCard?C.TrainerType[card.trainerType]:undefined,
    retreat: card.retreat?.length || 0,
    weakness: (card.weakness || []).map(w => C.CardType[w.type]) };
}

function slotView(slot,store,state,player) {
  const pokemon = slot.getPokemonCard();
  const view=cardView(pokemon);let maxHp=pokemon?.hp||0;
  if(pokemon&&store&&state.rules.formatName==='Arena 151'){const effect=new C.CheckHpEffect(player,slot);store.reduceEffect(state,effect);maxHp=effect.hp;view.hp=maxHp;view.shinyHpBonus=require('./shiny-hp.cjs').bonusFor(slot);view.inheritedShinyBonus=!!view.shinyHpBonus&&!pokemon.shiny;}
  return { card: view, damage: slot.damage,
    hp: pokemon ? Math.max(0, maxHp - slot.damage) : 0,
    energy: slot.energies.cards.map(cardView),
    tools: slot.trainers.cards.map(cardView),
    conditions: slot.specialConditions.map(s => C.SpecialCondition[s]) };
}

function optionsFor(prompt, state) {
  const advanced=advancedOptions(prompt,state,cardView);if(advanced)return advanced;
  const player = state.players.find(p => p.id === prompt.playerId);
  if (prompt instanceof C.ChooseCardsPrompt) {
    return prompt.cards.cards.flatMap((c, i) =>
      !prompt.options.blocked.includes(i) && C.FilterUtils.match(c, prompt.filter)
        ? [{ value: i, card: prompt.options.isSecret ? null : cardView(c), label: prompt.options.isSecret ? `Card ${i + 1}` : c.name }] : []);
  }
  if (prompt instanceof C.ChoosePokemonPrompt) {
    return state.players.flatMap(p => {
      const side = p.id === prompt.playerId ? C.PlayerType.BOTTOM_PLAYER : C.PlayerType.TOP_PLAYER;
      if (prompt.playerType !== C.PlayerType.ANY && prompt.playerType !== side) return [];
      return [p.active, ...p.bench].flatMap((slot, i) => {
        const target = { player: side, slot: i === 0 ? C.SlotType.ACTIVE : C.SlotType.BENCH, index: i === 0 ? 0 : i - 1 };
        if (!slot.getPokemonCard() || !prompt.slots.includes(target.slot) || prompt.options.blocked.some(b =>
          b.player === side && b.slot === target.slot && b.index === target.index)) return [];
        return [{ value: target, card: cardView(slot.getPokemonCard()), label: `${p.name} · ${i === 0 ? 'Active' : `Bench ${i}`}` }];
      });
    });
  }
  if (prompt instanceof C.ChooseEnergyPrompt) {
    return prompt.energy.map((e, i) => ({ value: i, card: cardView(e.card), label: e.card.name }));
  }
  if (prompt instanceof C.ChoosePrizePrompt) {
    return player.prizes.filter(p => p.cards.length).map((_, i) => ({ value: i, label: `Prize ${i + 1}` }));
  }
  if (prompt instanceof C.SelectPrompt) return prompt.values.map((v, i) => ({ value: i, label: explain(v) }));
  return [];
}

function promptView(prompt, state) {
  const options = optionsFor(prompt, state);
  return { id: prompt.id, type: prompt.type, message: explain(prompt.message),
    min: prompt instanceof C.OrderCardsPrompt ? options.length : prompt instanceof C.ChooseEnergyPrompt ? (prompt.cost.length?1:0) : prompt.options?.count ?? prompt.options?.min ?? 1,
    max: prompt instanceof C.OrderCardsPrompt || prompt instanceof C.ChooseEnergyPrompt ? options.length : prompt.options?.count ?? prompt.options?.max ?? 1,
    allowCancel: !!prompt.options?.allowCancel, differentTypes:!!prompt.options?.differentTypes, options,
    cards: prompt instanceof C.ShowCardsPrompt ? prompt.cards.map(cardView) : [],
    cost: (prompt.cost || []).map(t => C.CardType[t]) };
}

class Match {
  constructor(players, random = randomInt, {classic=false}={}) {
    this.id=randomUUID();this.insights=new MatchInsights(players);
    this.random = random;
    this.store = new ArenaStore({ onStateChange() {} });
    this.store.state.rules = new C.Rules({ formatName: classic?'Arena Classics':'Arena 151', firstTurnUseSupporter: false,noPrizeForFossil:classic });
    for (const player of players) {
      const cards=validateDeck(player.customDeck?.cards || (classic?CLASSIC_DECKS:DECKS).find(d=>d.id===player.deck)?.cards,{classic});
      this.store.dispatch(new C.AddPlayerAction(player.id, player.name, cards));
    }
    this.settle();
    this.store.onBattleEvent=e=>this.insights.event(e);this.insights.observe(this.view());
  }

  get state() { return this.store.state; }

  captureEnding() {
    if(this.ending||this.state.phase!==C.GamePhase.FINISHED)return;
    this.ending=matchEnding(this.state,this.concededBy);
    this.store.log(this.state,C.GameLog.LOG_TEXT,{text:`Match ended: ${this.ending.text}`});
  }

  concede(playerId) {
    if (this.state.phase === C.GamePhase.FINISHED) return;
    const player = this.state.players.find(p => p.id === playerId);
    const opponentIndex = this.state.players.findIndex(p => p.id !== playerId);
    if (!player || opponentIndex < 0) throw new Error('Join this match first.');
    this.concededBy = playerId;
    // A voluntary concession always awards the opponent the match, even during setup.
    // AbortGameAction instead applies upstream disconnect/prize-count rules.
    for (const prompt of this.state.prompts) if (prompt.result === undefined) prompt.result = null;
    this.store.log(this.state, C.GameLog.LOG_TEXT, {text: `${player.name} concedes the match.`});
    this.state.phase = C.GamePhase.FINISHED;
    this.state.winner = opponentIndex;
    this.store.log(this.state, C.GameLog.LOG_GAME_FINISHED_WINNER, {name: this.state.players[opponentIndex].name});
    this.captureEnding();
  }

  settle() {
    for (let i = 0; i < 500; i++) {
      const prompt = this.state.prompts.find(p => p.result === undefined &&
        (p instanceof C.ShuffleDeckPrompt || p instanceof C.CoinFlipPrompt));
      if (!prompt) return;
      let result, log;
      if (prompt instanceof C.ShuffleDeckPrompt) {
        const player = this.state.players.find(p => p.id === prompt.playerId);
        result = player.deck.cards.map((_, i) => i);
        for (let j = result.length - 1; j > 0; j--) {
          const k = this.random(j + 1);
          [result[j], result[k]] = [result[k], result[j]];
        }
      } else {
        result = this.state.players.find(p=>p.id===prompt.playerId)?.arenaTailsTurn===this.state.turn?false:this.random(2) === 0;
        log = new C.StateLog(result ? C.GameLog.LOG_PLAYER_FLIPS_HEADS : C.GameLog.LOG_PLAYER_FLIPS_TAILS,
          { name: this.state.players.find(p => p.id === prompt.playerId).name });
      }
      this.store.dispatch(new C.ResolvePromptAction(prompt.id, result, log));
    }
    throw new Error('The engine could not finish this move.');
  }

  resolve(playerId, id, result) {
    const prompt = this.state.prompts.find(p => p.id === id && p.playerId === playerId && p.result === undefined);
    if (!prompt || prompt instanceof C.ShuffleDeckPrompt || prompt instanceof C.CoinFlipPrompt) throw new Error('This choice is not yours.');
    const options = optionsFor(prompt, this.state);
    if (result === null) {
      if (!prompt.options?.allowCancel) throw new Error('Please make a selection.');
    } else if (prompt instanceof C.AlertPrompt || prompt instanceof C.ShowCardsPrompt) {
      if (result !== true) throw new Error('Please confirm.');
    } else if (prompt instanceof C.ConfirmPrompt) {
      if (typeof result !== 'boolean') throw new Error('Choose yes or no.');
    } else if (prompt instanceof C.SelectPrompt) {
      if (!Number.isInteger(result) || !options.some(o => o.value === result)) throw new Error('Invalid selection.');
    } else if (validateAdvanced(prompt,result,options,this.state)) {
      // Each source, destination and quantity was validated before engine decoding.
    } else {
      if (!Array.isArray(result) || result.length > 60) throw new Error('Invalid selection.');
      const keys = result.map(v => JSON.stringify(v));
      if (new Set(keys).size !== keys.length || keys.some(k => !options.some(o => JSON.stringify(o.value) === k))) {
        throw new Error('Choose each available card only once.');
      }
    }
    const decoded = prompt.decode(result, this.state);
    if (!prompt.validate(decoded, this.state)) throw new Error('That selection does not satisfy the card.');
    this.store.dispatch(new C.ResolvePromptAction(id, decoded));
  }

  act(playerId, input) {
    if (this.state.phase === C.GamePhase.FINISHED) throw new Error('This match has finished.');
    if (input.type === 'resolve') this.resolve(playerId, input.promptId, input.result);
    else {
      if (this.state.phase !== C.GamePhase.PLAYER_TURN || this.state.players[this.state.activePlayer]?.id !== playerId) {
        throw new Error('Wait for your turn.');
      }
      if (input.type === 'play') {
        const player = this.state.players.find(p => p.id === playerId);
        if (!Number.isInteger(input.handIndex) || !player.hand.cards[input.handIndex]) throw new Error('Select a card in your hand.');
        if (!Number.isInteger(input.slot) || input.slot < 0 || input.slot > 5) throw new Error('Select your Active Pokémon or a bench slot.');
        this.store.dispatch(new C.PlayCardAction(playerId, input.handIndex,
          { player: C.PlayerType.BOTTOM_PLAYER, slot: input.slot === 0 ? C.SlotType.ACTIVE : C.SlotType.BENCH, index: Math.max(0, input.slot - 1) }));
      } else if (input.type === 'attack') {
        if (typeof input.name !== 'string' || input.name.length > 100) throw new Error('Select an attack.');
        if(input.slot!==undefined&&(!Number.isInteger(input.slot)||input.slot<0||input.slot>5))throw Error('Choose an attacking Pokémon.');
        this.store.dispatch(new C.AttackAction(playerId, input.name,input.slot>0?input.slot-1:undefined));
      } else if(input.type==='power'){
        if(typeof input.name!=='string'||input.name.length>100||!Number.isInteger(input.slot)||input.slot<0||input.slot>5)throw Error('Choose a Pokémon Power.');
        const player=this.state.players.find(p=>p.id===playerId);
        this.store.dispatch(powerAction(playerId,[player.active,...player.bench][input.slot],input.slot,input.name));
      } else if(input.type==='stadium'){
        this.store.dispatch(new C.UseStadiumAction(playerId));
      } else if (input.type === 'retreat') {
        if (!Number.isInteger(input.index) || input.index < 0 || input.index > 4) throw new Error('Select a benched Pokémon.');
        this.store.dispatch(new C.RetreatAction(playerId, input.index));
      } else if (input.type === 'pass') this.store.dispatch(new C.PassTurnAction(playerId));
      else throw new Error('Unknown move.');
    }
    this.settle();
    this.captureEnding();
    if(input.type==='pass')this.insights?.event({kind:'pass',turn:this.state.turn,player:playerId});
    this.insights?.observe(this.view());
  }

  legalMoves(playerId) {
    const s = this.state, player = s.players[s.activePlayer];
    const result = { plays: [], attacks: [], benchAttacks:[], powers: [], retreat: [], canPass: false,canUseStadium:false };
    if (s.phase !== C.GamePhase.PLAYER_TURN || player?.id !== playerId ||
      s.prompts.some(p => p.result === undefined)) return result;
    // Probe isolated copies through the same reducers that accept real actions.
    // Never settle random prompts or mutate the live state/card objects here.
    const accepts = action => {
      const probe = new ArenaStore({ onStateChange() {} });
      probe.state = C.deepClone(s);
      try { probe.dispatch(action); return true; } catch { return false; }
    };
    const slots = [player.active, ...player.bench];
    const byCard = new Map();
    player.hand.cards.forEach((card, handIndex) => {
      let targets = byCard.get(card.fullName);
      if (!targets) {
        const candidates = card.superType === C.SuperType.TRAINER && !playsAsPokemon(card)&&card.trainerType!==C.TrainerType.TOOL ? [0] : slots.flatMap((slot, i) => {
          const pokemon = slot.getPokemonCard();
          if (card.superType === C.SuperType.ENERGY||card.trainerType===C.TrainerType.TOOL) return pokemon ? [i] : [];
          return card.stage === C.Stage.BASIC ? (!pokemon && i > 0 ? [i] : []) :
            pokemon?.name === card.evolvesFrom ? [i] : [];
        });
        targets = candidates.filter(slot => accepts(new C.PlayCardAction(playerId, handIndex,
          { player: C.PlayerType.BOTTOM_PLAYER, slot: slot === 0 ? C.SlotType.ACTIVE : C.SlotType.BENCH, index: Math.max(0, slot - 1) })));
        byCard.set(card.fullName, targets);
      }
      if (targets.length) result.plays.push({ handIndex, slots: targets });
    });
    slots.forEach((slot,index)=>{for(const power of cardView(slot.getPokemonCard())?.powers||[]){if(power.usable&&accepts(powerAction(playerId,slot,index,power.name)))result.powers.push({slot:index,name:power.name});}});
    result.attacks = (player.active.getPokemonCard()?.attacks || []).filter(a =>
      accepts(new C.AttackAction(playerId, a.name))).map(a => a.name);
    result.benchAttacks=player.bench.flatMap((slot,index)=>(slot.getPokemonCard()?.attacks||[]).filter(a=>a.useOnBench&&accepts(new C.AttackAction(playerId,a.name,index))).map(a=>({slot:index+1,name:a.name})));
    result.canUseStadium=accepts(new C.UseStadiumAction(playerId));
    result.retreat = player.bench.flatMap((slot, index) => slot.getPokemonCard() &&
      accepts(new C.RetreatAction(playerId, index)) ? [index] : []);
    result.canPass = accepts(new C.PassTurnAction(playerId));
    return result;
  }

  view(playerId = null) {
    // Explicit projection: never serialize the engine state or its cardNames lookup.
    const s = this.state;
    return { phase: C.GamePhase[s.phase], format:s.rules.formatName,stadium:cardView(C.StateUtils.getStadiumCard(s)), turn: s.turn, activePlayer: s.players[s.activePlayer]?.id,
      hits:this.insights?.publicHits()||[],
      winner: s.winner === C.GameWinner.DRAW ? 'draw' : s.players[s.winner]?.id || null, ending:this.ending||null,
      players: s.players.map(p => ({ id: p.id, name: p.name,
        active: slotView(p.active,this.store,s,p), bench: p.bench.map(slot=>slotView(slot,this.store,s,p)),
        handCount: p.hand.cards.length, deckCount: p.deck.cards.length, prizes: p.getPrizeLeft(),
        discard: p.discard.cards.map(cardView), hand: p.id === playerId ? p.hand.cards.map(cardView) : undefined })),
      legalMoves: playerId === null ? undefined : this.legalMoves(playerId),
      prompts: s.prompts.filter(p => p.result === undefined && p.playerId === playerId).map(p => promptView(p, s)),
      waitingFor: [...new Set(s.prompts.filter(p => p.result === undefined).map(p => p.playerId))],
      logs: s.logs.filter(l => !l.client || l.client === playerId).slice(-30).map(l =>
        ({ id: l.id, kind: l.message, text: explain(l.message, l.params, 'GAME_LOGS'),
          // Counts and the public effect name only; drawn identities stay in the owner's hand.
          ...(l.params?.drawCount ? {draw: {player: l.params.drawPlayer, count: l.params.drawCount, source: l.params.drawSource}} : {}),
          ...(l.params?.rule ? {rule:{player:l.params.rule.player,card:l.params.rule.card,pokemon:l.params.rule.pokemon,name:l.params.rule.name,message:l.params.rule.message,...(l.params.rule.coin?{coin:l.params.rule.coin}:{})}} : {}) })) };
  }
}

module.exports = { Match, DECKS, CLASSIC_DECKS,CLASSIC_LIBRARY,C, explain, optionsFor, cardView, catalog, validateDeck, LIBRARY, ROSTER };
