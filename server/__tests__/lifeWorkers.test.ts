import test from 'node:test';
import assert from 'node:assert/strict';
import type { MarketQuotes } from '../../shared/market';
import { energy, newJob, recovery } from '../../src/life/model';
import { nodes, rankJobs, workerPrices } from '../../src/life/nodes';
import { validWorkers } from '../../src/life/validation';

const data = { region: 'eu', fetchedAt: 123, stale: false, variants: [
  { id: 7003, sid: 0, basePrice: 2800 },
  { id: 7003, sid: 1, basePrice: 1 },
  { id: 7921, sid: 0, basePrice: 8800 },
] } as MarketQuotes;

test('one known market unit price is taxed once, while a manual net price takes priority', () => {
  const prices = workerPrices(data, 'eu', 30);
  const automatic = { ...newJob, item: 7003, units: 12, minutes: 30, production: 1 };
  const manual = { ...automatic, item: 7921, connection: 1, value: 5000, expenses: 500 };
  const rows = rankJobs([manual, automatic], 12, prices);
  assert.equal(prices.get(7003)?.net, 2366);
  assert.equal(rows[0].net, 1428000);
  assert.equal(rows[0].perPoint, 714000);
  assert.equal(rows[1].net, 681408);
  assert.equal(rankJobs([manual, { ...automatic, units: 13 }], 12, prices)[0].index, 1);
  assert.equal(rankJobs([{ ...manual, value: 0 }], 12, prices)[0].net, -12000);
  assert.equal(rankJobs([{ ...automatic, units: 0 }], 12, prices)[0].net, null);
});

test('missing quotes never rank as zero silver or cross regional boundaries', () => {
  const job = nodes.find(n => n.id === 7003)!.job;
  const malformed = { ...data, variants: [null, { sid: 0, id: 7003, basePrice: -1 }] } as unknown as MarketQuotes;
  for (const prices of [workerPrices(malformed, 'eu', 0), workerPrices(data, 'na', 0),
    workerPrices(undefined, 'eu', 0), workerPrices({ ...data, fetchedAt: NaN }, 'eu', 0)]) {
    const rows = rankJobs([job, { ...job, value: 0, expenses: 10 }], 12, prices);
    assert.equal(rows[0].index, 1);
    assert.equal(rows[1].perPoint, null);
  }
  assert.ok(validWorkers({ hours: 24, jobs: [newJob, { ...job, worker: 'Goblin' }] }));
  assert.ok(!validWorkers({ hours: 24, jobs: [{ ...job, item: -1 }] }));
});

test('95 to 100 energy takes 15 minutes while full takes 75, including after reload', () => {
  const plan = { ...recovery, current: 95, maximum: 120, target: 100, start: 1000 };
  const after = (minutes: number) => energy(plan, plan.start + minutes * 60_000)!;
  assert.equal(after(0).targetMs, 15 * 60_000);
  assert.equal(after(0).fullMs, 75 * 60_000);
  assert.equal(after(3).amount, 96);
  assert.equal(after(15).targetMs, 0);
  assert.equal(after(15).fullMs, 60 * 60_000);
  assert.equal(after(75).amount, 120);
});
