import type { Equipment } from './catalog';

// Aliases expand whole search terms only. Keep the actual item name and
// raw level for the picker, quote and every cross-tool handoff.
const aliases = new Map([
  ['eklete', 'ekleta'], ['sov', 'sovereign'], ['bs', 'blackstar'],
  ['debo', 'deboreka'], ['disto', 'distortion'],
]);
const tier = /^(?:base|pri|duo|tri|tet|pen|hex|sep|oct|nov|dec|\+\d{1,2})$/;
export const searchText = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]/g, '');

export function equipmentSearch(query: string) {
  const tokens = query.trim().split(/[:\s,]+/).map(searchText).filter(Boolean);
  const words = tokens.filter(w => !tier.test(w)).map(w => aliases.get(w) ?? w);
  const levels = [...new Set(tokens.filter(w => tier.test(w)))];
  const requested = (item: Equipment) => levels.length === 1
    ? item.tiers.find(t => t.label.toLowerCase() === levels[0]) : undefined;
  const contains = (text: string) => words.every(w => text.includes(w));
  return {
    words, requested, contains,
    level: levels[0],
    matches: (item: Equipment, text: string) =>
      (!levels.length || !!requested(item)) && contains(text),
  };
}
