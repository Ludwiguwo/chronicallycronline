import { identified, validSelection } from './identity';
import type { Build } from './model';
import type { Effects } from './workspace';

export const auxiliarySlots = {
  book: 'Book',
  back: 'Back',
  outfitHelmet: 'Outfit helmet',
  outfitArmor: 'Outfit armor',
  outfitGloves: 'Outfit gloves',
  outfitShoes: 'Outfit shoes',
} as const;

export const auxiliaryStats = {
  all: 'All AP',
  monster: 'Monster AP',
  dr: 'Damage reduction',
  accuracy: 'Accuracy',
  evasion: 'Evasion',
  hp: 'Max HP',
  human: 'Human damage',
  kamasylvia: 'Kamasylvia damage',
  demihuman: 'Demihuman damage',
  normal: 'Normal species damage',
  edania: 'Edania damage',
  crit: 'Critical hit rate (%)',
  critDamage: 'Critical hit damage (%)',
  attackSpeed: 'Attack speed (%)',
  castSpeed: 'Casting speed (%)',
  moveSpeed: 'Movement speed (%)',
  stamina: 'Max stamina',
  weight: 'Weight limit (LT)',
} as const;

export type AuxiliarySlot = keyof typeof auxiliarySlots;
export type AuxiliaryStat = keyof typeof auxiliaryStats;
export type AuxiliaryItem = {
  name: string;
  effects: Partial<Record<AuxiliaryStat, number>>;
  cost: number | null;
};
export type AuxiliaryBuff = 'sun' | 'moon';
export type Auxiliary = Partial<Record<AuxiliarySlot, AuxiliaryItem> & Record<AuxiliaryBuff, boolean>> & {
  reforges?: Partial<Record<ReforgeHand, WeaponReforges>>;
};

export const reforgeHands = ['main', 'awakening', 'offhand'] as const;
export type ReforgeHand = typeof reforgeHands[number];
export const reforgePositions = [0, 1, 2, 3, 4] as const;
export type ReforgePosition = typeof reforgePositions[number];
type WeaponReforges = { itemId: number; stones: (ReforgeStone | null)[] };
export type ReforgeStone = { option: string; cost: number | null };
export const reforgeSource = 'https://garmoth.com/character/default';

const reforgeCategories = [
  ['bsrRecovery', "Black Spirit's Rage Recovery", '%', 0.5, 0.6],
  ['critDamage', 'Critical Hit Extra Damage', '%', 1, 1.5],
  ['airDamage', 'Air Attack Extra Damage', '%', 2, 2.5],
  ['downDamage', 'Down Attack Extra Damage', '%', 2, 2.5],
  ['backDamage', 'Back Attack Extra Damage', '%', 2, 2.5],
  ['critRate', 'Critical Hit Rate', '%', 5, 6],
  ['hp', 'Max HP', '', 200, 300],
  ['hiddenEvasion', 'All Evasion', '', 10, 13],
  ['hiddenDr', 'All Damage Reduction', '', 5, 7],
  ['accuracy', 'All Accuracy', '', 6, 9],
  ['all', 'All AP', '', 3, 5],
] as const;

export const reforgeOptions = (['Normal', 'HAN'] as const).flatMap((grade, index) =>
  reforgeCategories.map(([stat, label, unit, normal, han]) => {
    const amount = index === 0 ? normal : han;
    const name = (grade === 'HAN' ? 'HAN ' : '') + 'Reforge Stone - ' + label;
    const effect = stat === 'all' ? 'Hidden AP' : stat === 'hiddenDr' ? 'Hidden damage reduction' :
      stat === 'hiddenEvasion' ? 'Hidden evasion' : label;
    return { id: grade + '-' + stat, grade, stat, name, effect: effect + ' +' + amount + unit, amount };
  }));
export const reforgeById = new Map(reforgeOptions.map(option => [option.id, option]));

function sovereignIdentity(id: number, hand: ReforgeHand) {
  const identity = identified(id);
  return identity?.slot === reforgeHands.indexOf(hand) &&
    /^(?:(?:Fiery|Storm Devoured|Earthshaking) )?Sovereign /.test(identity.name);
}

export function sovereignWeapon(build: Build, hand: ReforgeHand): number | undefined {
  const slot = reforgeHands.indexOf(hand);
  const piece = build.pieces[slot];
  const selection = piece?.equipment;
  if (selection && sovereignIdentity(selection.id, hand) &&
      validSelection(selection, piece, slot, build.className ?? 'Warrior')) return selection.id;
}

export function toggleAuxiliaryBuff(value: Auxiliary | undefined, key: AuxiliaryBuff): Auxiliary | undefined {
  const auxiliary = { ...value };
  if (auxiliary[key]) delete auxiliary[key];
  else auxiliary[key] = true;
  return Object.keys(auxiliary).length ? auxiliary : undefined;
}

export const maxAuxiliaryCost = 50_000_000_000_000;
export const maxAuxiliaryEffect = 9_999;

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function validCost(value: unknown): boolean {
  return value === null || (typeof value === 'number' && Number.isSafeInteger(value) &&
    value >= 0 && value <= maxAuxiliaryCost);
}

function validItem(value: unknown): boolean {
  return record(value) && typeof value.name === 'string' && value.name.length <= 100 &&
    validCost(value.cost) &&
    record(value.effects) && Object.entries(value.effects).every(([stat, amount]) =>
      Object.hasOwn(auxiliaryStats, stat) && typeof amount === 'number' &&
      Number.isFinite(amount) && Math.abs(amount) <= maxAuxiliaryEffect);
}

function validReforges(value: unknown): boolean {
  if (!record(value)) return false;
  return Object.entries(value).every(([key, weapon]) => {
    const hand = reforgeHands.find(hand => hand === key);
    if (!hand || !record(weapon) || typeof weapon.itemId !== 'number' || !sovereignIdentity(weapon.itemId, hand)) return false;
    const stones = weapon.stones;
    if (!Array.isArray(stones) || stones.length !== reforgePositions.length) return false;
    const used = new Set<string>();
    return reforgePositions.every(index => {
      const stone: unknown = stones[index];
      if (stone === null) return true;
      if (!record(stone) || typeof stone.option !== 'string' || !validCost(stone.cost)) return false;
      const option = reforgeById.get(stone.option);
      if (!option || used.has(option.stat)) return false;
      used.add(option.stat);
      return true;
    });
  });
}

function activeReforges(build: Build) {
  return reforgeHands.flatMap(hand => {
    const reforges = build.auxiliary?.reforges?.[hand];
    if (!reforges || reforges.itemId !== sovereignWeapon(build, hand)) return [];
    return reforges.stones.flatMap(stone => {
      const option = stone && reforgeById.get(stone.option);
      return stone && option ? [{ ...option, cost: stone.cost }] : [];
    });
  });
}

export function validAuxiliary(value: unknown): boolean {
  return record(value) && Object.entries(value).every(([slot, item]) => {
    if (slot === 'sun' || slot === 'moon') return typeof item === 'boolean';
    if (slot === 'reforges') return validReforges(item);
    return Object.hasOwn(auxiliarySlots, slot) && validItem(item);
  });
}

export function auxiliarySheetAdjustments(build: Build): { ap: number; dp: number } {
  return { ap: build.auxiliary?.sun ? 1 : 0, dp: build.auxiliary?.moon ? 1 : 0 };
}

export function auxiliaryEffects(build: Build): Effects {
  const effects: Effects = {};
  for (const slot of Object.keys(auxiliarySlots) as AuxiliarySlot[]) {
    const item = build.auxiliary?.[slot];
    if (!item) continue;
    for (const [stat, amount] of Object.entries(item.effects)) {
      if (amount) effects[stat] = (effects[stat] ?? 0) + amount;
    }
  }
  for (const { stat, amount } of activeReforges(build)) effects[stat] = (effects[stat] ?? 0) + amount;
  return effects;
}

export function auxiliaryCosts(build: Build): { label: string; quantity: number; cost: number | null }[] {
  const items = (Object.keys(auxiliarySlots) as AuxiliarySlot[]).flatMap(slot => {
    const item = build.auxiliary?.[slot];
    if (!item || !(item.name.trim() || item.cost !== null || Object.values(item.effects).some(Boolean))) return [];
    return [{ label: item.name.trim() || auxiliarySlots[slot], quantity: 1, cost: item.cost }];
  });
  const reforges = activeReforges(build).map(({ name, cost }) =>
    ({ label: name, quantity: 1, cost }));
  return [...items, ...reforges];
}
