import type { Game, Player, Prompt } from '../types';

export type Rect = { x: number; y: number; width: number; height: number };
export type Setup = (number | null)[];
export const emptySetup = (): Setup => Array(6).fill(null);

export function openingPrompt(game: Game): Prompt | undefined {
  return game.phase === 'SETUP' ? game.prompts.find(p => p.type === 'Choose cards' &&
    p.message === 'Choose Active and Benched Pokémon.') : undefined;
}

export function availableSlots(game: Game, player: Player, handIndex: number, setup: Setup): number[] {
  const card = player.hand?.[handIndex];
  if (!card) return [];
  const opening = openingPrompt(game);
  if (opening) {
    if (!opening.options.some(o => o.value === handIndex) || setup.includes(handIndex) ||
      setup.filter(i => i !== null).length >= opening.max) return [];
    if (setup[0] === null) return [0];
    return setup.flatMap((value, slot) => slot > 0 && value === null ? [slot] : []);
  }
  if (game.phase !== 'PLAYER_TURN' || game.activePlayer !== player.id || game.waitingFor.length) return [];
  if (game.legalMoves) return game.legalMoves.plays.find(p => p.handIndex === handIndex)?.slots || [];
  // Older servers remain playable, but their structural targets are not presented
  // as legal-move highlights. The server still validates every submitted move.
  if (card.kind === 'TRAINER' && !card.playsAsPokemon) return [0];
  return [player.active, ...player.bench].flatMap((slot, i) => {
    if (card.kind === 'ENERGY') return slot.card ? [i] : [];
    if (card.stage === 'BASIC') return i > 0 && !slot.card ? [i] : [];
    return card.evolvesFrom && slot.card?.name === card.evolvesFrom ? [i] : [];
  });
}

export function hitTarget(point: { x: number; y: number }, targets: { id: number; rect: Rect }[]): number | null {
  return targets.find(({rect}) => point.x >= rect.x && point.x <= rect.x + rect.width &&
    point.y >= rect.y && point.y <= rect.y + rect.height)?.id ?? null;
}

export function smartDropTarget(point: {x: number; y: number}, start: {x: number; y: number}, board: Rect,
  targets: {id: number; rect: Rect}[]): number | null {
  if (!targets.length || point.x < board.x - 32 || point.x > board.x + board.width + 32) return null;
  const direct = hitTarget(point, targets);
  if (direct !== null) return direct;
  if (start.y - point.y < 40) return null;
  // A deliberate lift is sufficient when the rules allow exactly one destination.
  if (targets.length === 1) return targets[0].id;
  if (point.y > board.y + board.height + 72 || point.y < board.y - 48) return null;
  const ranked = targets.map(({id, rect}) => {
    const dx = Math.max(rect.x - point.x, 0, point.x - rect.x - rect.width);
    const dy = Math.max(rect.y - point.y, 0, point.y - rect.y - rect.height);
    return {id, distance: Math.hypot(dx, dy)};
  }).sort((a, b) => a.distance - b.distance);
  // Do not guess between two equally close Pokémon: keep both available to aim at.
  if (ranked[1] && ranked[1].distance - ranked[0].distance < 10) return null;
  return ranked[0].id;
}

export function playBlockedReason(game: Game, player: Player, index: number, setup: Setup): string {
  const card = player.hand?.[index];
  if (!card || availableSlots(game, player, index, setup).length) return '';
  if (openingPrompt(game)) return 'Choose a Basic Pokémon for your Active Spot, then your Bench.';
  if (game.phase !== 'PLAYER_TURN' || game.activePlayer !== player.id) return 'You can play this card on your turn.';
  if (game.waitingFor.length) return 'Complete the pending choice before playing another card.';
  if (card.evolvesFrom) {
    const matching = [player.active, ...player.bench].some(slot => slot.card?.name === card.evolvesFrom);
    return matching ? 'Evolution is not available yet. You cannot evolve on your first turn or on the turn that Pokémon entered play.' :
      `This evolves from ${card.evolvesFrom}. Put ${card.evolvesFrom} in play first.`;
  }
  if (card.kind === 'ENERGY') return 'Energy attachment is not available now. You can attach one Energy from your hand each turn.';
  if ((card.kind === 'POKEMON' || card.playsAsPokemon) && player.bench.every(slot => slot.card)) return 'Your Bench is full.';
  if (card.name === 'Switch' && !player.bench.some(slot => slot.card)) return 'Switch needs a Pokémon on your Bench.';
  return 'This card cannot be played right now. Tap it to check its requirements.';
}

export function endTurnNotice(game: Game): string | null {
  const moves = game.legalMoves;
  if (!moves) return 'Pass the turn to your opponent?';
  if (moves.attacks.length && moves.plays.length) return 'You still have an available attack and cards you can play.';
  if (moves.attacks.length) return `You can still attack: ${moves.attacks.join(' or ')}.`;
  if (moves.plays.length) return 'You still have a card you can play.';
  if (moves.retreat.length) return 'You can still retreat to a Benched Pokémon.';
  return null;
}

export function playmatLayout(height: number) {
  const footer = 32, activeTop = 14, benchBottom = 6;
  const benchHeight = Math.min(96, height * 0.24);
  const benchTop = height - benchHeight - footer - benchBottom;
  const activeHeight = Math.min(230, Math.max(30, benchTop - activeTop - footer - 18));
  return {footer, activeTop, activeHeight, benchHeight, benchTop, benchBottom};
}

export function setupResult(setup: Setup, prompt: Prompt): number[] | null {
  const selected = setup.filter((n): n is number => n !== null);
  if (setup[0] === null || selected.length < prompt.min || selected.length > prompt.max ||
    new Set(selected).size !== selected.length || selected.some(i => !prompt.options.some(o => o.value === i))) return null;
  return selected;
}

export function fanLayout(count: number, width: number, cardWidth: number) {
  const step = Math.max(34, Math.round(cardWidth * 0.68));
  const maxOffset = step * Math.max(0, count - 1);
  // Equal end padding lets even the first and last card sit fully in the centre.
  const start = (width - cardWidth) / 2;
  return {width: width + maxOffset, step, maxOffset, cards: Array.from({length: count}, (_, i) =>
    ({left: start + i * step, offset: i * step}))};
}

export function focusedFanIndex(offset: number, step: number, count: number) {
  return Math.max(0, Math.min(Math.max(0, count - 1), Math.round(offset / step)));
}
