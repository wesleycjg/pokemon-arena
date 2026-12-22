import type {Card, Game, Player} from '../types';

export type BattleCue = {id: string; kind: 'attack' | 'knockout' | 'move'; incoming: boolean; title: string; detail: string;
  pokemon?: Card; target?: Card; targetSlot?: number; damage?: number; knockedOut?: boolean; element?: string};
type PendingAttack = {id: number; game: Game; actor: Player; name: string};
const moves = new Set(['LOG_PLAYER_ATTACHES_CARD', 'LOG_PLAYER_EVOLVES_POKEMON', 'LOG_PLAYER_PLAYS_BASIC_POKEMON',
  'LOG_PLAYER_PLAYS_ITEM', 'LOG_PLAYER_PLAYS_SUPPORTER', 'LOG_PLAYER_RETREATS', 'LOG_PLAYER_ENDS_TURN']);

export function battleMarker(game: Game, room: string): string {
  return `${room}:${game.logs.filter(log => ['LOG_PLAYER_USES_ATTACK', 'LOG_POKEMON_KO'].includes(log.kind)).at(-1)?.id || 0}`;
}
export function enqueueCues(previous: BattleCue[], fresh: BattleCue[]): BattleCue[] {
  if (!fresh.length) return previous;
  return [...previous.filter(cue => cue.kind !== 'move'), ...fresh];
}
export function choicesBlocked(observedMarker: string, currentMarker: string, queue: BattleCue[]): boolean {
  // Hold choices on the very first render of a new attack/KO snapshot too, before
  // the effect has consumed its events. Completion of the final cue releases them.
  return observedMarker !== currentMarker || queue.some(cue => cue.kind !== 'move');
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

  observe(game: Game, me: number, room: string, connected: boolean): BattleCue[] {
    if (!connected) {this.previous = null; this.pending = null; return [];}
    const before = this.previous;
    this.previous = game;
    const reset = !before || room !== this.room || game.turn < before.turn ||
      (game.phase === 'SETUP' && before.phase !== 'SETUP');
    this.room = room;
    if (reset) {this.pending = null; return [];}
    const lastId = Math.max(0, ...before.logs.map(log => log.id));
    const fresh = game.logs.filter(log => log.id > lastId);
    const result: BattleCue[] = [];
    const eliminations = knockoutCues(before, game, fresh, me);
    for (const log of fresh) {
      if (log.kind === 'LOG_PLAYER_USES_ATTACK') {
        // The engine logs the trainer, not the Pokémon. Turn ownership also handles equal trainer names.
        const actor = before.players.find(player => player.id === before.activePlayer);
        const prefix = actor ? `${actor.name} attacks with ` : '';
        if (actor && prefix && log.text.startsWith(prefix)) {
          this.pending = {id: log.id, game: before, actor, name: log.text.slice(prefix.length).replace(/\.$/, '')};
        }
      } else if (moves.has(log.kind) && before.activePlayer !== me && before.phase !== 'SETUP') {
        result.push({id: `move:${log.id}`, kind: 'move', incoming: true, title: 'OPPONENT’S MOVE', detail: log.text});
      }
    }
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
      return [...result.filter(cue => cue.kind === 'attack'), ...eliminations];
    }
    if (eliminations.length) return eliminations;
    return result.slice(-1);
  }
}

export function matchOutcome(game: Game, me: number) {
  if (game.phase !== 'FINISHED') return null;
  if (game.winner === 'draw' || game.winner === null) return {kind: 'draw' as const, title: 'A DRAW', subtitle: 'A close battle. Go again?'};
  const winner = game.players.find(player => player.id === game.winner)?.name || 'Your opponent';
  return game.winner === me ? {kind: 'win' as const, title: 'VICTORY', subtitle: `${winner} wins the match!`} :
    {kind: 'loss' as const, title: 'DEFEAT', subtitle: `${winner} wins this round.`};
}
