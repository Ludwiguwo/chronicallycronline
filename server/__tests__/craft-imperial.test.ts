import test from 'node:test';
import assert from 'node:assert/strict';
import { boxComparison, boxRecipes } from '../../src/craft/boxComparison';
import { initial, planFor } from '../../src/craft/model';
import { recipes } from '../../src/craft/catalog';

const beer = boxRecipes.find(r => r.name === 'Beer')!;
const quotes = new Map([[beer.id, 2000], [7001, 1000]]);

test('one-box margins compare finished goods and scaled ingredients separately from limited packing', () => {
  const result = boxComparison(beer, {
    ...initial,
    cp: 3,
    plans: { [beer.id]: { batches: 100, yield: 2, costs: 1000 } },
    items: { Wheat: { owned: 500, price: null }, Beer: { owned: 59, price: null } },
  }, quotes, 1, 30);
  assert.equal(result.owned.boxes, 0);
  assert.equal(result.planned.boxes, 1);
  assert.equal(result.planned.left, 140);
  assert.equal(result.buy, 10000);
  assert.equal(result.batch.shopping, 24000);
  assert.equal(result.craft, 130000 - 2625 * 60);
  assert.equal(result.best, result.buy);
});

test('missing quotes and zero output keep unavailable options out of the comparison', () => {
  const manual = { ...initial, items: { Wheat: { owned: 0, price: 0 } } };
  const make = boxComparison(beer, manual, new Map(), 1, 0);
  assert.equal(make.buy, null);
  assert.equal(make.best, 130000 - 96 * 60);
  const noYield = { ...manual, plans: { [beer.id]: { batches: 1, costs: 0, yield: 0.1 } } };
  assert.equal(boxComparison(beer, noYield, quotes, 1, 0).craft, null);
  assert.equal(boxComparison(beer, initial, new Map(), 1, 0).best, null);
});

test('reference yields agree across plans and packing while preserving saved one-output plans', () => {
  const vegetables = boxRecipes.find(r => r.id === 9202)!;
  const prices = new Map([[7318, 3510], [9066, 3210], [9202, 3950]]);
  const reference = boxComparison(vegetables, initial, prices, 1, 30, 18);
  assert.equal(reference.batch.cost, 4_100_000);
  assert.equal(reference.batch.output, 250);
  assert.equal(reference.craft, 4800);
  assert.equal(reference.best, 228900);
  const old = { ...initial, plans: { 9202: { batches: 100, costs: 0, yield: 1 } } };
  const existing = boxComparison(vegetables, old, prices, 1, 30, 0);
  assert.equal(existing.batch.output, 100);
  assert.equal(existing.craft, -438000);
  for (const id of [9066, 5301, 5302, 9057]) {
    assert.equal(planFor(initial, recipes.find(r => r.id === id)!).yield, 1);
  }
  assert.equal(planFor(initial, recipes.find(r => r.id === 704)).yield, 2.5);
});

test('insufficient stock excludes a projected buy from best margin, including a partial box', () => {
  for (const stock of [0, 59]) {
    const row = boxComparison(beer, initial, quotes, 1, 30, stock);
    assert.ok(row.short);
    assert.equal(row.buy, 10000);
    assert.equal(row.best, row.craft);
  }
  assert.equal(boxComparison(beer, initial, quotes, 1, 30, 60).best, 10000);
  assert.equal(boxComparison(beer, initial, quotes, 1, 30).stock, undefined);
});
