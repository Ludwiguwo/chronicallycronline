import { validOutfitOrders } from '../shared/outfits.js';
import type { OrderTier, RegionCode } from '../shared/types.js';
import { classifyOutfit } from '../server/classifier.js';
import { parseOrderBook, type StoredOutfitRow } from '../server/scoring.js';
import {
  acquireRegionLockD1,
  getRegionOutfitsD1,
  insertSnapshotsD1,
  insertTradeEventsD1,
  pruneOldHistoryD1,
  recordSyncRunD1,
  releaseRegionLockD1,
  saveRegionOutfitsD1,
  updateSingleOutfitInChunkD1,
  type NewSnapshotInput,
  type NewTradeEventInput,
} from './d1-store.js';

const ARSHA_BASE = 'https://api.arsha.io/v2';
const PEARL_SUBCATEGORIES = [1, 2, 5] as const;

interface ArshaCategoryItem {
  name: string;
  id: number;
  currentStock: number;
  totalTrades: number;
  basePrice: number;
  mainCategory: number;
  subCategory: number;
}

interface ArshaItemDetail {
  name: string;
  id: number;
  sid: number;
  basePrice: number;
  currentStock: number;
  totalTrades: number;
  priceMin: number;
  priceMax: number;
  lastSoldPrice: number;
  lastSoldTime: number;
}

interface ArshaOrderResponse {
  name: string;
  id: number;
  sid: number;
  orders: OrderTier[];
}

interface ArshaHistoryResponse {
  history?: Record<string, number>;
}

class SubrequestBudget {
  remaining: number;
  constructor(limit: number) {
    this.remaining = limit;
  }
  consume(): boolean {
    if (this.remaining <= 0) return false;
    this.remaining--;
    return true;
  }
}

async function fetchJson<T>(
  url: string,
  budget: SubrequestBudget,
  timeoutMs = 11_000,
): Promise<{ ok: boolean; status: number; data: T | null }> {
  if (!budget.consume()) {
    return { ok: false, status: 429, data: null };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ChronicallyCronline-Worker/1.0',
      },
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchChunkResilient<T>(
  region: RegionCode,
  endpoint: 'item' | 'orders',
  ids: number[],
  budget: SubrequestBudget,
): Promise<T[]> {
  if (ids.length === 0 || budget.remaining <= 0) return [];
  const idParam = ids.join(',');
  const url =
    endpoint === 'orders'
      ? `${ARSHA_BASE}/${region}/orders?id=${idParam}&sid=${ids.map(() => 0).join(',')}&lang=en`
      : `${ARSHA_BASE}/${region}/item?id=${idParam}&lang=en`;

  const res = await fetchJson<T | T[]>(url, budget);
  if (res.ok && res.data) {
    return Array.isArray(res.data) ? res.data : [res.data];
  }

  // Only split if we have enough subrequest budget left (respecting Workers 50-subrequest free limit)
  if (ids.length <= 15 || budget.remaining < 4) {
    return [];
  }

  const mid = Math.floor(ids.length / 2);
  const left = await fetchChunkResilient<T>(region, endpoint, ids.slice(0, mid), budget);
  const right = await fetchChunkResilient<T>(region, endpoint, ids.slice(mid), budget);
  return [...left, ...right];
}

/**
 * Syncs one BDO region into Cloudflare D1 within Free-Tier CPU, subrequest, and D1 row limits.
 */
export async function syncRegionWorker(
  db: D1Database,
  region: RegionCode,
): Promise<{ ok: boolean; skipped?: boolean; enriched?: number; tradesDetected?: number; error?: string }> {
  const startedAt = Math.floor(Date.now() / 1000);
  const locked = await acquireRegionLockD1(db, region, startedAt, 75);
  if (!locked) {
    return { ok: true, skipped: true };
  }

  // Keep total external subrequests safely below Cloudflare Free tier 50/invocation limit
  const budget = new SubrequestBudget(36);

  try {
    // 1. Load existing region state from D1 (only 3 rows read!)
    const prevRows = await getRegionOutfitsD1(db, region);
    const prevMap = new Map<number, StoredOutfitRow>(
      prevRows.map((r) => [r.item_id, r]),
    );

    // 2. Fetch Pearl apparel sets catalog (3 subrequests in parallel)
    const catResults = await Promise.all(
      PEARL_SUBCATEGORIES.map(async (sub) => {
        const url = `${ARSHA_BASE}/${region}/category?mainCategory=55&subCategory=${sub}&lang=en`;
        const res = await fetchJson<ArshaCategoryItem[]>(url, budget, 14_000);
        if (!res.ok || !Array.isArray(res.data)) {
          throw new Error(
            `Failed to fetch Pearl category 55/${sub} for ${region.toUpperCase()} (HTTP ${res.status})`,
          );
        }
        return res.data;
      }),
    );

    const catMap = new Map<number, ArshaCategoryItem>();
    for (const list of catResults) {
      for (const item of list) {
        if (item && typeof item.id === 'number') {
          catMap.set(item.id, item);
        }
      }
    }
    const categories = [...catMap.values()];
    const nowCat = Math.floor(Date.now() / 1000);

    // Detect immediate Tier 1 trade deltas across ALL 1,660+ outfits
    const changedItemIds = new Set<number>();
    const newEvents: NewTradeEventInput[] = [];

    const mergedMap = new Map<number, StoredOutfitRow>();
    for (const c of categories) {
      const prev = prevMap.get(c.id);
      const nextTrades = prev ? Math.max(prev.total_trades, c.totalTrades) : c.totalTrades;

      if (prev && c.totalTrades > prev.total_trades) {
        const delta = c.totalTrades - prev.total_trades;
        if (delta > 0 && delta <= 500) {
          changedItemIds.add(c.id);
          newEvents.push({
            itemId: c.id,
            itemName: c.name,
            subCategory: c.subCategory,
            basePrice: c.basePrice,
            deltaTrades: delta,
            totalTrades: c.totalTrades,
            price: prev.last_sold_price || prev.price_max || c.basePrice,
            maxPriceBuyers: prev.max_price_buyers,
            lastSoldTime: prev.last_sold_time,
            detectedAt: nowCat,
          });
        }
      }

      mergedMap.set(c.id, {
        region,
        item_id: c.id,
        name: c.name,
        sub_category: c.subCategory,
        base_price: c.basePrice,
        price_min: prev?.price_min ?? 0,
        price_max: prev?.price_max ?? 0,
        last_sold_price: prev?.last_sold_price ?? 0,
        last_sold_time: prev?.last_sold_time ?? null,
        current_stock: c.currentStock,
        total_trades: nextTrades,
        max_price_buyers: prev?.max_price_buyers ?? null,
        total_buyers: prev?.total_buyers ?? null,
        total_sellers: prev?.total_sellers ?? null,
        orders_json: prev?.orders_json ?? null,
        item_synced_at: prev?.item_synced_at ?? null,
        orders_synced_at: prev?.orders_synced_at ?? null,
      });
    }

    // 3. Pick Tier 2 enrichment targets (all Premium + Event + Awakening + top Classic/Standard + active/changed)
    const classified = categories.map((c) => ({
      raw: c,
      meta: classifyOutfit(c.id, c.name, c.basePrice, c.subCategory),
    }));

    const targetMap = new Map<number, (typeof classified)[number]>();
    for (const entry of classified) {
      if (
        entry.meta.outfitTier === 'premium' ||
        entry.meta.outfitTier === 'event' ||
        entry.raw.subCategory === 5 ||
        entry.meta.outfitTier === 'awakening' ||
        entry.raw.currentStock > 0 ||
        changedItemIds.has(entry.raw.id)
      ) {
        targetMap.set(entry.raw.id, entry);
      }
    }

    const topClassic = classified
      .filter((e) => e.meta.outfitTier === 'classic' && !targetMap.has(e.raw.id))
      .sort((a, b) => b.raw.totalTrades - a.raw.totalTrades)
      .slice(0, 70);
    for (const e of topClassic) targetMap.set(e.raw.id, e);

    const topStandard = classified
      .filter((e) => e.meta.outfitTier === 'standard' && !targetMap.has(e.raw.id))
      .sort((a, b) => b.raw.totalTrades - a.raw.totalTrades)
      .slice(0, 25);
    for (const e of topStandard) targetMap.set(e.raw.id, e);

    const sortedTargets = [...targetMap.values()].sort((a, b) => {
      const rank = (t: string) =>
        t === 'premium' ? 0 : t === 'event' ? 1 : t === 'classic' ? 2 : 3;
      const d = rank(a.meta.outfitTier) - rank(b.meta.outfitTier);
      return d !== 0 ? d : b.raw.totalTrades - a.raw.totalTrades;
    });
    const targetIds = sortedTargets.map((t) => t.raw.id);

    // 4. Fetch /item and /orders in 100-item chunks (only ~8 subrequests total!)
    const BATCH_SIZE = 100;
    const itemDetails: ArshaItemDetail[] = [];
    const orderResponses: ArshaOrderResponse[] = [];

    for (let i = 0; i < targetIds.length; i += BATCH_SIZE) {
      const chunk = targetIds.slice(i, i + BATCH_SIZE);
      const [itemsBatch, ordersBatch] = await Promise.all([
        fetchChunkResilient<ArshaItemDetail>(region, 'item', chunk, budget),
        fetchChunkResilient<ArshaOrderResponse>(region, 'orders', chunk, budget),
      ]);
      itemDetails.push(...itemsBatch);
      orderResponses.push(...ordersBatch.filter(book => validOutfitOrders(book) && chunk.includes(book.id)));
    }

    const nowEnrich = Math.floor(Date.now() / 1000);

    // Merge /item details
    for (const d of itemDetails) {
      const row = mergedMap.get(d.id);
      if (!row) continue;

      if (d.totalTrades > row.total_trades) {
        const delta = d.totalTrades - row.total_trades;
        if (delta > 0 && delta <= 500) {
          newEvents.push({
            itemId: d.id,
            itemName: row.name,
            subCategory: row.sub_category,
            basePrice: d.basePrice || row.base_price,
            deltaTrades: delta,
            totalTrades: d.totalTrades,
            price: d.lastSoldPrice || d.priceMax || row.base_price,
            maxPriceBuyers: row.max_price_buyers,
            lastSoldTime: d.lastSoldTime > 0 ? d.lastSoldTime : row.last_sold_time,
            detectedAt: nowEnrich,
          });
        }
        row.total_trades = d.totalTrades;
      }

      if (d.basePrice > 0) row.base_price = d.basePrice;
      row.price_min = d.priceMin;
      row.price_max = d.priceMax;
      row.last_sold_price = d.lastSoldPrice;
      if (d.lastSoldTime > 0) row.last_sold_time = d.lastSoldTime;
      row.current_stock = d.currentStock;
      row.item_synced_at = nowEnrich;
    }

    // Merge /orders books
    for (const ord of orderResponses) {
      const row = mergedMap.get(ord.id);
      if (!row) continue;
      const parsed = parseOrderBook(
        ord.orders,
        row.base_price,
        row.price_max || row.base_price,
        row.last_sold_price || 0,
      );
      row.max_price_buyers = parsed.maxPriceBuyers;
      row.total_buyers = parsed.totalBuyers;
      row.total_sellers = parsed.totalSellers;
      row.orders_json = JSON.stringify(parsed.orders);
      row.orders_synced_at = nowEnrich;
    }

    // 5. Compute diff-only snapshots so D1 daily writes stay <5% of free tier
    const snapshotsToInsert: NewSnapshotInput[] = [];
    const isColdStart = prevRows.length === 0;

    for (const id of targetIds) {
      const next = mergedMap.get(id);
      if (!next || next.orders_synced_at === null) continue;
      const prev = prevMap.get(id);

      const changed =
        !prev ||
        prev.orders_synced_at === null ||
        prev.total_trades !== next.total_trades ||
        prev.max_price_buyers !== next.max_price_buyers ||
        prev.current_stock !== next.current_stock;

      if (changed) {
        snapshotsToInsert.push({
          itemId: next.item_id,
          recordedAt: nowEnrich,
          totalTrades: next.total_trades,
          currentStock: next.current_stock,
          maxPriceBuyers: next.max_price_buyers,
          totalBuyers: next.total_buyers,
          priceMax: next.price_max,
        });
      }
    }

    // On first cold start, seed top 66 highest-volume enriched items to stay well under D1 query limits
    const finalSnapshots = isColdStart
      ? snapshotsToInsert.slice(0, 66)
      : snapshotsToInsert;

    // 6. Persist to D1 cleanly
    const allRows = [...mergedMap.values()];
    await saveRegionOutfitsD1(db, region, allRows, nowEnrich);
    await insertTradeEventsD1(db, region, newEvents);
    await insertSnapshotsD1(db, region, finalSnapshots);

    const completedAt = Math.floor(Date.now() / 1000);
    const totalNewTrades = newEvents.reduce((s, e) => s + e.deltaTrades, 0);
    const status =
      orderResponses.length >= targetIds.length * 0.7 ? 'ok' : 'partial';

    await recordSyncRunD1(
      db,
      region,
      startedAt,
      completedAt,
      allRows.length,
      orderResponses.length,
      totalNewTrades,
      status,
      null,
    );

    // Opportunistically prune >14d history roughly once per hour (minute 0..9)
    if (new Date(completedAt * 1000).getUTCMinutes() < 10) {
      await pruneOldHistoryD1(db, completedAt);
    }

    await releaseRegionLockD1(db, region, null);
    return {
      ok: true,
      enriched: orderResponses.length,
      tradesDetected: totalNewTrades,
    };
  } catch (err) {
    const completedAt = Math.floor(Date.now() / 1000);
    const msg = err instanceof Error ? err.message : 'Unknown worker sync error';
    await recordSyncRunD1(db, region, startedAt, completedAt, 0, 0, 0, 'error', msg);
    await releaseRegionLockD1(db, region, msg);
    return { ok: false, error: msg };
  }
}

/**
 * Performs an immediate live refresh for a single outfit (when user opens the detail drawer).
 */
export async function refreshSingleOutfitWorker(
  db: D1Database,
  region: RegionCode,
  existingRow: StoredOutfitRow,
): Promise<{
  updatedRow: StoredOutfitRow;
  priceHistory: Array<{ timestamp: number; price: number }>;
}> {
  const budget = new SubrequestBudget(6);
  const itemId = existingRow.item_id;

  const [itemRes, orderRes, histRes] = await Promise.all([
    fetchJson<ArshaItemDetail | ArshaItemDetail[]>(
      `${ARSHA_BASE}/${region}/item?id=${itemId}&lang=en`,
      budget,
      10_000,
    ),
    fetchJson<ArshaOrderResponse | ArshaOrderResponse[]>(
      `${ARSHA_BASE}/${region}/orders?id=${itemId}&sid=0&lang=en`,
      budget,
      10_000,
    ),
    fetchJson<ArshaHistoryResponse>(
      `${ARSHA_BASE}/${region}/history?id=${itemId}&sid=0&lang=en`,
      budget,
      10_000,
    ),
  ]);

  const nowSec = Math.floor(Date.now() / 1000);
  const updated: StoredOutfitRow = { ...existingRow };
  const liveItem = itemRes.ok && itemRes.data
    ? Array.isArray(itemRes.data)
      ? itemRes.data[0] ?? null
      : itemRes.data
    : null;
  const liveOrdersObj = orderRes.ok && orderRes.data
    ? Array.isArray(orderRes.data)
      ? orderRes.data[0] ?? null
      : orderRes.data
    : null;

  let changed = false;

  if (liveItem) {
    if (liveItem.totalTrades > updated.total_trades) {
      const delta = liveItem.totalTrades - updated.total_trades;
      if (delta > 0 && delta <= 500) {
        await insertTradeEventsD1(db, region, [
          {
            itemId,
            itemName: updated.name,
            subCategory: updated.sub_category,
            basePrice: liveItem.basePrice || updated.base_price,
            deltaTrades: delta,
            totalTrades: liveItem.totalTrades,
            price: liveItem.lastSoldPrice || liveItem.priceMax || updated.base_price,
            maxPriceBuyers: updated.max_price_buyers,
            lastSoldTime: liveItem.lastSoldTime > 0 ? liveItem.lastSoldTime : updated.last_sold_time,
            detectedAt: nowSec,
          },
        ]);
      }
      updated.total_trades = liveItem.totalTrades;
      changed = true;
    }
    if (liveItem.basePrice > 0) updated.base_price = liveItem.basePrice;
    updated.price_min = liveItem.priceMin;
    updated.price_max = liveItem.priceMax;
    updated.last_sold_price = liveItem.lastSoldPrice;
    if (liveItem.lastSoldTime > 0) updated.last_sold_time = liveItem.lastSoldTime;
    updated.current_stock = liveItem.currentStock;
    updated.item_synced_at = nowSec;
  }

  if (validOutfitOrders(liveOrdersObj) && liveOrdersObj.id === itemId) {
    const parsed = parseOrderBook(
      liveOrdersObj.orders,
      updated.base_price,
      updated.price_max || updated.base_price,
      updated.last_sold_price || 0,
    );
    if (
      updated.max_price_buyers !== parsed.maxPriceBuyers ||
      updated.orders_synced_at === null
    ) {
      changed = true;
    }
    updated.max_price_buyers = parsed.maxPriceBuyers;
    updated.total_buyers = parsed.totalBuyers;
    updated.total_sellers = parsed.totalSellers;
    updated.orders_json = JSON.stringify(parsed.orders);
    updated.orders_synced_at = nowSec;
  }

  if (liveItem || liveOrdersObj) {
    await updateSingleOutfitInChunkD1(db, region, updated, nowSec);
    if (changed) {
      await insertSnapshotsD1(db, region, [
        {
          itemId,
          recordedAt: nowSec,
          totalTrades: updated.total_trades,
          currentStock: updated.current_stock,
          maxPriceBuyers: updated.max_price_buyers,
          totalBuyers: updated.total_buyers,
          priceMax: updated.price_max,
        },
      ]);
    }
  }

  const priceHistory: Array<{ timestamp: number; price: number }> = [];
  if (histRes.ok && histRes.data?.history) {
    for (const [tsStr, price] of Object.entries(histRes.data.history)) {
      const ts = Number(tsStr);
      if (Number.isFinite(ts) && Number.isFinite(price)) {
        priceHistory.push({
          timestamp: ts > 1e12 ? Math.floor(ts / 1000) : ts,
          price,
        });
      }
    }
    priceHistory.sort((a, b) => a.timestamp - b.timestamp);
  }

  return { updatedRow: updated, priceHistory };
}

export async function fetchPriceHistoryWorker(
  region: RegionCode,
  itemId: number,
): Promise<Array<{ timestamp: number; price: number }>> {
  const budget = new SubrequestBudget(2);
  const histRes = await fetchJson<ArshaHistoryResponse>(
    `${ARSHA_BASE}/${region}/history?id=${itemId}&sid=0&lang=en`,
    budget,
    8_000,
  );
  const priceHistory: Array<{ timestamp: number; price: number }> = [];
  if (histRes.ok && histRes.data?.history) {
    for (const [tsStr, price] of Object.entries(histRes.data.history)) {
      const ts = Number(tsStr);
      if (Number.isFinite(ts) && Number.isFinite(price)) {
        priceHistory.push({
          timestamp: ts > 1e12 ? Math.floor(ts / 1000) : ts,
          price,
        });
      }
    }
    priceHistory.sort((a, b) => a.timestamp - b.timestamp);
  }
  return priceHistory;
}
