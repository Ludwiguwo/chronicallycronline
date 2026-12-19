import type { MarketQuotes } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { itemFor } from './catalog';
import { MAX_UNIT } from './supplies';
import type { Supply } from './supplyTypes';

type Price = Pick<Supply, 'unit' | 'source' | 'checkedAt'>;

export function marketSupply(line: Supply) {
  return line.source !== 'manual' && line.source !== 'free' && !!itemFor(line.key)?.marketId;
}

// Supplies are purchased at the regional base price. The player's sale
// bonuses belong only on the loot side of the receipt.
export function supplyQuotes(value: unknown, region: RegionCode, keys: string[], now: number) {
  const snapshot = value as MarketQuotes;
  const quotes = new Map<string, Price>();
  if (snapshot?.region !== region || typeof snapshot.stale !== 'boolean' ||
      !Number.isSafeInteger(snapshot.fetchedAt) || snapshot.fetchedAt <= 0 ||
      snapshot.fetchedAt > now + 300_000 || !Array.isArray(snapshot.variants)) return quotes;
  for (const key of keys) {
    const item = itemFor(key);
    if (!item?.marketId) continue;
    const rows = snapshot.variants.filter(row => row?.id === item.marketId && row.sid === 0);
    const row = rows[0];
    if (rows.length !== 1 || row.name !== item.name || !Number.isSafeInteger(row.basePrice) ||
        row.basePrice <= 0 || row.basePrice > MAX_UNIT) continue;
    quotes.set(key, {
      unit: row.basePrice, checkedAt: snapshot.fetchedAt,
      source: snapshot.stale || now - snapshot.fetchedAt >= 30 * 60_000 ? 'stale' : 'market',
    });
  }
  return quotes;
}

// Apply only the prices we requested. A newer edit, preset, count, removed
// selection or a session saved while the request was in flight takes precedence.
export function mergeQuotes(lines: Supply[], requested: Supply[], quotes: Map<string, Price>, resetKey?: string) {
  return lines.map(line => {
    const old = requested.find(s => s.key === line.key);
    if (!old || (!marketSupply(line) && resetKey !== line.key) || line.source !== old.source || line.checkedAt !== old.checkedAt ||
        line.unit !== old.unit || line.name !== old.name) return line;
    const quote = quotes.get(line.key);
    if (!quote || (quote.checkedAt ?? 0) < (line.checkedAt ?? 0)) {
      return line.source === 'market' ? { ...line, source: 'stale' as const } : line;
    }
    return { ...line, ...quote };
  });
}
