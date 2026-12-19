import { dropIds } from '../shared/dropIds.js';
import type { VolumeStore, sqliteVolume } from './marketVolume.js';
import { REGIONS, VALID_REGIONS, type RegionCode, type OrderTier } from '../shared/types.js';
import {
  MARKET_PAGE_SIZE, WATCH_LIMIT, WRAITH_GROUP, type CatalogItem, type DropPrices, type Listing, type MarketDetail,
  type MarketItem, type MarketQuotes, type MarketResults,
} from '../shared/market.js';

const dropCatalog = new Set(Object.values(dropIds).flat());

// Agent's Awakening debuted on Dec 17. Only regional listings with actual
// positive base-tier quotes supplement a lagging category index.
const wraith = new Map([
  [731131, 'Blackstar'], [933202, 'Dandelion'], [933201, 'Wailing'],
  [933203, 'Whispering'], [933210, 'Dragon Slayer'], [933211, "Hughol's"],
].map(([id, family]) => [Number(id), family + ' Wraith Scythe'] as const));
const wraithIds = [...wraith.keys()];

type ResponseBody = DropPrices | MarketResults | MarketDetail | MarketQuotes | { error: string };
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
    if (item && integer(raw.mainCategory)) items.push({
      ...item, mainCategory: raw.mainCategory, subCategory: integer(raw.subCategory) ? raw.subCategory : undefined,
    });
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
    if (!record(order) || !integer(order.price) || !order.price || result.some(row => row.price === order.price) || !integer(order.buyers) || !integer(order.sellers)) return null;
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

  async function lookup(query: URLSearchParams, observe?: VolumeStore): Promise<ResponseBody> {
    const region = query.get('region') as RegionCode;
    if (!VALID_REGIONS.has(region) || query.getAll('region').length !== 1) return { error: 'Invalid market region' };
    if (['id', 'ids', 'sid', 'q', 'page', 'main', 'sub', 'stock', 'sort', 'dir', 'match'].some(key => query.getAll(key).length > 1)) {
      return { error: 'Repeated query parameter' };
    }
    const exactFirst = query.has('match');
    if (exactFirst && (query.get('match') !== 'exactFirst' || !query.has('q') ||
        query.has('id') || query.has('ids'))) return { error: 'Invalid search match' };
    if (query.has('grind') && (query.get('grind') !== 'prices' || query.size !== 2)) {
      return { error: 'Invalid price selection' };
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
      const listing = value.variants.find(v => v.sid === Number(sid));
      const volume = !stale && observe && listing ? await observe(region, listing, fetchedAt).catch(() => null) : null;
      return { region, stale, fetchedAt, ...value, sid: Number(sid), volume };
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
    const main = query.get('main');
    const sub = query.get('sub');
    const stock = query.get('stock') ?? '';
    const sort = query.get('sort') ?? 'trades';
    const dir = query.get('dir') ?? (sort === 'name' || sort === 'price' ? 'asc' : 'desc');
    if ((main !== null && !validId(main)) || (sub !== null && (!main || !validId(sub))) ||
      !['asc', 'desc'].includes(dir) || !['', 'listed', 'empty'].includes(stock) || !['trades', 'price', 'stock', 'name'].includes(sort)) {
      return { error: 'Invalid category, stock or sort' };
    }
    let { value, stale, fetchedAt } = await search(region, async () => catalog(await request(`${region}/market?lang=en`)));
    if (query.has('grind')) {
      // The public catalog gives the base tier only. One cached regional
      // read covers every zone. No per-player item lists enter this route.
      const prices: [number, number][] = value.filter(item => dropCatalog.has(item.id)).map(item => [item.id, item.basePrice]);
      return { region, stale, fetchedAt, prices };
    }
    const words = q.split(/\s+/);
    const wraithGroup = value.find(row => row.mainCategory === 10 && row.subCategory &&
      wraith.get(row.id) === row.name)?.subCategory ?? WRAITH_GROUP;
    if (main === '10' || (!main && q.length >= 2 && wraithIds.some(id =>
        q === String(id) || words.every(word => wraith.get(id)!.toLowerCase().includes(word))))) {
      const indexed = value.filter(item => wraith.has(item.id));
      const present = new Set(indexed.map(item => item.id));
      if (present.size < wraith.size) {
        const path = `${region}/item?id=${wraithIds.join(',')}&lang=en`;
        const supplement = await quotes(path, async () => listings(await request(path), wraithIds)).catch(() => null);
        const extra: CatalogItem[] = [];
        for (const row of supplement?.value ?? []) {
          if (row.sid || present.has(row.id) || wraith.get(row.id) !== row.name) continue;
          present.add(row.id);
          extra.push({ ...baseItem(row)!, mainCategory: 10, subCategory: wraithGroup });
        }
        if (extra.length && supplement) {
          value = value.concat(extra).sort((a,b) => b.totalTrades - a.totalTrades);
          stale ||= supplement.stale;
          fetchedAt = Math.min(fetchedAt, supplement.fetchedAt);
        }
      }
    }
    const categories: NonNullable<MarketResults['categories']> = {};
    for (const row of value) {
      const group = categories[row.mainCategory] ??= {};
      const subId = row.subCategory ?? 0;
      group[subId] = (group[subId] ?? 0) + 1;
    }
    const results = value.filter(item => {
      if ((main && item.mainCategory !== Number(main)) ||
          (sub && (Number(sub) === WRAITH_GROUP ? !wraith.has(item.id) : item.subCategory !== Number(sub))) ||
          (stock && (stock === 'listed') !== (item.currentStock > 0))) return false;
      if (!q) return true;
      const name = item.name.toLowerCase();
      return String(item.id) === q || words.every(word => name.includes(word));
    });
    const order = dir === 'asc' ? 1 : -1;
    // Explicit column sorting takes precedence even on saved relevance links.
    const rank = new Map<number, number>();
    if (exactFirst && q && !query.has('sort') && !query.has('dir')) for (const row of results) {
      const name = row.name.toLowerCase();
      const tokens = name.split(/[^\p{L}\p{N}]+/u);
      rank.set(row.id, String(row.id) === q ? 3 : name === q ? 2 : words.every(w => tokens.includes(w)) ? 1 : 0);
    }
    results.sort((a,b) => {
      if (rank.size && rank.get(a.id) !== rank.get(b.id)) return rank.get(b.id)! - rank.get(a.id)!;
      const delta = sort === 'price' ? a.basePrice - b.basePrice :
        sort === 'stock' ? a.currentStock - b.currentStock :
        sort === 'name' ? a.name.localeCompare(b.name, 'en') : a.totalTrades - b.totalTrades;
      return order * delta || a.id - b.id;
    });
    const offset = (Number(page) - 1) * MARKET_PAGE_SIZE;
    return { region, stale, fetchedAt, categories, wraithGroup, items: results.slice(offset, offset + MARKET_PAGE_SIZE), total: results.length };
  }

  return async (query: URLSearchParams, observe?: VolumeStore) => {
    try {
      const body = await lookup(query, observe);
      const status = 'error' in body ? (body.error.startsWith('Item unavailable') ? 404 : 400) : 200;
      return { status, body };
    } catch {
      return { status: 502, body: { error: 'Regional market unavailable. Try again shortly.' } };
    }
  };
}

export const marketHandler = createMarketHandler();

// One regional /item batch per tick. The same SID counter is used for
// visits and sampling. Never substitute catalog or outfit totals.
// Regional top 32 by total trades in the Dec 19 Arsha PC catalogs.
// IDs only, never use these rankings as a rate. Console has no such sample.
const staples: Partial<Record<RegionCode, number[]>> = {
  eu: [4003, 4001, 7016, 4602, 9066, 4604, 4607, 7018, 7003, 7921, 9609, 4606, 7001, 4901, 7020, 9213,
    9057, 7702, 4601, 16001, 4603, 4007, 4005, 4610, 7206, 7005, 4611, 7306, 9601, 9064, 5439, 721003],
  na: [4003, 4001, 4602, 4604, 4607, 9066, 7921, 4606, 7003, 7016, 9213, 7001, 4901, 7018, 7702, 9609,
    4601, 9057, 16001, 4007, 7020, 4603, 4005, 5802, 9601, 7005, 4610, 7306, 9492, 9064, 5439, 4004],
  kr: [7905, 4003, 4001, 7921, 9066, 4604, 4607, 7003, 4602, 7001, 4606, 16001, 4901, 9213, 5439, 9057,
    4005, 4603, 9601, 7005, 7702, 721003, 5301, 7913, 9202, 4007, 9492, 9064, 4011, 4006, 7902, 4601],
  ru: [4003, 4001, 4901, 4602, 4604, 4607, 7921, 4606, 7001, 9066, 16001, 9213, 7003, 4005, 4007, 4601,
    4603, 9057, 7016, 5439, 7702, 7018, 721003, 7020, 5402, 5301, 9609, 4011, 4611, 5401, 6656, 4610],
  sa: [4003, 4001, 7921, 7003, 4604, 4602, 9066, 4607, 16001, 9213, 9057, 4606, 7016, 721003, 7001, 4901,
    7018, 9492, 7702, 4601, 9609, 5439, 9601, 4005, 7020, 4603, 7913, 9064, 5960, 7005, 4610, 5301],
  sea: [9066, 4003, 4602, 4001, 7921, 721003, 7001, 9057, 4604, 7003, 9213, 16001, 4607, 5439, 4901, 9492,
    4606, 4601, 7913, 7702, 4005, 7016, 7905, 4603, 7018, 5301, 7020, 7005, 9609, 9064, 9601, 5960],
  th: [9066, 4003, 4602, 4001, 7921, 721003, 7001, 9057, 4604, 7003, 9213, 16001, 4607, 5439, 4901, 9492,
    4606, 4601, 7913, 7702, 4005, 7016, 7905, 4603, 7018, 5301, 7020, 7005, 9609, 9064, 9601, 5960],
};

export async function sampleMarket(store: ReturnType<typeof sqliteVolume>, now = Date.now(), request = arsha) {
  const tick = Math.floor(now / 300000);
  const region = REGIONS[tick % REGIONS.length].code;
  const recent = await store.recent(region, now);
  const common = staples[region] ?? [];
  const offset = (Math.floor(tick / REGIONS.length) * 4) % (common.length || 1);
  const rotation = common.slice(offset).concat(common.slice(0, offset));
  const pairs = new Map<string, number>();
  const currentHour = Math.floor(now / 3600000);
  const seen = new Set(recent.filter(row => Math.floor(row.observed / 3600000) === currentHour)
    .map(row => row.id + '/' + row.sid));
  function include(id: number, sid: number) {
    const key = id + '/' + sid;
    if (pairs.size < WATCH_LIMIT && !seen.has(key)) pairs.set(key, id);
  }
  // Separate rotating staple slots from the least recently sampled visits.
  // Empty slots can cover more staples without displacing other tiers.
  for (const id of rotation.slice(0, 4)) include(id, 0);
  for (const { id, sid } of recent) if (sid !== 0 || !common.includes(id)) include(id, sid);
  for (const id of rotation) include(id, 0);
  if (!pairs.size) return;
  const ids = [...new Set(pairs.values())];
  const rows = listings(await request(region + '/item?id=' + ids.join(',') + '&lang=en'), ids);
  await store.recordBatch(region, rows.filter(row => pairs.has(row.id + '/' + row.sid)), now);
}
