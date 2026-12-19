import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyOutfit } from '../classifier.js';
import {
  buildOutfitMetrics,
  computeReliableFillDays,
  computeShortTermMetrics,
  computeVelocity,
  parseOrderBook,
  type StoredOutfitRow,
} from '../scoring.js';
import { MarketDatabase } from '../db.js';

test('classifyOutfit identifies Premium, Classic, Awakening, Standard, Event, and Deluxe tiers accurately', () => {
  const prem = classifyOutfit(21309, '[Witch] Labreve Premium Set', 2_020_000_000, 2);
  assert.equal(prem.className, 'Witch');
  assert.equal(prem.outfitTier, 'premium');
  assert.equal(prem.cronStones, 993);
  assert.equal(prem.valksCry, 331);

  const classic = classifyOutfit(21021, '[Warrior] Bern Classic Set', 1_630_000_000, 1);
  assert.equal(classic.className, 'Warrior');
  assert.equal(classic.outfitTier, 'classic');
  assert.equal(classic.cronStones, 801);

  const awake = classifyOutfit(617426, '[Wukong] Karmic Blaze Awakening Set', 1_500_000_000, 1);
  assert.equal(awake.className, 'Wukong');
  assert.equal(awake.outfitTier, 'awakening');
  assert.equal(awake.cronStones, 735);

  const eventBox = classifyOutfit(45820, '[Event] Classic Outfit Box', 1_630_000_000, 5);
  assert.equal(eventBox.className, 'Universal (Event)');
  assert.equal(eventBox.outfitTier, 'event');
  assert.equal(eventBox.cronStones, 801);

  const deluxe = classifyOutfit(620901, '[Warrior] Lifeguard Outfit Set', 3_830_000_000, 1);
  assert.equal(deluxe.outfitTier, 'deluxe');
  assert.equal(deluxe.cronStones, 0);

  const standard = classifyOutfit(617427, '[Wukong] Karmic Blaze Outfit Set', 1_100_000_000, 1);
  assert.equal(standard.outfitTier, 'standard');
  assert.equal(standard.cronStones, 543);

  const shudad = classifyOutfit(590399, 'Glorious Shudad Premium Outfit Box', 2_020_000_000, 1);
  assert.equal(shudad.className, 'Universal');
  assert.equal(shudad.outfitTier, 'premium');
  assert.equal(shudad.cronStones, 0);
});

test('parseOrderBook ignores lowball bids below competitive cap and isolates top-tier buyers', () => {
  // Scholar Kibelius Divinus real-world case: 1 lowball buyer at 1.87B, 0 buyers at 2.02B+
  const scholarBook = parseOrderBook(
    [
      { price: 1_870_000_000, sellers: 0, buyers: 1 },
      { price: 2_020_000_000, sellers: 0, buyers: 0 },
    ],
    2_020_000_000,
    2_170_000_000,
    2_170_000_000,
  );
  assert.equal(scholarBook.maxPriceBuyers, 0);
  assert.equal(scholarBook.totalBuyers, 1);
  assert.equal(scholarBook.effectiveBidPrice, 2_170_000_000);

  // Lahn Checkmate real-world case: basePrice 2.01B, effective cap 2.16B with 9 buyers
  const lahnBook = parseOrderBook(
    [
      { price: 2_160_000_000, sellers: 0, buyers: 9 },
      { price: 2_010_000_000, sellers: 0, buyers: 0 },
    ],
    2_010_000_000,
    2_170_000_000,
    2_160_000_000,
  );
  assert.equal(lahnBook.maxPriceBuyers, 9);
  assert.equal(lahnBook.effectiveBidPrice, 2_160_000_000);

  // Witch Labreve real-world case: 316 max-price buyers at 2.17B + 1 at 2.09B
  const witchBook = parseOrderBook(
    [
      { price: 2_170_000_000, sellers: 0, buyers: 316 },
      { price: 2_090_000_000, sellers: 0, buyers: 1 },
      { price: 2_020_000_000, sellers: 0, buyers: 0 },
    ],
    2_020_000_000,
    2_170_000_000,
    2_170_000_000,
  );
  assert.equal(witchBook.maxPriceBuyers, 316);
  assert.equal(witchBook.totalBuyers, 317);
});

test('computeVelocity transitions cleanly from estimated prior to live observed velocity', () => {
  const coldStart = computeVelocity(14_416, 0.5, {
    trades1h: 0,
    trades6h: 0,
    trades24h: 0,
    trades7d: 0,
    observedHours: 0,
  });
  assert.equal(coldStart.velocitySource, 'estimated');
  assert.ok(coldStart.estimatedSalesPerDay > 2 && coldStart.estimatedSalesPerDay < 6);

  const liveObserved = computeVelocity(14_416, 0.5, {
    trades1h: 1,
    trades6h: 4,
    trades24h: 12,
    trades7d: 70,
    observedHours: 72,
  });
  assert.equal(liveObserved.velocitySource, 'live');
  assert.ok(liveObserved.estimatedSalesPerDay > 8);

  // Early 2h cache-flush burst should stay calm and capped
  const earlyBurst = computeVelocity(32_454, 1.0, {
    trades1h: 39,
    trades6h: 39,
    trades24h: 39,
    trades7d: 39,
    observedHours: 2.1,
  });
  assert.equal(earlyBurst.velocitySource, 'blended');
  assert.ok(
    earlyBurst.estimatedSalesPerDay < 12,
    `Expected calm rate < 12/d, got ${earlyBurst.estimatedSalesPerDay}`,
  );
});

test('Middle-Way reliableFillDays prefers steady moderate-queue boxes over 0-PO flukes and 300-PO giants', () => {
  // Low-volume 0-PO fluke (1,400 trades, ~0.31/day)
  const fluke = computeReliableFillDays(false, 0, 0.31, 1_400)!;
  // Middle-way steady mover (47k trades, 24 POs, ~10.5/day)
  const middleWay = computeReliableFillDays(false, 24, 10.5, 47_294)!;
  // Overcrowded giant (90k trades, 316 POs, ~20/day)
  const crowdedGiant = computeReliableFillDays(false, 316, 20.0, 89_686)!;

  assert.ok(
    middleWay < fluke,
    `Middle-way (${middleWay}) should outrank 0-PO fluke (${fluke})`,
  );
  assert.ok(
    middleWay < crowdedGiant,
    `Middle-way (${middleWay}) should outrank 316-PO giant (${crowdedGiant})`,
  );
});

test('Short-Term metrics surface low-PO boxes actively selling today over stale or crowded boxes', () => {
  const hotLowPo = computeShortTermMetrics(
    false,
    3,
    2.0,
    { trades1h: 2, trades6h: 5, trades24h: 12, trades7d: 12, observedHours: 20 },
    3.5,
  );
  const crowded = computeShortTermMetrics(
    false,
    180,
    1.0,
    { trades1h: 4, trades6h: 12, trades24h: 35, trades7d: 35, observedHours: 20 },
    18,
  );
  const stale = computeShortTermMetrics(
    false,
    0,
    96,
    { trades1h: 0, trades6h: 0, trades24h: 0, trades7d: 0, observedHours: 20 },
    0.5,
  );

  assert.ok(hotLowPo.shortTermFillDays! < crowded.shortTermFillDays!);
  assert.ok(hotLowPo.shortTermFillDays! < stale.shortTermFillDays!);
  assert.ok(hotLowPo.shortTermFillProb24h! > 0.7);
});

test('buildOutfitMetrics never treats unenriched null order books as 0 competition', () => {
  const nowSec = 1_800_000_000;
  const row: StoredOutfitRow = {
    region: 'eu',
    item_id: 21021,
    name: '[Warrior] Bern Classic Set',
    sub_category: 1,
    base_price: 1_630_000_000,
    price_min: 456_000_000,
    price_max: 1_750_000_000,
    last_sold_price: 1_750_000_000,
    last_sold_time: nowSec - 3600,
    current_stock: 0,
    total_trades: 465,
    max_price_buyers: null,
    total_buyers: null,
    total_sellers: null,
    orders_json: null,
    item_synced_at: nowSec,
    orders_synced_at: null,
  };
  const metrics = buildOutfitMetrics(
    row,
    { trades1h: 0, trades6h: 0, trades24h: 0, trades7d: 0, observedHours: 0 },
    nowSec,
  );
  assert.equal(metrics.maxPriceBuyers, null);
  assert.equal(metrics.expectedFillDays, null);
  assert.equal(metrics.speedGrade, 'UNKNOWN');
});

test('MarketDatabase records trade deltas into trade_events and computes rolling windows', () => {
  const db = new MarketDatabase(':memory:');
  const t0 = 1_800_000_000;

  db.upsertCategoryItems(
    'eu',
    [
      {
        itemId: 551182,
        name: '[Lahn] Checkmate Premium Set',
        subCategory: 2,
        basePrice: 2_010_000_000,
        currentStock: 0,
        totalTrades: 14_416,
      },
    ],
    t0,
  );
  db.recordSyncRun('eu', t0 - 5, t0, 1, 1, 0, 'ok', null);

  // Simulate 2 sales detected 1 hour later
  const t1 = t0 + 3600;
  const res = db.upsertCategoryItems(
    'eu',
    [
      {
        itemId: 551182,
        name: '[Lahn] Checkmate Premium Set',
        subCategory: 2,
        basePrice: 2_010_000_000,
        currentStock: 0,
        totalTrades: 14_418,
      },
    ],
    t1,
  );
  assert.deepEqual(res.changedItemIds, [551182]);
  assert.equal(res.totalNewTrades, 2);

  const deltas = db.getRegionTradeDeltas('eu', t1 + 60);
  assert.equal(deltas.deltasByItem.get(551182)?.trades1h, 2);
  assert.equal(deltas.deltasByItem.get(551182)?.trades24h, 2);
  assert.ok(deltas.observedHours >= 1);

  const events = db.getRecentTradeEvents('eu', 10);
  assert.equal(events.length, 1);
  assert.equal(events[0].deltaTrades, 2);
  assert.equal(events[0].className, 'Lahn');
  db.close();
});
