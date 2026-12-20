import { totals, type Build } from './model';
import { capBands, type CapBands } from './monsterCaps';
import { effects } from './workspace';

export { capBands, type CapBands };

export const defaultRetention = 5;

const belowThresholdRate = 0.02;

export function defaultHand(build: Build): 'ap' | 'aap' {
  return build.character?.spec === 'awakening' ? 'aap' : 'ap';
}

export function monsterAp(build: Build, hand: 'ap' | 'aap'): number | null {
  const sheet = totals(build);
  const extra = effects(build);
  const selected = hand === 'aap' ? sheet.aap : sheet.ap;
  const bracket = hand === 'aap' ? sheet.awakening : sheet.main;
  if (selected < 0 || bracket.bonus === null || bracket.monster === null) return null;
  const all = sheet.all + (extra.all ?? 0);
  const monster = sheet.monster + (extra.monster ?? 0);
  return selected + bracket.bonus + all + bracket.monster + monster;
}

export function scaledAp(total: number, cap: number | null, retention = defaultRetention): number {
  if (cap === null || total <= cap) return total;
  return cap + (total - cap) * retention / 100;
}

export function effectiveAp(total: number, first: number, cap: number, retention: number): number {
  const belowCap = Math.max(0, Math.min(cap, first - 1));
  const clamped = Math.max(0, total);
  const below = Math.min(clamped, belowCap);
  const full = Math.max(0, Math.min(clamped, cap) - belowCap);
  const above = Math.max(0, clamped - cap);
  return below * belowThresholdRate + full + above * retention / 100;
}
