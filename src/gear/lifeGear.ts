import { lifeSkills, rankMastery } from './character';
import { lifeGearCatalog, lifeGearManosAccessoryIds } from './lifeGearData';
import type { Build } from './model';
import { presetsEffects, validPresets, type Presets } from './presets';
import { passiveEffects } from './progress';

export type LifeSkill = typeof lifeSkills[number];
export type LifeGearSlot = { id: string; label: string; tool?: true };
export type LifeGearItem = {
  name: string;
  itemId?: number;
  tier?: number;
  tierLabel?: string;
  mastery?: number;
  lifeExp?: number;
  cost?: number | null;
  source?: string;
};
export type LifeLoadout = {
  items?: Record<string, LifeGearItem>;
  baseMastery?: number;
  activeTool?: string;
  presets?: Pick<Presets, 'crystals' | 'consumables'>;
};
export type LifeGear = {
  selected?: LifeSkill;
  loadouts?: Partial<Record<LifeSkill, LifeLoadout>>;
};

export const maxLifeBaseMastery = 9_999;
export const maxLifeItemMastery = 9_999;
export const maxLifeGearCost = 50_000_000_000_000;

const equipmentSlots: readonly LifeGearSlot[] = [
  { id: 'clothes', label: 'Clothes' },
  { id: 'ring1', label: 'Ring 1' },
  { id: 'ring2', label: 'Ring 2' },
  { id: 'earring1', label: 'Earring 1' },
  { id: 'earring2', label: 'Earring 2' },
  { id: 'belt', label: 'Belt' },
  { id: 'necklace', label: 'Necklace' },
  { id: 'stone', label: 'Alchemy stone' },
  { id: 'artifact1', label: 'Artifact 1' },
  { id: 'artifact2', label: 'Artifact 2' },
  { id: 'outfitHelmet', label: 'Outfit helmet' },
  { id: 'outfitArmor', label: 'Outfit armor' },
  { id: 'outfitGloves', label: 'Outfit gloves' },
  { id: 'outfitShoes', label: 'Outfit shoes' },
  { id: 'book', label: 'Book' },
  { id: 'back', label: 'Back' },
  { id: 'orb', label: 'Orb' },
];
const gatheringTools: readonly LifeGearSlot[] = [
  { id: 'axe', label: 'Lumbering axe', tool: true },
  { id: 'fluidCollector', label: 'Fluid collector', tool: true },
  { id: 'hoe', label: 'Hoe', tool: true },
  { id: 'pickaxe', label: 'Pickaxe', tool: true },
  { id: 'tanningKnife', label: 'Tanning knife', tool: true },
  { id: 'butcherKnife', label: 'Butcher knife', tool: true },
];
const otherTools: Partial<Record<LifeSkill, string>> = {
  Fishing: 'Fishing chair',
  Hunting: 'Hunting bag',
  Cooking: 'Ladle',
  Alchemy: 'Flask',
  Processing: 'Processing stone',
  Training: 'Riding crop',
};
const extraTools: Partial<Record<LifeSkill, readonly LifeGearSlot[]>> = {
  Fishing: [
    { id: 'fishingRod', label: 'Fishing rod' },
    { id: 'float', label: 'Float' },
    { id: 'harpoon', label: 'Harpoon' },
  ],
  Hunting: [
    { id: 'matchlock', label: 'Matchlock' },
    { id: 'sniperRifle', label: 'Sniper rifle' },
  ],
};
const accessorySlots = ['ring1', 'ring2', 'earring1', 'earring2', 'belt', 'necklace'];

export function lifeGearSlots(skill: LifeSkill): LifeGearSlot[] {
  const slots = equipmentSlots.map(slot =>
    skill === 'Sailing' && slot.id === 'book' ? { ...slot, label: 'Voyage log' } : { ...slot });
  if (skill === 'Gathering') return [...slots, ...gatheringTools.map(slot => ({ ...slot }))];
  slots.push(...(extraTools[skill] ?? []).map(slot => ({ ...slot })));
  const tool = otherTools[skill];
  return tool ? [...slots, { id: 'tool', label: tool }] : slots;
}

export function lifeGearOptions(skill: LifeSkill, slot: string): LifeGearItem[] {
  return lifeGearSlots(skill).some(entry => entry.id === slot) ? lifeGearCatalog(skill, slot) : [];
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isLifeSkill(value: unknown): value is LifeSkill {
  return lifeSkills.some(skill => skill === value);
}

function integer(value: unknown, maximum: number, minimum = 0): boolean {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}

function optionalText(value: unknown, maximum: number): boolean {
  return value === undefined || (typeof value === 'string' && value.length <= maximum);
}

function validSource(value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value !== 'string' || value.length > 500) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function validItem(value: unknown): boolean {
  return record(value) && typeof value.name === 'string' && !!value.name.trim() && value.name.length <= 120
    && (value.itemId === undefined || integer(value.itemId, Number.MAX_SAFE_INTEGER, 1))
    && (value.tier === undefined || integer(value.tier, 20))
    && optionalText(value.tierLabel, 24)
    && validSource(value.source)
    && (value.mastery === undefined || integer(value.mastery, maxLifeItemMastery))
    && (value.lifeExp === undefined ||
      (typeof value.lifeExp === 'number' && value.lifeExp >= 0 && value.lifeExp <= 9_999))
    && (value.cost == null || integer(value.cost, maxLifeGearCost));
}

function validActiveTool(skill: LifeSkill, value: unknown): boolean {
  return value === undefined || (skill === 'Gathering' &&
    (value === '' || gatheringTools.some(tool => tool.id === value)));
}

function validLoadout(skill: LifeSkill, value: unknown): boolean {
  if (!record(value)) return false;
  const slots = lifeGearSlots(skill);
  return (value.baseMastery === undefined || integer(value.baseMastery, maxLifeBaseMastery))
    && validActiveTool(skill, value.activeTool)
    && (value.items === undefined || (record(value.items) && Object.entries(value.items).every(([id, item]) =>
      slots.some(slot => slot.id === id) && validItem(item))))
    && (value.presets === undefined || (record(value.presets)
      && Object.keys(value.presets).every(kind => kind === 'crystals' || kind === 'consumables')
      && validPresets(value.presets)));
}

export function validLifeGear(value: unknown): boolean {
  return record(value) && (value.selected === undefined || isLifeSkill(value.selected))
    && (value.loadouts === undefined || (record(value.loadouts) &&
      Object.entries(value.loadouts).every(([skill, loadout]) => isLifeSkill(skill) && validLoadout(skill, loadout))));
}

export function lifePresetBuild(build: Build, skill: LifeSkill): Build {
  return { ...build, presets: build.lifeGear?.loadouts?.[skill]?.presets };
}

function sameCatalogItem(first: LifeGearItem, second: LifeGearItem): boolean {
  if (first.itemId !== undefined) return first.itemId === second.itemId;
  return second.itemId === undefined && !!first.source && first.source === second.source && first.name === second.name;
}

export function lifeGearTotals(build: Build, skill: LifeSkill): {
  mastery: number; lifeExp: number; itemLifeExp: number; setLifeExp: number;
  cost: number | null; knownCost: number; missing: number;
} {
  const loadout = build.lifeGear?.loadouts?.[skill];
  const items = loadout?.items ?? {};
  const activeTool = loadout?.activeTool ?? gatheringTools.find(tool => items[tool.id])?.id;
  const effects = presetsEffects(lifePresetBuild(build, skill));
  const skillStat = skill.toLowerCase();
  const usesMastery = skill !== 'Bartering';
  let mastery = loadout?.baseMastery ?? rankMastery(build, skill);
  if (usesMastery) {
    mastery += (passiveEffects(build).mastery ?? 0) + (effects.lifeMastery ?? 0) + (effects[skillStat + 'Mastery'] ?? 0);
  }
  const expStat = skill === 'Bartering' ? 'barterExp' : skillStat + 'Exp';
  const presetLifeExp = (effects.lifeExp ?? 0) + (effects[expStat] ?? 0);
  let itemLifeExp = 0;
  let knownCost = 0;
  let missing = 0;
  let manosAccessories = 0;
  for (const slot of lifeGearSlots(skill)) {
    const item = items[slot.id];
    if (!item || (slot.tool && slot.id !== activeTool)) continue;
    const option = item.itemId === undefined ? undefined : lifeGearOptions(skill, slot.id)
      .find(entry => sameCatalogItem(item, entry) && (entry.tier ?? 0) === (item.tier ?? 0));
    if (usesMastery) mastery += item.mastery ?? option?.mastery ?? 0;
    itemLifeExp += item.lifeExp ?? option?.lifeExp ?? 0;
    const cost = item.cost === undefined ? option?.cost : item.cost;
    if (cost == null) missing++;
    else knownCost += cost;
    if (option?.itemId !== undefined && accessorySlots.includes(slot.id) && lifeGearManosAccessoryIds.has(option.itemId)) {
      manosAccessories++;
    }
  }
  const setLifeExp = Math.floor(manosAccessories / 2) * 5;
  return {
    mastery: Math.max(0, mastery), lifeExp: presetLifeExp + itemLifeExp + setLifeExp, itemLifeExp, setLifeExp,
    cost: missing ? null : knownCost, knownCost, missing,
  };
}

export function cloneLifeLoadout(loadout: LifeLoadout, skill: LifeSkill): LifeLoadout {
  const copy = structuredClone(loadout);
  delete copy.baseMastery;
  const slots = lifeGearSlots(skill);
  if (copy.items) {
    copy.items = Object.fromEntries(Object.entries(copy.items).filter(([id, item]) => {
      if (!slots.some(slot => slot.id === id)) return false;
      if (item.itemId === undefined && !item.source) return true;
      if (lifeGearCatalog(skill, id).some(option => sameCatalogItem(item, option))) return true;
      return !lifeSkills.some(otherSkill => otherSkill !== skill &&
        lifeGearCatalog(otherSkill, id).some(option => sameCatalogItem(item, option)));
    }));
  }
  if (!validActiveTool(skill, copy.activeTool)) delete copy.activeTool;
  return copy;
}
