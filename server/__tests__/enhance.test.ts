import type { OutfitsResponse } from '../../shared/types';
import { buildOutfitMetrics } from '../scoring.js';
import { rankedSet, changeYield, linkedOffer, reviewYield } from '../../src/enhance/offer';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareCrons, cronRate, forecast, selection, stoneQuote, yieldFor, linkPrice, priceLevels, startingCaphras, startingCrons, startingPlan,
} from '../../src/enhance/model';
import { validators } from '../../src/enhance/validation';

test('one failure to Anvil charges regular materials on either attempt and protection only once', () => {
  const plan = { ...startingPlan, cap: 8, accrued: 7, chance: 50, attempts: 1,
    stones: 2, unit: 5, materials: 10, repair: 4 };
  const result = forecast(plan);
  assert.equal(result.expected, 1.5);
  assert.equal(result.within, .5);
  assert.equal(result.anvil, .5);
  assert.equal(result.protection, 10);
  assert.equal(result.supplies, 15);
  assert.equal(result.restoration, 2);
  assert.equal(result.total, 27);
  assert.equal(result.worst, 34);
  assert.equal(forecast({ ...plan, attempts: 2 }).within, 1);
  const guaranteed = forecast({ ...plan, accrued: 8 });
  assert.equal(guaranteed.expected, 1);
  assert.equal(guaranteed.anvil, 1);
  assert.equal(guaranteed.worst, 10);
  assert.equal(guaranteed.total, 10);
  assert.equal(guaranteed.maxCrons, 0);
});

test('chance changes only after failure and may guarantee success before Anvil', () => {
  const plan = { ...startingPlan, attempts: 2, chance: 20, gain: 40 };
  const r = forecast(plan);
  assert.ok(Math.abs(r.within - 0.68) < 1e-10);
  assert.ok(Math.abs(r.expected - 2.12) < 1e-10);
  assert.equal(r.anvil, 0);
  assert.equal(r.outcomes.length, 3);
  assert.equal(r.maxCrons, plan.stones * 2);
  assert.equal(forecast({ ...plan, chance: 100 }).crons, 0);
  const noChance = forecast({ ...plan, chance: 0, gain: 0 });
  assert.equal(noChance.expected, plan.cap + 1);
  assert.equal(noChance.anvil, 1);
});

test('lowest all-in cost matches exhaustive whole box and vendor combinations including inventory', () => {
  for (const price of [7, 17, 30, 60]) {
    for (let target = 1; target <= 32; target++) {
      const owned = 3;
      const need = Math.max(0, target - owned);
      const { offer } = compareCrons({ ...startingCrons, price, target, owned, stones: 10, vendor: 3 });
      assert.ok(offer);
      const costs = [0, 1, 2, 3].map(boxes => boxes * price + 3 * Math.max(0, need - 10 * boxes));
      assert.equal(offer.best, Math.min(...costs));
      assert.equal(offer.boxes * 10 + offer.vendorCount, need + offer.surplus);
      assert.equal(offer.best + offer.saved, need * 3);
    }
  }
  assert.equal(compareCrons(startingCrons).offer, null);
  const large = compareCrons({ ...startingCrons, stones: 1, target: 1e8, price: 50e9 });
  assert.equal(large.offer?.allOutfits, null);
  assert.equal(large.offer?.best, large.vendorCost);
});

test('Caphras requirements account for partial infusion before inventory and distinguish missing price from zero spend', () => {
  const r = priceLevels({ ...startingCaphras, from: 4, to: 10, progress: 227, owned: 500, price: 2_000_000 });
  assert.equal(r.rows[0].stones, 486);
  assert.equal(r.rows.at(-1)?.total, 6000);
  assert.equal(r.need, 5500);
  assert.equal(r.cost, 11_000_000_000);
  assert.equal(priceLevels(startingCaphras).cost, null);
  assert.equal(priceLevels({ ...startingCaphras, owned: 7224 }).cost, 0);
  assert.equal(priceLevels({ ...startingCaphras, gear: 'Main or sub-weapon', to: 20 }).total, 29403);
  assert.equal(priceLevels({ ...startingCaphras, gear: 'Awakening weapon', to: 20 }).total, 33768);
  assert.equal(priceLevels({ ...startingCaphras, gear: 'Custom', manual: 400, owned: 100 }).need, 300);
});

test('price handoffs reject malformed, excessive or foreign quotes', () => {
  const read = (query: string) => linkPrice(new URLSearchParams(query), 'eu', 1e8);
  assert.equal(read('region=eu&price=720000'), 720000);
  for (const q of ['price=28&region=na', 'price=1e5', 'price=-10', 'price=1.5', 'price=100000001', 'price=']) {
    assert.equal(read(q), null);
  }
});

test('regional backups reject invalid or inconsistent gear, rates and level ranges', () => {
  assert.ok(validators['enhance.console_na'](startingPlan));
  assert.ok(validators['caphras.eu'](startingCaphras));
  assert.ok(validators['crons.sa'](startingCrons));
  for (const patch of [{ accrued: 16 }, { cap: 0 }, { chance: -1 }, { stones: 2 }, { gain: Infinity }]) {
    assert.ok(!validators['enhance.eu']({ ...startingPlan, ...patch }));
  }
  for (const patch of [{ from: 10 }, { progress: 153 }, { gear: '__proto__' }, { price: '2' }]) {
    assert.ok(!validators['caphras.kr']({ ...startingCaphras, ...patch }));
  }
  assert.ok(!validators['crons.na']({ ...startingCrons, stones: 0 }));
});

test('outfit pieces retain the chosen slots and separate whole-box cost from the replacement rate', () => {
  const premium = selection(993)!;
  const noGloves = premium ^ 4;
  assert.equal(yieldFor(noGloves), yieldFor(premium ^ 8));
  const quote = { ...startingCrons, price: 2_500_000_000, mask: premium };
  const offer = compareCrons(quote).offer!;
  assert.equal(offer.best, 9_573_000_000);
  assert.equal(offer.mixed, offer.best);
  assert.equal(offer.boxes, 3);
  assert.equal(offer.vendorCount, 691);
  assert.equal(cronRate(quote), 2_517_623);
  assert.ok(!validators['crons.eu']({ ...quote, mask: noGloves }));
  assert.ok(validators['crons.eu']({ ...quote, mask: noGloves, stones: yieldFor(noGloves) }));
});

test('disabling protection leaves the preset and attempt odds intact', () => {
  const unprotected = { ...startingPlan, protected: false, materials: 10 };
  assert.ok(validators['enhance.eu'](unprotected));
  const r = forecast(unprotected);
  assert.equal(r.worst, 160);
  assert.equal(r.maxCrons, 0);
  assert.deepEqual(r.outcomes, forecast(startingPlan).outcomes);
  assert.ok(!validators['enhance.eu']({ ...unprotected, protected: 'false' }));
});

test('Caphras quotes reject malformed payloads, other regions and unrelated listings', () => {
  const listing = { id: 721003, sid: 0, basePrice: 880_000 };
  const snapshot = { region: 'eu', fetchedAt: 123000, stale: true, variants: [listing] };
  assert.deepEqual(stoneQuote(snapshot, 'eu'), { price: 880_000, stale: true, fetchedAt: 123000 });
  assert.equal(stoneQuote(snapshot, 'na'), null);
  for (const variants of [[], [null], {}, [{ ...listing, id: 1 }], [{ ...listing, basePrice: 0 }]]) {
    assert.equal(stoneQuote({ ...snapshot, variants }, 'eu'), null);
  }
});

function regionalFeed(now: number): OutfitsResponse {
  const set = buildOutfitMetrics({
    region: 'eu', item_id: 21699, name: '[Ranger] Sylvia Premium Set', sub_category: 2,
    base_price: 2020e6, price_min: 700e6, price_max: 2170e6, last_sold_price: 2170e6,
    last_sold_time: now - 60, current_stock: 0, total_trades: 20, max_price_buyers: 0,
    total_buyers: 0, total_sellers: 0, orders_json: '[]', item_synced_at: now, orders_synced_at: now,
  }, { trades1h: 0, trades6h: 0, trades24h: 0, trades7d: 0, observedHours: 1 }, now);
  return {
    region: 'eu', generatedAt: now, classes: [], recentSales: [], outfits: [set],
    status: { region: 'eu', syncing: false, stage: null, progress: 100, lastSyncedAt: now,
      firstSyncedAt: now, nextSyncAt: null, observedHours: 1, totalOutfits: 1, enrichedOutfits: 1,
      premiumCount: 1, premiumEnrichedCount: 1, liveEventsCount: 0, lastError: null },
  };
}

test('Cron offers respect exact regional yield, Steady ranking, and unlink when the selection changes', () => {
  const data = regionalFeed(Math.floor(Date.now() / 1000));
  const set = { ...data.outfits[0], reliableFillDays: 2 };
  data.outfits = [set, { ...set, id: 2, reliableFillDays: 1 }, { ...set, id: 3, inStock: true, region: 'na' },
    { ...set, id: 4, cronStones: 801, inStock: true }, { ...set, id: 5, inStock: true, effectiveBidPrice: 0 }];
  assert.equal(rankedSet(data, 'na', 993), null);
  assert.equal(rankedSet(data, 'eu', 993)?.id, 2);
  assert.ok(!rankedSet(data, 'eu', 801));
  const linked = { ...startingCrons, id: 2, price: 2e9, name: set.name };
  assert.deepEqual(changeYield(linked, 993), {});
  const changed = { ...linked, ...changeYield(linked, 801) };
  assert.ok(!changed.name && !changed.id && !changed.price);
  assert.equal(compareCrons(changed).offer, null);
  assert.equal(changeYield({ ...startingCrons, price: 2e9 }, 801).price, 2e9);
});

test('a ranked proposal prices whole sets without replacing saved inputs or ignoring stock and listing age', () => {
  const now = Math.floor(Date.now() / 1000);
  const data = regionalFeed(now);
  const set = { ...data.outfits[0], ordersSyncedAt: now - 3600 };
  data.status.lastError = 'offline';
  data.outfits = [set,
    { ...set, id: 21314, name: '[Ranger] Marine Romance Outfit Set', inStock: true },
    { ...set, id: 45820, name: '[Event] Classic Outfit Box', outfitTier: 'event', cronStones: 801 }];
  assert.equal(rankedSet(data, 'eu', 801)?.id, 45820);
  const quote = rankedSet(data, 'eu', 993)!;
  assert.equal(quote.id, set.id);
  assert.equal(quote.checked, (now - 3600) * 1000);
  assert.equal(quote.stock, 0);
  assert.equal(quote.stale, true);
  const delayed = rankedSet({ ...data, status: { ...data.status, lastError: null, lastSyncedAt: now - 4800 },
    outfits: [{ ...data.outfits[0], ordersSyncedAt: now }] }, 'eu', 993);
  assert.equal(delayed?.stale, true);
  assert.equal(delayed?.checked, now * 1000);
  const proposal = { ...startingCrons, ...quote };
  const { vendorCost, offer } = compareCrons(proposal);
  assert.equal(vendorCost, 11_010_000_000);
  assert.equal(offer?.boxes, 3);
  assert.equal(offer?.vendorCount, 691);
  assert.equal(offer?.best, 8_583_000_000);
  assert.equal(offer?.saved, 2_427_000_000);
  assert.equal(compareCrons({ ...proposal, owned: 3670 }).offer?.best, 0);
  assert.equal(compareCrons({ ...proposal, price: 3e9 }).offer?.boxes, 0);
  assert.equal(startingCrons.price, 0);
  const changed = { ...proposal, ...changeYield(proposal, 801) };
  assert.ok(!changed.id && !changed.checked && !changed.stale && changed.stock === undefined);
});

test('both link formats respect supported and explicit yields without inheriting a saved quote', () => {
  const saved = { ...startingCrons, name: 'Old', id: 3, stock: 5, stale: true, checked: 1, owned: 12, target: 2000 };
  const open = (params: string) => linkedOffer(new URLSearchParams('price=2100000000&' + params), 'eu', saved);
  for (const [name, id, stones] of [
    ['[Wukong] Karmic Blaze Awakening Set', 617426, 735],
    ['[Event] Succession Classic Box', 45885, 801],
    ['[Witch] Labreve Premium Set', 21309, 993],
  ] as const) {
    const link = new URLSearchParams({ name, id: String(id), region: 'eu' });
    const first = open(String(link))!;
    const second = open(link + '&sid=0&stones=' + stones)!;
    assert.deepEqual(first, second);
    assert.equal(first.stones, stones);
    assert.ok(compareCrons(first).offer);
    assert.equal(first.owned, 12);
    assert.equal(first.target, 2000);
    assert.equal(first.stock, undefined);
    assert.ok(!first.stale && !first.checked);
    assert.equal(open(link + '&stones=717')?.stones, 717);
  }
  assert.equal(open('stones=717&stock=2&at=1000&stale=1')?.stock, 2);
  for (const invalid of ['id=-1', 'region=na', 'sid=2', 'stones=8e2', 'stones=-1', 'stones=0', 'stones=100001',
    'price=1', 'region=eu&region=na', 'sid=0&sid=1', 'stones=901&stones=902', 'id=1&id=2']) {
    assert.equal(open(invalid), null);
  }
});

test('unknown boxes, including legacy guessed yields, require confirmation and keep the quoted price during edits', () => {
  const name = '[Ranger] Marine Romance Outfit Set';
  const base = { name, region: 'eu', id: '21314', price: '1100000000' };
  const open = (stones?: string) => linkedOffer(new URLSearchParams(stones ? { ...base, stones } : base), 'eu', startingCrons)!;
  assert.equal(open().stones, 0);
  assert.equal(open('543').stones, 543);
  const legacy = reviewYield({ ...startingCrons, name, price: 1.1e9 });
  const detached = reviewYield({ ...legacy, id: 21314, price: 0 });
  assert.ok(!detached.id && !detached.name && detached.confirmed === undefined);
  for (const p of [legacy, open(), open('543'), open('993')]) {
    assert.equal(compareCrons(p).offer, null);
    assert.equal(cronRate(p), p.vendor);
    const edited = { ...p, ...changeYield(p, 456) };
    assert.equal(edited.price, 1.1e9);
    assert.equal(compareCrons(edited).offer, null);
    const confirmed = reviewYield({ ...edited, confirmed: true });
    assert.equal(compareCrons(confirmed).offer?.unit, 1.1e9 / 456);
    assert.ok(validators['crons.eu'](confirmed));
    assert.equal(compareCrons({ ...confirmed, ...changeYield(confirmed, 543) }).offer, null);
  }
});
