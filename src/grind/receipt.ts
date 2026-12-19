import { unpricedLoot, type Loot } from './model';
import { supplyTotals } from './supplies';

// Preserve half-millions and small corrections in the compact ledger.
// The complete whole-silver figures remain available beside the form.
export function shortSilver(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '-';
  const units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const;
  const amount = Math.abs(value);
  for (const [scale, suffix] of units) {
    if (amount >= scale) return Number((value / scale).toFixed(amount >= scale * 100 ? 1 : 2)) + suffix;
  }
  return value.toLocaleString();
}

export function incomplete(...items: Loot[]) {
  const loot = items.some(unpricedLoot);
  const supplies = items.some(s => supplyTotals(s.supplies).partial);
  if (supplies && loot) return 'Partial result / Missing loot and supply values';
  if (supplies) return 'Partial result / Missing supply prices or counts';
  return loot ? 'Unpriced loot excluded' : '';
}
