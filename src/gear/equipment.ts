import { equipmentById, equipmentFor, equipmentModifiers, tierName, type Equipment, type EquipmentTier } from './catalog';
import type { Build, Piece, Selection } from './model';
import type { RegionCode } from '../../shared/types';
import { solareOptions } from './solare';

export function resolve(selection?: Selection) {
  if (!selection) return;
  const item = equipmentById(selection.id);
  const tier = item?.tiers.find(t => t.level === selection.level);
  const step = tier?.caphras?.find(c => c.level === selection.caphras);
  if (!item || !tier || (selection.caphras && !step)) return;
  return { item, tier, step };
}

// A different item, reform, level or Caphras step starts unpriced. The
// named variant already includes its reform bonus in the catalog.
export function equip(item: Equipment, tier: EquipmentTier, caphras = 0): Piece {
  const equipment = { id: item.id, level: tier.level, caphras };
  const entry = resolve(equipment);
  if (!entry) throw new Error('Unsupported equipment level');
  tier = entry.tier;
  const { step } = entry;
  return { equipment, name: tierName(item, tier), market: 'reprice', cost: 0,
    ap: tier.ap + (step?.ap ?? 0), aap: tier.aap + (step?.aap ?? 0), dp: tier.dp + (step?.dp ?? 0),
    all: tier.all, monster: tier.monster, dr: tier.dr };
}

export function changeClass(draft: Build, className: string) {
  const removed: string[] = [];
  const pieces = draft.pieces.map((p, slot) => {
    const classes = resolve(p.equipment)?.item.classes;
    const compatible = p.solare ? slot >= 3 || solareOptions(slot, className).includes(p.solare.name) :
      !classes?.length || classes.includes(className);
    if (compatible) return p;
    removed.push(p.name);
    return { name: '', cost: 0, ap: 0, aap: 0, dp: 0, all: 0, monster: 0, dr: 0 };
  });
  return { removed, pieces };
}

export function sameItem(a?: Selection, b?: Selection) {
  return !!a && !!b && a.id === b.id && a.level === b.level && a.caphras === b.caphras;
}

export function handoff(region: RegionCode, item: Equipment, level: number) {
  return new URLSearchParams({ equipment: String(item.id), level: String(level), region }).toString();
}

export const stone = { id: 721003, name: 'Caphras Stone' };
export const heart = { id: 9771, name: 'Inverted Heart of Garmoth' };
const reforms: Record<string, typeof stone> = {
  Fiery: heart,
  Dawnbound: { id: 820974, name: 'Cup of Destined Dawn' },
  Sunstarved: { id: 820975, name: 'Cup of Callous Sun' },
  Duskborne: { id: 820976, name: 'Cup of Burgeoning Dusk' },
  Moonhushed: { id: 820977, name: 'Cup of Reticent Moonbeams' },
  Moonlit: { id: 8141, name: 'Cup of Arid Moonlight' },
  Clouded: { id: 8148, name: 'Cup of a Lonely Cloud' },
  Starlit: { id: 8149, name: 'Cup of Dwindling Starlight' },
  Tidal: { id: 8181, name: 'Cup of Lone Tide' },
  Nightfallen: { id: 8182, name: 'Cup of Tragic Nightfall' },
  Arboreal: { id: 8417, name: "Cup of Earth's Sorrows" },
};

export function material(item: Equipment) {
  return reforms[item.name.split(' ')[0]];
}

export function modifications(item: Equipment, tier: EquipmentTier, slot: number, className: string) {
  return equipmentModifiers(item).filter(other => other.slots.includes(slot) &&
    (!other.classes.length || other.classes.includes(className)) && other.tiers.some(t => t.level === tier.level));
}

export function ingredients(before: Piece, after: Piece) {
  const from = resolve(before.equipment);
  const to = resolve(after.equipment);
  if (!from || !to || from.tier.level !== to.tier.level || before.market === 'reprice') return;
  if (from.item.id === to.item.id) {
    const count = (to.step?.total ?? 0) - (from.step?.total ?? 0);
    if (count > 0) return { ...stone, count };
  }
  if (from.item.reform || from.step?.level !== to.step?.level) return;
  const upgrade = material(to.item);
  if (upgrade && equipmentModifiers(from.item).includes(to.item)) return { ...upgrade, count: 1 };
}

export const sources = {
  edana: 'https://www.blackdesertfoundry.com/edanas-defense-gear-guide/',
  ekleta: 'https://www.blackdesertfoundry.com/ekleta-apeiron-accessories-guide/',
  sovereign: 'https://www.blackdesertfoundry.com/sovereign-weapons-guide/',
  kharazad: 'https://www.blackdesertfoundry.com/kharazad-accessories-guide/',
};

export function requirement(item: Equipment) {
  if (item.name.includes('Edana -')) return { url: sources.edana, text: 'TET or PEN Slumbering Origin exchange. A Piece of Secret required. One craft per week.' };
  if (item.name.includes('Ekleta')) return { url: sources.ekleta, text: 'Exchange matching NOV Kharazad for Base or DEC for TET. Requires Clorince\'s Experiment.' };
  if (item.name.includes('Apeiron')) return { url: sources.ekleta, text: 'Tradeable base family. Check stock for this exact tier.' };
  if (item.name.includes('Sovereign')) return { url: sources.sovereign, text: 'Requires matching PEN Blackstar and additional materials. Recipe varies by hand.' };
  if (item.name.includes('Kharazad')) return { url: sources.kharazad, text: 'Craft or exchange Deboreka. Check unclaimed Hyperboost rewards first.' };
}

// Clorince preserves the exact reform and exchanges the accessory itself.
// Upgraded Ekleta pieces cannot be exchanged back.
export function exchangeFor(before: Piece, slot: number, className: string) {
  const entry = resolve(before.equipment);
  if (!entry || ![9, 10].includes(entry.tier.level) || !entry.item.name.includes('Kharazad ') ||
      before.market === 'reprice') return;
  const name = entry.item.name.replace('Kharazad ', 'Ekleta ');
  const item = equipmentFor(slot, className).find(item => item.name === name);
  if (!item) return;
  const next = equip(item, item.tiers[entry.tier.level === 9 ? 0 : 4]);
  return { ...next, cost: before.cost, market: undefined };
}
