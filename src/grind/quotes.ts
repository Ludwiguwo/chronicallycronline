import type { MarketQuotes } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { sale } from '../market/tax';
import type { defaults } from '../market/validation';

export function bonusPercent(bonus: typeof defaults) {
  return (bonus.valuePack ? 30 : 0) + (bonus.ring ? 5 : 0) + bonus.extra;
}

// Only plain (sid 0) drops are suggested. Keep absent and zero quotes distinct.
export function readQuotes(value: unknown, region: RegionCode, ids: number[]) {
  const snapshot = value as MarketQuotes;
  if (!snapshot || snapshot.region !== region || !Array.isArray(snapshot.variants) ||
      typeof snapshot.stale !== 'boolean' || !Number.isSafeInteger(snapshot.fetchedAt) ||
      snapshot.fetchedAt <= 0 || snapshot.fetchedAt > Date.now() + 300_000) return null;
  const prices = new Map<number, number>();
  for (const row of snapshot.variants) {
    if (row && row.sid === 0 && ids.includes(row.id) &&
        Number.isSafeInteger(row.basePrice) && row.basePrice >= 0 && row.basePrice <= 1e15) {
      prices.set(row.id, row.basePrice);
    }
  }
  return { prices, fetchedAt: snapshot.fetchedAt, stale: snapshot.stale };
}

export function unitProceeds(price: number | undefined, bonus: typeof defaults) {
  return price ? sale(price, 1, 0, 0, bonusPercent(bonus))?.received : undefined;
}
