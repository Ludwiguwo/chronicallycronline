import data from './identity.json';
import type { Piece, Selection } from './model';

type Identity = [string, number, number, string[], number[], string];
type Curve = [number, ...number[][]];
const { items, rows, steps, labels } = data as unknown as {
  items: Record<number, Identity>; rows: Curve[]; steps: number[][][]; labels: string[];
};
const labelSets = labels.map(pattern => pattern.split(','));
const classes = new Set(Object.values(items).flatMap(row => row[3]));

export function validClass(name: unknown) {
  return typeof name === 'string' && classes.has(name);
}

export function identified(id: number) {
  if (!Number.isSafeInteger(id) || !items[id]) return;
  const [name, slot, curve, classes, market, variant] = items[id];
  const labels = labelSets[rows[curve][0]];
  return { id, name, slot, curve, classes, market, variant, labels };
}

export function validSelection(selection: Selection, piece: Piece, slot: number, className: string) {
  const { id, level, caphras } = selection;
  const item = identified(id);
  if (!item || !Number.isSafeInteger(level) || !Number.isSafeInteger(caphras) || caphras < 0 ||
      !item.labels[level] || item.slot !== ([10, 12, 15].includes(slot) ? slot - 1 : slot) ||
      (item.classes.length && !item.classes.includes(className))) return false;
  const title = (item.labels.length === 1 ? '' : item.labels[level] + ' ') + item.name +
    (item.variant ? ' (' + item.variant + ')' : '');
  const [ap, aap, dp, all, monster, dr, table] = rows[item.curve][level + 1] as number[];
  const step = caphras ? steps[table]?.[caphras - 1] : [0, 0, 0];
  return !!step && piece.name === title && piece.ap === ap + step[0] && piece.aap === aap + step[1] &&
    piece.dp === dp + step[2] && piece.all === all && piece.monster === monster && piece.dr === dr;
}

// Protect recognizable manually typed names too. Ambiguous choices need
// explicit selection in the picker before they can accept a quote.
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9+]/g, '');
let names: Map<string, number[]> | undefined;
export function typedIdentity(slot: number, name: string) {
  if (!names) {
    names = new Map<string, number[]>();
    for (const [id, [title, , , , , variant]] of Object.entries(items)) {
      const key = normalize(title + variant);
      names.set(key, [...names.get(key) ?? [], Number(id)]);
    }
  }
  const clean = normalize(name);
  const marker = '(?:base|pri|duo|tri|tet|pen|hex|sep|oct|nov|dec|\\+\\d+)';
  const base = names.get(clean) ?? names.get(clean.replace(new RegExp('^' + marker), ''))
    ?? names.get(clean.replace(new RegExp(marker + '$'), ''));
  if (!base) return undefined;
  if (base.length !== 1) return null;
  const item = identified(base[0])!;
  if (item.slot !== ([10, 12, 15].includes(slot) ? slot - 1 : slot)) return null;
  const key = normalize(item.name + item.variant);
  const level = item.labels.findIndex((label, i) => (clean === key && item.labels.length === 1) ||
    [normalize(label), '+' + i].some(tag => clean === tag + key || clean === key + tag));
  return item.market.includes(level) ? { id: item.id, sid: level, item: item.name, slot } : null;
}
