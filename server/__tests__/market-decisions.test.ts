import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createMarketHandler, sampleMarket } from '../market.js';
import { d1Volume, sqliteVolume } from '../marketVolume.js';
import { estimateOrder, weeklyMove } from '../../src/market/preorderModel';
import { bonusPercent, compareBid, exactQuote, fameBonus, receipt } from '../../src/market/tax';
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
  for (const bad of ['sub=1', 'main=2&main=3', 'main=1&sub=-1', 'sort=oops', 'q=test&match=bad', 'q=test&match=exactFirst&match=exactFirst', 'dir=wrong', 'dir=asc&dir=asc', 'stock=no']) {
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

test('Tax can surface exact names and IDs from beyond the first page without changing Market sorting', async () => {
  const ring = { ...item, id:12094, name:'Deboreka Ring', totalTrades:1 };
  const get = createMarketHandler(async () => [ring, ...Array.from({ length:25 }, (_,i) =>
    ({ ...item, id:i+1, name:'Deboreka Earring 12094 ' + i }))]);
  for (const q of ['deboreka+Ring', '12094']) {
    const first = async (option: string) => {
      const { body } = await get(new URLSearchParams('region=eu&q=' + q + option));
      assert.ok('items' in body);
      return body.items[0].id;
    };
    assert.equal(await first(''), 1);
    assert.equal(await first('&match=exactFirst'), ring.id);
  }
});

test('EU Deboreka relevance ranks whole words first until a column or direction is selected', async () => {
  const ring = { ...item, id:12094, name:'Deboreka Ring', totalTrades:3283868, basePrice:252000000 };
  const earring = { ...item, id:11882, name:'Deboreka Earring', totalTrades:3391367, basePrice:211000000 };
  const get = createMarketHandler(async () => [earring, ring]);
  for (const q of ['deboreka+ring', 'ring+deboreka']) {
    for (const mode of ['', '&match=exactFirst', '&match=exactFirst&sort=trades', '&match=exactFirst&dir=desc',
      '&match=exactFirst&sort=price&dir=asc']) {
      const { body } = await get(new URLSearchParams('region=eu&q=' + q + mode));
      assert.ok('items' in body);
      assert.equal(body.items[0].id, mode === '&match=exactFirst' ? 12094 : 11882);
    }
  }
});

test('one batch per tick rotates through 60 visited tiers and the regional staples independently', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const store = sqliteVolume(db);
  const interval = 2700000;
  const tick = Math.floor(time / interval) * interval; // EU slot
  for (let id = 100; id < 160; id++) await store('eu', { ...item, id, sid:4 }, tick - 3600000);
  await store('na', { ...item, id:999 }, tick - 900000);
  let calls = 0;
  for (let i = 0; i < 16; i++) {
    await sampleMarket(store, tick + i * interval, async path => {
      calls++;
      assert.ok(path.startsWith('eu/item?'));
      const ids = new URL(path, 'https://example.com').searchParams.get('id')!.split(',').map(Number);
      assert.equal(ids.length, 16);
      assert.ok(!ids.includes(999));
      return ids.map(id => [{ ...item, id }, { ...item, id, sid:4, totalTrades:item.totalTrades + i }]);
    });
    if (i === 9) assert.equal(db.prepare('SELECT COUNT(DISTINCT item) AS n FROM market_volume WHERE observed>=? AND sid=4').get(tick)!.n, 60);
  }
  assert.equal(calls, 16);
  const counts = db.prepare('SELECT item, COUNT(*) AS n FROM market_volume WHERE region=? AND sid=0 GROUP BY item').all('eu');
  assert.equal(counts.length, 32);
  assert.ok(counts.every(row => Number(row.item) > 160 && Number(row.n) >= 2));
});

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

test('a cold listing shows demand but no pace from lifetime totals, history or last sale', () => {
  const fresh = { ...detail, volume: { first:detail.fetchedAt, count:1, trades:0 } };
  const result = estimateOrder({ ...item, lastSoldTime:time / 1000 }, fresh, 18000000, 4);
  assert.equal(result.rate, undefined);
  assert.match(result.reason!, /Collecting trades/);
  assert.equal(result.above, 7);
  assert.equal(result.same, 10);
  assert.equal(result.remaining, 4);
  assert.equal(result.bookReady, true);
});

test('only a contested hard cap flags random matching, independent of the current band', () => {
  const teff = { ...item, id:7206, basePrice:4190, priceMax:4500 };
  const volume = { first:time, count:5, trades:15000 };
  const book = { ...detail, volume, orders:[{ price:4500, buyers:10000, sellers:0 }, { price:4490, buyers:5000, sellers:0 }] };
  const cap = estimateOrder(teff, book);
  assert.ok(cap.random && cap.days);
  const lower = estimateOrder(teff, book, 4490);
  assert.deepEqual([lower.random, lower.above, lower.same], [false,10000,5000]);
  const ordinary = { ...book, orders:[{ price:4200, buyers:30, sellers:0 }] };
  assert.equal(estimateOrder({ ...teff, priceMax:5000 }, ordinary).random, false);
  assert.equal(estimateOrder(teff, ordinary, 4500).bookReady, false);
});

test('bulk supply uses measured units, competing bids and requested quantity', () => {
  const potato = { ...item, id:7003, name:'Potato', basePrice:2800, priceMax:3000,
    totalTrades:5573342633, lastSoldTime:detail.fetchedAt / 1000 - 1800 };
  const book = { ...detail, orders:[{ price:2590, buyers:2000, sellers:0 }, { price:3000, buyers:3000, sellers:0 }],
    volume:{ first:detail.fetchedAt - 45 * 60000, count:2, trades:100000 } };
  const top = estimateOrder(potato, book, 3000, 1000);
  assert.equal(top.random, true);
  assert.equal(estimateOrder({ ...potato, priceMax:5000 }, book).random, false);
  assert.equal(estimateOrder(potato, book, 2999).bookReady, false);
  assert.equal(top.above, 0);
  assert.equal(top.same, 3000);
  assert.equal(top.rate, 3200000);
  assert.equal(top.days, 4000 / 3200000);
  assert.equal(top.sparse, true);
  const low = estimateOrder(potato, book, 2590, 1000);
  assert.equal(low.random, false);
  assert.equal(low.topBid?.price, 3000);
  assert.deepEqual([low.above, low.same], [3000, 2000]);
  assert.equal(low.days, 6000 / 3200000);
  const stopped = estimateOrder(potato, { ...book, volume:{ ...book.volume, trades:0 } });
  assert.match(stopped.reason!, /No recent supply/);
  assert.equal(stopped.days, undefined);
});

test('only affordable asks fill immediately and only remaining units use the pace', () => {
  const listing = { ...item, currentStock:7, basePrice:9 };
  const data = { ...detail, orders:[{ price:10, sellers:3, buyers:0 }, { price:12, sellers:4, buyers:0 }],
    volume:{ first:time, count:4, trades:20 } };
  const partial = estimateOrder(listing, data, 10, 5);
  assert.equal(partial.immediate, 3);
  assert.equal(partial.remaining, 2);
  assert.equal(partial.days, 2/20);
  assert.equal(estimateOrder(listing, data, 9, 5).immediate, 0);
  const all = estimateOrder(listing, data, 12, 5);
  assert.equal(all.immediate, 5);
  assert.equal(all.available, 7);
  assert.equal(all.days, undefined);
  assert.equal(all.rate, 20);
  assert.equal(all.sample, '20 traded in 1d');
  assert.equal(all.nextPrice, undefined);
  const quiet = estimateOrder(listing, { ...data, volume:{ ...data.volume, trades:0 } }, 12, 5);
  assert.equal(quiet.rate, 0);
  assert.equal(quiet.reason, undefined);
  for (const invalid of [{ stale:true }, { orders:null }, { orders:[] },
    { orders:[...data.orders, { price:11, sellers:0, buyers:2 }] }]) {
    const bad = estimateOrder(listing, { ...data, ...invalid });
    assert.equal(bad.bookReady, false);
    assert.equal(bad.days, undefined);
  }
});

test('Carrack cost uses affordable asks cheapest first and distinguishes a bid below recent sales', () => {
  const listing = { ...item, id:49029, currentStock:5, basePrice:45000000000, priceMax:50000000000,
    lastSoldPrice:46100000000, lastSoldTime:time / 1000 + 500 };
  const book = { ...detail, orders:[483,464,461,480].map(n => ({
    price:n * 100000000, buyers:0, sellers:n === 461 ? 2 : 1,
  })) };
  const partial = estimateOrder(listing, book, 46100000000, 3);
  assert.deepEqual([partial.immediate, partial.immediateCost, partial.remaining], [2,92200000000,1]);
  assert.deepEqual([partial.fullPrice, partial.fullCost], [46400000000,138600000000]);
  const higher = estimateOrder(listing, book, 48300000000, 3);
  assert.equal(higher.immediateCost, 138600000000);
  assert.equal(higher.fullPrice, 46400000000);
  assert.equal(higher.nextPrice, undefined);
  const larger = estimateOrder(listing, book, 46100000000, 5);
  assert.deepEqual([larger.nextPrice, larger.nextImmediate, larger.nextCost], [46400000000,3,138600000000]);
  assert.deepEqual([larger.fullPrice, larger.fullCost], [48300000000,234900000000]);
  const scarce = estimateOrder(listing, book, 46100000000, 6);
  assert.equal(scarce.fullPrice, undefined);
  assert.equal(scarce.nextImmediate, 3);
  const below = estimateOrder(listing, book, listing.basePrice);
  assert.ok(below.belowAsk && below.belowLast && !below.topBid);
  assert.equal(estimateOrder({ ...listing, lastSoldTime:time / 1000 - 1 }, book, listing.basePrice).belowLast, false);
  const veryLarge = { ...book, orders:[{ price:listing.basePrice, sellers:300000, buyers:0 }] };
  const unsafe = estimateOrder({ ...listing, currentStock:300000 }, veryLarge, listing.basePrice, 300000);
  assert.equal(unsafe.immediateCost, undefined);
  assert.equal(unsafe.fullCost, undefined);
});

test('tax quote requires fresh regional item and SID, even when another tier exists', () => {
  const tet = { ...item, sid:19, basePrice:900000000 };
  const data = { ...detail, variants:[item, tet] };
  const now = data.fetchedAt;
  assert.equal(exactQuote(data, 'eu', item.id, 19, now), tet);
  assert.equal(exactQuote(data, 'na', item.id, 19, now), undefined);
  assert.equal(exactQuote(data, 'eu', 12345, 19, now), undefined);
  assert.equal(exactQuote(data, 'eu', item.id, 19, now + 1800001), undefined);
  for (const invalid of [{ stale:true }, { variants:[item] }, { variants:[tet, tet] }, { variants:[{ ...tet, basePrice:0 }] }]) {
    assert.equal(exactQuote({ ...data, ...invalid }, 'eu', item.id, 19, now), undefined);
  }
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

test('both directions sort the entire filtered catalog and keep equal keys in ID order across pages', async () => {
  const rows = Array.from({ length: 42 }, (_, i) => {
    const group = Math.floor(i / 3);
    return { ...item, id: 100 + i, name: 'Sword ' + String(group).padStart(2, '0'),
      currentStock:14-group, basePrice:5000+(group+4)%14, totalTrades:500+(group+8)%14 };
  });
  const get = createMarketHandler(async () => [...rows].reverse());
  for (const sort of ['price','stock','name','trades']) for (const dir of ['asc','desc']) {
    const actual = [];
    for (const page of [1,2,3]) {
      const { body } = await get(new URLSearchParams('region=eu&q=sword&main=1&stock=listed&sort=' + sort + '&dir=' + dir + '&page=' + page));
      assert.ok('items' in body);
      actual.push(...body.items.map(row => row.id));
    }
    const value = (row: typeof rows[number]) => sort === 'name' ? Number(row.name.slice(-2)) :
      sort === 'price' ? row.basePrice : sort === 'stock' ? row.currentStock : row.totalTrades;
    const expected = [...rows].sort((a,b) => (value(a)-value(b)) * (dir === 'asc' ? 1 : -1) || a.id-b.id);
    assert.deepEqual(actual, expected.map(row => row.id));
  }
});

test('weekly price changes compare exact daily endpoints and withhold stale, future or missing dates', () => {
  const end = Date.UTC(2026, 11, 18);
  const history = [{ timestamp:end-7*day, price:200 }, { timestamp:end-day, price:140 }, { timestamp:end, price:175 }];
  const data = { ...detail, fetchedAt:end + day, history };
  assert.deepEqual(weeklyMove(data), { from:end-7*day, to:end, startPrice:200, endPrice:175, change:-25, percent:-12.5 });
  for (const invalid of [{ stale:true }, { fetchedAt:end-1 }, { fetchedAt:end+3*day }, { history:null },
    { history:history.slice(1) }, { history:[history[0], ...history] }, { history:[{ ...history[0], price:0 }, history[2]] }]) {
    assert.equal(weeklyMove({ ...data, ...invalid }), undefined);
  }
  assert.equal(weeklyMove({ ...data, history:[{ ...history[0], price:175 }, history[2]] })?.percent, 0);
});

test('the highest bid and regional base settle the same limited quantity using the selected tax treatment', () => {
  const tet = { ...item, sid:19, basePrice:10000 };
  const book = { ...detail, sid:19, variants:[item, tet],
    orders:[{ price:9300, buyers:200, sellers:0 }, { price:9901, buyers:3, sellers:0 }] };
  const now = book.fetchedAt;
  const amount = compareBid(book, 'eu', item.id, 19, 10, 30, 'standard', now);
  assert.deepEqual(amount, { price:9901, buyers:3, quantity:3, remaining:7, net:25099,
    basePrice:10000, baseNet:25350, delta:-251 });
  assert.equal(compareBid(book, 'eu', item.id, 19, 1, 0, 'standard', now)?.net, 6435);
  assert.equal(compareBid(book, 'eu', item.id, 19, 1, 35, 'pearl', now)?.net, 6435);
  assert.equal(compareBid(book, 'eu', item.id, 19, 1, 35, 'exempt', now)?.net, 9901);
  assert.equal(compareBid(book, 'eu', item.id, 0, 10, 30, 'standard', now), undefined);
  assert.equal(compareBid(book, 'na', item.id, 19, 10, 30, 'standard', now), undefined);
  assert.equal(compareBid(book, 'eu', item.id, 19, 10, 30, 'standard', now+1800001), undefined);
  for (const invalid of [{ orders:null }, { orders:[] }, { stale:true }, { sid:undefined },
    { variants:[{ ...tet, currentStock:1 }] }]) {
    assert.equal(compareBid({ ...book, ...invalid }, 'eu', item.id, 19, 10, 30, 'standard', now), undefined);
  }
});
