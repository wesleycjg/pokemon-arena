import type {Game, Player, Prompt, Room} from '../types';
import type {Setup} from './interaction';

export function isNewMatch(previous: Room | null, next: Room): boolean {
  if (!next.game) return false;
  return !previous?.game || previous.code !== next.code || next.game.turn < previous.game.turn ||
    (next.game.phase === 'SETUP' && previous.game.phase !== 'SETUP');
}

export const openingHandStamp = (player: Player) => (player.hand || []).map(card => card.fullName).join('|');
export type OpeningDraft = {promptId: number; handStamp: string; slots: Setup};

export function validOpeningDraft(draft: OpeningDraft, game: Game, player: Player, prompt?: Prompt): boolean {
  if (game.phase !== 'SETUP' || draft.promptId < 0 || draft.handStamp !== openingHandStamp(player)) return false;
  if (prompt) return draft.promptId === prompt.id && draft.slots.every(index => index === null || prompt.options.some(option => option.value === index));
  return !player.active.card && game.prompts.length === 0;
}

export function ownMulligan(game: Game): Prompt | undefined {
  return game.phase === 'SETUP' ? game.prompts.find(prompt => prompt.type === 'Alert' && prompt.message === 'You have no Basic Pokémon in the hand.') : undefined;
}
