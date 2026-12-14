import {
  NPC_CRON_PRICE,
  type ClassSummary,
  type OrderTier,
  type OutfitMetrics,
  type OutfitTier,
  type RegionCode,
  type SpeedGrade,
  type VelocitySource,
} from '../shared/types.js';
import { classifyOutfit } from './classifier.js';

export interface StoredOutfitRow {
  region: RegionCode;
  item_id: number;
  name: string;
  sub_category: number;
  base_price: number;
  price_min: number;
  price_max: number;
  last_sold_price: number;
  last_sold_time: number | null;
  current_stock: number;
  total_trades: number;
  max_price_buyers: number | null;
  total_buyers: number | null;
  total_sellers: number | null;
  orders_json: string | null;
  item_synced_at: number | null;
  orders_synced_at: number | null;
}

export interface TradeDeltas {
  trades1h: number;
  trades6h: number;
  trades24h: number;
  trades7d: number;
  observedHours: number;
}

export interface ParsedOrderBook {
  orders: OrderTier[];
  maxPriceBuyers: number;
  totalBuyers: number;
  totalSellers: number;
  effectiveBidPrice: number;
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
  const theoreticalCap =
    basePrice > 0
      ? Math.min(
          priceMax || Math.round(basePrice * 1.075),
          Math.floor((basePrice * 1.075) / 10_000_000) * 10_000_000,
        )
      : priceMax;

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

/**
 * Cold-start prior for daily sales rate (sales/day) before 24h+ of live snapshots accumulate.
 * Combines lifetime market liquidity with exponential recency of lastSoldTime.
 */
export function computePriorSalesPerDay(
  totalTrades: number,
  hoursSinceLastSale: number | null,
): number {
  const lifetimeDaily = totalTrades / 1800; // ~5 years baseline

  if (hoursSinceLastSale === null) {
    // Unenriched item (no lastSoldTime yet): conservative estimate from lifetime volume only
    return Math.max(0.01, Math.min(lifetimeDaily * 0.35, 15));
  }

  const hrs = Math.max(0.05, hoursSinceLastSale);

  // If it hasn't sold in over a week, current selling velocity is very low
  if (hrs > 168) {
    return Math.max(0.005, Math.min(lifetimeDaily * 0.08, 24 / hrs));
  }

  // Under a Poisson process with rate lambda/day, expected time since last sale is 24/lambda.
  // Recency signal = 12 / (hrs + 1.5), blended geometrically with lifetime daily volume.
  const recencySignal = 12 / (hrs + 1.5);
  const blended = Math.sqrt(Math.max(0.03, lifetimeDaily) * recencySignal);
  const decayFactor = hrs <= 24 ? 1.0 : 24 / hrs;
  return Math.max(0.01, blended * decayFactor);
}

/**
 * Empirical Bayes Poisson-Gamma velocity estimator:
 *   lambda_hat = (alpha_0 + observed_trades) / (beta_0 + observed_days)
 *
 * Because upstream Arsha.io caches individual items for 30m–4h, cache flushes can deliver
 * several hours of accumulated trades in a single poll. During the first 24h of tracking we
 * apply strong damping so cache catch-ups don't cause noisy rank whipsawing; once 24h–7d
 * of rolling history accumulates, full-day observed averages dominate cleanly.
 */
export function computeVelocity(
  totalTrades: number,
  hoursSinceLastSale: number | null,
  deltas: TradeDeltas,
): { estimatedSalesPerDay: number; velocitySource: VelocitySource } {
  const priorRate = computePriorSalesPerDay(totalTrades, hoursSinceLastSale);
  const obsHours = Math.max(0, deltas.observedHours);

  // Require at least 2 hours of region tracking before blending deltas
  if (obsHours < 2) {
    return {
      estimatedSalesPerDay: roundTo(priorRate, 2),
      velocitySource: 'estimated',
    };
  }

  if (obsHours >= 48) {
    const days7 = Math.min(obsHours, 168) / 24;
    const rate24h = deltas.trades24h;
    const rate7d = deltas.trades7d / days7;
    const weightedRate = rate24h * 0.55 + rate7d * 0.45;
    const beta0 = 0.5;
    const effectiveDays = Math.min(days7, 5);
    const est =
      (priorRate * beta0 + weightedRate * effectiveDays) /
      (beta0 + effectiveDays);
    return {
      estimatedSalesPerDay: roundTo(Math.max(0.005, est), 2),
      velocitySource: 'live',
    };
  }

  if (obsHours >= 24) {
    // Full 24h window smooths out multi-hour Arsha cache flushes
    const beta0 = 0.75;
    const est = (priorRate * beta0 + deltas.trades24h) / (beta0 + 1);
    return {
      estimatedSalesPerDay: roundTo(Math.max(0.005, est), 2),
      velocitySource: 'live',
    };
  }

  // 2h..24h warm-up window: gently incorporate observed trades while damping single cache-flush bursts
  const observedDays = obsHours / 24;
  const beta0 = 2.5;
  const dampedObserved = Math.min(
    deltas.trades24h,
    priorRate * (observedDays + 0.5) + 5,
  );
  const est = (priorRate * beta0 + dampedObserved) / (beta0 + observedDays);
  return {
    estimatedSalesPerDay: roundTo(Math.max(0.005, est), 2),
    velocitySource: 'blended',
  };
}

export function computeSpeedGrade(
  inStock: boolean,
  expectedFillDays: number | null,
): SpeedGrade {
  if (inStock) return 'INSTANT';
  if (expectedFillDays === null) return 'UNKNOWN';
  if (expectedFillDays <= 1.5) return 'S';
  if (expectedFillDays <= 3.5) return 'A';
  if (expectedFillDays <= 7.5) return 'B';
  if (expectedFillDays <= 18) return 'C';
  return 'D';
}

export function buildOutfitMetrics(
  row: StoredOutfitRow,
  deltas: TradeDeltas,
  nowSec: number,
): OutfitMetrics {
  const cls = classifyOutfit(
    row.item_id,
    row.name,
    row.base_price,
    row.sub_category,
  );

  let orders: OrderTier[] = [];
  if (row.orders_json) {
    try {
      const parsed = JSON.parse(row.orders_json);
      if (Array.isArray(parsed)) orders = parsed;
    } catch {
      orders = [];
    }
  }

  const hasOrderData = row.orders_synced_at !== null && row.max_price_buyers !== null;
  const parsedBook = parseOrderBook(
    orders,
    row.base_price,
    row.price_max || row.base_price,
    row.last_sold_price || 0,
  );

  const effectiveBidPrice = hasOrderData
    ? parsedBook.effectiveBidPrice
    : row.last_sold_price >= row.base_price
      ? row.last_sold_price
      : row.price_max || Math.round(row.base_price * 1.075);

  const maxPriceBuyers = hasOrderData ? row.max_price_buyers : null;
  const totalBuyers = hasOrderData ? row.total_buyers : null;
  const totalSellers = hasOrderData ? row.total_sellers : null;

  const inStock = row.current_stock > 0 || (totalSellers !== null && totalSellers > 0);

  const hoursSinceLastSale =
    row.last_sold_time && row.last_sold_time > 0
      ? Math.max(0, (nowSec - row.last_sold_time) / 3600)
      : null;

  const { estimatedSalesPerDay, velocitySource } = computeVelocity(
    row.total_trades,
    hoursSinceLastSale,
    deltas,
  );

  let oddsPerSale: number | null = null;
  let expectedFillDays: number | null = null;
  let medianFillDays: number | null = null;
  let fillProb24h: number | null = null;
  let fillProb7d: number | null = null;

  if (inStock) {
    oddsPerSale = 1;
    expectedFillDays = 0;
    medianFillDays = 0;
    fillProb24h = 1;
    fillProb7d = 1;
  } else if (maxPriceBuyers !== null) {
    const queueSize = maxPriceBuyers + 1;
    oddsPerSale = 1 / queueSize;
    const fillRatePerDay = estimatedSalesPerDay / queueSize;
    expectedFillDays = roundTo(1 / Math.max(fillRatePerDay, 0.001), 2);
    medianFillDays = roundTo(Math.LN2 / Math.max(fillRatePerDay, 0.001), 2);
    fillProb24h = roundTo(1 - Math.exp(-fillRatePerDay), 4);
    fillProb7d = roundTo(1 - Math.exp(-7 * fillRatePerDay), 4);
  }

  const silverPerCron =
    cls.cronStones > 0 && effectiveBidPrice > 0
      ? Math.round(effectiveBidPrice / cls.cronStones)
      : null;

  const npcEquivalent = cls.cronStones * NPC_CRON_PRICE;
  const silverSavedVsNpc =
    effectiveBidPrice > 0 ? npcEquivalent - effectiveBidPrice : null;
  const savingsPctVsNpc =
    silverSavedVsNpc !== null && npcEquivalent > 0
      ? roundTo((silverSavedVsNpc / npcEquivalent) * 100, 1)
      : null;

  return {
    id: row.item_id,
    region: row.region,
    name: row.name,
    iconUrl: cls.iconUrl,
    className: cls.className,
    outfitTier: cls.outfitTier,
    subCategory: row.sub_category,
    basePrice: row.base_price,
    priceMin: row.price_min,
    priceMax: row.price_max || effectiveBidPrice,
    effectiveBidPrice,
    lastSoldPrice: row.last_sold_price,
    lastSoldTime: row.last_sold_time,
    currentStock: row.current_stock,
    totalTrades: row.total_trades,
    maxPriceBuyers,
    totalBuyers,
    totalSellers,
    inStock,
    orders,
    ordersSyncedAt: row.orders_synced_at,
    itemSyncedAt: row.item_synced_at,
    cronStones: cls.cronStones,
    valksCry: cls.valksCry,
    silverPerCron,
    silverSavedVsNpc,
    savingsPctVsNpc,
    trades1h: deltas.trades1h,
    trades6h: deltas.trades6h,
    trades24h: deltas.trades24h,
    trades7d: deltas.trades7d,
    observedHours: roundTo(deltas.observedHours, 2),
    velocitySource,
    estimatedSalesPerDay,
    hoursSinceLastSale:
      hoursSinceLastSale !== null ? roundTo(hoursSinceLastSale, 2) : null,
    oddsPerSale: oddsPerSale !== null ? roundTo(oddsPerSale, 4) : null,
    expectedFillDays,
    medianFillDays,
    fillProb24h,
    fillProb7d,
    speedGrade: computeSpeedGrade(inStock, expectedFillDays),
  };
}

export function buildClassSummaries(
  outfits: OutfitMetrics[],
  tierFilter?: OutfitTier,
): ClassSummary[] {
  const filtered = tierFilter
    ? outfits.filter((o) => o.outfitTier === tierFilter)
    : outfits;

  const byClass = new Map<string, OutfitMetrics[]>();
  for (const item of filtered) {
    const list = byClass.get(item.className) ?? [];
    list.push(item);
    byClass.set(item.className, list);
  }

  const summaries: ClassSummary[] = [];
  for (const [className, list] of byClass.entries()) {
    const withOrders = list.filter((o) => o.maxPriceBuyers !== null);
    const totalLifetimeTrades = list.reduce((s, o) => s + o.totalTrades, 0);
    const totalTrades24h = list.reduce((s, o) => s + o.trades24h, 0);
    const totalEstSalesPerDay = roundTo(
      list.reduce((s, o) => s + o.estimatedSalesPerDay, 0),
      2,
    );
    const avgMaxBuyers =
      withOrders.length > 0
        ? roundTo(
            withOrders.reduce((s, o) => s + (o.maxPriceBuyers ?? 0), 0) /
              withOrders.length,
            1,
          )
        : 0;

    const ranked = [...withOrders].sort((a, b) => {
      const ea = a.expectedFillDays ?? Number.POSITIVE_INFINITY;
      const eb = b.expectedFillDays ?? Number.POSITIVE_INFINITY;
      return ea - eb;
    });
    const best = ranked[0] ?? null;

    let mostRecentSaleTime: number | null = null;
    for (const o of list) {
      if (
        o.lastSoldTime &&
        (mostRecentSaleTime === null || o.lastSoldTime > mostRecentSaleTime)
      ) {
        mostRecentSaleTime = o.lastSoldTime;
      }
    }

    summaries.push({
      className,
      outfitCount: list.length,
      premiumCount: list.filter((o) => o.outfitTier === 'premium').length,
      totalLifetimeTrades,
      totalTrades24h,
      totalEstSalesPerDay,
      avgMaxBuyers,
      fastestFillDays: best?.expectedFillDays ?? null,
      bestOutfitId: best?.id ?? null,
      bestOutfitName: best?.name ?? null,
      mostRecentSaleTime,
    });
  }

  return summaries.sort((a, b) => b.totalEstSalesPerDay - a.totalEstSalesPerDay);
}

function roundTo(n: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}
