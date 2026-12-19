import test from 'node:test';
import assert from 'node:assert/strict';
import { newHorse, stop, training, voyage } from '../../src/life/model';
import { finishTime, itinerary, measuredRate } from '../../src/life/rideSail';
import { validRoute } from '../../src/life/validation';

test('a timed ride works independently from a quote, including the empty and sale-only cases', () => {
  assert.equal(training(newHorse).minutes, null);
  const sale = training({ ...newHorse, imperial: 75_000_000, purchase: 40_000_000 });
  assert.equal(sale.minutes, null);
  assert.equal(sale.marketProfit, null);
  assert.equal(sale.imperialProfit, 35_000_000);
  assert.equal(measuredRate(500, 0), null);
  const ride = training({ ...newHorse, rate: measuredRate(500, 15)!, remaining: 1001 });
  assert.equal(ride.minutes, 31);
  assert.equal(ride.difference, null);
  assert.match(finishTime(new Date(2026, 11, 31, 23, 50).getTime(), ride.minutes!), /2027/);
  assert.doesNotMatch(finishTime(Date.now(), 6e11), /Invalid Date/);
});

test('800 LT plus 300 minus 200 fails at the first stop. Reordering fixes capacity independently of parley', () => {
  const plan = { ...voyage, cargo: 800, capacity: 1000, parley: 100, stops: [
    { ...stop, load: 300, minutes: 15, parley: 40 },
    { ...stop, unload: 200, minutes: 20, parley: 70 },
  ] };
  const heavy = itinerary(plan);
  assert.equal(heavy.firstCargo, 1);
  assert.equal(heavy.legs[1].cargo, 900);
  assert.equal(heavy.peak, 1100);
  assert.equal(heavy.firstParley, 2);
  assert.equal(heavy.parley, -10);
  assert.equal(heavy.minutes, 35);
  const reversed = { ...plan, stops: [...plan.stops].reverse() };
  assert.equal(itinerary(reversed).firstCargo, null);
  assert.equal(itinerary(reversed).firstParley, 2);
  assert.equal(itinerary({ ...reversed, parley: 110 }).firstParley, null);
  assert.equal(itinerary({ ...reversed, capacity: 700 }).firstCargo, 0);
  assert.equal(itinerary({ ...reversed, cargo: 50 }).firstCargo, 1);
});

test('older routes load without a price and new ones require explicit costs for a net estimate', () => {
  const legacy = { origin: '', cargo: 0, capacity: 1000, parley: 0, stops: [stop] };
  assert.ok(validRoute(legacy));
  assert.equal(itinerary(legacy).net, null);
  assert.equal(itinerary({ ...legacy, proceeds: 2000, expenses: null }).net, null);
  assert.equal(itinerary({ ...legacy, proceeds: 2000, expenses: 0 }).net, 2000);
  assert.equal(itinerary({ ...legacy, proceeds: 0, expenses: 500 }).net, -500);
  assert.ok(!validRoute({ ...legacy, expenses: -1 }));
  assert.ok(!validRoute({ ...legacy, proceeds: 0.1 }));
});
