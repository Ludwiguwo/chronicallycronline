import type { OutfitMetrics, OutfitsResponse, RegionCode } from '../../shared/types';
import { extractionFor } from '../../shared/extraction';
import { outfitQuoteMeta } from '../../shared/outfits';
import { linkPrice, selection, type Extraction } from './model';
import { validCrons } from './validation';

// Older links and backups can contain a guessed yield for a generic box.
// Keep the number editable, but do not use it as evidence of the contents.
export function reviewYield(p: Extraction): Extraction {
  if (!p.price && (p.id || p.name)) return { ...p, ...clearQuote };
  if ((!p.name && !p.id) || p.confirmed || extractionFor(p.name, p.id)?.stones) return p;
  return { ...p, confirmed: false };
}

export function linkedOffer(params: URLSearchParams, region: RegionCode, saved: Extraction): Extraction | null {
  if (new Set(params.keys()).size !== params.size) return null;
  const positive = (key: string) => {
    const raw = params.get(key) ?? '';
    const value = Number(raw);
    return /^\d+$/.test(raw) && Number.isSafeInteger(value) && value > 0 ? value : undefined;
  };
  if (!params.has('price')) {
    const target = positive('target');
    if (!target || params.has('id') || params.has('sid')) return null;
    return params.get('region') === region && validCrons({ ...saved, target }) ? { ...saved, target } : null;
  }
  const price = linkPrice(params, region, 50e9);
  const name = (params.get('name') ?? '').trim();
  const id = positive('id');
  if (!price || params.has('target') || name.length > 280 || (params.has('id') && !id) ||
      (params.has('sid') && params.get('sid') !== '0')) return null;
  const explicit = positive('stones');
  if (params.has('stones') && (!explicit || explicit > 100_000)) return null;
  const known = extractionFor(name, id)?.stones;
  const stones = explicit ?? known ?? 0;
  const stock = params.get('stock') ?? '';
  const checked = positive('at');
  return {
    target: saved.target, owned: saved.owned, vendor: saved.vendor,
    price, id, name, stones, mask: selection(stones),
    confirmed: !known && (name || id || !stones) ? false : undefined,
    stock: /^\d+$/.test(stock) && Number.isSafeInteger(Number(stock)) ? Number(stock) : undefined,
    checked: checked && checked <= Date.now() + 300_000 ? checked : undefined,
    stale: params.get('stale') === '1',
  };
}

// Match the Steady order in Outfits, restricted to the precise set and yield.
export function rankedSet(data: OutfitsResponse, region: RegionCode, stones: number) {
  if (!selection(stones) || data?.region !== region || data.status?.region !== region ||
      !Number.isSafeInteger(data.status.lastSyncedAt) || !data.status.lastSyncedAt ||
      data.status.lastSyncedAt < 0 || data.status.lastSyncedAt > Date.now() / 1000 + 300 ||
      !Array.isArray(data.outfits)) return null;
  const wait = (o: OutfitMetrics) => o.reliableFillDays ?? o.expectedFillDays;
  const eligible = (o: OutfitMetrics) => {
    const extraction = extractionFor(o.name, o.id);
    return extraction?.stones === stones && extraction.tier === o.outfitTier;
  };
  const match = data.outfits.filter(o => o?.region === region &&
    o.cronStones === stones && Number.isSafeInteger(o.id) && o.id > 0 &&
    typeof o.name === 'string' && o.name.trim() && o.name.length <= 280 &&
    eligible(o) && (o.orders == null || (Array.isArray(o.orders) && o.orders.every(t => !!t))) &&
    Number.isSafeInteger(o.effectiveBidPrice) && o.effectiveBidPrice > 0 && o.effectiveBidPrice <= 50e9 &&
    Number.isSafeInteger(o.totalTrades) && o.totalTrades >= 0 && typeof o.inStock === 'boolean' &&
    (wait(o) === null || (Number.isFinite(wait(o)) && wait(o)! >= 0)))
    .sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      const diff = (wait(a) ?? Infinity) - (wait(b) ?? Infinity);
      return Math.abs(diff) > 0.01 ? diff : b.totalTrades - a.totalTrades;
    })[0];
  if (!match) return null;
  const { checked, stock } = outfitQuoteMeta(match);
  if ((checked && checked > Date.now() + 300_000) ||
      (stock !== undefined && (!Number.isSafeInteger(stock) || stock < 0))) return null;
  return {
    id: match.id, name: match.name, price: match.effectiveBidPrice,
    stock, checked: checked ?? data.status.lastSyncedAt * 1000,
    stale: !!data.status.lastError || Date.now() - data.status.lastSyncedAt * 1000 > 30 * 60_000,
  };
}

export const clearQuote = {
  name: '', id: undefined, stock: undefined, checked: undefined, stale: undefined, confirmed: undefined,
};

export function changeYield(p: Extraction, stones: number, mask: number | undefined = selection(stones)): Partial<Extraction> {
  const unchanged = p.stones === stones && (p.mask ?? selection(p.stones)) === mask;
  if (unchanged) return {};
  if (p.confirmed !== undefined) return { stones, mask, confirmed: false };
  return { ...clearQuote, stones, mask, price: p.id || p.name ? 0 : p.price };
}
