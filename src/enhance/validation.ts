import { REGIONS } from '../../shared/types';
import { identified } from '../gear/identity';
import { yieldFor, caphras, presets, startingCaphras, startingCrons, startingPlan } from './model';

const integer = (v: number, max: number, min = 0) => Number.isSafeInteger(v) && v >= min && v <= max;
const pct = (v: number) => Number.isFinite(v) && v >= 0 && v <= 100;

// Keep equipment separate from both the original manual plan and the outfit
// quote. Backups and old links can continue to restore those independently.
export type Target = {
  equipment: number; level: number; fs?: number; pity?: number; tries?: number;
  off?: number; stone?: number; heat?: number; crystals?: number; gain?: number; purchase?: number;
  materials?: number; repair?: number; regrade?: number; unit?: number;
};

export const limits = {
  fs: 10000, pity: 1000, tries: 1001, off: 1, stone: 1, heat: 2, crystals: 1000, purchase: 2,
  gain: 100, materials: 1e12, repair: 1e12, regrade: 5e13, unit: 50_000_000,
};

export function validTarget(value: unknown): value is Target {
  const p = value as Target;
  const item = p && identified(p.equipment);
  if (!item || !integer(p.level, 25) || !item.labels[p.level]) return false;
  if (p.stone || p.heat || p.crystals) {
    if (!/^(Fallen God's|Labreska's|Ator's|Dahn's) /.test(item.name)) return false;
    if ((p.stone || p.heat) && (p.level !== 3 || (p.stone && p.heat))) return false;
    if (p.crystals && (p.level !== 4 || p.off)) return false;
  }
  return (p.level > 0 || !p.pity) &&
    Object.entries(limits).every(([key, max]) => {
      const n = p[key as keyof Target];
      return n === undefined || integer(n, max, key === 'tries' ? 1 : 0);
    });
}

export function validPlan(value: unknown) {
  const p = value as typeof startingPlan;
  if (!p || typeof p.preset !== 'string') return false;
  const matched = p.preset === 'Custom' || (Object.hasOwn(presets, p.preset) &&
    presets[p.preset][0] === p.cap && presets[p.preset][1] === p.stones);
  return matched && (p.protected === undefined || typeof p.protected === 'boolean') && pct(p.chance) && pct(p.gain) && integer(p.cap, 1000, 1) &&
    integer(p.accrued, p.cap) && integer(p.attempts, 1001, 1) &&
    integer(p.stones, 100_000) && integer(p.unit, 50_000_000) &&
    integer(p.materials, 1e12) && integer(p.repair, 1e12);
}

export function validCrons(value: unknown) {
  const p = value as typeof startingCrons;
  return !!p && typeof p.name === 'string' && p.name.length <= 280 &&
    (p.mask === undefined || (integer(p.mask, 127, 1) && yieldFor(p.mask) === p.stones)) &&
    (p.id === undefined || integer(p.id, Number.MAX_SAFE_INTEGER, 1)) &&
    (p.stock === undefined || integer(p.stock, Number.MAX_SAFE_INTEGER)) &&
    (p.checked === undefined || integer(p.checked, 8.64e15, 1)) &&
    (p.stale === undefined || typeof p.stale === 'boolean') &&
    (p.confirmed === undefined || typeof p.confirmed === 'boolean') &&
    integer(p.price, 50e9) && integer(p.stones, 100_000, 1) &&
    integer(p.vendor, 50_000_000, 1) && integer(p.target, 100_000_000, 1) &&
    integer(p.owned, 100_000_000);
}

export function validCaphras(value: unknown) {
  const p = value as typeof startingCaphras;
  return !!p && typeof p.gear === 'string' &&
    integer(p.from, 19) && integer(p.to, 20, p.from + 1) &&
    (p.gear === 'Custom' ? p.progress === 0 :
      Object.hasOwn(caphras, p.gear) && integer(p.progress, caphras[p.gear][p.from] - 1)) &&
    integer(p.manual, 1e7) && integer(p.owned, 1e7) && integer(p.price, 1e8);
}

export const validators: Record<string, (v: unknown) => boolean> = Object.fromEntries(
  REGIONS.flatMap(({ code }) => [
    ['enhance.' + code, validPlan], ['enhanceTarget.' + code, validTarget],
    ['crons.' + code, validCrons], ['caphras.' + code, validCaphras],
  ]),
);
