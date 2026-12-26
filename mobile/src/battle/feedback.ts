import type {Card, Game, Player, Slot} from '../types';

export type CoinResult = {id: number; result: 'heads' | 'tails'};
export type BattleCue = {id: string; kind: 'attack' | 'knockout' | 'move' | 'rule' | 'coin'; incoming: boolean; title: string; detail: string;
  flips?: CoinResult[];
  pokemon?: Card; target?: Card; targetSlot?: number; damage?: number; knockedOut?: boolean; element?: string;
  action?: 'energy' | 'evolve' | 'bench' | 'trainer' | 'retreat' | 'promotion' | 'turn'; previousCard?: Card};
type PendingAttack = {id: number; game: Game; actor: Player; name: string};
export type RuleBanner={id:string;message:string|null};
export function ruleBanner(previous:RuleBanner,cue:BattleCue|null,connected:boolean,phase:string):RuleBanner{
 const id=!connected||phase==='SETUP'?'reset':cue?.kind==='attack'||cue?.kind==='rule'?cue.id:null;
 if(!id||id===previous.id)return previous;
 return {id,message:id!=='reset'&&cue?.kind==='rule'?`${cue.title}: ${cue.detail}`:null};
}
const moves = new Set(['LOG_PLAYER_ATTACHES_CARD', 'LOG_PLAYER_EVOLVES_POKEMON', 'LOG_PLAYER_PLAYS_BASIC_POKEMON',
  'LOG_PLAYER_PLAYS_ITEM', 'LOG_PLAYER_PLAYS_SUPPORTER']);
const coinLogs = new Set(['LOG_PLAYER_FLIPS_HEADS', 'LOG_PLAYER_FLIPS_TAILS']);

export function battleMarker(game: Game, room: string): string {
  return `${room}:${game.logs.filter(log => coinLogs.has(log.kind) || ['LOG_PLAYER_USES_ATTACK', 'LOG_POKEMON_KO'].includes(log.kind)).at(-1)?.id || 0}`;
}
export function enqueueCues(previous: BattleCue[], fresh: BattleCue[]): BattleCue[] {
  if (!fresh.length) return previous;
  const seen = new Set<string>();
  const merged = [...previous, ...fresh].filter(cue => {if (seen.has(cue.id)) return false; seen.add(cue.id); return true;});
  // Finish the current effect. Keep every attack/KO and cap only a backlog of cosmetic plays.
  const cosmetics = merged.filter(cue => cue.kind === 'move');
  const keep = new Set([merged[0]?.id, ...cosmetics.slice(-5).map(cue => cue.id)]);
  const compact=merged.filter(cue => cue.kind !== 'move' || keep.has(cue.id));
  return compact;
}

// The server may clear a knocked-out slot before this phone has played the hit.
// Hold only the board presentation; hands, legal moves and requests use live state.
export type BattlePresentation = {marker: string; room: string; me: number; connected: boolean; observed: Game; board: Player[]; queue: BattleCue[]};
export function initialPresentation(game: Game, me: number, room: string, connected: boolean): BattlePresentation {
  return {marker: battleMarker(game, room), room, me, connected, observed: game, board: game.players, queue: []};
}
function presentationReset(state: BattlePresentation, game: Game, me: number, room: string, connected: boolean) {
  return !connected || state.connected !== connected || state.room !== room || state.me !== me || game.turn < state.observed.turn ||
    (game.phase === 'SETUP' && state.observed.phase !== 'SETUP');
}
export function consumePresentation(state: BattlePresentation, game: Game, me: number, room: string, connected: boolean, cues: BattleCue[]): BattlePresentation {
  if (presentationReset(state, game, me, room, connected)) return initialPresentation(game, me, room, connected);
  const queue = enqueueCues(state.queue, cues), marker = battleMarker(game, room);
  return {...state, observed: game, marker, queue, board: queue.some(c => c.kind !== 'move') ? state.board : game.players};
}
function clearEliminatedSlot(players: Player[], cue: BattleCue | undefined, me: number): Player[] {
  if (cue?.kind !== 'knockout') return players;
  return players.map(player => {
    if ((player.id === me) !== cue.incoming) return player;
    const index = cue.targetSlot || 0, old = index ? player.bench?.[index - 1] : player.active;
    if (old?.card?.fullName !== cue.target?.fullName) return player;
    const empty: Slot = {card: null, hp: 0, damage: 0, energy: [], conditions: []};
    return index ? {...player, bench: player.bench.map((slot, i) => i === index - 1 ? empty : slot)} : {...player, active: empty};
  });
}
export function completePresentation(state: BattlePresentation, id: string): BattlePresentation {
  if (state.queue[0]?.id !== id) return state; // Ignore late callbacks from a cancelled animation.
  const queue = state.queue.slice(1), board = clearEliminatedSlot(state.board, state.queue[0], state.me);
  return {...state, queue, board: queue.some(c => c.kind !== 'move') ? board : state.observed.players};
}
export function presentedBattle(state: BattlePresentation, game: Game, me: number, room: string, connected: boolean) {
  if (presentationReset(state, game, me, room, connected)) return {players: game.players, cue: null, blocksChoices: false};
  const blocksChoices = choicesBlocked(state.marker, battleMarker(game, room), state.queue), cue = state.queue[0] || null;
  // During elimination the animation owns this slot. Do not leave a second card underneath it.
  return {players: clearEliminatedSlot(blocksChoices ? state.board : game.players, cue || undefined, me), cue, blocksChoices};
}
export function choicesBlocked(observedMarker: string, currentMarker: string, queue: BattleCue[]): boolean {
  // Hold choices on the very first render of a new attack/KO snapshot too, before
  // the effect has consumed its events. Completion of the final cue releases them.
  return observedMarker !== currentMarker || queue.some(cue => cue.kind !== 'move');
}

const slots = (player: Player) => [player.active, ...(player.bench || [])];
const slotSignature = (slot?: Slot) => slot?.card ? `${slot.card.fullName}:${slot.damage}:${(slot.energy || []).map(card => card.fullName).join('|')}:${(slot.conditions || []).join('|')}` : '';

function playCue(before: Game, game: Game, log: Game['logs'][number], me: number): BattleCue | null {
  const actor = before.players.find(player => player.id === before.activePlayer);
  const after = game.players.find(player => player.id === actor?.id);
  if (!actor || !after || !log.text.startsWith(`${actor.name} `)) return null;
  const changes = slots(after).map((slot, index) => ({slot, old: slots(actor)[index], index}));
  let action: BattleCue['action'], title = '', pokemon: Card | undefined, target: Card | undefined, targetSlot: number | undefined, previousCard: Card | undefined;
  if (log.kind === 'LOG_PLAYER_ATTACHES_CARD') {
    action = 'energy'; title = 'ENERGY ATTACHED';
    const change = changes.find(({slot, old}) => (slot.energy || []).length > (old?.energy || []).length && log.text.endsWith(`to the ${slot.card?.name}.`));
    if (change) {
      const counts = new Map<string, number>();
      (change.old?.energy || []).forEach(card => counts.set(card.fullName, (counts.get(card.fullName) || 0) + 1));
      pokemon = change.slot.energy.find(card => {const n = counts.get(card.fullName) || 0; if (n) {counts.set(card.fullName, n - 1); return false;} return true;});
      target = change.slot.card || undefined; targetSlot = change.index;
    }
  } else if (log.kind === 'LOG_PLAYER_EVOLVES_POKEMON') {
    action = 'evolve'; title = 'EVOLUTION';
    const change = changes.find(({slot, old}) => slot.card && old?.card && slot.card.fullName !== old.card.fullName && slot.card.evolvesFrom === old.card.name);
    if (change) {pokemon = change.slot.card!; previousCard = change.old.card!; targetSlot = change.index;}
  } else if (log.kind === 'LOG_PLAYER_PLAYS_BASIC_POKEMON') {
    action = 'bench'; title = 'POKÉMON IN PLAY';
    const change = changes.find(({slot, old, index}) => index > 0 && slot.card && !old?.card && log.text === `${actor.name} puts ${slot.card.name} on the Bench.`);
    if (change) {pokemon = change.slot.card!; targetSlot = change.index;}
  } else {
    action = 'trainer'; title = 'TRAINER PLAYED';
    // Opponent identities come from public discards, never an inferred hand/deck lookup.
    pokemon = [...(after.discard || []), ...(actor.id === me ? actor.hand || [] : [])].find(card => card.kind === 'TRAINER' && log.text === `${actor.name} plays ${card.name}.`);
  }
  return {id: `move:${log.id}`, kind: 'move', action, incoming: actor.id !== me, title, detail: log.text,
    pokemon, target, targetSlot, previousCard, element: pokemon?.types[0] || target?.types[0]};
}

function activeChanges(before: Game, game: Game, me: number, fresh: Game['logs']): BattleCue[] {
  if (before.phase === 'SETUP' || game.phase === 'SETUP') return [];
  return game.players.flatMap(player => {
    const old = before.players.find(item => item.id === player.id), card = player.active.card;
    if (!old || !card || (old.active.card && card.evolvesFrom === old.active.card.name)) return [];
    const swap = (old.bench || []).some((slot, index) => slot.card && slotSignature(slot) === slotSignature(player.active) &&
      slotSignature(player.bench?.[index]) === slotSignature(old.active) && slotSignature(slot) !== slotSignature(old.active));
    // Retreat is logged only after the Energy payment resolves, even for identical copies.
    const retreated = fresh.some(log => log.kind === 'LOG_PLAYER_RETREATS' &&
      log.text === `${player.name} retreats ${old.active.card?.name} to ${card.name}.`);
    if (card.fullName === old.active.card?.fullName && !swap && !retreated) return [];
    return [{id: `active:${player.id}:${game.turn}:${game.logs.at(-1)?.id}:${slotSignature(player.active)}`, kind: 'move' as const,
      action: old.active.card ? 'retreat' as const : 'promotion' as const, incoming: player.id !== me, title: 'INTO THE ACTIVE SPOT',
      detail: `${player.name} sends in ${card.name}`, pokemon: card, previousCard: old.active.card || undefined, targetSlot: 0, element: card.types[0]}];
  });
}

function knockoutCues(before: Game, game: Game, logs: Game['logs'], me: number): BattleCue[] {
  const used = new Set<string>();
  const candidates = before.players.flatMap(player => [player.active, ...(player.bench || [])].flatMap((slot, index) => {
    if (!slot.card) return [];
    const after = game.players.find(p => p.id === player.id);
    const next = after && [after.active, ...(after.bench || [])][index];
    const count = (cards: Card[] = []) => cards.filter(card => card.fullName === slot.card!.fullName).length;
    const changed = slot.card.fullName !== next?.card?.fullName || count(after?.discard) > count(player.discard);
    return changed ? [{player, slot, index, key: `${player.id}:${index}`} ] : [];
  }));
  return logs.filter(log => log.kind === 'LOG_POKEMON_KO').flatMap(log => {
    const item = candidates.find(item => !used.has(item.key) && log.text === `${item.slot.card?.name} is KO.`);
    if (!item) return [];
    used.add(item.key);
    return [{id: `ko:${log.id}`, kind: 'knockout' as const, incoming: item.player.id === me, title: 'KNOCKED OUT',
      detail: `${item.slot.card!.name} leaves the battle`, target: item.slot.card!, targetSlot: item.index,
      knockedOut: true, element: item.slot.card!.types[0]}];
  });
}

// Consume the existing public battle feed. Never infer an attack from an HP change alone:
// poison/checkup, healing and reconnect snapshots must not replay an attack animation.
export class BattleFeed {
  private previous: Game | null = null;
  private room = '';
  private pending: PendingAttack | null = null;
  private rules: BattleCue[] = [];

  observe(game: Game, me: number, room: string, connected: boolean): BattleCue[] {
    if (!connected) {this.previous = null; this.pending = null; this.rules = []; return [];}
    const before = this.previous;
    this.previous = game;
    const reset = !before || room !== this.room || game.turn < before.turn ||
      (game.phase === 'SETUP' && before.phase !== 'SETUP');
    this.room = room;
    if (reset) {this.pending = null; this.rules = []; return [];}
    const lastId = Math.max(0, ...before.logs.map(log => log.id));
    const fresh = game.logs.filter(log => log.id > lastId);
    const result: BattleCue[] = [];
    const flips: CoinResult[] = fresh.filter(log => coinLogs.has(log.kind)).map(log => ({id: log.id, result: log.kind === 'LOG_PLAYER_FLIPS_HEADS' ? 'heads' : 'tails'}));
    const coins: BattleCue[] = flips.length ? [{id: `coins:${flips[0].id}`, kind: 'coin', incoming: before.activePlayer !== me,
      title: flips.length === 1 ? 'COIN FLIP' : 'COIN FLIPS', detail: 'Resolving the coin toss', flips}] : [];
    const eliminations = knockoutCues(before, game, fresh, me);
    for (const log of fresh) {
      if(log.rule){const r=log.rule;this.rules.push({id:`rule:${log.id}`,kind:'rule',incoming:r.player!==me,title:`${r.pokemon} · ${r.name}`,detail:r.message});}
      if (log.kind === 'LOG_PLAYER_USES_ATTACK') {
        // The engine logs the trainer, not the Pokémon. Turn ownership also handles equal trainer names.
        const actor = before.players.find(player => player.id === before.activePlayer);
        const prefix = actor ? `${actor.name} attacks with ` : '';
        if (actor && prefix && log.text.startsWith(prefix)) {
          this.pending = {id: log.id, game: before, actor, name: log.text.slice(prefix.length).replace(/\.$/, '')};
        }
      } else if (moves.has(log.kind) && before.phase !== 'SETUP') {
        const cue = playCue(before, game, log, me);
        if (cue) result.push(cue);
      } else if (log.kind === 'LOG_TURN' && game.phase !== 'FINISHED') {
        const player = game.players.find(player => player.id === game.activePlayer);
        result.push({id: `turn:${log.id}`, kind: 'move', action: 'turn', incoming: game.activePlayer !== me,
          title: game.activePlayer === me ? 'YOUR TURN' : 'OPPONENT’S TURN', detail: `${player?.name || 'Trainer'} · Turn ${game.turn}`,
          element: player?.active.card?.types[0]});
      }
    }
    result.push(...activeChanges(before, game, me, fresh));
    // An attack can pause for an Energy payment. Wait for its actual outcome, not the printed damage.
    // A KO is already resolved even while the engine remains in ATTACK waiting
    // for prize/promotion choices. Animating only after that phase deadlocks the sequence.
    if (this.pending && (game.phase !== 'ATTACK' || fresh.some(log => log.kind === 'LOG_POKEMON_KO'))) {
      const pending = this.pending;
      this.pending = null;
      const defender = pending.game.players.find(player => player.id !== pending.actor.id);
      const after = game.players.find(player => player.id === defender?.id);
      const target = defender?.active.card || undefined;
      const knockedOut = !!target && game.logs.some(log => log.id > pending.id &&
        log.kind === 'LOG_POKEMON_KO' && log.text === `${target.name} is KO.`);
      // A KO has already cleared the target's damage, so show KO instead of inventing an overkill number.
      const damage = !knockedOut && target && target.fullName === after?.active.card?.fullName
        ? Math.max(0, after.active.damage - defender!.active.damage) : undefined;
      const incoming = pending.actor.id !== me;
      const detail = damage ? `${target?.name} · ${damage} damage` :
        `${pending.actor.active.card?.name || pending.actor.name} used ${pending.name}`;
      result.unshift({id: `attack:${pending.id}`, kind: 'attack', incoming, title: pending.name, detail,
        pokemon: pending.actor.active.card || undefined, target, damage, knockedOut,
        element: pending.actor.active.card?.types[0]});
      const rules=this.rules;this.rules=[];
      return [...coins, ...result.filter(cue => cue.kind === 'attack'), ...rules, ...eliminations, ...result.filter(cue => cue.kind !== 'attack')];
    }
    const rules=this.pending?[]:this.rules;if(!this.pending)this.rules=[];
    return [...coins, ...rules, ...eliminations, ...result];
  }
}

export function matchOutcome(game: Game, me: number) {
  if (game.phase !== 'FINISHED') return null;
  if (game.winner === 'draw' || game.winner === null) return {kind: 'draw' as const, title: 'A DRAW', subtitle: 'A close battle. Go again?'};
  const winner = game.players.find(player => player.id === game.winner)?.name || 'Your opponent';
  return game.winner === me ? {kind: 'win' as const, title: 'VICTORY', subtitle: `${winner} wins the match!`} :
    {kind: 'loss' as const, title: 'DEFEAT', subtitle: `${winner} wins this round.`};
}
