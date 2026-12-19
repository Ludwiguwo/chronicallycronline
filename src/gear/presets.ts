import { REGIONS, type RegionCode } from '../../shared/types';
import { itemFor } from '../grind/catalog';
import { MAX_SUPPLIES, MAX_UNIT, MAX_USES } from '../grind/supplies';
import { gearConsumableCatalog, gearConsumableConflicts, gearConsumableFor, gearConsumableStatName } from './gearConsumables';
import { activeAddonSkill, addonSkillContext, addonSkillTier, type AddonSkillRef } from './addonSkills';
import type { Build } from './model';
import {
  addonCatalog, artifactCatalog, crystalCatalog, crystalSetBonuses,
  lightstoneCatalog, lightstoneItems, type CatalogEntry,
} from './presetData';
import type { Effects } from './workspace';

export const presetKinds = ['crystals', 'consumables', 'addons', 'artifacts'] as const;
export type PresetKind = typeof presetKinds[number];
export type CrystalSlot = 'standard' | 'outfit' | 'dawn';
export type PresetLine = {
  id: string;
  catalog?: string;
  name: string;
  effects: Effects;
  quantity?: number;
  unit?: number | null;
  minutes?: number;
  quote?: { region: RegionCode; unit: number };
  slot?: CrystalSlot;
  position?: number;
  target?: 'self' | 'enemy';
  seconds?: number;
};
export type Skill = { id: string; name: string; effects: (PresetLine | null)[]; tier?: number; catalog?: AddonSkillRef };
export type NamedPreset = {
  id: string;
  name: string;
  lines: PresetLine[];
  skills?: Skill[];
  artifacts?: (PresetLine | null)[];
  stones?: (PresetLine | null)[];
  set?: PresetLine;
};
export type PresetGroup = { active: string; list: NamedPreset[] };
export type Presets = Partial<Record<PresetKind, PresetGroup>>;

export const presetLimit = 20;
export const presetNameLimit = 48;
export const presetItemMaxUnit = 1_000_000_000_000;
export const maxConsumableSeconds = 7_776_000;
export const crystalSlots: Record<CrystalSlot, number> = { standard: 16, outfit: 1, dawn: 6 };
export const crystalSocketRows: readonly (readonly number[])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8, 9, 10], [11, 12, 13], [14, 15, 16], [17, 18, 19, 20, 21, 22],
];
const socketOrder = crystalSocketRows.flat();
export const emptyGroup: PresetGroup = { active: '', list: [] };

export function activePreset(build: Build, kind: PresetKind) {
  const group = build.presets?.[kind];
  return group?.list.find(preset => preset.id === group.active);
}

export function consumableNames(build: Build): string[] {
  return build.presets?.consumables?.list.map(preset => preset.name) ?? [];
}

export function withConsumables(build: Build, name: string): Build {
  const group = build.presets?.consumables;
  if (!group) return { ...build };
  return {
    ...build,
    presets: {
      ...build.presets,
      consumables: { ...group, active: group.list.find(preset => preset.name === name)?.id ?? '' },
    },
  };
}

export function catalogLine(entry: CatalogEntry): PresetLine {
  return {
    id: crypto.randomUUID(), catalog: entry.id, name: entry.name, effects: { ...entry.effects },
    seconds: entry.seconds,
  };
}

export function crystalSlot(line: PresetLine): CrystalSlot {
  const entry = crystalCatalog.find(item => item.id === line.catalog);
  return entry ? entry.slot ?? 'standard' : line.slot ?? 'standard';
}

export function crystalPositionKind(position: number): CrystalSlot {
  return position === 8 ? 'outfit' : position >= 17 ? 'dawn' : 'standard';
}

export function crystalPositions(lines: readonly PresetLine[]): (PresetLine | null)[] {
  const occupied: (PresetLine | null)[] = socketOrder.map(() => null);
  const legacy: PresetLine[] = [];
  for (const line of lines) {
    const position = line.position;
    if (position === undefined || occupied[position] !== null || crystalPositionKind(position) !== crystalSlot(line)) {
      legacy.push(line);
    } else {
      occupied[position] = line;
    }
  }
  for (const line of legacy) {
    const kind = crystalSlot(line);
    const position = socketOrder.find(slot => occupied[slot] === null && crystalPositionKind(slot) === kind);
    if (position !== undefined) occupied[position] = line;
  }
  return occupied;
}

export function canAddCrystal(lines: PresetLine[], line: PresetLine): boolean {
  const slot = crystalSlot(line);
  if (lines.filter(existing => crystalSlot(existing) === slot).length >= crystalSlots[slot]) return false;
  const entry = crystalCatalog.find(item => item.id === line.catalog);
  if (!entry?.limit) return true;
  return lines.filter(existing => entry.group
    ? crystalCatalog.find(item => item.id === existing.catalog)?.group === entry.group
    : existing.catalog === entry.id).length < entry.limit;
}

export function canonicalPresetLine(line: PresetLine, catalog: readonly CatalogEntry[]): PresetLine {
  const entry = catalog.find(item => item.id === line.catalog);
  if (entry) return { ...line, name: entry.name, effects: { ...entry.effects }, target: undefined };
  return line.catalog ? { ...line, catalog: undefined } : line;
}

export function fittedSet(stones: NamedPreset['stones']) {
  const items = (stones ?? []).flatMap(stone => {
    const item = lightstoneItems.find(entry => entry.id === stone?.catalog);
    return item ? [item] : [];
  });
  if (items.length < 3) return undefined;
  const ids = items.map(item => item.id);
  const originals = items.map(item => item.baseStone ?? item.id);

  function hasIngredients(available: string[], recipe: readonly string[]): boolean {
    const remaining = [...available];
    return recipe.every(id => {
      const index = remaining.indexOf(id);
      if (index < 0) return false;
      remaining.splice(index, 1);
      return true;
    });
  }

  for (const size of [4, 3]) {
    const exact = lightstoneCatalog.find(entry => entry.stones?.length === size && hasIngredients(ids, entry.stones));
    if (exact) return exact;
    const mixed = lightstoneCatalog.find(entry => !entry.amplified && entry.stones?.length === size
      && hasIngredients(originals, entry.stones));
    if (mixed) return mixed;
  }
  return undefined;
}

export function isPersistentConsumable(line: PresetLine): boolean {
  return line.seconds === 0 || gearConsumableFor(line.catalog ?? '')?.seconds === 0;
}

export function presetDurationSeconds(line: PresetLine): number | undefined {
  if (isPersistentConsumable(line)) return 0;
  return line.seconds ?? (line.minutes === undefined
    ? gearConsumableFor(line.catalog ?? '')?.seconds : line.minutes * 60);
}

export function presetQuantity(line: PresetLine): number {
  const duration = presetDurationSeconds(line);
  if (duration === 0) return 0;
  return line.quantity ?? (duration ? 3600 / duration : 0);
}

export function presetLineCost(line: PresetLine): number | null {
  const duration = presetDurationSeconds(line);
  if (duration === 0) return 0;
  const item = itemFor(gearConsumableFor(line.catalog ?? '')?.grindKey ?? '');
  const unit = line.unit ?? (item?.marketId ? line.quote?.unit : undefined) ?? item?.vendor;
  const quantity = presetQuantity(line);
  if (line.quantity === undefined && duration === undefined) return unit === 0 ? 0 : null;
  if (quantity === 0) return 0;
  if (unit == null) return null;
  return Math.round(line.quantity === undefined && duration ? (unit * 3600) / duration : unit * quantity);
}

export function isPresetLabel(kind: 'crystals' | 'consumables', label: string): boolean {
  const catalog = kind === 'crystals' ? crystalCatalog : gearConsumableCatalog;
  return catalog.some(entry => entry.name === label);
}

export function presetRows(build: Build, kind: 'crystals' | 'consumables'): { label: string; custom: boolean }[] {
  return activePreset(build, kind)?.lines.map(line => {
    const known = kind === 'crystals' ? crystalCatalog.find(entry => entry.id === line.catalog)
      : gearConsumableFor(line.catalog ?? '');
    return { label: known?.name ?? line.name, custom: !known };
  }) ?? [];
}

function addEffects(total: Effects, effects: Effects, strongest = false) {
  for (const [stat, amount] of Object.entries(effects)) {
    if (amount === undefined) continue;
    const existing = Object.hasOwn(total, stat) ? total[stat] ?? 0 : 0;
    total[stat] = strongest ? (Math.abs(amount) > Math.abs(existing) ? amount : existing) : existing + amount;
  }
}

export function addonStatKey(line: PresetLine, stat: string): string {
  return line.target === 'enemy' && !stat.startsWith('target')
    ? 'target' + stat[0].toUpperCase() + stat.slice(1)
    : stat;
}

export function addonConflicts(first: PresetLine, second: PresetLine): boolean {
  const keys = new Set(Object.keys(second.effects).map(stat => addonStatKey(second, stat)));
  return (!!first.catalog && first.catalog === second.catalog)
    || Object.keys(first.effects).some(stat => keys.has(addonStatKey(first, stat)));
}

export function effectsFor(kind: PresetKind, preset: NamedPreset, context = addonSkillContext({})): Effects {
  const total: Effects = {};
  if (kind === 'addons') {
    for (const skill of preset.skills ?? []) {
      if (!activeAddonSkill(context, skill.catalog)) continue;
      for (const effect of skill.effects) {
        if (!effect) continue;
        const line = canonicalPresetLine(effect, addonCatalog);
        const values = Object.fromEntries(Object.entries(line.effects).map(([stat, amount]) => [addonStatKey(line, stat), amount]));
        addEffects(total, values, true);
      }
    }
  } else if (kind === 'artifacts') {
    for (const artifact of preset.artifacts ?? []) {
      if (artifact) addEffects(total, canonicalPresetLine(artifact, artifactCatalog).effects);
    }
    const stones = equippedStones(preset);
    for (const stone of stones) addEffects(total, canonicalPresetLine(stone, lightstoneItems).effects);
    const set = fittedSet(stones) ?? (stones.length === 4 ? preset.set : undefined);
    if (set) addEffects(total, set.effects);
  } else {
    for (const line of preset.lines) {
      const current = kind === 'crystals' ? canonicalPresetLine(line, crystalCatalog) : line;
      addEffects(total, current.effects);
    }
    if (kind === 'crystals') {
      for (const set of crystalSetBonuses) {
        const used = preset.lines.filter(line => line.catalog && set.crystals.includes(line.catalog)).length;
        if (used >= set.pieces) addEffects(total, set.effects);
      }
    }
  }
  return total;
}

export function presetsEffects(build: Build): Effects {
  const total: Effects = {};
  const context = addonSkillContext(build);
  for (const kind of presetKinds) {
    const preset = activePreset(build, kind);
    if (preset) addEffects(total, effectsFor(kind, preset, context));
  }
  return total;
}

export function equippedStones(preset?: NamedPreset): PresetLine[] {
  return preset?.stones?.flatMap((stone, index) =>
    stone && preset.artifacts?.[Math.floor(index / 2)] ? [stone] : []) ?? [];
}

// Legacy builds counted these same slots as manually priced Gear pieces.
export function presetReplacesSlot(build: Build, slot: number): boolean {
  if (slot === 17) return !!activePreset(build, 'crystals')?.lines.length;
  const artifacts = activePreset(build, 'artifacts');
  if (slot === 14 || slot === 15) return !!artifacts?.artifacts?.[slot - 14];
  return slot === 16 && equippedStones(artifacts).length > 0;
}

export function presetsCosts(build: Build, region?: RegionCode): { label: string; quantity: number; cost: number | null }[] {
  const crystals = activePreset(build, 'crystals')?.lines ?? [];
  const stones = equippedStones(activePreset(build, 'artifacts'));
  const consumables = activePreset(build, 'consumables')?.lines ?? [];
  const oneTime = new Map<string, { label: string; quantity: number; cost: number | null }>();
  for (const line of [...crystals, ...stones]) {
    const key = JSON.stringify([line.catalog ?? line.id, line.unit ?? null]);
    const row = oneTime.get(key) ?? { label: line.name, quantity: 0, cost: line.unit == null ? null : 0 };
    row.quantity += 1;
    if (row.cost !== null && line.unit != null) row.cost += line.unit;
    oneTime.set(key, row);
  }
  return [
    ...oneTime.values(),
    ...consumables.filter(line => !isPersistentConsumable(line)).map(line => ({
      label: (gearConsumableFor(line.catalog ?? '')?.name ?? line.name) + ' / hour',
      quantity: presetQuantity(line),
      cost: presetLineCost(region && line.quote?.region !== region ? { ...line, quote: undefined } : line),
    })),
  ];
}

const statNames: Record<string, string> = {
  all: 'All AP', resource: 'Max MP/WP/SP', monster: 'Monster AP', dr: 'Damage reduction', monsterDr: 'Monster damage reduction',
  monsterDrRate: 'Monster DR (%)', hp: 'Max HP', mp: 'Max MP/WP/SP', stamina: 'Max stamina',
  accuracy: 'Accuracy', evasion: 'Evasion', human: 'Human damage', pvp: 'PvP AP',
  demihuman: 'Demihuman damage', kamasylvia: 'Kamasylvian damage', edania: 'Edanian damage',
  crit: 'Critical hit rate (%)', critRate: 'Critical hit rate (%)', critDamage: 'Critical damage (%)', specialDamage: 'Special attack damage (%)',
  backDamage: 'Back attack damage (%)', downDamage: 'Down attack damage (%)',
  attackSpeed: 'Attack speed (%)', castSpeed: 'Casting speed (%)', moveSpeed: 'Movement speed (%)',
  targetDr: 'Target damage reduction', targetEvasion: 'Target evasion', targetAccuracy: 'Target accuracy',
  targetAttackSpeed: 'Target attack speed (%)', targetCastingSpeed: 'Target casting speed (%)',
  targetMovementSpeed: 'Target movement speed (%)', targetBleedDamagePerTick: 'Target bleed damage per 3 seconds',
  hpRecoveredPerTarget: 'HP recovered per target', mpRecoveredPerTarget: 'MP recovered per target',
  targetDownSmashChance: 'Target down smash chance (%)', targetAirSmashChance: 'Target air smash chance (%)',
  critLevel: 'Critical hit level', attackSpeedLevel: 'Attack speed level',
  castSpeedLevel: 'Casting speed level', moveSpeedLevel: 'Movement speed level',
};

export function statName(key: string) {
  return (Object.hasOwn(statNames, key) ? statNames[key] : undefined)
    ?? gearConsumableStatName(key)
    ?? key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function label(value: unknown, max = 120): value is string {
  return typeof value === 'string' && value.length <= max && !!value.trim();
}

function integer(value: unknown, max: number, min = 0): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function validPresetStat(key: string) {
  return /^[a-z][a-z0-9_-]{0,47}$/i.test(key) && key !== 'constructor' && key !== 'prototype';
}

export function validPresetAmount(amount: unknown): amount is number {
  return typeof amount === 'number' && Number.isFinite(amount) && Math.abs(amount) <= 100_000;
}

function validLine(value: unknown): value is PresetLine {
  if (!record(value) || !label(value.id) || !label(value.name)) return false;
  if (value.catalog !== undefined && !label(value.catalog)) return false;
  if (value.slot !== undefined && value.slot !== 'standard' && value.slot !== 'outfit' && value.slot !== 'dawn') return false;
  if (value.target !== undefined && value.target !== 'self' && value.target !== 'enemy') return false;
  if (value.seconds !== undefined && !integer(value.seconds, maxConsumableSeconds)) return false;
  if (value.position !== undefined && !integer(value.position, socketOrder.length - 1)) return false;
  if (value.quantity !== undefined && !integer(value.quantity, MAX_USES)) return false;
  if (value.minutes !== undefined && !integer(value.minutes, 1440, 1)) return false;
  if (value.unit !== undefined && value.unit !== null && !integer(value.unit, presetItemMaxUnit)) return false;
  if (value.quote !== undefined && (!record(value.quote) || !integer(value.quote.unit, MAX_UNIT, 1)
    || !REGIONS.some(region => region.code === (value.quote as Record<string, unknown>).region))) return false;
  return record(value.effects) && Object.keys(value.effects).length <= 32
    && Object.entries(value.effects).every(([key, amount]) => validPresetStat(key) && validPresetAmount(amount));
}

function slotsValid(value: unknown, maximum: number): value is (PresetLine | null)[] {
  return Array.isArray(value) && value.length <= maximum && value.every(line => line === null || validLine(line));
}

export function duplicateAddonSkill(first: Skill, second: Skill): boolean {
  if (first.name.trim().toLowerCase() !== second.name.trim().toLowerCase()) return false;
  return !first.catalog || !second.catalog || activeAddonSkill(first.catalog, second.catalog);
}

function validSkill(value: unknown): value is Skill {
  if (!record(value) || !label(value.id) || !label(value.name)
    || !slotsValid(value.effects, 2) || value.effects.length !== 2) return false;
  if (value.tier !== undefined && !integer(value.tier, 3, 1)) return false;
  if (value.catalog !== undefined) {
    const ref = value.catalog;
    if (!record(ref) || typeof ref.className !== 'string'
      || (ref.specialization !== 'Succession' && ref.specialization !== 'Awakening' && ref.specialization !== 'Default')
      || (ref.group !== 'Main' && ref.group !== 'Awakening' && ref.group !== 'Default')
      || addonSkillTier({ className: ref.className, specialization: ref.specialization, group: ref.group }, value.name) === undefined) {
      return false;
    }
  }
  if (value.effects.some(line => line?.seconds !== undefined && !integer(line.seconds, 3600, 1))) return false;
  const [first, second] = value.effects;
  return !first || !second
    || !addonConflicts(canonicalPresetLine(first, addonCatalog), canonicalPresetLine(second, addonCatalog));
}

function validKind(kind: PresetKind, value: Record<string, unknown>, lines: PresetLine[]) {
  if (kind === 'crystals') {
    const occupied = new Set<number>();
    return lines.every((line, i) => {
      if (!canAddCrystal(lines.slice(0, i), line)) return false;
      if (line.position === undefined) return true;
      if (occupied.has(line.position) || crystalPositionKind(line.position) !== crystalSlot(line)) return false;
      occupied.add(line.position);
      return true;
    });
  }
  if (kind === 'consumables') {
    // Older builds are snapshots. The catalog picker enforces current replacement rules on edits.
    return lines.every(line => (line.unit ?? 0) <= MAX_UNIT);
  }
  if (lines.length) return false;
  if (kind === 'addons') {
    const skills = value.skills;
    return Array.isArray(skills) && skills.length <= 6 && skills.every(validSkill)
      && new Set(skills.map(skill => skill.id)).size === skills.length
      && skills.every((skill, index) => skills.slice(0, index).every(other => !duplicateAddonSkill(skill, other)));
  }
  return slotsValid(value.artifacts, 2) && slotsValid(value.stones, 4)
    && (value.set === undefined || (validLine(value.set) && value.set.catalog === undefined));
}

function validGroup(value: unknown, kind: PresetKind): value is PresetGroup {
  if (!record(value) || typeof value.active !== 'string'
    || !Array.isArray(value.list) || value.list.length > presetLimit) return false;
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const preset of value.list) {
    if (!record(preset) || !label(preset.id) || !label(preset.name, presetNameLimit)
      || !Array.isArray(preset.lines) || preset.lines.length > MAX_SUPPLIES || !preset.lines.every(validLine)) return false;
    const name = preset.name.trim().toLowerCase();
    if (ids.has(preset.id) || names.has(name)
      || new Set(preset.lines.map(line => line.id)).size !== preset.lines.length
      || !validKind(kind, preset, preset.lines)) return false;
    ids.add(preset.id);
    names.add(name);
  }
  return !value.active || ids.has(value.active);
}

export function validPresets(value: unknown): boolean {
  return record(value) && Object.keys(value).every(key => presetKinds.some(kind => kind === key))
    && presetKinds.every(kind => value[kind] === undefined || validGroup(value[kind], kind));
}

export const presetTransferLimit = 256_000;

function transferPreset(kind: PresetKind, preset: NamedPreset, region: RegionCode, nextId: () => string): NamedPreset {
  function item(input: PresetLine, catalog: readonly CatalogEntry[]): PresetLine {
    const consumable = kind === 'consumables' ? gearConsumableFor(input.catalog ?? '') : undefined;
    const line = consumable
      ? { ...input, catalog: consumable.id, name: consumable.name }
      : canonicalPresetLine(input, catalog);
    const persistent = kind === 'consumables' && isPersistentConsumable(line);
    const quoted = consumable?.grindKey ? itemFor(consumable.grindKey)?.marketId : undefined;
    return {
      id: nextId(), catalog: line.catalog, name: line.name, effects: { ...line.effects },
      quantity: persistent ? undefined : line.quantity,
      unit: persistent ? undefined : line.unit,
      minutes: persistent ? undefined : line.minutes,
      quote: quoted && !persistent && line.quote?.region === region ? { region, unit: line.quote.unit } : undefined,
      slot: line.slot, position: line.position, target: line.target, seconds: persistent ? 0 : line.seconds,
    };
  }
  function slots(lines: (PresetLine | null)[] | undefined, catalog: readonly CatalogEntry[]) {
    return lines?.map(line => line && item(line, catalog)) ?? [];
  }
  const catalog = kind === 'crystals' ? crystalCatalog : [];
  const copy = { id: nextId(), name: preset.name.trim(), lines: preset.lines.map(line => item(line, catalog)) };
  if (kind === 'addons') return { ...copy, skills: preset.skills?.map(skill => ({
    id: nextId(), name: skill.name, catalog: skill.catalog && {
      className: skill.catalog.className, specialization: skill.catalog.specialization, group: skill.catalog.group,
    },
    tier: skill.catalog ? addonSkillTier(skill.catalog, skill.name) : skill.tier,
    effects: slots(skill.effects, addonCatalog),
  })) ?? [] };
  if (kind === 'artifacts') return {
    ...copy, artifacts: slots(preset.artifacts, artifactCatalog), stones: slots(preset.stones, lightstoneItems),
    set: preset.set && item(preset.set, []),
  };
  return copy;
}

export function copyPreset(kind: PresetKind, preset: NamedPreset, region: RegionCode): NamedPreset {
  return transferPreset(kind, preset, region, () => crypto.randomUUID());
}

export function exportPresetJson(kind: PresetKind, preset: NamedPreset, region: RegionCode): string {
  let index = 0;
  const item = transferPreset(kind, preset, region, () => 'item-' + ++index);
  return JSON.stringify({ version: 1, kind, preset: item }, null, 2);
}

export function importPresetJson(raw: string, kind: PresetKind, region: RegionCode): {
  preset: NamedPreset;
  replaced: string[];
} | null {
  if (raw.length > presetTransferLimit) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value) || value.version !== 1 || value.kind !== kind) return null;
    const group: unknown = { active: '', list: [value.preset] };
    if (!validGroup(group, kind)) return null;
    const preset = copyPreset(kind, group.list[0], region);
    const replaced: string[] = [];
    if (kind === 'consumables') {
      preset.lines = preset.lines.reduce<PresetLine[]>((kept, line) => {
        const current = gearConsumableFor(line.catalog ?? '');
        const compatible = kept.filter(previous => {
          const item = gearConsumableFor(previous.catalog ?? '');
          if (!item || !current || !gearConsumableConflicts(item, current)) return true;
          replaced.push(previous.name);
          return false;
        });
        return [...compatible, current ? { ...line, effects: { ...current.effects } } : line];
      }, []);
    }
    return { preset, replaced };
  } catch {
    return null;
  }
}
