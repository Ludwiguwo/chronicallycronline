import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createMarketHandler } from '../market.js';
import { d1Volume, sqliteVolume } from '../marketVolume.js';
import { estimateOrder, scenarioRange } from '../../src/market/Preorder';
import { bonusPercent, fameBonus, receipt } from '../../src/market/tax';
import { validBonus } from '../../src/market/validation';
import { listingName } from '../../src/market/listingName';
import type { MarketDetail } from '../../shared/market.js';

const item = {
  id: 10010, name: 'Kzarka Longsword', basePrice: 12400000, currentStock: 0,
  totalTrades: 81236, mainCategory: 1, subCategory: 1, sid: 0, minEnhance: 0, maxEnhance: 7,
  priceMin: 7000000, priceMax: 19000000, lastSoldPrice: 12500000, lastSoldTime: 1756123489,
};
const day = 86400000;
const time = 1797200000000;
const detail: MarketDetail = { region: 'eu', fetchedAt: time + day, stale: false,
  variants: [item], orders: [{ price: 18000000, buyers: 10, sellers: 0 },
    { price: 19000000, buyers: 7, sellers: 0 }], history: [{ timestamp: time, price: 19000000 }] };

test('category paths, words and availability filter before sorting and pagination', async () => {
  let calls = 0;
  const get = createMarketHandler(async () => {
    calls++;
    return [item, { ...item, subCategory: 2, id: 8, currentStock: 8 },
      ...Array.from({ length: 25 }, (_,i) => ({ ...item, id: i+100, currentStock: i+1 }))];
  });
  const search = (args: string) => get(new URLSearchParams('region=eu&' + args));
  for (const bad of ['sub=1', 'main=2&main=3', 'main=1&sub=-1', 'sort=oops', 'stock=no']) {
    assert.equal((await search(bad)).status, 400);
  }
  assert.equal(calls, 0);
  const { body } = await search('q=long+kz&main=1&sub=1&stock=listed&sort=stock&page=2');
  assert.ok('items' in body);
  assert.equal(body.total, 25);
  assert.deepEqual(body.items.map(i => i.currentStock), [5,4,3,2,1]);
  assert.deepEqual(body.categories, { 1: { 1:26, 2:1 } });
});

for (const runtime of ['SQLite', 'D1']) {
  test(runtime + ' observations are hourly, scoped and reset after discontinuity or expiry', async t => {
    const db = new DatabaseSync(':memory:');
    t.after(() => db.close());
    if (runtime === 'D1') db.exec(readFileSync('migrations/0003_market.sql','utf8'));
    const record = runtime === 'SQLite' ? sqliteVolume(db) : d1Volume({
      prepare: sql => ({ bind: (...args) => ({
        run: async () => db.prepare(sql).run(...args),
        all: async () => ({ results: db.prepare(sql).all(...args) }),
      }) }),
    });
    const first = await record('eu', item, time);
    assert.deepEqual(first, { first: time, count: 1, trades: 0 });
    await record('eu', item, time+1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM market_volume').get()!.n, 1);
    const sold = { ...item, totalTrades: item.totalTrades + 4 };
    for (const different of [ { ...sold, id: 999 }, { ...sold, sid: 1 } ]) {
      assert.equal((await record('eu', different, time + day)).count, 1);
    }
    assert.equal((await record('na', sold, time + day)).count, 1);
    const volume = await record('eu', sold, time + day);
    assert.deepEqual(volume, { first: time, count:2, trades:4 });
    assert.equal(estimateOrder(sold, { ...detail, volume }).days, 2);
    assert.equal((await record('eu', item, time + day * 2)).count, 1);
    assert.equal((await record('eu', sold, time + day * 17)).count, 1);
  });
}

test('price changes, missing orders, stale quotes and zero supply cannot supply a fill time', () => {
  const volume = { first:time, count:5, trades:8 };
  for (const overrides of [{}, { volume, stale:true }, { volume, orders:null },
    { volume: { ...volume, trades:0 } }, { volume: { ...volume, first:time + day - 1000 } }]) {
    assert.equal(estimateOrder(item, { ...detail, ...overrides }).days, undefined);
  }
  assert.equal(estimateOrder(item, { ...detail, volume, orders:[] }).days, 1/8);
  const sellers = { ...detail, orders:[{ price:12, buyers:0, sellers:2 },{ price:10, buyers:0, sellers:1 }] };
  assert.equal(estimateOrder({ ...item, currentStock:3 }, sellers).ask?.price, 10);
  assert.match(estimateOrder(item, sellers).reason!, /disagree/);
});

test('one tier has one price and a storage outage does not block the order book', async () => {
  const get = createMarketHandler(async path => path.includes('/item?') ? item :
    { id:item.id, sid:0, orders:detail.orders });
  const result = await get(new URLSearchParams('region=eu&id=10010'), async () => { throw Error('unavailable'); });
  assert.ok('orders' in result.body && result.body.orders?.length === 2);
  assert.equal(result.body.volume, null);
  assert.equal(listingName(item), '+0 to +7');
  assert.equal(listingName({ ...item, sid:19, minEnhance:19, maxEnhance:19 }), 'TET (+19)');
  assert.equal(listingName({ ...item, sid:4, minEnhance:4, maxEnhance:4 },20), 'TET');
});

test('Family Fame boundaries, legacy settings and one non-stacking 5% collection bonus', () => {
  assert.deepEqual([999,1000,3999,4000,6999,7000].map(fameBonus), [0,0.5,0.5,1,1,1.5]);
  const old = { valuePack:true, ring:false, extra:1.5 };
  assert.ok(validBonus(old));
  assert.equal(bonusPercent(old), 31.5);
  assert.ok(!validBonus({ ...old, fame: -1 }));
  const bonus = { ...old, extra:0, fame:7000 };
  assert.equal(bonusPercent(bonus, true), 36.5);
  assert.equal(bonusPercent({ ...bonus, ring:true }, true), 36.5);
  assert.equal(bonusPercent(bonus), 31.5);
  assert.equal(receipt('100000000', '1', '0', false, 36.5, true)?.received, 88725000);
});

test('taxed and exempt Pearl sales exclude collection bonuses in both directions', () => {
  for (const [mode, net] of [['exempt',100], ['pearl',65]] as const) {
    const result = receipt('50','2','25',false,36.5,true,'batch',mode)!;
    assert.equal(result.received, net);
    assert.equal(result.profit, net - 25);
    assert.equal(result.bonus, 0);
    assert.equal(result.packImpact, 0);
    assert.equal(receipt(String(net),'2','0',true,0,true,'unit',mode)?.unit, 50);
  }
});

test('only a single unenhanced listing may reuse regional outfit tracker observations', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync('migrations/0001_init.sql','utf8'));
  const record = sqliteVolume(db);
  const outfit = { ...item, id:551061, maxEnhance:0, totalTrades:400 };
  db.prepare('INSERT INTO item_snapshots (region,item_id,recorded_at,total_trades,current_stock) VALUES (?,?,?,?,0)')
    .run('eu', outfit.id, time / 1000, 384);
  assert.equal((await record('na', outfit, time+day, true)).count, 1);
  assert.equal((await record('eu', outfit, time+day, false)).count, 1);
  const volume = await record('eu', outfit, time+day, true);
  assert.deepEqual(volume, { first:time, count:2, trades:16, outfits:true });
  assert.equal(estimateOrder(outfit, { ...detail, volume }).days, 0.5);
});

test('warm-up uses a rough scenario only when a recent sale and substantial counter agree', () => {
  const fresh = { ...detail, volume: { first:detail.fetchedAt, count:1, trades:0 } };
  const lastSoldTime = time / 1000;
  assert.equal(estimateOrder({ ...item, lastSoldTime }, fresh).rough, 8 / (item.totalTrades / 4500));
  assert.equal(estimateOrder({ ...item, lastSoldTime, totalTrades:0 }, fresh).rough, undefined);
  assert.equal(estimateOrder({ ...item, lastSoldTime:0 }, fresh).rough, undefined);
  assert.equal(estimateOrder({ ...item, lastSoldTime }, { ...fresh, volume: { first:time, count:2, trades:0 } }).rough, undefined);
});

test('bulk supply uses units, even with cached timestamps, and measured six-hour volume takes priority', () => {
  const potato = { ...item, id:7003, name:'Potato', lastSoldPrice:3000, priceMax:3000,
    totalTrades:5573342633, lastSoldTime:detail.fetchedAt / 1000 - 1800 };
  const book = { ...detail, orders:[{ price:2990, buyers:3789, sellers:0 }, { price:3000, buyers:5000, sellers:0 }] };
  const warm = { ...book, volume:{ first:detail.fetchedAt - 57 * 60000, count:2, trades:131289 } };
  const scenario = estimateOrder(potato, warm);
  assert.equal(scenario.price, 3000);
  assert.equal(scenario.buyers, 5000);
  assert.equal(scenarioRange(scenario.rough!), '2m-12m');
  assert.equal(estimateOrder({ ...potato, lastSoldTime:detail.fetchedAt / 1000 }, warm).rate, scenario.rate);
  const sixHours = { ...warm, volume:{ first:detail.fetchedAt - day / 4, count:2, trades:5001 } };
  assert.equal(estimateOrder(potato, sixHours).days, 0.25);
  assert.equal(estimateOrder(potato, sixHours).rough, undefined);
  const stopped = estimateOrder(potato, { ...sixHours, volume:{ ...sixHours.volume, trades:0 } });
  assert.match(stopped.reason!, /No recent supply/);
  assert.equal(stopped.rough, undefined);
});

test('quiet listings use activity bands through seven days, outside that window wait is unknown', () => {
  const fresh = { ...detail, orders:[], volume:{ first:detail.fetchedAt, count:1, trades:0 } };
  const estimate = (seconds: number) => estimateOrder({ ...item, totalTrades:4500,
    lastSoldTime:detail.fetchedAt / 1000 - seconds }, fresh);
  const hour = 3600;
  assert.equal(estimate(-1).rate, undefined);
  assert.equal(estimate(24 * hour).rate, 1);
  assert.equal(estimate(24 * hour + 1).rate, 0.85);
  assert.equal(estimate(72 * hour).rate, 0.85);
  assert.equal(estimate(72 * hour + 1).rate, 0.6);
  assert.equal(estimate(168 * hour).rate, 0.6);
  assert.equal(estimate(168 * hour + 1).rate, undefined);
  assert.equal(scenarioRange(estimate(168 * hour).rough!), '20h-4d');
});

test('positive stock still needs an exact seller total across price levels', () => {
  const orders = [{ price:19200000000, sellers:1, buyers:0 }, { price:19100000000, sellers:1, buyers:0 }];
  const data = { ...detail, orders };
  const snapshot = estimateOrder({ ...item, currentStock:1 }, data);
  assert.equal(snapshot.ask, undefined);
  assert.match(snapshot.reason!, /1 in stock, order book shows 2/);
  assert.equal(estimateOrder({ ...item, currentStock:2 }, data).ask?.price, 19100000000);
});

test('late Awakening listings supplement market and tax search without implying supply or replacing a supplier category', async () => {
  const scythe = { ...item, id:731131, name:'Blackstar Wraith Scythe', mainCategory:10,
    currentStock:0, totalTrades:2, basePrice:720000000 };
  const names = [scythe, { ...scythe, name:'Dandelion Wraith Scythe', id:933202, totalTrades:0 }];
  const paths: string[] = [];
  const get = createMarketHandler(async path => {
    paths.push(path);
    if (path.includes('/market?')) return path.startsWith('na') ?
      [item, { ...scythe, basePrice:840000000, subCategory:87 }] : [item];
    if (path.startsWith('th')) throw new Error('offline');
    return [names, [scythe, { ...scythe, id:933203, name:'Unrelated' },
      { ...scythe, id:933211, name:"Hughol's Wraith Scythe", basePrice:0 },
      { ...scythe, id:747431, name:'Sovereign Wraith Scythe' }]];
  });
  const result = async (q: string) => {
    const { body } = await get(new URLSearchParams(q));
    assert.ok('items' in body);
    return body;
  };
  await result('region=eu&q=kzarka');
  assert.equal(paths.length, 1);
  const hits = await result('region=eu&q=scythe+wrai');
  assert.deepEqual(hits.items.map(r => r.id), [731131,933202]);
  assert.equal((await result('region=eu&main=10&sub=' + hits.wraithGroup)).total, 2);
  assert.equal((await result('region=eu&q=933202')).items[0].totalTrades, 0);
  assert.equal((await result('region=eu&main=10&stock=listed')).total, 0);
  assert.equal(paths.length, 2);
  const official = await result('region=na&main=10&sub=87');
  assert.equal(official.wraithGroup, 87);
  assert.equal(official.total, 2);
  assert.equal(official.items[0].basePrice, 840000000);
  assert.equal((await result('region=th&q=scythe')).total, 0);
  assert.equal((await result('region=th&q=kzarka')).total, 1);
});

test('one cached regional catalog prices only recognized base drops for all zones', async () => {
  const inputs: string[] = [];
  const get = createMarketHandler(async path => {
    inputs.push(path);
    return [item, { ...item, id:821250, basePrice:path.startsWith('eu') ? 13500000 : 31900000 }];
  });
  for (const region of ['eu','na','eu']) {
    const { body } = await get(new URLSearchParams('region=' + region + '&grind=prices'));
    assert.ok('prices' in body);
    assert.deepEqual(body.prices, [[821250,region === 'eu' ? 13500000 : 31900000]]);
  }
  assert.deepEqual(inputs, ['eu/market?lang=en','na/market?lang=en']);
  assert.equal((await get(new URLSearchParams('region=eu&grind=prices&id=1'))).status, 400);
});
