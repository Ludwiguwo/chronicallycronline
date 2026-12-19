import test from 'node:test';
import assert from 'node:assert/strict';
import { recipes } from '../../src/craft/catalog';
import { compareDelivery, delivery, estimate, initial, materials } from '../../src/craft/model';
import { validators, validBook } from '../../src/craft/validation';

const plan = { batches: 10, yield: 2.5, costs: 1000 };
const wheat = { name: 'Wheat', units: 5, owned: 18, price: 2500 };

test('shopping deducts owned inventory but sale profit charges for all inputs', () => {
  const batch = estimate(plan, [wheat], 8000, 30);
  assert.equal(batch.output, 25);
  assert.equal(batch.rows[0].need, 50);
  assert.equal(batch.rows[0].buy, 32);
  assert.equal(batch.shopping, 80_000);
  assert.equal(batch.cost, 126_000);
  assert.equal(batch.savings, 74_000);
  assert.equal(batch.profit, 43_000);
  assert.equal(estimate(plan, [wheat], 8000, 0).profit, 4_000);
  assert.equal(estimate({ ...plan, yield: 2.59 }, [wheat], 8000, 0).output, 25);
});

test('missing quotes only suppress dependent amounts, explicit zero is a valid override', () => {
  const owned = { ...wheat, price: null, owned: 50 };
  const unknown = estimate(plan, [owned], 8000, 30);
  assert.equal(unknown.shopping, 0);
  assert.equal(unknown.cost, null);
  assert.equal(unknown.profit, null);
  assert.equal(unknown.result?.received, 169000);
  const missing = estimate(plan, [wheat], null, 30);
  assert.equal(missing.profit, null);
  assert.equal(missing.cost, 126000);
  assert.equal(estimate(plan, [{ ...owned, price: 0 }], 8000, 30).profit, 168000);
});

test('every ingredient can be quoted and manual prices survive a refresh', () => {
  const book = { ...initial, items: { Wheat: { price: 0, owned: 3 } } };
  const [beer, wheatRow, water] = materials(recipes[0], book, new Map([[7001, 2000], [9213, 3000]]));
  assert.equal(beer.price, 3000);
  assert.equal(wheatRow.source, 'Manual');
  assert.equal(wheatRow.price, 0);
  assert.equal(water.price, 30);
  assert.equal(new Set(recipes.map(r => r.id)).size, recipes.length);
  for (const recipe of recipes) {
    assert.ok(recipe.id);
    assert.ok(recipe.ingredients.every(i => i.units > 0 && (i.id || i.vendor)));
  }
});

test('imperial allowances are independent, reset on rollover and cap material consumption', () => {
  const pickles = recipes.find(r => r.id === 9202)!.box!;
  const entry = { delivered: 148, mastery: 1049, reset: 100 };
  const cooking = delivery(pickles, 301, entry, 100, 100, 12000);
  assert.equal(cooking.daily, 150);
  assert.equal(cooking.payout, 380688);
  assert.equal(cooking.boxes, 2);
  assert.equal(cooking.profit, 329376);
  assert.equal(cooking.left, 64);
  const life = recipes.find(r => r.id === 708)!.box!;
  const alchemy = delivery(life, 301, initial.allowance.Alchemy, 100, 91, null);
  assert.equal(alchemy.boxes, 10);
  assert.equal(alchemy.revenue, 1300000);
  assert.equal(alchemy.profit, null);
  assert.equal(delivery(pickles, 301, entry, 101, 100, 0).boxes, 5);
  assert.equal(delivery(pickles, 201, entry, 100, 100, 0).boxes, 0);
});

test('regional import validates stock, recipe dimensions and reset state', () => {
  assert.ok(validators['craft.console_eu'](JSON.parse(JSON.stringify(initial))));
  assert.ok(!validBook({ ...initial, items: { Wheat: { owned: -1, price: 13 } } }));
  assert.ok(!validBook({ ...initial, items: { Unknown: { owned: 1, price: 13 } } }));
  assert.ok(!validBook({ ...initial, plans: { custom: { ...plan, yield: 0.001 } } }));
  assert.ok(!validBook({ ...initial, allowance: { ...initial.allowance, Alchemy: null } }));
  assert.ok(!validBook({ ...initial, custom: { name: '', rows: [null] } }));
});

test('boxing a partial batch only taxes the unsold remainder', () => {
  const batch = estimate(plan, [wheat], 8000, 30);
  const packed = delivery({ grade: 'Apprentice', units: 9 }, 2, initial.allowance.Alchemy, 1, 25, 8000);
  const comparison = compareDelivery(batch, packed, 8000, 30);
  assert.equal(comparison.profit, 130000 + 108160 - 126000);
  assert.equal(comparison.advantage, 130000 + 108160 - 169000);
});
