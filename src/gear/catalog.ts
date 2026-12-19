import data from './data/equipment.json';

// Items retain the game's raw levels. PEN can mean 5 or 20 depending on the item.
export type CaphrasStep = {
  level: number;
  stones: number;
  total: number;
  ap: number;
  aap: number;
  dp: number;
  accuracy: number;
  evasion: number;
  reduction: number;
};

export type EquipmentTier = {
  level: number;
  label: string;
  ap: number;
  aap: number;
  aapMin?: number;
  aapMax?: number;
  dp: number;
  all: number;
  monster: number;
  monsterSeries?: boolean;
  dr: number;
  accuracy?: number;
  evasion?: number;
  reduction?: number;
  caphras?: CaphrasStep[];
  // Exact single-tier listing only. Region availability still requires a live look-up.
  market?: { id: number; sid: number };
  chance?: number; // Base chance in percent, e.g. 0.2 for PEN Blackstar.
  crons?: number;
  pity?: number;
  softCap?: number;
};

export type Equipment = {
  id: number;
  name: string;
  variant?: string;
  reform?: string;
  slots: number[];
  classes: string[];
  grade: number;
  tiers: EquipmentTier[];
  source: string;
  // DVG publishes Agent's individual stats and target costs. Only the
  // remaining fields (including chance) need an awakening family reference.
  statsSource?: string;
  series?: string;
};

export const agentPatch = 'https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962';
const itemPage = 'https://bdodb.wiki/items/';

type CatalogData = {
  // A curve is shared only after matching the complete series of imported values.
  curves: (Omit<EquipmentTier, 'caphras'> & { caphras?: number })[][];
  caphras: CaphrasStep[][];
  items: {
    id: number; name: string; variant?: string; reform?: string; slot: number; classes: string[];
    grade: number; slug: string; series?: string; curve: number; market: number[];
  }[];
};

const { items, curves, caphras }: CatalogData = data;
// Share stat tables across class variants. Only an exact listing depends on item ID.
const tables = curves.map(curve => curve.map(({ caphras: index, ...tier }) => ({
  ...tier,
  ...(index === undefined ? {} : { caphras: caphras[index] }),
})));
const paired = new Set([9, 11, 14]);
export const equipment: Equipment[] = items.map(({ slot, slug, curve, market, series, ...item }) => ({
  ...item,
  slots: paired.has(slot) ? [slot, slot + 1] : [slot],
  source: series ? 'https://bdx.gg/items/changes/' : itemPage + slug,
  ...(series ? {
    series: itemPage + series,
    statsSource: 'https://bd.dvg.cn/item_info.php?id=' + item.id,
  } : {}),
  tiers: !market.length ? tables[curve] : tables[curve].map(tier =>
    market.includes(tier.level) ? { ...tier, market: { id: item.id, sid: tier.level } } : tier),
}));

const byId = new Map(equipment.map(item => [item.id, item]));
export const gearClasses = [...new Set(equipment.flatMap(item => item.classes))].sort();

export function equipmentById(id: number) {
  return byId.get(id);
}

// Keep common base choices ahead of reformed and legacy variants.
const priority = ['Sovereign', 'Primordial Artina', 'Edana', 'Ekleta', 'Apeiron', 'Kharazad',
  'Blackstar', 'Tuvala', "Vell's Heart", "Kabua's Artifact"];
function rank(item: Equipment) {
  const index = priority.findIndex(name => item.name.startsWith(name));
  return index < 0 ? priority.length : index;
}
const bySlot = Array.from({ length: 16 }, (_, slot) =>
  equipment.filter(item => item.slots.includes(slot)).sort((a, b) => rank(a) - rank(b)));

export function equipmentFor(slot: number, className?: string) {
  return (bySlot[slot] ?? []).filter(item =>
    !className || !item.classes.length || item.classes.includes(className));
}

export function tierName(item: Equipment, tier: EquipmentTier) {
  return (item.tiers.length === 1 ? '' : tier.label + ' ') + item.name +
    (item.variant ? ' (' + item.variant + ')' : '');
}

// A reform replaces the entire item. This keeps its own IDs, stats and market status.
const reforms = /^(fiery|earthshaking|storm-devoured|dawnbound|duskborne|moonhushed|sunstarved|starlit|clouded|moonlit|arboreal|tidal|nightfallen|combatants|blessed|exalted)-/;
const families = new Map<number, Equipment[]>();
const byBase = new Map<string, Equipment[]>();
for (const { id, slug } of items) {
  const key = slug.replace(reforms, '').replace(/^revived-(lunar|river)-/, '$1-')
    .replace(/^perillas-star-other-items$/, 'perillas-star');
  const family = byBase.get(key) ?? [];
  family.push(byId.get(id)!);
  byBase.set(key, family);
  families.set(id, family);
}

export function equipmentModifiers(item: Equipment) {
  return (families.get(item.id) ?? []).filter(other => other.id !== item.id);
}
