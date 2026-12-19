import test from 'node:test';
import assert from 'node:assert/strict';
import { energy, newHorse, newJob, output, recovery, route, stop, training, voyage } from '../../src/life/model';
import { validators } from '../../src/life/validation';

test('daily worker comparison charges completed cycles and separates connection points from expenses', () => {
  const job = { ...newJob, minutes: 25, units: 2.5, value: 100, expenses: 10 };
  assert.deepEqual(output({ ...job, connection: 3, production: 1 }, 1),
    { cycles: 2, units: 5, net: 480, cp: 4, perPoint: 120 });
  assert.equal(output(job, 1).perPoint, null);
  assert.equal(output({ ...job, minutes: 0 }, 1).cycles, null);
  assert.equal(output({ ...job, value: null }, 1).net, null);
  assert.equal(output({ ...job, value: 0 }, 1).net, -20);
});

test('horse offers share training costs and only market proceeds use payout', () => {
  const h = { ...newHorse, remaining: 1001, rate: 2000, listing: 100_000_000, purchase: 1_000_000,
    imperial: 60_000_000, supplies: 200_000 };
  assert.deepEqual(training(h), { minutes: 31, cost: 1_200_000, market: 70_000_000,
    marketProfit: 68_800_000, imperialProfit: 58_800_000, difference: 10_000_000 });
  assert.equal(training({ ...h, rate: 0 }).minutes, null);
  assert.equal(training({ ...h, payout: 75.5 }).market, 75_500_000);
  assert.equal(training({ ...h, imperial: null }).difference, null);
});

test('a later unload cannot erase an overloaded leg or parley deficit', () => {
  const result = route({ ...voyage, cargo: 900, capacity: 1000, parley: 30, stops: [
    { ...stop, load: 200, minutes: 12, parley: 25 },
    { ...stop, unload: 350, minutes: 18, parley: 10 },
  ] });
  assert.equal(result.legs[0].over, 100);
  assert.equal(result.legs[1].inbound, 1100);
  assert.equal(result.legs[1].cargo, 750);
  assert.equal(result.legs[1].over, 0);
  assert.equal(result.peak, 1100);
  assert.equal(result.parley, -5);
  assert.equal(result.minutes, 30);
});

test('cargo checks include departure, exact fractional fits and impossible transfers', () => {
  assert.equal(route({ ...voyage, cargo: 110, capacity: 100, stops: [{ ...stop, unload: 10 }] }).margin, -10);
  assert.equal(route({ ...voyage, cargo: 0.1, capacity: 0.3, stops: [{ ...stop, load: 0.2 }] }).margin, 0);
  assert.equal(route({ ...voyage, cargo: 2, stops: [{ ...stop, unload: 3, load: 10 }] }).legs[0].shortage, 1);
});

test('timer resumes from complete ticks, caps potions and rounds goals up', () => {
  const plan = { ...recovery, current: 40, maximum: 100, target: 55, gain: 2, potion: 10, start: 1000 };
  const time = plan.start + 179999;
  assert.equal(energy(plan, time)?.amount, 50);
  assert.equal(energy(plan, time + 1)?.amount, 52);
  assert.equal(energy(plan, time + 1)?.targetMs, 360000);
  assert.equal(energy(plan, time + 1)?.fullMs, 24 * 180000);
  assert.equal(energy(plan, time + 1e9)?.amount, 100);
  assert.equal(energy({ ...plan, current: 99 }, time)?.wasted, 9);
  assert.equal(energy({ ...plan, target: 101 }, time), null);
  assert.equal(energy({ ...plan, interval: 0 }, time), null);
});

test('regional backups reject invalid nested records and non-finite quantities', () => {
  assert.ok(validators['workers.eu']({ hours: 2.5, jobs: [newJob] }));
  assert.ok(!validators['workers.eu']({ hours: 24, jobs: [{ ...newJob, connection: -1 }] }));
  assert.ok(!validators['barter.na']({ ...voyage, stops: [null] }));
  assert.ok(!validators['barter.na']({ ...voyage, stops: [{ ...stop, load: Infinity }] }));
  assert.ok(!validators['horses.eu']({ ...newHorse, listing: '123' }));
  assert.ok(!validators['energy.na']({ ...recovery, start: -1 }));
});
