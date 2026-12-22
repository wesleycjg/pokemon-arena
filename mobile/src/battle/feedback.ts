import type {Card, Game, Player} from '../types';

export type BattleCue = {id: string; kind: 'attack' | 'move'; incoming: boolean; title: string; detail: string;
  pokemon?: Card; target?: Card; damage?: number; knockedOut?: boolean; element?: string};
type PendingAttack = {id: number; game: Game; actor: Player; name: string};
const moves = new Set(['LOG_PLAYER_ATTACHES_CARD', 'LOG_PLAYER_EVOLVES_POKEMON', 'LOG_PLAYER_PLAYS_BASIC_POKEMON',
  'LOG_PLAYER_PLAYS_ITEM', 'LOG_PLAYER_PLAYS_SUPPORTER', 'LOG_PLAYER_RETREATS', 'LOG_PLAYER_ENDS_TURN']);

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
    if (this.pending && game.phase !== 'ATTACK') {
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
      const detail = knockedOut ? `${target?.name} was Knocked Out` : damage ? `${target?.name} · ${damage} damage` :
        `${pending.actor.active.card?.name || pending.actor.name} used ${pending.name}`;
      result.unshift({id: `attack:${pending.id}`, kind: 'attack', incoming, title: pending.name, detail,
        pokemon: pending.actor.active.card || undefined, target, damage, knockedOut,
        element: pending.actor.active.card?.types[0]});
      return result.filter(cue => cue.kind === 'attack');
    }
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
