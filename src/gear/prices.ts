import { useEffect, useState } from 'react';
import { WATCH_LIMIT, type Listing, type MarketQuotes } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { validMarket } from '../market/validation';
import { ingredients, resolve } from './equipment';
import { maxCost, type Piece } from './model';

export type Prices = Map<string, Listing>;
const key = (id: number, sid: number) => id + ':' + sid;

export function priceFor(piece: Piece, before: Piece, prices: Prices, region: RegionCode) {
  const gear = resolve(piece.equipment);
  if (!gear) return;
  const material = ingredients(before, piece);
  if (!material && (gear.step || !gear.tier.market)) return;
  const id = material?.id ?? gear.item.id;
  const sid = material ? 0 : gear.tier.level;
  const row = prices.get(key(id, sid));
  if (!row || row.id !== id || row.name !== (material?.name ?? gear.item.name) ||
      sid !== row.sid || sid !== row.minEnhance || sid !== row.maxEnhance || row.basePrice <= 0) return;
  const count = material?.count ?? 1;
  const cost = row.basePrice * count + (material ? before.cost : 0);
  if (cost > maxCost || !Number.isSafeInteger(cost)) return;
  const listing = row.name + ' (' + (sid ? '+' + sid : 'Base') + ')';
  const market = material ? undefined : { region, id, sid, listing };
  return { ...row, count, material, quoted: { ...piece, cost, market } };
}

type Snapshot = { region: RegionCode; ids: string; prices: Prices; failed: number; pending: boolean; at?: number; stale: boolean };
const blank = (region: RegionCode, ids: string): Snapshot =>
  ({ region, ids, prices: new Map(), pending: !!ids, failed: 0, stale: false });

export function usePrices(region: RegionCode, requested: number[]) {
  const ids = [...new Set(requested)].sort((a, b) => a - b).join(',');
  const [version, refresh] = useState(0);
  const [snapshot, setSnapshot] = useState(() => blank(region, ids));
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      const current = blank(region, ids);
      setSnapshot({ ...current });
      const remaining = ids ? ids.split(',') : [];
      while (remaining.length) {
        const query = new URLSearchParams({ ids: remaining.splice(0, WATCH_LIMIT).join(',') });
        try {
          const res = await fetch('/api/market?region=' + region + '&' + query, { signal: controller.signal });
          const payload: MarketQuotes = await res.json();
          if (!res.ok || !validMarket(payload, region, query)) throw new Error('Missing prices');
          current.prices = new Map(current.prices);
          for (const row of payload.variants) current.prices.set(key(row.id, row.sid), row);
          current.stale ||= payload.stale;
          current.at = Math.min(current.at ?? Infinity, payload.fetchedAt);
        } catch { current.failed++; }
        if (controller.signal.aborted) return;
        current.pending = !!remaining.length;
        setSnapshot({ ...current });
      }
    }
    void read();
    return () => controller.abort();
  }, [region, ids, version]);
  return { ...(snapshot.ids === ids && snapshot.region === region ? snapshot : blank(region, ids)),
    retry: () => refresh(v => v + 1) };
}
