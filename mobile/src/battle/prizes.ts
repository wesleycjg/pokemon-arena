import type {Prompt} from '../types';

// Prize identities stay hidden. Only the server's current selectable indices
// are used; remaining prizes may have been renumbered after an earlier pick.
export function prizeChoices(prompt: Prompt): {value: number; label: string}[] {
  if (prompt.type !== 'Choose prize') return [];
  return prompt.options.flatMap((option, index) => typeof option.value === 'number' && Number.isInteger(option.value) && option.value >= 0
    ? [{value: option.value, label: `Face-down prize ${index + 1} of ${prompt.options.length}`}] : []);
}

export function prizeSelection(prompt: Prompt, selected: number[]): number[] | null {
  const values = prizeChoices(prompt).map(option => option.value);
  return selected.length >= prompt.min && selected.length <= prompt.max && new Set(selected).size === selected.length &&
    selected.every(value => values.includes(value)) ? [...selected] : null;
}
