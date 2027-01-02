import type {Card, Game, Player, Prompt, Slot, Target} from '../types';

export type Arrival = {id: string; kind: 'draw' | 'prize'; card: Card; index: number; handStamp: string; caption?: string};
export const handStamp = (hand: Card[] = []) => hand.map(card => card.fullName).join('|');
export const acquisitionMarker = (game: Game, me: number, room: string) => {
  const player = game.players.find(player => player.id === me);
  return `${room}:${game.turn}:${game.phase}:${player?.prizes}:${handStamp(player?.hand)}`;
};

// Compare physical copies, not just names: drawing a second identical Energy is still a new card.
export function addedCards(before: Card[], after: Card[]) {
  const counts = new Map<string, number>();
  before.forEach(card => counts.set(card.fullName, (counts.get(card.fullName) || 0) + 1));
  return after.flatMap((card, index) => {
    const count = counts.get(card.fullName) || 0;
    if (count) {counts.set(card.fullName, count - 1); return [];}
    return [{card, index}];
  });
}

export function arrivalCues(before: Game, game: Game, me: number, room: string): Arrival[] {
  const old = before.players.find(player => player.id === me), player = game.players.find(player => player.id === me);
  if (!old?.hand || !player?.hand) return [];
  const added = addedCards(old.hand, player.hand);
  const lastId = Math.max(0, ...before.logs.map(log => log.id));
  const draw = game.logs.find(log => log.id > lastId && log.kind === 'LOG_PLAYER_DRAWS_CARD' &&
    log.text === `${player.name} draws a card.` && game.activePlayer === me);
  // The chosen prize becomes public to this phone only after the server puts it in its hand.
  const prizes = before.phase !== 'SETUP' ? Math.max(0, old.prizes - player.prizes) : 0;
  const effectDraws = game.logs.flatMap(log => {
    if (log.id <= lastId) return [];
    if (log.draw) return log.draw.player === me && log.draw.count > 0 ? [{id: log.id, draw: log.draw}] : [];
    // Older hosts already log modern draws, but have no structured receipt.
    // Keep this OTA useful before the TV server has been restarted.
    const prefix = `${player.name} draws `;
    const legacy = log.kind === 'LOG_TEXT' && log.text.startsWith(prefix) ? /^(\d+) cards?\.$/.exec(log.text.slice(prefix.length)) : null;
    return legacy ? [{id: log.id, draw: {player: me, count: Number(legacy[1]), source: undefined}}] : [];
  });
  const effectCount = Math.min(player.hand.length, Math.max(0, old.deckCount - player.deckCount),
    effectDraws.reduce((count, log) => count + log.draw!.count, 0));
  // Attack draws arrive after the turn has passed to the opponent. Use explicit
  // server receipts and the appended copies, including cards already in a stack.
  if (effectCount && !prizes) return player.hand.slice(-effectCount).map((card, ordinal) => ({
    id: `${room}:effect:${effectDraws.map(log => log.id).join('-')}:${ordinal}`, kind: 'draw', card,
    index: player.hand!.length - effectCount + ordinal, handStamp: handStamp(player.hand),
    caption: `${effectDraws.at(-1)!.draw!.source || 'DRAW'} · CARD ${ordinal + 1} OF ${effectCount}`,
  }));
  const trainer = game.logs.find(log => log.id > lastId && ['LOG_PLAYER_PLAYS_ITEM', 'LOG_PLAYER_PLAYS_SUPPORTER'].includes(log.kind) &&
    log.text.startsWith(`${player.name} plays `));
  const trainerName = trainer?.text.slice(`${player.name} plays `.length).replace(/\.$/, '');
  // These draw effects append cards in order. Use the confirmed deck reduction so
  // drawing another Bill/Oak still animates even when its name was just discarded.
  const trainerCount = trainer && ['Bill', 'Professor Oak'].includes(trainerName || '') ?
    Math.min(player.hand.length, Math.max(0, old.deckCount - player.deckCount)) : 0;
  if (trainerCount && !prizes) return player.hand.slice(-trainerCount).map((card, ordinal) => ({
    id: `${room}:trainer:${trainer!.id}:${ordinal}`, kind: 'draw', card, index: player.hand!.length - trainerCount + ordinal,
    handStamp: handStamp(player.hand), caption: `${trainerName} · CARD ${ordinal + 1} OF ${trainerCount}`,
  }));
  if (!added.length) return [];
  const count = prizes || (draw ? 1 : 0);
  return added.slice(0, count).map(({card, index}, ordinal) => ({
    id: `${room}:${game.turn}:${prizes ? `prize:${player.prizes}` : `draw:${draw!.id}`}:${ordinal}`,
    kind: prizes ? 'prize' : 'draw', card, index, handStamp: handStamp(player.hand),
  }));
}

export function pendingHandIndices(queue: Arrival[], hand: Card[] = []): number[] {
  return [...new Set(queue.filter(item => hand[item.index]?.fullName === item.card.fullName).map(item => item.index))];
}

export class AcquisitionFeed {
  private previous: Game | null = null;
  private room = '';
  observe(game: Game, me: number, room: string, connected: boolean): Arrival[] {
    if (!connected) {this.previous = null; return [];}
    const before = this.previous;
    this.previous = game;
    const reset = !before || this.room !== room || game.turn < before.turn || game.phase === 'SETUP';
    this.room = room;
    if (reset || !before) return [];
    return arrivalCues(before, game, me, room);
  }
}

export function isActiveChoice(prompt?: Prompt): boolean {
  return !!prompt && prompt.type === 'Choose pokemon' && prompt.min === 1 && prompt.max === 1 &&
    ['You have no Active Pokémon. Choose the new one.', 'Choose Pokémon to switch with the Active Pokémon.'].includes(prompt.message);
}

export function activeCandidates(prompt: Prompt, player: Player): {target: Target; slot: Slot}[] {
  if (!isActiveChoice(prompt)) return [];
  return prompt.options.flatMap(option => {
    const target = option.value;
    // The engine's BOTTOM_PLAYER is always the viewer's side, regardless of player id.
    if (typeof target === 'number' || !('player' in target) || target.player !== 2 || target.slot !== 2) return [];
    const slot = player.bench[target.index];
    return slot?.card ? [{target, slot}] : [];
  });
}
