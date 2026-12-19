import type { Build } from './model';
import type { Effects } from './workspace';

export const defaultCharacterLevel = 60;
export const characterNameLimit = 60;
export const characterNotesLimit = 500;
export const manualBonusLimit = 9999;
export const maxFitnessLevel = 50;

export const lifeSkills = [
  'Gathering', 'Fishing', 'Hunting', 'Cooking', 'Alchemy', 'Processing',
  'Training', 'Trading', 'Farming', 'Sailing', 'Bartering',
] as const;
export const lifeRanks = {
  Beginner: 10, Apprentice: 10, Skilled: 10, Professional: 10, Artisan: 10, Master: 30, Guru: 100,
} as const;
export const fitnessStats = {
  breath: { label: 'Breath', stat: 'stamina', unit: 'Stamina' },
  strength: { label: 'Strength', stat: 'weight', unit: 'LT' },
  health: { label: 'Health', stat: 'hp', unit: 'HP' },
} as const;
export const manualStats = {
  all: 'All AP', monster: 'Monster AP', human: 'Human damage', dr: 'Damage reduction',
  accuracy: 'Accuracy', evasion: 'Evasion', hp: 'Max HP',
} as const;

export const characterSources = {
  fitness: 'https://www.blackdesertfoundry.com/how-to-increase-stamina-healthmana/',
  strength: 'https://www.blackdesertfoundry.com/how-to-increase-weight-limit/',
  fitnessRoadmap: 'https://www.blackdesertfoundry.com/calpheon-ball-2026-notes/',
  life: 'https://www.sa.playblackdesert.com/es-mX/Wiki?wikiNo=447',
  family: 'https://www.youtube.com/watch?v=iJbKujKcMck',
  barter: 'https://www.blackdesertfoundry.com/bartering-guide/',
  specs: 'https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962',
};

export type LifeRank = keyof typeof lifeRanks;
export type Fitness = keyof typeof fitnessStats;
export type ManualStat = keyof typeof manualStats;

type LifeProgress = { rank: LifeRank; level: number };
type FitnessProgress = { level?: number; bonus?: number; resource?: number };
export type Character = {
  name?: string;
  notes?: string;
  level?: number;
  spec?: 'succession' | 'awakening';
  fitness?: Partial<Record<Fitness, FitnessProgress>>;
  life?: Partial<Record<typeof lifeSkills[number], LifeProgress>>;
  manual?: Partial<Record<ManualStat, number>>;
};

export function fixedSpecialization(className: string) {
  if (className === 'Shai') return 'Talent';
  if (['Archer', 'Scholar', 'Deadeye', 'Wukong', 'Seraph'].includes(className)) return 'Ascension';
  return undefined;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function entries(value: unknown, keys: readonly string[], valid: (key: string, entry: unknown) => boolean) {
  return value === undefined || (record(value) &&
    Object.entries(value).every(([key, entry]) => keys.includes(key) && valid(key, entry)));
}

function optionalText(value: unknown, max: number) {
  return value === undefined || (typeof value === 'string' && value.length <= max);
}

function integer(value: unknown, min: number, max: number) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function validFitnessBonus(stat: Fitness, value: unknown): value is number {
  return stat === 'strength'
    ? typeof value === 'number' && value >= 0 && value <= manualBonusLimit && /^\d+(\.\d{1,2})?$/.test(String(value))
    : integer(value, 0, manualBonusLimit);
}

export function validCharacter(value: unknown): boolean {
  return record(value) && optionalText(value.name, characterNameLimit) &&
    optionalText(value.notes, characterNotesLimit) &&
    (value.level === undefined || integer(value.level, 1, Number.MAX_SAFE_INTEGER)) &&
    (value.spec === undefined || value.spec === 'succession' || value.spec === 'awakening') &&
    entries(value.fitness, Object.keys(fitnessStats), (key, entry) =>
      record(entry) && (entry.level === undefined || integer(entry.level, 0, Number.MAX_SAFE_INTEGER)) &&
      (entry.bonus === undefined || validFitnessBonus(key as Fitness, entry.bonus)) &&
      (entry.resource === undefined || (key === 'health' && integer(entry.resource, 0, manualBonusLimit)))) &&
    entries(value.life, lifeSkills, (_, entry) => record(entry) && typeof entry.rank === 'string' &&
      Object.hasOwn(lifeRanks, entry.rank) && integer(entry.level, 1, lifeRanks[entry.rank as LifeRank])) &&
    entries(value.manual, Object.keys(manualStats), (_, amount) => integer(amount, 0, manualBonusLimit));
}

// Verified in the Dec 19 character-info reference. Strength 50 has no usable value.
export function fitnessBonus(key: Fitness, level?: number): number | undefined {
  if (level === undefined || level < 0 || level > maxFitnessLevel) return undefined;
  if (key === 'health') return 10 * Math.max(0, level - 1);
  if (key === 'strength') {
    if (level <= 9) return Math.max(0, 2 * (level - 1));
    if (level <= 28) return level + 9;
    if (level === 29) return 38.5;
    return level < maxFitnessLevel ? 40 : undefined;
  }
  if (level <= 11) return 25 * Math.max(0, level - 1);
  if (level <= 19) return 250 + 10 * (level - 11);
  if (level <= 28) return 370 + 10 * (level - 20);
  if (level === 29) return 475;
  if (level <= 40) return 500 + 10 * (level - 30);
  return 600 + 20 * (level - 40);
}

export function healthResourceBonus(level?: number): number | undefined {
  if (level === undefined || level < 0 || level > maxFitnessLevel) return undefined;
  if (level <= 10) return 10 * Math.max(0, level - 1);
  if (level <= 28) return 90 + 5 * (level - 10);
  if (level === 29) return 190;
  return 200 + 5 * (level - 30);
}

const lifeRankOffset: Record<LifeRank, number> = {
  Beginner: 0, Apprentice: 10, Skilled: 20, Professional: 30, Artisan: 40, Master: 50, Guru: 80,
};

export function rankMastery(build: Build, skill: typeof lifeSkills[number]): number {
  const progress = build.character?.life?.[skill];
  if (!progress || skill === 'Bartering') return 0;
  const level = lifeRankOffset[progress.rank] + progress.level;
  if (level === 1) return 0;
  if (level <= 11) return 5 * level + 5;
  if (level <= 40) return 10 * level - 50;
  return Math.min(800, 5 * level + 150);
}

export function characterEffects(build: Build): Effects {
  const character = build.character;
  if (!character) return {};
  const result: Effects = { ...character.manual };
  for (const key of Object.keys(fitnessStats) as Fitness[]) {
    const progress = character.fitness?.[key];
    const bonus = progress?.bonus ?? fitnessBonus(key, progress?.level);
    const stat = fitnessStats[key].stat;
    if (bonus !== undefined) result[stat] = (result[stat] ?? 0) + bonus;
  }
  const health = character.fitness?.health;
  const resource = health?.resource ?? healthResourceBonus(health?.level);
  if (resource !== undefined) result.resource = resource;
  return result;
}

export function characterCosts(_build: Build): { label: string; quantity: number; cost: number | null }[] {
  return [];
}
