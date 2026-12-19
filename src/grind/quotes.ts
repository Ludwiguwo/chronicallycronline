import type { MarketQuotes } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { bonusPercent, sale } from '../market/tax';
import type { defaults } from '../market/validation';

export { bonusPercent };

// Preserve plain quotes for v1 files. Never apply a base price to an enhanced item.
export function readQuotes(value: unknown, region: RegionCode, ids: number[]) {
  const snapshot = value as MarketQuotes;
  if (!snapshot || snapshot.region !== region || !Array.isArray(snapshot.variants) ||
      typeof snapshot.stale !== 'boolean' || !Number.isSafeInteger(snapshot.fetchedAt) ||
      snapshot.fetchedAt <= 0 || snapshot.fetchedAt > Date.now() + 300_000) return null;
  const prices = new Map<number, number>();
  const tiers = new Map<string, number>();
  for (const row of snapshot.variants) {
    if (row && Number.isInteger(row.sid) && row.sid >= 0 && row.sid <= 99 && ids.includes(row.id) &&
        Number.isSafeInteger(row.basePrice) && row.basePrice >= 0 && row.basePrice <= 1e15) {
      tiers.set(row.id + '/' + row.sid, row.basePrice);
      if (!row.sid) prices.set(row.id, row.basePrice);
    }
  }
  return { prices, tiers, fetchedAt: snapshot.fetchedAt, stale: snapshot.stale };
}

export function unitProceeds(price: number | undefined, bonus: typeof defaults) {
  return price ? sale(price, 1, 0, 0, bonusPercent(bonus))?.received : undefined;
}
