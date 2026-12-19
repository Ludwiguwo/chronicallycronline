import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarketHandler } from '../market.js';
import { receipt, sale } from '../../src/market/tax';
import { atTarget, refreshQuotes, type Watch } from '../../src/market/watch';
import { validMarket, validators } from '../../src/market/validation';

const item = {
  id: 10010, name: 'Kzarka Longsword', basePrice: 12400000, currentStock: 18,
  totalTrades: 81236, mainCategory: 1, sid: 0, minEnhance: 0, maxEnhance: 7,
  priceMin: 7000000, priceMax: 19000000, lastSoldPrice: 12500000, lastSoldTime: 1756123489,
};
const upgraded = { ...item, sid: 19, minEnhance: 19, maxEnhance: 19, basePrice: 800000000 };
const params = (query: string) => new URLSearchParams(query);

test('a malformed listing, depth or chart cannot displace an existing screen on refresh', () => {
  const response = { region: 'eu', fetchedAt: 1_798_000_000_000, stale: false,
    variants: [item], orders: [{ price: 7000000, buyers: 1, sellers: 0 }], history: null };
  const valid = (change: object) => validMarket({ ...response, ...change }, 'eu', params('id=10010'));
  assert.ok(valid({}));
  for (const change of [{ variants: [{ ...item, basePrice: -1 }] }, { variants: [{ ...item, priceMin: undefined }] },
    { variants: [item, { ...item, basePrice: item.basePrice + 1 }] },
    { variants: [{ ...item, minEnhance: 9, maxEnhance: 7 }] },
    { history: [null] }, { history: [{ timestamp: 9e15, price: 1 }] }, { orders: [null] },
    { orders: [{ price: 1, buyers: -1, sellers: 0 }] }, { region: 'na' }, { variants: [{ ...item, id: 2 }] }]) {
    assert.equal(valid(change), false);
  }
});

test('rejects invalid regions, IDs and oversized batches before issuing any upstream calls', async () => {
  let calls = 0;
  const get = createMarketHandler(async () => calls++);
  for (const q of ['q=test', 'region=other', 'region=eu&region=na', 'region=eu&id=-4', 'region=eu&id=6&id=12', 'region=eu&id=1&sid=5&sid=0',
    'region=eu&ids=1%26sid=5', 'region=eu&sid=123&id=1', 'region=eu&page=0',
    'region=eu&ids=' + Array(17).fill('1').join(',')]) {
    assert.equal((await get(params(q))).status, 400);
  }
  assert.equal(calls, 0);
});

test('catalog caches separately by region, matches all words and defaults to most trades', async () => {
  const calls: string[] = [];
  const get = createMarketHandler(async path => {
    calls.push(path);
    return [null, { ...item, basePrice: -1 }, { ...item, id: 2, name: 'New ' + item.name, totalTrades: 81237 },
      { ...item, basePrice: path.startsWith('eu/') ? 100 : 200 }];
  });
  for (const region of ['eu', 'na', 'eu']) {
    const { body } = await get(params('region=' + region + '&q=Kzarka+Longsword'));
    assert.ok('items' in body);
    assert.equal(body.total, 2);
    assert.equal(body.items[0].id, 2);
    assert.equal(body.items[1].basePrice, region === 'eu' ? 100 : 200);
  }
  const { body } = await get(params('region=na&q=long+kz'));
  assert.ok('items' in body && body.items.length === 2);
  assert.deepEqual(calls, ['eu/market?lang=en', 'na/market?lang=en']);
});

test('order book and history are scoped to the listing and normalized by price and date', async () => {
  const get = createMarketHandler(async path => {
    if (path.includes('/item?')) return [item, upgraded];
    if (path.includes('/orders?')) return { id: item.id, sid: 19, orders: [
      { price: 91, buyers: 2, sellers: 0 }, { price: 96, buyers: 0, sellers: 8 },
    ] };
    return { id: item.id, sid: 19, history: { '1717200000000': 96, '1717113600': 91, bad: -1 } };
  });
  const { body } = await get(params('region=na&id=10010&sid=19'));
  assert.ok('orders' in body);
  assert.deepEqual(body.orders?.map(row => row.price), [96, 91]);
  assert.deepEqual(body.history, [
    { timestamp: 1717113600000, price: 91 }, { timestamp: 1717200000000, price: 96 },
  ]);
  const base = (await get(params('region=na&id=10010'))).body;
  assert.ok('orders' in base);
  assert.equal(base.orders, null);
  assert.equal(base.history, null);
});

test('unlisted enhancements return the available choices without misleading history', async () => {
  const get = createMarketHandler(async path => {
    if (path.includes('/item?')) return item;
    return { id: item.id, sid: 99, history: { '1717200000000': 84 }, orders: [] };
  });
  const { body } = await get(params('region=eu&id=10010&sid=99'));
  assert.ok('orders' in body);
  assert.equal(body.variants.length, 1);
  assert.equal(body.history, null);
  assert.equal(body.orders, null);
});

test('missing history and failed orders do not masquerade as zero trades or prevent a quote', async () => {
  const get = createMarketHandler(async path => {
    if (path.includes('/item?')) return item;
    throw new Error('test outage');
  });
  const { body } = await get(params('region=console_na&id=10010'));
  assert.ok('orders' in body && body.orders === null && body.history === null);
  assert.equal(body.variants[0].id, item.id);
  assert.equal((await get(params('region=console_na&id=1234'))).status, 502);
  const missing = createMarketHandler(async () => ({ id: 10010, name: 'NONAME', basePrice: 0 }));
  assert.equal((await missing(params('region=na&id=10010'))).status, 404);
});

test('outages preserve dated stale data briefly and then fail closed', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1717113600000 });
  let online = true;
  const get = createMarketHandler(async () => online ? [item] : []);
  const query = params('region=eu&q=kz');
  const first = (await get(query)).body;
  assert.ok('items' in first && !first.stale);
  online = false;
  t.mock.timers.tick(6 * 60000);
  const cached = (await get(query)).body;
  assert.ok('items' in cached && cached.stale);
  assert.equal(cached.fetchedAt, first.fetchedAt);
  t.mock.timers.tick(25 * 60000);
  assert.equal((await get(query)).status, 502);
});

test('batched watch refresh uses the exact enhancement and ignores older or incomplete updates', async () => {
  const get = createMarketHandler(async () => [[item, upgraded], { ...item, id: 345 }]);
  const { body } = await get(params('region=eu&ids=10010,123'));
  assert.ok('variants' in body && body.variants.length === 2);
  const w: Watch = { id: item.id, sid: 19, name: item.name, price: 1, target: upgraded.basePrice, direction: 'above', checkedAt: 100 };
  assert.equal(atTarget(w), false);
  assert.equal(refreshQuotes([w], body.variants, 50)[0], w);
  assert.equal(refreshQuotes([w], [item], 150)[0], w);
  const updated = refreshQuotes([w], body.variants, 150)[0];
  assert.equal(updated.price, upgraded.basePrice);
  assert.ok(atTarget(updated) && atTarget({ ...updated, direction: 'below' }));
  assert.equal(atTarget({ ...updated, target: 0 }), false);
  const valid = validators['watch.console_eu'];
  assert.equal(valid([w]), true);
  assert.equal(valid([w, w]), false);
  assert.equal(valid([{ ...w, price: -1 }]), false);
  assert.equal(validators['market.bonus']({ ring: false, valuePack: true, extra: 100 }), false);
});

test('sale payout floors once per batch and target prices are minimum whole amounts', () => {
  assert.equal(sale(100000000, 1, 0, 0, 0)?.received, 65000000);
  assert.equal(sale(100000000, 1, 0, 0, 30)?.received, 84500000);
  assert.equal(sale(10, 0, 0, 0, 30), null);
  assert.equal(sale(10, 1.5, 0, 0, 30), null);
  assert.equal(sale(1e14, 100, 0, 0, 30), null);
  const result = sale(27, 11, 25, 100000000001, 36.5)!;
  assert.equal(result.received, 263);
  assert.equal(result.profit, -12);
  for (const [price, required] of [[Number(result.breakEven), 275], [Number(result.targetPrice), 100000000001]]) {
    assert.ok(sale(price, 11, 0, 0, 36.5)!.received >= required);
    assert.ok(sale(price - 1, 11, 0, 0, 36.5)!.received < required);
  }
});

test('Express and Worker agree on market results and reject bad requests before outfit synchronization', async t => {
  const { createApp } = await import('../index.js');
  const { default: worker } = await import('../../worker/index.js');
  const { once } = await import('node:events');
  const localFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async () => Response.json([item]));
  const server = createApp(null!, null!).listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  for (const [path, status] of [
    ['market?region=eu&q=kzarka', 200], ['market?region=unsupported', 400],
    ['outfits?region=eu&region=na', 400], ['outfits/21021?region=bad', 400],
    ['outfits/0?region=eu', 400], ['outfits/1e3?region=eu', 400],
    ['outfits/9007199254740992?region=eu', 400], ['feed?region=bad', 400],
    ['sync?region=bad', 400],
  ] as const) {
    const url = `http://127.0.0.1:${address.port}/api/${path}`;
    const init = { method: path.startsWith('sync?') ? 'POST' : 'GET' };
    const express = await localFetch(url, init);
    const edge = await worker.fetch(new Request(url, init), null!, null!);
    assert.equal(express.status, status);
    assert.equal(edge.status, status);
    assert.deepEqual(await express.json(), await edge.json());
  }
});

test('target receipt solves for a whole price and reconciles bonus rounding and costs', () => {
  const quote = receipt('100000001', '3', '12000000', true, 36.5, true)!;
  assert.ok(quote.received >= 100000001);
  assert.ok(sale(quote.unit - 1, 3, 0, 0, 36.5)!.received < 100000001);
  assert.equal(quote.gross - quote.deduction + quote.bonus, quote.received);
  assert.equal(quote.profit, quote.received - 36000000);
  assert.equal(quote.received - quote.packImpact, sale(quote.unit, 3, 0, 0, 6.5)!.received);
  assert.equal(receipt('2', '1', '0', false, 0, false)!.packImpact, 0);
  assert.equal(receipt('4', '1', '0', false, 0, false)!.packImpact, 1);
  for (const bad of ['', '-1', '0.5', '12e5', '99999999999999999']) {
    assert.equal(receipt(bad, '1', '0', true, 0, false), null);
  }
});

test('a recipe with uneven unit costs carries the exact whole batch cost into the receipt', () => {
  const settlement = receipt('50', '3', '100', false, 30, true, 'batch')!;
  assert.equal(settlement.profit, 26);
  assert.equal(settlement.breakEven, 40n);
  assert.equal(receipt('126', '3', '100', true, 30, true, 'batch')!.profit, 26);
});

test('unknown recipe cost allows a settlement and a target without inventing profit', () => {
  const missing = receipt('3950', '100', '', false, 30, true, 'batch')!;
  assert.equal(missing.received, 333775);
  assert.equal(missing.profit, null);
  assert.equal(missing.breakEven, null);
  const target = receipt('333775', '100', '', true, 30, true, 'batch')!;
  assert.equal(target.unit, 3950);
  assert.equal(target.profit, null);
  assert.equal(target.breakEven, null);
  assert.equal(receipt('3950', '100', '0', false, 30, true, 'batch')!.profit, 333775);
});
