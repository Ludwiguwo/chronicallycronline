import { journals } from './rewards';
import { attack, defense } from './brackets';
import type { RegionCode } from '../../shared/types';
import { auxiliarySheetAdjustments, type Auxiliary } from './auxiliary';
import type { Character } from './character';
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

export function totals(build: Build) {
  let { ap, aap, dp } = build;
  for (const reward of journals) {
    if (!build.claimed?.includes(reward.id)) continue;
    ap += reward.ap;
    aap += reward.ap;
    dp += reward.dp;
  }
  const progress = progressSheetAdjustments(build);
  const auxiliary = auxiliarySheetAdjustments(build);
  ap += progress.ap + auxiliary.ap;
  aap += progress.ap + auxiliary.ap;
  dp += progress.dp + auxiliary.dp;
  let cost = 0, all = 0, monster = 0, dr = 0;
  const missing: number[] = [];
  for (const [i, piece] of build.pieces.entries()) {
    if (build.presets && presetReplacesSlot(build, i)) continue;
    ap += piece.ap;
    aap += piece.aap + (i === 0 ? 0 : piece.ap);
    dp += piece.dp;
    all += piece.all;
    monster += piece.monster;
    dr += piece.dr;
    if (piece.market === 'reprice') missing.push(i);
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
