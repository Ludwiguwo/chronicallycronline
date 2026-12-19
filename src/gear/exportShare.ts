import { REGIONS, type RegionCode } from '../../shared/types';
import { MAX_SUPPLIES } from '../grind/supplies';
import { formatSilver } from '../lib/format';
import { auxiliarySlots, auxiliaryStats, maxAuxiliaryEffect, type AuxiliarySlot, type AuxiliaryStat } from './auxiliary';
import { tierName } from './catalog';
import { resolve } from './equipment';
import { slots, totals, type Build, type Stat } from './model';
import { crystalSlots, isPresetLabel, presetReplacesSlot, presetRows } from './presets';
import { effects, extraCosts } from './workspace';

export const exportOptions = [
  ['name', 'Build name'], ['gear', 'Gear'], ['stats', 'Stats'], ['consumables', 'Consumables'],
  ['silver', 'Planned silver'], ['details', 'Gear details'], ['crystals', 'Crystals'],
] as const;
export type ExportOptions = Record<(typeof exportOptions)[number][0], boolean>;
type PresetKind = 'crystals' | 'consumables';
type SelectionRow = [id: number, level: number, caphras: number];
type GearRow = [slot: number, selection: SelectionRow | null, details: true | number[] | null];
type Silver = [region: RegionCode, total: number | null];
type Share = [
  version: 1, stats: number[] | null, gear: GearRow[] | null, silver: Silver | null,
  consumables: string[] | null, crystals: string[] | null,
];
export type Card = {
  title: string;
  stats: { label: string; value: string }[];
  sections: { title: string; rows: { label: string; detail?: string }[]; empty?: string }[];
};

const statKeys: Stat[] = ['ap', 'aap', 'dp', 'all', 'monster', 'dr'];
const statNames = ['AP', 'Awakening AP', 'DP', 'Gear score', 'All AP', 'Monster AP', 'Damage reduction'];
const detailNames = ['AP', 'AAP', 'DP', 'All AP', 'Monster AP', 'DR'];
const maxShareLength = 8_192;
const maxStat = 100_000_000;
const legacyCrystalSlot = slots.length - 1;
// Preserve slot and stat ordering for v1 links.
const auxiliaryKeys = Object.keys(auxiliarySlots) as AuxiliarySlot[];
const auxiliaryStatKeys = Object.keys(auxiliaryStats) as AuxiliaryStat[];
const buffs = [
  { key: 'sun', label: 'Sun', detail: '+1 AP and AAP' },
  { key: 'moon', label: 'Moon', detail: '+1 DP' },
] as const;
const firstBuffSlot = legacyCrystalSlot + auxiliaryKeys.length;
const gearSlotCount = firstBuffSlot + buffs.length;
const formatStat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function plannedSilver(build: Build, gearCost: number | null) {
  // Consumable presets are priced by the hour.
  const costs = extraCosts({ ...build, presets: { ...build.presets, consumables: undefined } });
  if (gearCost === null || costs.some(row => row.cost === null)) return null;
  const total = costs.reduce((sum, row) => sum + (row.cost ?? 0), gearCost);
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
}

function gearRows(build: Build, details: boolean): GearRow[] {
  const rows = build.pieces.flatMap((piece, slot): GearRow[] => {
    if (slot === legacyCrystalSlot || presetReplacesSlot(build, slot)) return [];
    const detail = statKeys.map(key => piece[key]);
    const entry = resolve(piece.equipment);
    if (entry?.item.slots.includes(slot) && piece.equipment) {
      const { id, level, caphras } = piece.equipment;
      return [[slot, [id, level, caphras], details ? true : null]];
    }
    if (!piece.name.trim() && !piece.cost && !detail.some(Boolean) && piece.market !== 'reprice') return [];
    return [[slot, null, details ? detail : null]];
  });
  for (const [index, key] of auxiliaryKeys.entries()) {
    const item = build.auxiliary?.[key];
    if (item) rows.push([legacyCrystalSlot + index, null,
      details ? auxiliaryStatKeys.map(stat => item.effects[stat] ?? 0) : null]);
  }
  for (const [index, buff] of buffs.entries()) {
    if (build.auxiliary?.[buff.key]) rows.push([firstBuffSlot + index, null, details ? true : null]);
  }
  return rows;
}

function collect(build: Build, region: RegionCode, options: ExportOptions) {
  const sheet = totals(build);
  const added = options.stats ? effects(build) : {};
  const stats = options.stats ? [
    sheet.ap, sheet.aap, sheet.dp, Math.floor((sheet.ap + sheet.aap) / 2) + sheet.dp,
    sheet.all + (added.all ?? 0), sheet.monster + (added.monster ?? 0), sheet.dr + (added.dr ?? 0),
  ] : null;
  const gear = options.gear ? gearRows(build, options.details) : null;
  const silver: Silver | null = options.silver ? [region, plannedSilver(build, sheet.cost)] : null;
  const consumables = options.consumables ? presetRows(build, 'consumables') : null;
  const crystals = options.crystals ? presetRows(build, 'crystals') : null;
  return { stats, gear, silver, consumables, crystals };
}

function itemSelection([id, level, caphras]: SelectionRow) {
  return resolve({ id, level, caphras });
}

function gearDetail(values: number[]) {
  return values.flatMap((value, i) => value ? [signed(value) + ' ' + detailNames[i]] : []);
}

function signed(value: number) {
  return (value > 0 ? '+' : '') + formatStat.format(value);
}

function cardFromShare(
  [, stats, gear, silver, consumables, crystals]: Share,
  title = 'Gear build',
  localBuild?: Build,
): Card {
  const sections: Card['sections'] = [];
  if (gear) sections.push({
    title: 'Gear',
    empty: 'No gear equipped',
    rows: gear.map(([slot, selection, details]) => {
      if (slot >= firstBuffSlot) {
        const buff = buffs[slot - firstBuffSlot];
        return { label: buff.label, detail: details ? buff.detail : undefined };
      }
      if (slot >= legacyCrystalSlot) {
        const key = auxiliaryKeys[slot - legacyCrystalSlot];
        const localName = localBuild?.auxiliary?.[key]?.name.trim();
        const extra = Array.isArray(details) ? details.flatMap((value, i) =>
          value ? [signed(value) + ' ' + auxiliaryStats[auxiliaryStatKeys[i]]] : []) : [];
        return { label: localName || 'Manual entry', detail: [auxiliarySlots[key], ...extra].join(' · ') };
      }
      const entry = selection && itemSelection(selection);
      const slotName = slots[slot].label;
      const name = entry ? tierName(entry.item, entry.tier) : localBuild?.pieces[slot].name.trim() || 'Manual entry';
      const detail = [slotName];
      if (entry && details === true) {
        if (entry.step) detail.push('Caphras ' + entry.step.level);
        detail.push(...gearDetail(statKeys.map(key => {
          const base = entry.tier[key];
          return key === 'ap' || key === 'aap' || key === 'dp' ? base + (entry.step?.[key] ?? 0) : base;
        })));
      } else if (Array.isArray(details)) {
        detail.push(...gearDetail(details));
      }
      return { label: name, detail: detail.join(' · ') };
    }),
  });
  if (consumables) sections.push({
    title: 'Consumables', empty: 'No active consumables', rows: consumables.map(label => ({ label })),
  });
  if (crystals) sections.push({
    title: 'Crystals', empty: 'No active crystals', rows: crystals.map(label => ({ label })),
  });
  if (silver) sections.push({
    title: 'Planned silver',
    rows: [{
      label: silver[1] === null ? 'Prices needed' : formatSilver(silver[1]) + ' silver',
      detail: (REGIONS.find(region => region.code === silver[0])?.label ?? silver[0]) + ' · One-time costs',
    }],
  });
  return { title, stats: stats?.map((value, i) => ({ label: statNames[i], value: formatStat.format(value) })) ?? [], sections };
}

export function previewCard(build: Build, region: RegionCode, options: ExportOptions) {
  const { stats, gear, silver, consumables, crystals } = collect(build, region, options);
  const localCrystals = crystals?.map(row => row.label) ?? null;
  const legacyPreset = build.pieces[legacyCrystalSlot]?.name.trim();
  if (legacyPreset && localCrystals && !localCrystals.length) localCrystals.push(legacyPreset);
  return cardFromShare([1, stats, gear, silver, consumables?.map(row => row.label) ?? null, localCrystals],
    (options.name && build.name.trim()) || 'Gear build', build);
}

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

function tuple(value: unknown, length: number): value is unknown[] {
  return Array.isArray(value) && value.length === length;
}

function validGear(value: unknown): value is GearRow[] {
  if (!Array.isArray(value) || value.length > gearSlotCount) return false;
  let previousSlot = -1;
  for (const row of value) {
    if (!tuple(row, 3)) return false;
    const [slot, selection, details] = row;
    if (!integer(slot, previousSlot + 1, gearSlotCount - 1)) return false;
    previousSlot = slot;
    if (slot >= firstBuffSlot) {
      if (selection !== null || (details !== null && details !== true)) return false;
    } else if (slot >= legacyCrystalSlot) {
      if (selection !== null || (details !== null && (!tuple(details, auxiliaryStatKeys.length) ||
        !details.every(stat => bounded(stat, maxAuxiliaryEffect))))) return false;
    } else if (selection === null) {
      if (details !== null && (!tuple(details, statKeys.length) ||
        !details.every((stat, i) => slots[slot].fields.includes(statKeys[i]) ? integer(stat, -999, 999) : stat === 0))) return false;
    } else {
      if (!tuple(selection, 3) || !integer(selection[0], 1, 999_999_999) ||
          !integer(selection[1], 0, 99) || !integer(selection[2], 0, 99) ||
          (details !== null && details !== true)) return false;
      const entry = itemSelection([selection[0], selection[1], selection[2]]);
      if (!entry?.item.slots.includes(slot)) return false;
    }
  }
  return true;
}

function bounded(value: unknown, maximum: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= maximum;
}

function validPresetList(value: unknown, kind: PresetKind): value is string[] {
  const capacity = kind === 'crystals'
    ? Object.values(crystalSlots).reduce((sum, slots) => sum + slots, 0) : MAX_SUPPLIES;
  return Array.isArray(value) && value.length <= capacity && value.every(label =>
    typeof label === 'string' && label.length <= 140 && isPresetLabel(kind, label));
}

function validShare(value: unknown): value is Share {
  if (!tuple(value, 6)) return false;
  const [version, stats, gear, silver, consumables, crystals] = value;
  return version === 1 && [stats, gear, silver, consumables, crystals].some(section => section !== null) &&
    (stats === null || (tuple(stats, statNames.length) &&
      stats.every((stat, i) => i <= 3 ? integer(stat, -maxStat, maxStat) : bounded(stat, maxStat)) &&
      typeof stats[0] === 'number' && typeof stats[1] === 'number' && typeof stats[2] === 'number' &&
      stats[3] === Math.floor((stats[0] + stats[1]) / 2) + stats[2])) &&
    (gear === null || validGear(gear)) &&
    (silver === null || (tuple(silver, 2) && REGIONS.some(region => region.code === silver[0]) &&
      (silver[1] === null || integer(silver[1], 0, Number.MAX_SAFE_INTEGER)))) &&
    (consumables === null || validPresetList(consumables, 'consumables')) &&
    (crystals === null || validPresetList(crystals, 'crystals'));
}

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function encodeShare(build: Build, region: RegionCode, options: ExportOptions) {
  const { stats, gear, silver, consumables, crystals } = collect(build, region, options);
  const labels = (rows: typeof consumables, kind: PresetKind) =>
    rows?.filter(row => !row.custom && isPresetLabel(kind, row.label)).map(row => row.label) ?? null;
  const data: Share = [1, stats, gear, silver, labels(consumables, 'consumables'), labels(crystals, 'crystals')];
  if (!validShare(data)) return null;
  const encoded = base64Url(new TextEncoder().encode(JSON.stringify(data)));
  return encoded.length <= maxShareLength ? encoded : null;
}

export function readShare(encoded: string) {
  if (!encoded || encoded.length > maxShareLength || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    if (encoded !== base64Url(bytes)) return null;
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const data: unknown = JSON.parse(json);
    return validShare(data) && json === JSON.stringify(data) ? cardFromShare(data) : null;
  } catch {
    return null;
  }
}
