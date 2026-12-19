import type { RegionCode } from '../../shared/types';
import { equipmentById, type Equipment, type EquipmentTier } from '../gear/catalog';
import { forecast, startingPlan } from './model';
import { limits, validTarget, type Target } from './validation';

export const example: Target = { equipment: 747201, level: 9 };
export const origin = 'https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962';

// A return to a specific draft must keep its revision and original slot.
// The Gear planner validates the match again before considering a candidate.
function carryBuild(params: URLSearchParams, source?: URLSearchParams) {
  if (source?.get('from') !== 'gear' || source.get('region') !== params.get('region')) return;
  for (const key of ['from', 'rev', 'slot', 'target', 'spot', 'hand']) {
    const value = source.get(key);
    if (value) params.set(key, value);
  }
}

export function gearEstimate(region: RegionCode, plan: Target, source: URLSearchParams, amount: number) {
  const estimate = Math.ceil(amount);
  if (!Number.isSafeInteger(estimate) || estimate < 1 || estimate > 5e13) return;
  const params = new URLSearchParams({ region, equipment: String(plan.equipment), level: String(plan.level) });
  carryBuild(params, source);
  params.set('from', 'enhance');
  params.set('estimate', String(estimate));
  return '#/gear?' + params;
}

export function targetLink(tool: string, region: RegionCode, plan: Target, source?: URLSearchParams) {
  const params = new URLSearchParams({ region });
  carryBuild(params, source);
  if (tool === 'crons' && source?.get('region') === region && source.has('price') &&
      source.size === new Set(source.keys()).size && !source.has('target')) {
    for (const key of ['price', 'id', 'name', 'sid', 'stones', 'stock', 'at', 'stale']) {
      if (source.has(key)) params.set(key, source.get(key)!);
    }
  }
  for (const key of ['equipment', 'level', ...Object.keys(limits)] as (keyof Target)[]) {
    if (plan[key] !== undefined) params.set(key, String(plan[key]));
  }
  return '#/' + tool + '?' + params;
}

export function targetFromLink(params: URLSearchParams, region: RegionCode) {
  if (params.get('region') !== region || new Set(params.keys()).size !== params.size) return;
  const plan: Record<string, number> = {};
  for (const key of ['equipment', 'level', ...Object.keys(limits)]) {
    if (!params.has(key)) continue;
    const value = params.get(key)!;
    if (!/^\d+$/.test(value)) return;
    plan[key] = Number(value);
  }
  return validTarget(plan) && resolveTarget(plan) ? plan : undefined;
}

export function familyOf(item: Equipment) {
  const { name, slots } = item;
  if (name.includes('Sovereign ')) return 'sovereign';
  if (name.includes('Edana - ')) return 'edana';
  if (name.includes('Kharazad ')) return 'kharazad';
  if (name.includes('Ekleta ')) return 'ekleta';
  if (name.includes('Apeiron ')) return 'apeiron';
  if (name.includes('Blackstar ')) return 'blackstar';
  if (name.includes('Tuvala ')) return 'tuvala';
  if (/^(Fallen God's|Labreska's|Ator's|Dahn's) /.test(name)) return 'origin';
  if (name.startsWith('Preonne ')) return 'preonne';
  if (/^(Manos|Loggia|Geranoa) (Belt|Necklace|Earring|Ring)$/.test(name)) return 'lifeAccessory';
  if (name.endsWith(' Clothes') && item.tiers.length === 21) return 'lifeClothes';
  if (item.tiers.length === 6 && item.tiers[1].crons) return 'accessory';
  if (slots[0] <= 6 && item.tiers.length === 21 && !name.startsWith('Tranan ')) return 'equipment';
  return 'other';
}

export type Family = ReturnType<typeof familyOf>;

// Examples from the published rate tables, never added to a player's stack.
const examples: Partial<Record<Family, number[]>> = {
  sovereign: [0, 60, 75, 90, 100, 150, 210, 240, 270, 300, 300],
  edana: [0, 120, 150, 180, 210, 240, 270, 300, 310, 320, 350],
  kharazad: [0, 40, 60, 90, 130, 170, 200, 230, 260, 280, 300],
  ekleta: [0, 140, 155, 175, 195, 205, 220, 230, 265, 305, 310],
  apeiron: [0, 240, 250, 255, 260, 265, 280, 285, 300, 305, 310],
};

export function resolveTarget(plan: Target) {
  if (!validTarget(plan)) return;
  const item = equipmentById(plan.equipment);
  const tier = item?.tiers[plan.level];
  if (!item || !tier || tier.level !== plan.level || (plan.pity ?? 0) > (tier.pity ?? 0)) return;
  const family = familyOf(item);
  const previous = item.tiers[tier.level - 1];
  return { item, tier, family, previous } as const;
}

export type Selection = NonNullable<ReturnType<typeof resolveTarget>>;

export function chanceAt(tier: EquipmentTier, stacks: number) {
  if (!tier.chance || tier.chance === 100) return tier.chance;
  const cap = tier.softCap ?? Infinity;
  // Without a published cap, do not extrapolate into the soft-cap range.
  if (!tier.softCap && tier.chance * (1 + stacks / 10) > 70 && stacks > 0) return;
  const bonus = Math.min(cap, stacks) / 10 + Math.max(0, stacks - cap) / 50;
  return Math.min(90, tier.chance * (1 + bonus));
}

export function riskFor({ family, tier, previous }: Selection, protect: boolean) {
  const legacy = family === 'accessory' || family === 'lifeAccessory' ||
    (family === 'tuvala' && tier.level <= 5 && tier.chance !== 100);
  if (legacy && !protect) return { risk: 1, loss: 'Item destroyed on failure' };
  if (!previous?.level) return { risk: 0, loss: 'No lower level' };
  if (legacy) return { risk: .4, loss: '40% downgrade risk per protected failure' };
  if (protect) return { risk: 0, loss: 'Protected from level loss' };
  if (tier.crons) return { risk: 1, loss: 'Level drops on failure' };
  if (['blackstar', 'equipment', 'lifeClothes'].includes(family) && tier.level < 18)
    return { risk: 0, loss: 'No level loss' };
  return { risk: undefined, loss: 'Check failure penalties in game' };
}

export function evaluate(plan: Target, selection: Selection, unit: number, materials = 0, repair = 0) {
  const { tier, family } = selection;
  const protection = !!tier.crons && !plan.off && !plan.stone;
  const { loss, risk } = riskFor(selection, protection);
  const fixed = family === 'lifeAccessory' || family === 'lifeClothes' || family === 'preonne';
  const baseOnly = !tier.softCap && !['edana', 'ekleta', 'apeiron'].includes(family);
  const fs = plan.fs ?? examples[family]?.[tier.level] ?? 0;
  const left = (tier.pity ?? 0) - (plan.pity ?? 0);
  const certain = tier.chance === 100 || !!plan.stone || (!!tier.pity && !left);
  const stacked = !fixed && !baseOnly && !certain;
  // Unprotected attempts can gain different numbers of stacks. Let the
  // player set their actual gain when regrading on a different stack.
  const gain = !stacked ? 0 : protection ? 1 : plan.gain ??
    (['blackstar', 'equipment'].includes(family) ? Math.max(1, tier.level - 14) : 1);
  const probability = (failures: number) => certain ? 100 : chanceAt(tier, stacked ? fs + gain * failures : 0);
  const odds = probability(0);
  const complete = certain || (tier.pity && probability(left - 1) !== undefined);
  const result = odds && complete ? forecast({
    ...startingPlan, cap: tier.pity ?? 1, accrued: plan.pity ?? 0, attempts: plan.tries ?? 5,
    stones: protection ? tier.crons! : 0, materials: plan.stone ? 0 : materials, repair, unit,
  }, {
    chanceAt: n => probability(n)!, freeProtection: plan.crystals,
    downgradeRisk: risk, regrade: plan.regrade,
  }) : undefined;
  const nextCrons = protection && !certain && !plan.crystals ? tier.crons! : 0;
  return { fs, gain, stacked, fixed, baseOnly, nextCrons, protection, odds, result, loss, risk, certain, left };
}
