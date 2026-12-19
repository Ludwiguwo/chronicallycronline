import { WATCH_LIMIT, type MarketQuotes } from '../../shared/market';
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

type Quotes = ReturnType<typeof readQuotes>;

// A zone can exceed one market request. Keep complete batches when a
// sibling times out, and discard all replies after a region or zone change.
export function requestLootQuotes(region: RegionCode, ids: string, update: (result: Quotes | undefined) => void) {
  if (!ids) {
    update(null);
    return;
  }
  update(undefined);
  const controller = new AbortController();
  const available: NonNullable<Quotes>[] = [];
  function finish() {
    if (controller.signal.aborted) return;
    cancel();
    update(available.length ? {
      prices: new Map(available.flatMap(result => [...result.prices])),
      tiers: new Map(available.flatMap(result => [...result.tiers])),
      stale: available.some(result => result.stale),
      fetchedAt: Math.min(...available.map(result => result.fetchedAt)),
    } : null);
  }
  const timeout = setTimeout(finish, 12000);
  function cancel() {
    clearTimeout(timeout);
    controller.abort();
  }
  async function load(batch: number[]) {
    const response = await fetch('/api/market?region=' + region + '&ids=' + batch.join(','), { signal: controller.signal });
    const result = response.ok && readQuotes(await response.json(), region, batch);
    if (result && !controller.signal.aborted) available.push(result);
  }
  const pending = [...new Set(ids.split(',').map(Number))];
  const batches: Promise<void>[] = [];
  while (pending.length) batches.push(load(pending.splice(0, WATCH_LIMIT)));
  void Promise.allSettled(batches).then(finish);
  return cancel;
}

export function unitProceeds(price: number | undefined, bonus: typeof defaults) {
  return price ? sale(price, 1, 0, 0, bonusPercent(bonus))?.received : undefined;
}
