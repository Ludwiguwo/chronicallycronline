import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grindDuration, timeToGoal } from '../../src/grind/grindDuration';
import { itemFor } from '../../src/grind/catalog';
import { addSupply, supplyTotals } from '../../src/grind/supplies';
import { mergeQuotes, supplyQuotes } from '../../src/grind/supplyQuotes';
import { profit, fresh, unpriced } from '../../src/grind/model';
import { SPOTS } from '../../src/grind/spots';
import { readQuotes, requestLootQuotes, unitProceeds } from '../../src/grind/quotes';
import { allDrops } from '../../src/grind/rates';
import { WATCH_LIMIT } from '../../shared/market';
import { defaults } from '../../src/market/validation';

const now = 1_798_000_000_000;
const meal = { id: 9692, name: 'Simple Cron Meal', sid: 0, basePrice: 500_000 };
const frenzy = { id: 795, name: 'Frenzy Draught', sid: 0, basePrice: 2_000_000 };
const snapshot = { region: 'eu', fetchedAt: now, stale: false, variants: [meal, frenzy] };
const requested = ['simple', 'frenzy'].map(key => addSupply([], itemFor(key)!, 30 * 60_000)[0]);
const quotes = (data: unknown) => supplyQuotes(data, 'eu', ['simple', 'frenzy'], now);

test('full zone quotes retain exact tiers from completed batches after a timeout and ignore cancelled loads', async t => {
  const ids = [...new Set(allDrops('event-horizon').filter(d => d.market).map(d => d.id))];
  assert.ok(ids.length > WATCH_LIMIT);
  const calls: number[][] = [];
  t.mock.timers.enable({ apis:['setTimeout'] });
  t.mock.method(globalThis, 'fetch', async (url: string, { signal }: RequestInit) => {
    const batch = new URL(url, 'http://localhost').searchParams.get('ids')!.split(',').map(Number);
    calls.push(batch);
    if (batch.includes(ids.at(-1)!)) {
      return new Promise((_, reject) => signal!.addEventListener('abort', () => reject(new Error('aborted'))));
    }
    return Response.json({ ...snapshot, fetchedAt:Date.now(), variants:batch.flatMap(id =>
      [{ id, sid:0, basePrice:100 }, { id, sid:2, basePrice:900 }]) });
  });
  const updates: (ReturnType<typeof readQuotes> | undefined)[] = [];
  requestLootQuotes('eu', ids.join(','), q => updates.push(q));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls.flat(), ids);
  assert.ok(calls.every(batch => batch.length <= WATCH_LIMIT));
  t.mock.timers.tick(12000);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(updates.length, 2);
  const available = updates.at(-1)!;
  assert.equal(available.prices.get(ids[0]), 100);
  assert.equal(available.tiers.get(ids[0] + '/2'), 900);
  assert.equal(available.tiers.get(ids[0] + '/1'), undefined);
  assert.equal(available.prices.has(ids.at(-1)!), false);
  const cancel = requestLootQuotes('eu', ids.join(','), q => updates.push(q));
  cancel!();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(updates.length, 3);
  assert.equal(updates.at(-1), undefined);
});

test('regional supply purchases are untaxed while a sold drop uses the bonus exactly once', () => {
  const supplies = mergeQuotes(requested, requested, quotes(snapshot));
  assert.deepEqual(supplyTotals(supplies), { total: 4_500_000, partial: false });
  for (const valuePack of [false, true]) {
    const unitNet = unitProceeds(10_000_000, { ...defaults, valuePack })!;
    const loot = { ...fresh(SPOTS[0]), supplies, drops: [{ item: 'Black Stone', quantity: 2, unitNet }] };
    assert.equal(profit(loot), (valuePack ? 16_900_000 : 13_000_000) - 4_500_000);
    assert.ok(!unpriced(loot));
  }
});

test('reject foreign, ambiguous and invalid prices without discarding other usable quotes', () => {
  for (const malformed of [null, {}, ...[{ region: 'na' }, { stale: undefined },
    { fetchedAt: now + 300_001 }, { fetchedAt: -1 }, { variants: null },
  ].map(change => ({ ...snapshot, ...change }))]) assert.equal(quotes(malformed).size, 0);
  for (const bad of [[meal, meal], [], ...[{ sid: 1 }, { name: 'Other' }, { id: 1 }, { basePrice: 0 },
    { basePrice: '200' }, { basePrice: 30.5 }, { basePrice: -1 }, { basePrice: 5e10 },
  ].map(change => [{ ...meal, ...change }])]) {
    const found = quotes({ ...snapshot, variants: [frenzy, ...bad] });
    const lines = mergeQuotes(requested, requested, found);
    assert.equal(lines[0].unit, null);
    assert.equal(lines[1].unit, 2_000_000);
    assert.deepEqual(supplyTotals(lines), { total: 4_000_000, partial: true });
  }
});

test('failed or aged supply quotes remain visibly stale and older results cannot overwrite newer prices', () => {
  const a = quotes({ ...snapshot, stale: true });
  const b = quotes({ ...snapshot, fetchedAt: now - 30 * 60_000 });
  assert.equal(a.get('simple')?.source, 'stale');
  assert.equal(b.get('simple')?.source, 'stale');
  const current = mergeQuotes(requested, requested, quotes(snapshot));
  const offline = mergeQuotes(current, current, new Map());
  assert.equal(offline[0].unit, meal.basePrice);
  assert.equal(offline[0].source, 'stale');
  const newer = [{ ...current[0], unit: 830_000, checkedAt: now + 30 }, current[1]];
  assert.deepEqual(mergeQuotes(newer, current, b)[0], newer[0]);
});

test('late responses keep manual counts, newer edits, deliberate free use and removed items', () => {
  const prices = quotes(snapshot);
  const updated = [{ ...requested[1], uses: 4, automatic: false }];
  assert.deepEqual(mergeQuotes(updated, requested, prices), [{ ...updated[0], ...prices.get('frenzy') }]);
  for (const source of ['manual', 'free'] as const) {
    const corrected = [{ ...requested[0], source, unit: source === 'manual' ? 77_777 : 0 }];
    assert.deepEqual(mergeQuotes(corrected, requested, prices), corrected);
  }
  assert.deepEqual(mergeQuotes([], requested, prices), []);
});

test('human duration and goal estimates preserve mixed lengths and sub-minute boundaries', () => {
  assert.equal(grindDuration(0), '0m');
  assert.equal(grindDuration(3_600_000), '1h');
  assert.equal(grindDuration(1_200_000), '20m');
  assert.equal(grindDuration(1_200_001), '20m 0.001s');
  assert.equal(grindDuration(65_780), '1m 5.78s');
  assert.equal(grindDuration(5_700_000), '1h 35m');
  assert.equal(grindDuration(3_600_000 * 37 + 12_500), '37h 12.5s');
  assert.equal(timeToGoal(950_000_000 / 200_000_000), '4h 45m');
  assert.equal(timeToGoal(1 / 200_000_000), '1m');
});

test('requesting one market price preserves the original override on failure and newer edits on success', () => {
  const saved = [{ ...requested[1], source: 'free' as const, unit: 0 }];
  assert.deepEqual(mergeQuotes(saved, saved, new Map(), 'frenzy'), saved);
  const priced = mergeQuotes(saved, saved, quotes(snapshot), 'frenzy');
  assert.equal(priced[0].unit, frenzy.basePrice);
  const edited = [{ ...saved[0], source: 'manual' as const, unit: 123 }];
  assert.deepEqual(mergeQuotes(edited, saved, quotes(snapshot), 'frenzy'), edited);
});
