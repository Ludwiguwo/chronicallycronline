import type { OrderTier, OutfitMetrics } from './types.js';

export function outfitId(raw: string): number | null {
  const id = Number(raw);
  return /^\d+$/.test(raw) && Number.isSafeInteger(id) && id > 0 ? id : null;
}

// An empty book and an upstream response without a book have different meanings
// for fill estimates. Only the former is evidence of zero competing orders.
export function validOutfitOrders(value: unknown): value is { id: number; sid: number; orders: OrderTier[] } {
  const book = value as { id: number; sid: number; orders: OrderTier[] };
  return !!book && Number.isSafeInteger(book.id) && book.id > 0 && book.sid === 0 &&
    Array.isArray(book.orders) && book.orders.every(tier => tier &&
      Number.isSafeInteger(tier.price) && tier.price > 0 &&
      Number.isSafeInteger(tier.sellers) && tier.sellers >= 0 &&
      Number.isSafeInteger(tier.buyers) && tier.buyers >= 0);
}

export interface ParsedOrderBook {
  orders: OrderTier[];
  maxPriceBuyers: number;
  totalBuyers: number;
  totalSellers: number;
  effectiveBidPrice: number;
}

// Category rows can arrive before an individual listing. Estimate the
// preorder using the same ten-million step as the outfit book model.
function estimatedBid(base: number) {
  const step = 10_000_000;
  return Math.max(base, Math.floor(base * 1075 / (1000 * step)) * step);
}

/**
 * Parses BDO's GetBiddingInfoList order book to separate true max-price competitors
 * from lowball bids that a max-price pre-order automatically jumps ahead of.
 */
export function parseOrderBook(
  rawOrders: OrderTier[] | null | undefined,
  basePrice: number,
  priceMax: number,
  lastSoldPrice: number,
): ParsedOrderBook {
  const orders = Array.isArray(rawOrders)
    ? [...rawOrders]
        .filter((o) => Number.isFinite(o.price))
        .sort((a, b) => b.price - a.price)
    : [];

  const totalBuyers = orders.reduce((sum, o) => sum + (o.buyers || 0), 0);
  const totalSellers = orders.reduce((sum, o) => sum + (o.sellers || 0), 0);

  // In BDO Central Market, max allowed bid is +7.5% above basePrice, capped at priceMax.
  // Any buyer bidding >= 105% of basePrice (or at priceMax) is competing in the top RNG tier.
  // Lower bids (e.g. 1.87B on a 2.02B base item) are instantly outbid by placing a max-price PO.
  const competitiveFloor = Math.min(
    priceMax || basePrice,
    Math.round(basePrice * 1.05),
  );
  const topCompetitiveTiers = orders.filter(
    (o) => o.price >= competitiveFloor && o.buyers > 0,
  );

  // Use the highest active competitive tier (if multiple exist, only the highest price tier receives sales)
  const highestActiveCompetitiveTier = topCompetitiveTiers[0] ?? null;
  const maxPriceBuyers = highestActiveCompetitiveTier
    ? highestActiveCompetitiveTier.buyers
    : 0;

  // Determine the realistic bid price needed to win the top tier
  const theoreticalCap = priceMax ? Math.min(priceMax, estimatedBid(basePrice)) : estimatedBid(basePrice);

  const effectiveBidPrice =
    highestActiveCompetitiveTier?.price ||
    (lastSoldPrice >= basePrice ? lastSoldPrice : 0) ||
    theoreticalCap ||
    priceMax ||
    basePrice;

  return {
    orders,
    maxPriceBuyers,
    totalBuyers,
    totalSellers,
    effectiveBidPrice,
  };
}

// Both entry points use a listed ask when one exists. Otherwise this is a
// preorder estimate. An unavailable order book is distinct from an empty one.
export function outfitPrice(book: ParsedOrderBook | null, base: number, max: number, last: number) {
  const ask = book?.orders.findLast(o => o.sellers > 0 && o.price > 0);
  return ask?.price ?? book?.effectiveBidPrice ??
    (last >= base ? last : max || estimatedBid(base));
}

// Only count units actually offered at this price. A catalog stock count
// alone is insufficient to say how many boxes can be bought at one ask.
export function outfitStock(orders: OrderTier[] | null, price: number, currentStock: number) {
  const listed = orders?.find(o => o.price === price && o.sellers > 0);
  return listed?.sellers ?? (currentStock === 0 ? 0 : undefined);
}

export function outfitQuoteMeta(o: OutfitMetrics) {
  const time = o.ordersSyncedAt ?? o.itemSyncedAt;
  const stock = outfitStock(o.orders, o.effectiveBidPrice, o.currentStock);
  return {
    stock,
    priceLabel: stock === undefined || !o.ordersSyncedAt ? 'Estimate' : stock ? 'Ask' : 'Bid',
    checked: time && Number.isSafeInteger(time) && time > 0 ? time * 1000 : undefined,
  };
}
