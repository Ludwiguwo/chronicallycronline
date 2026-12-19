import { defaultCharacterLevel } from './character';
import type { Build } from './model';
import { journalGroups, olvia, type JournalEntry } from './progressJournals';
import { classPassiveRankEffects, classPassiveSkills, fameTiers, guildSkills, passiveSkillLimits } from './progressPassives';
import { legacyTreasureIndices, treasures } from './progressTreasures';
import { journals as legacyJournals } from './rewards';
import type { Effects } from './workspace';

export const passiveStats = {
  all: 'All AP', monster: 'Monster AP', human: 'Human damage', dr: 'Damage reduction', accuracy: 'Accuracy',
  evasion: 'Evasion', hp: 'Max HP', stamina: 'Max stamina', weight: 'Weight limit (LT)',
  attackSpeed: 'Attack speed (%)', castingSpeed: 'Casting speed (%)', movementSpeed: 'Movement speed (%)',
  critRate: 'Critical hit rate (%)', critDamage: 'Critical hit damage (%)',
};
export type PassiveStat = keyof typeof passiveStats;
export const maxManualClassPassives = 30;
export type ClassPassive = {
  skill?: string;
  name: string;
  rank: number;
  enabled: boolean;
  effects: Partial<Record<PassiveStat, number>>;
};
export type TreasureProgress = {
  pieceVersion?: 1;
  pieces?: number[];
  collected?: boolean;
  enhancement?: 'TET' | 'PEN';
};
export type Progress = {
  journals?: string[];
  guild?: Record<string, number>;
  fame?: number;
  fameSkills?: number[];
  classPassives?: Record<string, ClassPassive[]>;
  treasures?: Record<string, TreasureProgress>;
};

const journalIds = new Set(Object.values(journalGroups).flat().map(entry => entry.id));
const guildRankLimits = new Map(guildSkills.map(skill => [skill.id, skill.values.length]));
const fameIds = new Set<number>(fameTiers.filter(tier => 'stat' in tier).map(tier => tier.points));
const treasureById = new Map(treasures.map(treasure => [treasure.id, treasure]));

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function uniqueList(value: unknown, validItem: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && new Set(value).size === value.length && value.every(validItem);
}

function validClassPassiveRows(className: string, value: unknown): boolean {
  if (!className || className.length > 60 || !Array.isArray(value)) return false;
  const catalog = classPassiveSkills(className, true);
  if (value.length > maxManualClassPassives + catalog.length) return false;
  let manualCount = 0;
  return value.every(row => {
    if (!record(row) || typeof row.name !== 'string' || row.name.length > 80 ||
        typeof row.enabled !== 'boolean' || !record(row.effects)) return false;
    let maxRank = 99;
    if (row.skill === undefined) {
      manualCount += 1;
      if (manualCount > maxManualClassPassives) return false;
    } else {
      if (typeof row.skill !== 'string') return false;
      const skill = catalog.find(entry => entry.id === row.skill);
      const knownLimit = skill?.ranks.length ?? passiveSkillLimits.get(row.skill);
      if (knownLimit === undefined) return false;
      maxRank = knownLimit;
    }
    return integer(row.rank, 0, maxRank) &&
      Object.entries(row.effects).every(([stat, amount]) => Object.hasOwn(passiveStats, stat) &&
        typeof amount === 'number' && Number.isFinite(amount) && Math.abs(amount) <= 100_000);
  });
}

export function validProgress(value: unknown): boolean {
  if (!record(value)) return false;
  const { journals, guild, fame, fameSkills, classPassives, treasures: recordedTreasures } = value;
  return (journals === undefined || uniqueList(journals, item => typeof item === 'string' && journalIds.has(item))) &&
    (guild === undefined || (record(guild) && Object.entries(guild).every(([id, rank]) =>
      guildRankLimits.has(id) && integer(rank, 0, guildRankLimits.get(id)!)))) &&
    (fame === undefined || integer(fame, -2_000_000, Number.MAX_SAFE_INTEGER)) &&
    (fameSkills === undefined || uniqueList(fameSkills, item => typeof item === 'number' && fameIds.has(item))) &&
    (classPassives === undefined || (record(classPassives) && Object.entries(classPassives).every(
      ([className, rows]) => validClassPassiveRows(className, rows),
    ))) &&
    (recordedTreasures === undefined || (record(recordedTreasures) && Object.entries(recordedTreasures).every(([id, entry]) => {
      const treasure = treasureById.get(id);
      if (!treasure || !record(entry)) return false;
      const previous = entry.pieceVersion === undefined ? legacyTreasureIndices[id] : undefined;
      const count = previous?.length ?? treasure.pieces.length;
      return (entry.pieceVersion === undefined || entry.pieceVersion === 1) &&
        (entry.pieces === undefined || uniqueList(entry.pieces, item => integer(item, 0, count - 1))) &&
        (entry.collected === undefined || typeof entry.collected === 'boolean') &&
        (entry.enhancement === undefined || (id === 'trina' && (entry.enhancement === 'TET' || entry.enhancement === 'PEN')));
    })));
}

export function currentTreasureProgress(id: string, entry?: TreasureProgress): TreasureProgress {
  const priorIndices = legacyTreasureIndices[id];
  if (entry?.pieceVersion === 1 || !priorIndices) return entry ?? {};
  const pieces = (entry?.pieces ?? []).flatMap(index => {
    const currentIndex = priorIndices[index];
    return typeof currentIndex === 'number' ? [currentIndex] : [];
  });
  return { ...entry, pieceVersion: 1, pieces };
}

function merge(total: Effects, addition: Effects) {
  for (const [stat, amount] of Object.entries(addition)) {
    if (amount !== undefined) total[stat] = (total[stat] ?? 0) + amount;
  }
}

export function journalSelection(build: Build): Set<string> {
  const selected = new Set(build.progress?.journals);
  for (const [key, entries] of Object.entries(journalGroups)) {
    if (!build.claimed?.includes(key)) continue;
    if (key === 'olvia') {
      if (!entries.some(entry => selected.has(entry.id))) selected.add(olvia.id);
    } else {
      for (const entry of entries) selected.add(entry.id);
    }
  }
  return selected;
}

export function journalEffects(selected: ReadonlySet<string>): Effects {
  const total: Effects = {};
  const independent: JournalEntry[] = [...journalGroups.bartali, ...journalGroups.kzarka, ...journalGroups.anniversary];
  for (const entry of independent) if (selected.has(entry.id)) merge(total, entry.effects);
  if (journalGroups.olvia.some(entry => selected.has(entry.id))) merge(total, olvia.effects);
  return total;
}

export function progressSheetAdjustments(build: Build): { ap: number; dp: number } {
  const total = journalEffects(journalSelection(build));
  let ap = total.ap ?? 0;
  let dp = total.dp ?? 0;
  for (const reward of legacyJournals) {
    if (!build.claimed?.includes(reward.id)) continue;
    ap -= reward.ap;
    dp -= reward.dp;
  }
  return { ap, dp };
}

export function changesForJournals(build: Build, selected: ReadonlySet<string>): Partial<Build> {
  const claimed = (build.claimed ?? []).filter(id => !Object.hasOwn(journalGroups, id));
  for (const [key, entries] of Object.entries(journalGroups)) {
    if (key === 'olvia' ? entries.some(entry => selected.has(entry.id)) : entries.every(entry => selected.has(entry.id))) {
      claimed.push(key);
    }
  }
  return { claimed, progress: { ...build.progress, journals: [...selected] } };
}

export function availableClassPassives(build: Build) {
  const level = build.character?.level ?? defaultCharacterLevel;
  return classPassiveSkills(build.className ?? 'Warrior', build.character?.spec === 'succession')
    .map(skill => {
      const firstLocked = skill.ranks.findIndex(([required]) => required > level);
      return { ...skill, maxRank: firstLocked === -1 ? skill.ranks.length : firstLocked };
    });
}

export function passiveEffects(build: Build): Effects {
  const progress = build.progress;
  const total: Effects = {};
  for (const skill of guildSkills) {
    const rank = progress?.guild?.[skill.id] ?? 0;
    if (rank > 0) merge(total, { [skill.stat]: skill.values[rank - 1] });
  }
  for (const tier of fameTiers) {
    if ('stat' in tier && (progress?.fame ?? 0) >= tier.points && progress?.fameSkills?.includes(tier.points)) {
      merge(total, { [tier.stat]: tier.amount });
    }
  }
  const className = build.className ?? 'Warrior';
  const catalog = availableClassPassives(build);
  const applied = new Set<string>();
  for (const row of progress?.classPassives?.[className] ?? []) {
    if (!row.enabled || row.rank <= 0) continue;
    if (row.skill) {
      const skill = catalog.find(entry => entry.id === row.skill);
      if (!skill || applied.has(skill.id)) continue;
      const rank = Math.min(row.rank, skill.maxRank);
      if (rank) merge(total, classPassiveRankEffects(skill, rank));
      applied.add(skill.id);
    } else if (row.name.trim()) {
      merge(total, row.effects);
    }
  }
  return total;
}

export function progressEffects(build: Build): Effects {
  const effects = journalEffects(journalSelection(build));
  delete effects.ap;
  if (effects.dp) effects.dr = effects.dp;
  delete effects.dp;
  merge(effects, passiveEffects(build));
  return effects;
}

export function progressCosts(_build: Build): { label: string; quantity: number; cost: number | null }[] {
  return [];
}
