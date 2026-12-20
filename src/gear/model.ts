import { equipmentById } from './catalog';
import { journals } from './rewards';
import { attack, defense } from './brackets';
import type { RegionCode } from '../../shared/types';
import { auxiliarySheetAdjustments, type Auxiliary } from './auxiliary';
import { defaultCharacterLevel, type Character } from './character';
import type { LifeGear } from './lifeGear';
import { presetReplacesSlot, type Presets } from './presets';
import { progressSheetAdjustments, type Progress } from './progress';
import { solarePiece, type Solare } from './solare';

export const levels = ['Base', 'PRI', 'DUO', 'TRI', 'TET', 'PEN', 'HEX', 'SEP', 'OCT', 'NOV', 'DEC'];
export const groups = ['Weapons', 'Armor', 'Accessories', 'Extras'] as const;
type Group = typeof groups[number];
export type Stat = 'ap' | 'aap' | 'dp' | 'all' | 'monster' | 'dr';
type MarketPrice = { region: RegionCode; id: number; sid: number; listing: string };
export type Selection = { id: number; level: number; caphras: number };
export type Piece = Record<Stat, number> & {
  name: string; cost: number; equipment?: Selection; solare?: Solare;
  // Absent for manually entered amounts, owned items and pre-quote backups.
  market?: MarketPrice | 'reprice';
};
export type Slot = {
  label: string;
  group: Group;
  fields: Stat[];
  item?: string;
  stats?: (level: number) => Partial<Piece>;
};

const weaponAP = [137, 138, 139, 140, 142, 144, 146, 148, 150, 152, 154];
function armor(label: string, item: string, base: number): Slot {
  return { label, group: 'Armor', fields: ['dp'], item, stats: i => ({ dp: base + i * 3 }) };
}
function accessory(label: string, type: string, bonus: (i: number) => number): Slot {
  return {
    label, group: 'Accessories', fields: ['ap', 'dp'], item: 'Kharazad ' + type,
    stats: i => ({ ap: bonus(i) }),
  };
}
const ring = (i: number) => 16 + i;
const earring = (i: number) => [14, 15, 15, 16, 16, 17, 18, 19, 20, 21, 22][i];

// Persisted builds use this slot order.
export const slots: Slot[] = [
  { label: 'Main hand', group: 'Weapons', fields: ['ap'], item: 'Sovereign Longsword', stats: i => ({ ap: weaponAP[i] }) },
  { label: 'Awakening', group: 'Weapons', fields: ['aap'], item: 'Sovereign Greatsword', stats: i => ({ aap: weaponAP[i] }) },
  { label: 'Off-hand', group: 'Weapons', fields: ['ap', 'dp'], item: 'Sovereign Shield', stats: i => ({ ap: 48 + i, dp: 25 + Math.max(0, i - 6) }) },
  armor('Helmet', "Labreska's Helmet", 90),
  armor('Chest', "Fallen God's Armor", 99),
  armor('Gloves', "Dahn's Gloves", 72),
  armor('Shoes', "Ator's Shoes", 89),
  accessory('Necklace', 'Necklace', i => 24 + i * 2),
  accessory('Belt', 'Belt', ring),
  accessory('Ring 1', 'Ring', ring),
  accessory('Ring 2', 'Ring', ring),
  accessory('Earring 1', 'Earring', earring),
  accessory('Earring 2', 'Earring', earring),
  { label: 'Alchemy stone', group: 'Extras', fields: ['ap', 'dp', 'all', 'monster', 'dr'] },
  { label: 'Artifact 1', group: 'Extras', fields: ['all', 'monster', 'dr'] },
  { label: 'Artifact 2', group: 'Extras', fields: ['all', 'monster', 'dr'] },
  { label: 'Lightstone set', group: 'Extras', fields: ['all', 'monster', 'dr'] },
  { label: 'Crystal preset', group: 'Extras', fields: ['ap', 'dp', 'all', 'monster', 'dr'] },
];

export const empty: Piece = { name: '', cost: 0, ap: 0, aap: 0, dp: 0, all: 0, monster: 0, dr: 0 };
export function preset(slot: Slot, level: number): Piece {
  return { ...empty, name: levels[level] + ' ' + slot.item, ...slot.stats?.(level) };
}

export function editPiece(piece: Piece, changes: Partial<Piece> | null): Piece {
  if (!changes) return { ...empty };
  if (changes.solare) return solarePiece(changes.solare);
  if (piece.solare) {
    const switching = changes.equipment || (changes.name !== undefined && changes.name !== piece.name) ||
      Object.hasOwn(changes, 'solare');
    return switching ? { ...empty, ...changes } : piece;
  }
  const next = { ...piece, ...changes };
  if (piece.equipment && (changes.name !== undefined || changes.equipment)) {
    next.cost = 0;
    next.market = 'reprice';
    if (!changes.equipment) delete next.equipment;
  } else if (changes.name !== undefined) {
    // Presets supply a default zero. Keep a player's own budget, but a
    // Market quote applies only to the named piece that was confirmed.
    next.cost = piece.cost;
    if (piece.market && next.name !== piece.name) {
      next.cost = 0;
      next.market = 'reprice';
    }
  } else if (changes.cost !== undefined && !changes.market) {
    delete next.market;
  }
  return next;
}

export type Limits = {
  includeEmpty: boolean; available: string[]; locks: number[]; stock: boolean;
};

export type Build = {
  limits?: Limits;
  className?: string; claimed?: string[];
  name: string; ap: number; aap: number; dp: number; pieces: Piece[]; revision?: number;
  character?: Character;
  presets?: Presets;
  progress?: Progress;
  auxiliary?: Auxiliary;
  lifeGear?: LifeGear;
};
export type Plans = {
  options?: { slot: number; piece: Piece; className: string; estimate?: true }[];
  draft: Build; builds: Build[]; compare: string; budget: number;
};
export function blank(): Build {
  return { name: '', ap: 0, aap: 0, dp: 0, pieces: slots.map(() => ({ ...empty })) };
}
export const initial: Plans = { draft: blank(), builds: [], compare: '', budget: 0 };
export const limit = 30;
export const maxCost = 50_000_000_000_000;

// Never round or clamp a partial edit into an owned item or a firm budget.
export function priceEdit(raw: string): Pick<Piece, 'cost' | 'market'> {
  const cost = Number(raw);
  return /^\d+$/.test(raw) && cost <= maxCost ? { cost } : { cost: 0, market: 'reprice' };
}

// Changing or replacing a draft invalidates outstanding price links, even
// when the new draft happens to have the same item in the requested slot.
export function revise(draft: Build, changes: Partial<Build>): Build {
  return { ...draft, ...changes, revision: (draft.revision ?? 0) + 1 };
}

export type SheetStats = { ap: number; aap: number; dp: number };
export type SheetComponent = { label: string } & SheetStats;

// Explicit verified weapon AP ranges [min, max] keyed by catalog id:level (caphras 0).
const explicitWeaponRanges: Partial<Record<string, readonly [number, number]>> = {
  '930701:8': [149, 156],
  '10010:8': [43, 47],
  '10010:20': [122, 126],
  '715001:20': [131, 137],
  '747601:6': [143, 154],
  '14702:20': [122, 131],
  '731101:20': [131, 142],
  '930401:8': [55, 57],
};

const fierySovereignAP = weaponAP.map(value => value + 3);
const sovereignOffAP = Array.from({ length: 11 }, (_, i) => 48 + i);
const kzarkaMainAP = [20, 24, 27, 30, 32, 34, 37, 40, 45, 50, 55, 60, 65, 70, 75, 80, 88, 96, 108, 116, 124];
const tuvalaMainAP = [...kzarkaMainAP, 126, 128, 130, 132, 134];
const blackstarMainAP = [25, 28, 31, 33, 35, 38, 41, 46, 51, 56, 61, 66, 71, 76, 81, 89, 97, 109, 117, 125, 134];
const dandelionAwkAP = [23, 27, 30, 33, 35, 37, 40, 43, 48, 53, 58, 63, 68, 73, 78, 83, 91, 99, 111, 119, 127];
const tuvalaAwkAP = [...dandelionAwkAP, 129, 131, 133, 135, 137];
const blackstarAwkAP = [28, 31, 34, 36, 38, 41, 44, 49, 54, 59, 64, 69, 74, 79, 84, 92, 100, 112, 120, 128, 137];
const kutumOffAP = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 28, 30, 32];
const tuvalaOffAP = [...kutumOffAP, 32, 32, 33, 33, 34];
const nouverOffAP = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 21, 23, 25, 27, 30, 33, 39, 42, 45];
const blackstarOffAP = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 28, 30, 32, 34];

type WeaponRangeSeries = {
  slot: 0 | 1 | 2;
  match: RegExp;
  series: readonly number[];
  minOffset: number;
  maxOffset: number;
};

// Verified weapon family series from verified-ranges.json; excludes distinct items such as Shai Sol.
const verifiedWeaponSeries: readonly WeaponRangeSeries[] = [
  { slot: 0, match: /^Sovereign /, series: weaponAP, minOffset: -4, maxOffset: 3 },
  { slot: 0, match: /^Fiery Sovereign /, series: fierySovereignAP, minOffset: -4, maxOffset: 3 },
  { slot: 1, match: /^(?:Storm Devoured )?Sovereign /, series: weaponAP, minOffset: -6, maxOffset: 5 },
  { slot: 1, match: /^Fiery Sovereign /, series: fierySovereignAP, minOffset: -6, maxOffset: 5 },
  { slot: 2, match: /^(?:(?:Fiery|Earthshaking) )?Sovereign /, series: sovereignOffAP, minOffset: -1, maxOffset: 1 },
  { slot: 0, match: /^Blackstar /, series: blackstarMainAP, minOffset: -3, maxOffset: 3 },
  { slot: 1, match: /^(?:(?:Fiery|Storm Devoured) )?Blackstar /, series: blackstarAwkAP, minOffset: -6, maxOffset: 5 },
  { slot: 2, match: /^(?:(?:Fiery|Earthshaking) )?Blackstar /, series: blackstarOffAP, minOffset: -1, maxOffset: 1 },
  { slot: 0, match: /^Kzarka /, series: kzarkaMainAP, minOffset: -2, maxOffset: 2 },
  { slot: 1, match: /^(?:(?:Fiery|Storm Devoured) )?Dandelion /, series: dandelionAwkAP, minOffset: -5, maxOffset: 4 },
  { slot: 2, match: /^(?:(?:Fiery|Earthshaking) )?Kutum /, series: kutumOffAP, minOffset: -1, maxOffset: 1 },
  { slot: 2, match: /^(?:(?:Fiery|Earthshaking) )?Nouver /, series: nouverOffAP, minOffset: -1, maxOffset: 1 },
  { slot: 0, match: /^(?:Combatant's )?Tuvala /, series: tuvalaMainAP, minOffset: -2, maxOffset: 2 },
  { slot: 1, match: /^(?:Combatant's )?Tuvala /, series: tuvalaAwkAP, minOffset: -5, maxOffset: 4 },
  { slot: 2, match: /^(?:Combatant's )?Tuvala /, series: tuvalaOffAP, minOffset: -1, maxOffset: 1 },
];

export function weaponApRange(piece: Piece): readonly [number, number] | undefined {
  const selection = piece.equipment;
  if (!selection || selection.caphras !== 0) return undefined;
  const item = equipmentById(selection.id);
  const tier = item?.tiers.find(entry => entry.level === selection.level);
  if (tier?.aapMin !== undefined && tier.aapMax !== undefined) return [tier.aapMin, tier.aapMax];
  const key = `${selection.id}:${selection.level}`;
  if (Object.hasOwn(explicitWeaponRanges, key)) return explicitWeaponRanges[key];
  if (!item) return undefined;
  for (const spec of verifiedWeaponSeries) {
    if (!item.slots.includes(spec.slot) || !spec.match.test(item.name)) continue;
    if (item.tiers.length !== spec.series.length) continue;
    if (!item.tiers.every((tier, index) => tier.level === index && (spec.slot === 1 ? tier.aap : tier.ap) === spec.series[index])) continue;
    const raw = spec.series[selection.level];
    if (raw !== undefined) return [raw + spec.minOffset, raw + spec.maxOffset];
  }
  return undefined;
}

export function pieceSheetStats(slot: number, piece: Piece): SheetStats {
  const range = weaponApRange(piece);
  const floored = range ? Math.floor((range[0] + range[1]) / 2) : undefined;
  const ceiled = range ? Math.ceil((range[0] + range[1]) / 2) : undefined;
  const ap = (slot === 0 || slot === 2) && floored !== undefined && piece.ap === ceiled ? floored : piece.ap;
  const aapBase = slot === 1 && floored !== undefined && piece.aap === ceiled ? floored : piece.aap;
  const aap = aapBase + (slot === 0 ? 0 : ap);
  return { ap, aap, dp: piece.dp };
}

function characterSheetRows(build: Build): SheetComponent[] {
  if (build.ap || build.aap || build.dp) return [];
  const level = build.character?.level ?? defaultCharacterLevel;
  const rows: SheetComponent[] = [{ label: 'Character base', ap: 1, aap: 1, dp: 1 }];
  if (level >= 56) {
    const ap = level >= 60 ? 1 : 0;
    rows.push({ label: `Character level (Lv. ${level})`, ap, aap: ap, dp: 1 });
  }
  return rows;
}

function activePieces(build: Build) {
  return build.pieces.flatMap((piece, index) =>
    build.presets && presetReplacesSlot(build, index) ? [] : [{ index, piece }],
  );
}

export function sheetBreakdown(build: Build): SheetComponent[] {
  const rows: SheetComponent[] = [];
  if (build.ap || build.aap || build.dp) {
    rows.push({ label: 'Base stats', ap: build.ap, aap: build.aap, dp: build.dp });
  } else {
    rows.push(...characterSheetRows(build));
  }
  const progress = progressSheetAdjustments(build);
  let journalAp = progress.ap;
  let journalDp = progress.dp;
  for (const reward of journals) {
    if (!build.claimed?.includes(reward.id)) continue;
    journalAp += reward.ap;
    journalDp += reward.dp;
  }
  if (journalAp || journalDp) {
    rows.push({ label: 'Journals', ap: journalAp, aap: journalAp, dp: journalDp });
  }
  const auxiliary = auxiliarySheetAdjustments(build);
  if (auxiliary.ap) rows.push({ label: 'Sun', ap: auxiliary.ap, aap: auxiliary.ap, dp: 0 });
  if (auxiliary.dp) rows.push({ label: 'Moon', ap: 0, aap: 0, dp: auxiliary.dp });
  for (const { index, piece } of activePieces(build)) {
    const { ap, aap, dp } = pieceSheetStats(index, piece);
    if (ap || aap || dp) {
      rows.push({ label: slots[index]?.label ?? 'Slot ' + (index + 1), ap, aap, dp });
    }
  }
  return rows;
}

export function totals(build: Build) {
  let ap = 0, aap = 0, dp = 0;
  for (const row of sheetBreakdown(build)) {
    ap += row.ap;
    aap += row.aap;
    dp += row.dp;
  }
  let cost = 0, all = 0, monster = 0, dr = 0;
  const missing: number[] = [];
  for (const { index, piece } of activePieces(build)) {
    all += piece.all;
    monster += piece.monster;
    dr += piece.dr;
    if (piece.market === 'reprice') missing.push(index);
    else cost += piece.cost;
  }
  return { ap, aap, dp, main: attack(ap), awakening: attack(aap), defense: defense(dp),
    cost: missing.length ? null : cost, missing, all, monster, dr };
}

export function saveBuild(plans: Plans): Plans {
  const name = plans.draft.name.trim();
  if (!name || plans.builds.length >= limit ||
      plans.builds.some(b => b.name.toLowerCase() === name.toLowerCase())) return plans;
  const snapshot = structuredClone({ ...plans.draft, name });
  return { ...plans, builds: [snapshot, ...plans.builds], compare: plans.compare || name };
}

export function budgetGap(cost: number | null, budget: number, silverPerHour: number | null) {
  if (cost === null) return null;
  const shortfall = Math.max(0, cost - budget);
  return { shortfall, hours: silverPerHour && silverPerHour > 0 ? shortfall / silverPerHour : null };
}
