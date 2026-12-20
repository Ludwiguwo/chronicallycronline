import { conflicts, itemFor, SUPPLIES } from '../grind/catalog';
import type { SupplyItem } from '../grind/supplyTypes';
import { extraGearConsumableIcon, type GearConsumableIconEntry, type GearConsumableIconMatch } from './gearConsumableIcons';
import facts from './gearConsumableFacts.json';
import { consumableCatalog } from './presetData';
import type { Effects } from './workspace';

export type GearConsumable = {
  id: string;
  name: string;
  effects: Effects;
  group: string;
  seconds?: number;
  source?: string;
  grindKey?: string;
  detail?: string;
  searchAliases?: readonly string[];
};

const source = 'https://garmoth.com/character/default/';
const groups: Record<string, string> = {
  VILLA: 'Villa',
  'CRON MEAL': 'Cron Meal',
  FEAST: 'Feast',
  FOOD: 'Food',
  PERFUME: 'Perfume',
  DRAUGHT: 'Draught',
  'ELIXIR (OFFENSIVE)': 'Elixir (Offensive)',
  'ELIXIR (DEFENSIVE)': 'Elixir (Defensive)',
  'ELIXIR (FUNCTIONAL)': 'Elixir (Functional)',
  'ELIXIR ENHANCER': 'Elixir Enhancer',
  CHURCH: 'Church',
  PET: 'Pet',
  FURNITURE: 'Furniture',
  OTHER: 'Other',
};
const statKeys: Record<string, string> = {
  'Additional Air Attack Damage %': 'airDamage',
  'Additional Back Attack Damage %': 'backDamage',
  'Additional Down Attack Damage %': 'downDamage',
  'Alchemy Time sec': 'alchemyTime',
  'All Accuracy': 'accuracy',
  'All Mastery': 'lifeMastery',
  'All Resistance %': 'resistance',
  'All Special Attack Extra Damage %': 'specialDamage',
  'Amity %': 'amity',
  'Attack Speed Level': 'attackSpeedLevel',
  'Auto Fishing Time %': 'autoFishingTime',
  'Breath EXP %': 'breathExp',
  'Casting Speed Level': 'castSpeedLevel',
  'Chance to Gain Higher-grade Knowledge %': 'highGradeKnowledgeRate',
  'Chance to Gain Knowledge %': 'knowledgeRate',
  'Combat EXP %': 'combatExp',
  'Cooking Time sec': 'cookingTime',
  'Critical Hit Damage %': 'critDamage',
  'Critical Hit Level': 'critLevel',
  'Damage Reduction': 'dr',
  'Defense Nullifying Damage per Back Attack': 'fixedBackDamage',
  'Defense Nullifying Damage per Critical Hit': 'fixedCritDamage',
  'Energy': 'energy',
  'Energy Recovery': 'energyRecovery',
  'Evasion': 'evasion',
  'Extra AP Against Adventurers': 'pvp',
  'Extra AP Against Demihumans': 'demihuman',
  'Extra AP Against Edania': 'edania',
  'Extra AP Against Humans': 'human',
  'Extra AP Against Kamasylvian Monsters': 'kamasylvia',
  'Extra AP Against Monsters': 'monster',
  'Fishing EXP %': 'fishingExp',
  'Fishing Level': 'fishingSpeedLevel',
  'Gathering Item Drop Rate %': 'gatheringDropRate',
  'Gathering Level': 'gatheringSpeedLevel',
  'Health Points': 'hp',
  'Heatstroke/Hypothermia Resistance %': 'temperatureResistance',
  'Hidden AP': 'all',
  'Hidden Damage Reduction': 'dr',
  'Hidden Evasion': 'evasion',
  'HP per Critical Hit': 'hpPerCrit',
  'HP Recovery': 'hpRecovery',
  'HP Recovery Per Hit': 'hpPerHit',
  'Item Drop Rate %': 'itemDropRate',
  'Jump Height Up': 'jumpHeight',
  'Knockdown/Bound Resistance %': 'knockdownResistance',
  'Life EXP %': 'lifeExp',
  'Luck': 'luck',
  'Magic AP': 'magicAp',
  'Magic Damage Reduction (PvP)': 'magicDrPvp',
  'Matchlock Reload Speed %': 'matchlockReloadSpeed',
  'Melee AP': 'meleeAp',
  'Melee Damage Reduction (PvP)': 'meleeDrPvp',
  'Monster Damage Reduction Rate %': 'monsterDrRate',
  'Mount EXP %': 'mountExp',
  'Movement Level': 'moveSpeedLevel',
  'Movement Speed %': 'moveSpeed',
  'MP/WP/SP': 'resource',
  'MP/WP/SP per hit': 'resourcePerHit',
  'MP/WP/SP Recovery': 'resourceRecovery',
  'Processing EXP %': 'processingExp',
  'Processing Success Rate %': 'processingSuccess',
  'Ranged AP': 'rangedAp',
  'Ranged Damage Reduction (PvP)': 'rangedDrPvp',
  'Sailing EXP %': 'sailingExp',
  'Skill EXP %': 'skillExp',
  'Stamina': 'stamina',
  'Strength EXP %': 'strengthExp',
  'Stun/Stiffness/Freezing Resistance %': 'stunResistance',
  'Training EXP %': 'trainingExp',
  'Training Mastery': 'trainingMastery',
  'Underwater Breathing sec': 'underwaterBreathing',
  'Weight Limit LT': 'weight',
};

const statLabels = new Map(Object.entries(statKeys).map(([label, key]) => [key, label]));
export function gearConsumableStatName(key: string) {
  return statLabels.get(key);
}

function normalizeName(name: string) {
  return name.normalize('NFC').replace(/[‘’]/g, "'").toLowerCase();
}

const grindByName = new Map(SUPPLIES.map(item => [normalizeName(item.name), item]));
const existingById = new Map(consumableCatalog.map(item => [item.id, item]));
const preserveBuffIds = new Set(['Blessing of Mystic Beasts - All AP']);
const consumableAliases: Partial<Record<string, readonly string[]>> = {
  'Blessing of Mystic Beasts - All AP': ['scroll of mystical beast', 'mystical beast scroll'],
  'Wind Howling': ['Krogdalo wind horse', 'Krogdalo'],
};
const observed: GearConsumable[] = facts.entries.map(entry => {
  const item = grindByName.get(normalizeName(entry.name))
    ?? grindByName.get(normalizeName(entry.name.replace(/^\[(?:Villa|Blessing)\]\s+/i, '')));
  const effects: Effects = {};
  for (const [label, amount] of Object.entries(entry.effects)) {
    if (amount === undefined) continue;
    const key = statKeys[label];
    effects[key] = (effects[key] ?? 0) + amount;
  }
  const id = item && !preserveBuffIds.has(entry.name) ? item.key : 'buff:' + entry.name;
  const searchAliases = consumableAliases[entry.name];
  return {
    id, name: entry.name, effects, group: groups[entry.group], seconds: entry.seconds, source,
    grindKey: item?.key,
    ...(searchAliases ? { searchAliases } : {}),
  };
});

function grindGroup(item: SupplyItem) {
  if (item.conflicts?.includes('cron')) return groups['CRON MEAL'];
  if (item.conflicts?.includes('draught')) return groups.DRAUGHT;
  if (item.conflicts?.includes('villa')) return groups.VILLA;
  if (item.group === 'Perfumes') return groups.PERFUME;
  if (item.group === 'Draughts & elixirs') return 'Elixir';
  return item.group;
}

const observedIds = new Set(observed.map(item => item.id));
const observedGrindKeys = new Set(observed.flatMap(item => item.grindKey ? [item.grindKey] : []));
export const gearConsumableCatalog: GearConsumable[] = [
  ...observed,
  ...SUPPLIES.filter(item => !observedIds.has(item.key) && !observedGrindKeys.has(item.key)).map(item => {
    const existing = existingById.get(item.key);
    return {
      id: item.key, name: item.name, group: grindGroup(item), grindKey: item.key,
      seconds: item.minutes === undefined ? undefined : item.minutes * 60,
      effects: existing?.effects ?? {}, source: existing?.source, detail: existing?.detail ?? item.note,
    };
  }),
];

const catalogById = new Map(gearConsumableCatalog.map(entry => [entry.id, entry]));
for (const entry of observed) {
  const legacyId = 'buff:' + entry.name;
  if (entry.id !== legacyId && !catalogById.has(legacyId)) catalogById.set(legacyId, entry);
}
export function gearConsumableFor(id: string) {
  return catalogById.get(id);
}

export type { GearConsumableIconEntry, GearConsumableIconMatch };

export function gearConsumableIconEntry(id: string): GearConsumableIconEntry | undefined {
  const entry = gearConsumableFor(id);
  const supplyIcon = entry?.grindKey ? itemFor(entry.grindKey)?.icon : undefined;
  if (supplyIcon) return { path: supplyIcon, match: 'exact' };
  return extraGearConsumableIcon(entry?.id ?? id);
}

export function gearConsumableIcon(id: string): string | undefined {
  return gearConsumableIconEntry(id)?.path;
}

export const gearConsumableGroups = [...Object.values(groups), 'Elixir', 'Scrolls & camp', 'Potions'];
const singleGroups = new Set([groups.VILLA, groups['CRON MEAL'], groups.PERFUME, groups.DRAUGHT, groups.PET, groups.FURNITURE]);
const elixirGroups = new Set([groups['ELIXIR (OFFENSIVE)'], groups['ELIXIR (DEFENSIVE)'], groups['ELIXIR (FUNCTIONAL)'], 'Elixir']);
const replacements = new Map<string, string[]>(Object.entries(facts.replacements));
const isCombinedBoon = (entry: GearConsumable) =>
  Boolean(entry.grindKey && itemFor(entry.grindKey)?.conflicts?.includes('boon'));
const isStandaloneChurch = (entry: GearConsumable) =>
  entry.group === groups.CHURCH && !isCombinedBoon(entry);

export function gearConsumableConflicts(a: GearConsumable, b: GearConsumable): boolean {
  if (a.id === b.id || (a.group === b.group && singleGroups.has(a.group))) return true;
  if ((a.group === groups.FOOD && b.group === groups['CRON MEAL']) ||
      (b.group === groups.FOOD && a.group === groups['CRON MEAL'])) return true;
  if ((a.group === groups.DRAUGHT && elixirGroups.has(b.group)) ||
      (b.group === groups.DRAUGHT && elixirGroups.has(a.group))) return true;
  if (isCombinedBoon(a) && (isCombinedBoon(b) || isStandaloneChurch(b))) return true;
  if (isCombinedBoon(b) && isStandaloneChurch(a)) return true;
  if (replacements.get(a.name)?.includes(b.name) || replacements.get(b.name)?.includes(a.name)) return true;
  // Retain existing Grind exclusions for options outside the tooltip catalog.
  if (observedIds.has(a.id) && observedIds.has(b.id)) return false;
  const first = itemFor(a.grindKey ?? '');
  const second = itemFor(b.grindKey ?? '');
  return !!first && !!second && conflicts(first, second);
}
