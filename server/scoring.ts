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
 * Calm multi-day supply baseline (sales/day) calibrated to BDO Central Market's ~8-year history.
 * Uses coarse multi-day activity bands rather than twitchy minute-by-minute lastSoldTime decay,
 * so rankings stay stable across days instead of jumping whenever a single random box sells.
 */
export function computePriorSalesPerDay(
  totalTrades: number,
  hoursSinceLastSale: number | null,
): number {
  const lifetimeDaily = totalTrades / 4500;

  if (hoursSinceLastSale === null) {
    return Math.max(0.02, lifetimeDaily * 0.4);
  }

  const hrs = Math.max(0, hoursSinceLastSale);
  let activity = 1.0;
  if (hrs <= 24) activity = 1.0;
  else if (hrs <= 72) activity = 0.85;
  else if (hrs <= 168) activity = 0.6;
  else if (hrs <= 336) activity = 0.3;
  else activity = 0.08;

  return Math.max(0.02, lifetimeDaily * activity);
}

/**
 * Multi-day sustained velocity estimator designed for checking the tracker every few days:
 * - While <24h of continuous polling has accumulated: anchors to the calm multi-day baseline,
 *   applying only a gentle capped confirmation bump if real trades were observed.
 * - Once >=24h–7d of continuous D1 snapshots exist: blends 70% rolling multi-day observed sales
 *   with 30% long-term baseline, completely smoothing out upstream 30m–4h Arsha cache flushes.
 */
export function computeVelocity(
  totalTrades: number,
  hoursSinceLastSale: number | null,
  deltas: TradeDeltas,
): { estimatedSalesPerDay: number; velocitySource: VelocitySource } {
  const priorRate = computePriorSalesPerDay(totalTrades, hoursSinceLastSale);
  const obsHours = Math.max(0, deltas.observedHours);

  if (obsHours >= 48) {
    const days7 = Math.min(obsHours, 168) / 24;
    const rate7d = deltas.trades7d / days7;
    const rate24h = deltas.trades24h;
    // Favor 7-day stability (65%) with 24h responsiveness (35%)
    const observedRate = rate7d * 0.65 + rate24h * 0.35;
    const est = observedRate * 0.7 + priorRate * 0.3;
    return {
      estimatedSalesPerDay: roundTo(Math.max(0.02, est), 2),
      velocitySource: 'live',
    };
  }

  if (obsHours >= 24) {
    // Full 24h window smooths out multi-hour Arsha cache flushes
    const est = deltas.trades24h * 0.6 + priorRate * 0.4;
    return {
      estimatedSalesPerDay: roundTo(Math.max(0.02, est), 2),
      velocitySource: 'live',
    };
  }

  if (obsHours >= 2 && deltas.trades24h > 0) {
    // Gentle confirmation bump during day-1 warm-up (capped at +45% to prevent whipsawing)
    const bump = Math.min(1.45, 1 + deltas.trades24h / (priorRate * 8 + 20));
    return {
      estimatedSalesPerDay: roundTo(Math.max(0.02, priorRate * bump), 2),
      velocitySource: 'blended',
    };
  }

  return {
    estimatedSalesPerDay: roundTo(priorRate, 2),
    velocitySource: 'estimated',
  };
}

/**
 * "Middle-Way" Set-and-Forget reliability score (lower = better pick to park your PO for a few days):
 * - Adds a queue drift cushion (K = 12 POs) so low-volume 0-PO flukes that easily dry up or get
 *   flooded overnight don't beat steady, reliable sellers.
 * - Weights velocity by volume confidence sqrt(trades / (trades + 10000)) so proven movers
 *   (15k–80k+ lifetime trades) outrank rare 1k-trade flukes, while overcrowded 250–320 PO giants
 *   still drop below moderate-queue sweet spots.
 */
export function computeReliableFillDays(
  inStock: boolean,
  maxPriceBuyers: number | null,
  estimatedSalesPerDay: number,
  totalTrades: number,
): number | null {
  if (inStock) return 0;
  if (maxPriceBuyers === null) return null;

  const QUEUE_DRIFT_CUSHION = 12;
  const volumeConfidence = Math.sqrt(totalTrades / (totalTrades + 10_000));
  const effectiveRate = Math.max(0.01, estimatedSalesPerDay * volumeConfidence);
  return roundTo((maxPriceBuyers + QUEUE_DRIFT_CUSHION) / effectiveRate, 2);
}

/**
 * Short-Term Buy momentum estimator (for snagging an outfit today):
 * Emphasizes real recent 24h observed sales + freshness of last sale,
 * paired against the raw live queue (maxPriceBuyers + 1) with no drift cushion.
 */
export function computeShortTermMetrics(
  inStock: boolean,
  maxPriceBuyers: number | null,
  hoursSinceLastSale: number | null,
  deltas: TradeDeltas,
  longTermRate: number,
): {
  shortTermSalesPerDay: number;
  shortTermFillDays: number | null;
  shortTermFillProb24h: number | null;
} {
  const obsDays = Math.max(0.25, Math.min(deltas.observedHours || 0, 24) / 24);
  const hrs = hoursSinceLastSale ?? 9999;

  // Freshness decay so an outfit actively selling in the last few hours outranks a stale 20h-old dump
  const freshness = hrs <= 72 ? 1 / (1 + hrs / 10) : 0.05;

  let shortRate: number;
  if (deltas.observedHours >= 2 && deltas.trades24h > 0) {
    // Normalize recent observed trades to a daily pace, gently smoothed against short windows
    const liveDaily = deltas.trades24h / Math.max(obsDays, 0.5);
    shortRate = Math.max(0.05, liveDaily * freshness * 0.8 + longTermRate * 0.2);
  } else if (hrs <= 24) {
    const recencySignal = 8 / (hrs + 2.5);
    shortRate = Math.max(0.05, Math.sqrt(Math.max(0.08, longTermRate) * recencySignal));
  } else {
    shortRate = Math.max(0.02, longTermRate * freshness);
  }

  const roundedRate = roundTo(shortRate, 2);

  if (inStock) {
    return {
      shortTermSalesPerDay: roundedRate,
      shortTermFillDays: 0,
      shortTermFillProb24h: 1,
    };
  }

  if (maxPriceBuyers === null) {
    return {
      shortTermSalesPerDay: roundedRate,
      shortTermFillDays: null,
      shortTermFillProb24h: null,
    };
  }

  // Only items that actually sold recently (<= 48h) or had live 24h trades stay competitive in Short-Term
  const stalePenalty = hrs > 48 && deltas.trades24h === 0 ? 4 : 1;
  const queue = maxPriceBuyers + 1;
  const fillRate = shortRate / (queue * stalePenalty);
  return {
    shortTermSalesPerDay: roundedRate,
    shortTermFillDays: roundTo(1 / Math.max(fillRate, 0.001), 2),
    shortTermFillProb24h: roundTo(1 - Math.exp(-fillRate), 4),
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

  const {
    shortTermSalesPerDay,
    shortTermFillDays,
    shortTermFillProb24h,
  } = computeShortTermMetrics(
    inStock,
    maxPriceBuyers,
    hoursSinceLastSale,
    deltas,
    estimatedSalesPerDay,
  );

  let oddsPerSale: number | null = null;
  let expectedFillDays: number | null = null;
  let reliableFillDays: number | null = null;
  let medianFillDays: number | null = null;
  let fillProb24h: number | null = null;
  let fillProb3d: number | null = null;
  let fillProb7d: number | null = null;

  if (inStock) {
    oddsPerSale = 1;
    expectedFillDays = 0;
    reliableFillDays = 0;
    medianFillDays = 0;
    fillProb24h = 1;
    fillProb3d = 1;
    fillProb7d = 1;
  } else if (maxPriceBuyers !== null) {
    const queueSize = maxPriceBuyers + 1;
    oddsPerSale = 1 / queueSize;
    const fillRatePerDay = estimatedSalesPerDay / queueSize;
    expectedFillDays = roundTo(1 / Math.max(fillRatePerDay, 0.001), 2);
    reliableFillDays = computeReliableFillDays(
      false,
      maxPriceBuyers,
      estimatedSalesPerDay,
      row.total_trades,
    );
    medianFillDays = roundTo(Math.LN2 / Math.max(fillRatePerDay, 0.001), 2);
    fillProb24h = roundTo(1 - Math.exp(-fillRatePerDay), 4);
    fillProb3d = roundTo(1 - Math.exp(-3 * fillRatePerDay), 4);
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
    shortTermSalesPerDay,
    hoursSinceLastSale:
      hoursSinceLastSale !== null ? roundTo(hoursSinceLastSale, 2) : null,
    oddsPerSale: oddsPerSale !== null ? roundTo(oddsPerSale, 4) : null,
    expectedFillDays,
    reliableFillDays,
    shortTermFillDays,
    medianFillDays,
    fillProb24h,
    shortTermFillProb24h,
    fillProb3d,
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
