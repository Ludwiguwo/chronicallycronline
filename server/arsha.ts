import { validOutfitOrders } from '../shared/outfits.js';
import type { OrderTier, RegionCode } from '../shared/types.js';

const ARSHA_BASE = 'https://api.arsha.io/v2';

export interface ArshaCategoryItem {
  name: string;
  id: number;
  currentStock: number;
  totalTrades: number;
  basePrice: number;
  mainCategory: number;
  subCategory: number;
}

export interface ArshaItemDetail {
  name: string;
  id: number;
  sid: number;
  minEnhance: number;
  maxEnhance: number;
  basePrice: number;
  currentStock: number;
  totalTrades: number;
  priceMin: number;
  priceMax: number;
  lastSoldPrice: number;
  lastSoldTime: number;
}

export interface ArshaOrderResponse {
  name: string;
  id: number;
  sid: number;
  orders: OrderTier[];
}

interface ArshaHistoryResponse {
  name: string;
  id: number;
  sid: number;
  history: Record<string, number>;
}

const PEARL_OUTFIT_SUBCATEGORIES = [1, 2, 5] as const;

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 12_000,
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ChronicallyCronline/1.0',
      },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Tier 1 sync: Fetches all Male Apparel (Set), Female Apparel (Set), and Class-based/Event Sets
 * from Pearl Items (mainCategory=55). Fast, reliable, and always cached on Arsha.io.
 */
export async function fetchPearlOutfitCategories(
  region: RegionCode,
): Promise<ArshaCategoryItem[]> {
  const results = await Promise.all(
    PEARL_OUTFIT_SUBCATEGORIES.map(async (sub) => {
      const url = `${ARSHA_BASE}/${region}/category?mainCategory=55&subCategory=${sub}&lang=en`;
      const res = await fetchJsonWithTimeout<ArshaCategoryItem[]>(url, 15_000);
      if (!res.ok || !Array.isArray(res.data)) {
        throw new Error(
          `Failed to load Pearl category 55/${sub} for ${region.toUpperCase()} (HTTP ${res.status})`,
        );
      }
      return res.data;
    }),
  );

  // Deduplicate by item id just in case
  const map = new Map<number, ArshaCategoryItem>();
  for (const list of results) {
    for (const item of list) {
      if (item && typeof item.id === 'number') {
        map.set(item.id, item);
      }
    }
  }
  return [...map.values()];
}

/**
 * Fetches /item or /orders for a chunk of IDs.
 * If a single uncached/blocked ID inside a batch causes Arsha.io to return 500 (Imperva upstream block),
 * recursively binary-splits the chunk so all cached items still succeed cleanly!
 */
async function fetchChunkResilient<T>(
  region: RegionCode,
  endpoint: 'item' | 'orders',
  ids: number[],
  minSplitSize = 6,
): Promise<T[]> {
  if (ids.length === 0) return [];

  const idParam = ids.join(',');
  const url =
    endpoint === 'orders'
      ? `${ARSHA_BASE}/${region}/orders?id=${idParam}&sid=${ids.map(() => 0).join(',')}&lang=en`
      : `${ARSHA_BASE}/${region}/item?id=${idParam}&lang=en`;

  const res = await fetchJsonWithTimeout<T | T[]>(url, 12_000);
  if (res.ok && res.data) {
    return Array.isArray(res.data) ? res.data : [res.data];
  }

  // If a tiny chunk fails, skip it gracefully without blocking the rest of the scan
  if (ids.length <= minSplitSize) {
    return [];
  }

  const mid = Math.floor(ids.length / 2);
  await sleep(180);
  const left = await fetchChunkResilient<T>(
    region,
    endpoint,
    ids.slice(0, mid),
    minSplitSize,
  );
  await sleep(140);
  const right = await fetchChunkResilient<T>(
    region,
    endpoint,
    ids.slice(mid),
    minSplitSize,
  );
  return [...left, ...right];
}

export async function fetchItemsBatched(
  region: RegionCode,
  ids: number[],
  onProgress?: (done: number, total: number) => void,
): Promise<ArshaItemDetail[]> {
  const BATCH_SIZE = 50;
  const output: ArshaItemDetail[] = [];

  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const chunk = ids.slice(i, i + BATCH_SIZE);
    const batch = await fetchChunkResilient<ArshaItemDetail>(
      region,
      'item',
      chunk,
    );
    output.push(...batch);
    onProgress?.(Math.min(i + chunk.length, ids.length), ids.length);
    if (i + BATCH_SIZE < ids.length) {
      await sleep(110);
    }
  }
  return output;
}

export async function fetchOrdersBatched(
  region: RegionCode,
  ids: number[],
  onProgress?: (done: number, total: number) => void,
): Promise<ArshaOrderResponse[]> {
  const BATCH_SIZE = 50;
  const output: ArshaOrderResponse[] = [];

  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const chunk = ids.slice(i, i + BATCH_SIZE);
    const batch = await fetchChunkResilient<ArshaOrderResponse>(
      region,
      'orders',
      chunk,
    );
    output.push(...batch.filter(book => validOutfitOrders(book) && chunk.includes(book.id)));
    onProgress?.(Math.min(i + chunk.length, ids.length), ids.length);
    if (i + BATCH_SIZE < ids.length) {
      await sleep(110);
    }
  }
  return output;
}

export async function fetchSingleOutfitLive(
  region: RegionCode,
  itemId: number,
): Promise<{
  item: ArshaItemDetail | null;
  orders: OrderTier[] | null;
  priceHistory: Array<{ timestamp: number; price: number }>;
}> {
  const [itemRes, orderRes, histRes] = await Promise.all([
    fetchJsonWithTimeout<ArshaItemDetail | ArshaItemDetail[]>(
      `${ARSHA_BASE}/${region}/item?id=${itemId}&lang=en`,
      10_000,
    ),
    fetchJsonWithTimeout<ArshaOrderResponse | ArshaOrderResponse[]>(
      `${ARSHA_BASE}/${region}/orders?id=${itemId}&sid=0&lang=en`,
      10_000,
    ),
    fetchJsonWithTimeout<ArshaHistoryResponse>(
      `${ARSHA_BASE}/${region}/history?id=${itemId}&sid=0&lang=en`,
      10_000,
    ),
  ]);

  const item = itemRes.ok && itemRes.data
    ? Array.isArray(itemRes.data)
      ? itemRes.data[0] ?? null
      : itemRes.data
    : null;

  const orderObj = orderRes.ok && orderRes.data
    ? Array.isArray(orderRes.data)
      ? orderRes.data[0] ?? null
      : orderRes.data
    : null;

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

  return {
    item,
    orders: validOutfitOrders(orderObj) && orderObj.id === itemId ? orderObj.orders : null,
    priceHistory,
  };
}
