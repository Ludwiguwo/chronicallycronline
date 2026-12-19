import { extractionFor } from '../../shared/extraction';
import type { Listing, MarketDetail } from '../../shared/market';
import { outfitPrice, outfitQuoteMeta, outfitStock, parseOrderBook } from '../../shared/outfits';
import type { OutfitMetrics, RegionCode } from '../../shared/types';

type Quote = {
  id: number; name: string; region: RegionCode; price: number;
  stock?: number; checked?: number; stale?: boolean;
};

// Use the same verified yield for both entry points. Old cached metrics may
// still contain price-based guesses for outfits with unknown contents.
function extractionLink({ id, name, region, price, stock, checked, stale }: Quote, stones: number | null) {
  const params = new URLSearchParams({ id: String(id), sid: '0', name, region, price: String(price) });
  if (stones) params.set('stones', String(stones));
  if (stock !== undefined) params.set('stock', String(stock));
  if (checked) params.set('at', String(checked));
  if (stale) params.set('stale', '1');
  return '#/crons?' + params;
}

export function outfitQuote(o: OutfitMetrics, stale = false) {
  const stones = extractionFor(o.name, o.id)?.stones ?? null;
  const { priceLabel, stock, checked } = outfitQuoteMeta(o);
  return { stones, priceLabel, href: extractionLink({
    id: o.id, name: o.name, region: o.region, price: o.effectiveBidPrice,
    stock, checked, stale,
  }, stones) };
}

export function marketOutfitQuote(item: Listing, data: MarketDetail) {
  const extraction = item.sid === 0 && extractionFor(item.name, item.id);
  if (!extraction) return null;
  const { id, name, basePrice, priceMax, lastSoldPrice } = item;
  const book = data.orders && parseOrderBook(data.orders, basePrice, priceMax || basePrice, lastSoldPrice);
  const price = outfitPrice(book, basePrice, priceMax, lastSoldPrice);
  const stock = outfitStock(data.orders, price, item.currentStock);
  const { stones } = extraction;
  return { price, stock, stones, href: extractionLink({
    id, name, region: data.region, price, stock, checked: data.fetchedAt, stale: data.stale,
  }, stones) };
}
