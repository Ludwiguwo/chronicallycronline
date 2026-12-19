import { VALID_REGIONS, type RegionCode, type OrderTier } from '../shared/types.js';
import {
  MARKET_PAGE_SIZE, WATCH_LIMIT, type CatalogItem, type Listing, type MarketDetail,
  type MarketItem, type MarketQuotes, type MarketResults,
} from '../shared/market.js';

type ResponseBody = MarketResults | MarketDetail | MarketQuotes | { error: string };
type Cached<T> = { value: T; fetchedAt: number };

const integer = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0;
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const validId = (v: string) => /^[1-9]\d{0,8}$/.test(v);

function baseItem(raw: unknown): MarketItem | undefined {
  if (!record(raw)) return;
  const { id, name, currentStock, totalTrades, basePrice } = raw;
  if (!integer(id) || !validId(String(id)) || typeof name !== 'string' || name === 'NONAME' ||
      !name.trim() || name.length > 256 || !integer(basePrice) || !basePrice ||
      !integer(currentStock) || !integer(totalTrades)) return;
  return { id, name, currentStock, totalTrades, basePrice };
}

function catalog(data: unknown): CatalogItem[] {
  if (!Array.isArray(data)) throw new Error('Invalid catalog');
  const items: CatalogItem[] = [];
  for (const raw of data) {
    const item = baseItem(raw);
    if (item && integer(raw.mainCategory)) items.push({ ...item, mainCategory: raw.mainCategory });
  }
  if (!items.length) throw new Error('Empty catalog');
  return items.sort((a, b) => b.totalTrades - a.totalTrades);
}

function listings(data: unknown, ids: number[]): Listing[] {
  const values: unknown[] = Array.isArray(data) ? data.flat() : [data];
  const variants: Listing[] = [];
  for (const raw of values) {
    const item = baseItem(raw);
    if (!item || !ids.includes(item.id) || !record(raw)) continue;
    const { sid, minEnhance, maxEnhance, priceMin, priceMax, lastSoldPrice, lastSoldTime } = raw;
    if (!integer(sid) || sid > 99 || !integer(minEnhance) || !integer(maxEnhance) ||
        !integer(priceMin) || !integer(priceMax) || !integer(lastSoldPrice) || !integer(lastSoldTime)) continue;
    variants.push({ ...item, sid, minEnhance, maxEnhance, priceMin, priceMax, lastSoldPrice, lastSoldTime });
  }
  if (!variants.length && !(record(data) && data.name === 'NONAME' && data.id === ids[0])) {
    throw new Error('Invalid listing');
  }
  return variants.sort((a, b) => a.sid - b.sid);
}

function orderBook(data: unknown, id: number, sid: number): OrderTier[] | null {
  if (!record(data) || data.id !== id || data.sid !== sid || !Array.isArray(data.orders)) return null;
  const result: OrderTier[] = [];
  for (const order of data.orders) {
    if (!record(order) || !integer(order.price) || !integer(order.buyers) || !integer(order.sellers)) return null;
    if (order.buyers || order.sellers) result.push({ price: order.price, buyers: order.buyers, sellers: order.sellers });
  }
  return result.sort((a,b) => b.price - a.price);
}

function prices(data: unknown, id: number, sid: number): MarketDetail['history'] {
  if (!record(data) || data.id !== id || data.sid !== sid || !record(data.history)) return null;
  const result: NonNullable<MarketDetail['history']> = [];
  for (const [key, price] of Object.entries(data.history)) {
    const timestamp = Number(key) < 1e12 ? Number(key) * 1000 : Number(key);
    if (integer(timestamp) && timestamp > 0 && timestamp < 8.64e15 && integer(price) && price) {
      result.push({ timestamp, price });
    }
  }
  return result.sort((a,b) => a.timestamp - b.timestamp).slice(-180);
}

async function arsha(path: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch('https://api.arsha.io/v2/' + path, { signal: controller.signal });
    if (!response.ok) throw new Error('Market unavailable');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Bounded, process/isolate-local cache. Keep a dated fallback for short upstream outages.
function cache<T>(capacity: number, ttlMs: number) {
  const entries = new Map<string, Cached<T>>();
  return async (key: string, load: () => Promise<T>) => {
    const old = entries.get(key);
    if (old && Date.now() - old.fetchedAt < ttlMs) return { ...old, stale: false };
    try {
      const current = { value: await load(), fetchedAt: Date.now() };
      entries.delete(key);
      if (entries.size >= capacity) entries.delete(entries.keys().next().value!);
      entries.set(key, current);
      return { ...current, stale: false };
    } catch (error) {
      if (old && Date.now() - old.fetchedAt < 30 * 60_000) return { ...old, stale: true };
      throw error;
    }
  };
}

export function createMarketHandler(request = arsha) {
  const search = cache<CatalogItem[]>(2, 5 * 60_000);
  const quotes = cache<Listing[]>(64, 60_000);
  const details = cache<Pick<MarketDetail, 'variants' | 'orders' | 'history'>>(100, 60_000);

  async function lookup(query: URLSearchParams): Promise<ResponseBody> {
    const region = query.get('region') as RegionCode;
    if (!VALID_REGIONS.has(region) || query.getAll('region').length !== 1) return { error: 'Invalid market region' };
    if (['id', 'ids', 'sid', 'q', 'page'].some(key => query.getAll(key).length > 1)) {
      return { error: 'Repeated query parameter' };
    }
    const id = query.get('id');
    const ids = query.get('ids');
    const sid = query.get('sid') ?? '0';
    if (id !== null) {
      if (!validId(id) || !/^\d{1,2}$/.test(sid) || ids !== null) return { error: 'Invalid item or listing' };
      const path = `id=${id}&sid=${Number(sid)}&lang=en`;
      const { value, stale, fetchedAt } = await details(region + path, async () => {
        const [item, book, history] = await Promise.all([
          request(`${region}/item?id=${id}&lang=en`),
          request(`${region}/orders?${path}`).catch(() => null),
          request(`${region}/history?${path}`).catch(() => null),
        ]);
        const variants = listings(item, [Number(id)]);
        const available = variants.some(v => v.sid === Number(sid));
        return {
          variants,
          orders: available ? orderBook(book, Number(id), Number(sid)) : null,
          history: available ? prices(history, Number(id), Number(sid)) : null,
        };
      });
      if (!value.variants.length) return { error: 'Item unavailable in this market' };
      return { region, stale, fetchedAt, ...value };
    }
    if (query.has('sid')) return { error: 'Missing item ID' };
    if (ids !== null) {
      const batch = ids.split(',');
      if (batch.length > WATCH_LIMIT || !batch.every(validId)) return { error: 'Invalid watchlist' };
      const path = `${region}/item?id=${ids}&lang=en`;
      const { value, stale, fetchedAt } = await quotes(path, async () => listings(await request(path), batch.map(Number)));
      return { region, stale, fetchedAt, variants: value };
    }
    const q = (query.get('q') ?? '').trim().toLowerCase();
    const page = query.get('page') ?? '1';
    if (q.length > 128 || !/^[1-9]\d{0,3}$/.test(page)) return { error: 'Invalid search or page' };
    const { value, stale, fetchedAt } = await search(region, async () => catalog(await request(`${region}/market?lang=en`)));
    const words = q.split(/\s+/);
    const results = !q ? value : value.filter(item => {
      const name = item.name.toLowerCase();
      return String(item.id) === q || words.every(word => name.includes(word));
    }).sort((a,b) => Number(b.name.toLowerCase() === q) - Number(a.name.toLowerCase() === q));
    const offset = (Number(page) - 1) * MARKET_PAGE_SIZE;
    return { region, stale, fetchedAt, items: results.slice(offset, offset + MARKET_PAGE_SIZE), total: results.length };
  }

  return async (query: URLSearchParams) => {
    try {
      const body = await lookup(query);
      const status = 'error' in body ? (body.error.startsWith('Item unavailable') ? 404 : 400) : 200;
      return { status, body };
    } catch {
      return { status: 502, body: { error: 'Regional market unavailable. Try again shortly.' } };
    }
  };
}

export const marketHandler = createMarketHandler();
