import type { RegionCode } from '../../shared/types';
import { armorFacts, armorFactsSource } from './armorFacts';
import { auxiliaryCosts, auxiliaryEffects } from './auxiliary';
import { characterCosts, characterEffects } from './character';
import { resolve } from './equipment';
import type { Build, Piece } from './model';
import { presetReplacesSlot, presetsCosts, presetsEffects } from './presets';
import { progressCosts, progressEffects } from './progress';
import { solareEffects } from './solare';

export type WorkspaceProps = {
  draft: Build;
  builds: Build[];
  patch: (changes: Partial<Build>) => void;
  region: RegionCode;
  params: URLSearchParams;
  view: string;
};

export type Effects = Partial<Record<string, number>>;

const deadGodArmor = new Set([719897, 719898, 719899, 719900, 719955, 719956, 930601, 930602, 930603, 930604]);
const bossArmor = new Set([...deadGodArmor, 11013, 11101, 11017, 11014, 11102, 11015, 11103, 11016]);

export function equipmentDetails(piece: Piece) {
  const selection = piece.equipment;
  if (!selection || selection.caphras !== 0) return;
  const tier = armorFacts[selection.id]?.[selection.level];
  if (tier) return { ...tier, source: armorFactsSource };
}

type SetThreshold = { name: string; required: number; effects: Effects; source: string };
type BuildSetThreshold = SetThreshold & { pieces: number; active: boolean };
type EquipmentSet = {
  name: string; ids: Set<number>; includeSolare?: true; thresholds: Pick<SetThreshold, 'required' | 'effects'>[];
};

const equipmentSetDefinitions: EquipmentSet[] = [
  { name: 'Boss Gear', ids: bossArmor, includeSolare: true, thresholds: [
    { required: 3, effects: { stamina: 200 } },
    { required: 4, effects: { attackSpeedLevel: 1, castSpeedLevel: 1 } },
  ] },
  { name: "Dead God's Armor", ids: deadGodArmor, thresholds: [
    { required: 2, effects: { hp: 100, monsterDr: 10 } },
    { required: 3, effects: { hp: 300, monster: 7 } },
    { required: 4, effects: { hp: 150, stamina: 150 } },
  ] },
];

function describeThresholds({ name, thresholds }: EquipmentSet): SetThreshold[] {
  return thresholds.map(({ required, effects }) => ({ name, required, effects: { ...effects }, source: armorFactsSource }));
}

export function equipmentSetThresholds(piece: Piece): SetThreshold[] {
  const id = piece.equipment?.id;
  if (id === undefined) return [];
  return equipmentSetDefinitions.filter(set => set.ids.has(id)).flatMap(describeThresholds);
}

export function equipmentSets(build: Build): BuildSetThreshold[] {
  const armor = build.pieces.slice(3, 7);
  return equipmentSetDefinitions.flatMap(set => {
    const pieces = armor.filter(piece =>
      piece.solare ? set.includeSolare : piece.equipment && set.ids.has(piece.equipment.id)).length;
    return pieces ? describeThresholds(set).map(row => ({ ...row, pieces, active: pieces >= row.required })) : [];
  });
}

const statAliases = new Map([
  ['castingSpeed', 'castSpeed'],
  ['movementSpeed', 'moveSpeed'],
  ['crit', 'critRate'],
  ['itemDropRate', 'dropRate'],
  ['resistance', 'allResistance'],
  ['resource', 'mp'],
  ['mastery', 'lifeMastery'],
]);

function catalogStat(tier?: number, step?: number) {
  return tier === undefined && step === undefined ? undefined : (tier ?? 0) + (step ?? 0);
}

export function effects(build: Build): Effects {
  const total: Effects = {};
  const groups = [characterEffects(build), presetsEffects(build), progressEffects(build), auxiliaryEffects(build)];
  for (const set of equipmentSets(build)) {
    if (set.active) groups.push(set.effects);
  }
  for (const [slot, piece] of build.pieces.entries()) {
    if (presetReplacesSlot(build, slot)) continue;
    if (piece.solare) {
      groups.push(solareEffects(piece.solare));
      continue;
    }
    const entry = resolve(piece.equipment);
    if (!entry) continue;
    const details = equipmentDetails(piece);
    const { tier, step } = entry;
    // Legacy totals already include the armor's item Monster DR.
    groups.push({
      accuracy: details?.accuracy ?? catalogStat(tier.accuracy, step?.accuracy),
      evasion: details?.evasion ?? catalogStat(tier.evasion, step?.evasion),
      visibleDr: details?.reduction ?? catalogStat(tier.reduction, step?.reduction),
      hiddenEvasion: details?.hiddenEvasion,
      hiddenDr: details?.hiddenDr,
      hp: details?.hp,
      allResistance: details?.allResistance,
      mp: details?.mp,
      moveSpeedLevel: details?.moveSpeedLevel,
    });
  }
  for (const group of groups) {
    for (const [stat, amount] of Object.entries(group)) {
      const key = statAliases.get(stat) ?? stat;
      if (amount !== undefined) total[key] = (total[key] ?? 0) + amount;
    }
  }
  return total;
}

export function extraCosts(build: Build, region?: RegionCode): { label: string; quantity: number; cost: number | null }[] {
  return [
    ...characterCosts(build),
    ...presetsCosts(build, region),
    ...progressCosts(build),
    ...auxiliaryCosts(build),
  ];
}
