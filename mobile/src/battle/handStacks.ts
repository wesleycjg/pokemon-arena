import type {Card} from '../types';

export type HandCard = {card: Card; index: number; playable: boolean; draggable: boolean};
export type HandStack = HandCard & {key: string; indices: number[]; count: number; total: number};

// Only the presentation is grouped. Every action keeps a real, current hand index.
export function handStacks(cards: HandCard[], hidden: (number | null | undefined)[] = []): HandStack[] {
  const groups = new Map<string, HandCard[]>();
  for (const item of cards) {
    const members = groups.get(item.card.fullName) || [];
    members.push(item); groups.set(item.card.fullName, members);
  }
  return [...groups.entries()].map(([key, members]) => {
    const visible = members.filter(item => !hidden.includes(item.index));
    const front = visible.find(item => item.playable) || visible.find(item => item.draggable) || visible[0] || members[0];
    return {...front, key, indices: members.map(item => item.index), count: visible.length, total: members.length};
  });
}
