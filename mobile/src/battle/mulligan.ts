import type {Game, Prompt} from '../types';
export type MulliganAnswer = true | null;
export function opponentMulligan(game: Game): Prompt | undefined {
  return game.phase === 'SETUP' ? game.prompts.find(p => p.type === 'Show cards' && p.message === 'Your opponent has no Basic Pokémon in the hand. Do you want to draw a card?') : undefined;
}
// One instance per mounted match. Retries never claim the same bonus twice;
// remembering a decision is explicit and never carries into a rematch.
export class MulliganChoices {
  remembered: MulliganAnswer | undefined;
  private pending = new Set<number>();
  private accepted = new Set<number>();
  snapshot() { return {remembered:this.remembered,accepted:[...this.accepted]}; }
  handled(id: number) { return this.accepted.has(id); }
  begin(id: number) {
    if (this.pending.has(id) || this.accepted.has(id)) return false;
    this.pending.add(id); return true;
  }
  complete(id: number, success: boolean, answer: MulliganAnswer, remember: boolean) {
    this.pending.delete(id);
    if (success) this.accepted.add(id);
    // Failed automatic replies return to the visible choice; never retry in a loop.
    this.remembered = success && remember ? answer : undefined;
  }
}
