import type {Card} from '../types';

export const readableRuleText = (text: string) => text.replace(/\b([RWGLPFC]) Energy\b/g, (_, type: string) => `${({R:'Fire',W:'Water',G:'Grass',L:'Lightning',P:'Psychic',F:'Fighting',C:'Colorless'} as Record<string,string>)[type]} Energy`);

export function stageLabel(card: Card): string {
  if (card.kind !== 'POKEMON') return card.kind === 'TRAINER' ? 'Trainer' : 'Energy';
  return ({BASIC: 'Basic', STAGE_1: 'Stage 1', STAGE_2: 'Stage 2'} as Record<string, string>)[card.stage || ''] || 'Pokémon';
}

export function energyGroups(types: string[]): {type: string; count: number; label: string}[] {
  const counts = new Map<string, number>();
  types.forEach(type => counts.set(type, (counts.get(type) || 0) + 1));
  return [...counts].map(([type, count]) => ({type, count, label: type === 'COLORLESS' ? 'Any' : type.charAt(0) + type.slice(1).toLowerCase()}));
}

export function selectedAttack(card: Card, name: string, canAttack: boolean, available?: string[]) {
  const move = card.attacks.find(item => item.name === name);
  return {move, ready: !!move && canAttack && (!available || available.includes(move.name))};
}
