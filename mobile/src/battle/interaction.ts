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
  if (card.kind === 'TRAINER') return [0];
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

export function setupResult(setup: Setup, prompt: Prompt): number[] | null {
  const selected = setup.filter((n): n is number => n !== null);
  if (setup[0] === null || selected.length < prompt.min || selected.length > prompt.max ||
    new Set(selected).size !== selected.length || selected.some(i => !prompt.options.some(o => o.value === i))) return null;
  return selected;
}

export function fanLayout(count: number, width: number, cardWidth: number) {
  const step = count < 2 ? 0 : Math.min(cardWidth * 0.68, Math.max(34, (width - cardWidth - 28) / (count - 1)));
  const contentWidth = Math.max(width, step * Math.max(0, count - 1) + cardWidth + 28);
  const start = (contentWidth - (step * Math.max(0, count - 1) + cardWidth)) / 2;
  return { width: contentWidth, cards: Array.from({length: count}, (_, i) => {
    const relative = count < 2 ? 0 : (i - (count - 1) / 2) / Math.max(1, (count - 1) / 2);
    return { left: start + i * step, top: 8 + Math.abs(relative) * 13, rotation: relative * Math.min(8, count * 1.2) };
  }) };
}
