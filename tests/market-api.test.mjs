import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { createMarketRouter } from '../server/market.mjs'
import { createCache } from '../server/market/cache.mjs'
import { createObservations } from '../server/market/history.mjs'
import { createMarketService, readSnapshot } from '../server/market/service.mjs'
import {
  marketGrades,
  normalizePrices,
  normalizeVariants,
  normalizeOrders,
  normalizeHistory,
  normalizeCatalog,
  normalizeQueue,
  normalizeHot,
  parseIds,
} from '../server/market/schema.mjs'

const stone = { id: 16001, name: 'Black Stone', basePrice: 129000, currentStock: 0, totalTrades: 12345 }
const variant = {
  ...stone,
  sid: 0,
  minEnhance: 0,
  maxEnhance: 0,
  priceMin: 120000,
  priceMax: 300000,
  lastSoldPrice: 120000,
  lastSoldTime: 1798485397,
}
const fail = async () => {
  throw new Error('test outage')
}
const none = async () => null

// Pass HTTP-shaped messages through the real Express router in memory.
function call(router, url, { gzip = false } = {}) {
  const full = new URL(url, 'https://local.invalid')
  return new Promise((resolve, reject) => {
    const request = {
      url: full.pathname + full.search,
      method: 'GET',
      path: full.pathname,
      query: Object.fromEntries(full.searchParams),
      get: () => (gzip ? 'gzip' : undefined),
      acceptsEncodings: () => (gzip ? 'gzip' : 'identity'),
    }
    const response = {
      locals: {},
      code: 200,
      headers: {},
      set(k, v) {
        this.headers[k] = v
        return this
      },
      vary() {
        return this
      },
      type() {
        return this
      },
      status(v) {
        this.code = v
        return this
      },
      json(body) {
        resolve({ status: this.code, headers: this.headers, body })
      },
      send(body) {
        this.json(JSON.parse(gunzipSync(body)))
      },
    }
    router(request, response, (err) => reject(err ?? new Error('No matching route')))
  })
}

test('the public price contract returns exact IDs and excludes missing quotes', async () => {
  let calls = 0
  const service = createMarketService({
    now: () => 1730000000000,
    read: none,
    request: async (region, path) => {
      calls++
      assert.equal(region, 'EU')
      assert.equal(path, 'GetWorldMarketSearchList?ids=16001,16002,70717')
      return [stone, { ...stone, id: 16002, basePrice: 9000 }, { id: 70717, name: 'NONAME', basePrice: 0 }]
    },
  })
  const router = createMarketRouter(service)
  const result = await call(router, '/prices?region=EU&ids=16002,16001,16002,70717')
  assert.equal(result.status, 200)
  assert.deepEqual(result.body, {
    prices: { 16001: 129000, 16002: 9000 },
    asOf: 1730000000000,
    source: 'Arsha v2',
  })
  const result2 = await call(router, '/prices?region=eu&ids=16001,16002,70717')
  assert.deepEqual(result2.body, result.body)
  assert.equal(calls, 1)
  assert.deepEqual(normalizePrices(stone, [16001]), { 16001: 129000 })
})

test('bad query input cannot become a proxy target or unbounded batch', async () => {
  const router = createMarketRouter(createMarketService({ read: none, request: fail }))
  for (const path of [
    '/prices',
    '/prices?ids=-5',
    '/prices?ids=1,,2',
    '/prices?ids=1.5',
    '/prices?ids=0',
    '/prices?ids=16001&region=https://host',
    '/prices?ids=1234567890',
    '/prices?ids=' + Array(101).fill('1').join(','),
    '/catalog?region=unknown',
    '/variants?ids=' + Array(41).fill('1').join(','),
    '/item/1?sid=-1',
    '/item/0',
    '/activity?hours=1',
  ]) {
    const result = await call(router, path)
    assert.equal(result.status, 400, path)
  }
  assert.equal(parseIds(['1', '2']), null)
  assert.deepEqual(parseIds('3,1,1,2'), [1, 2, 3])
  assert.equal(await readSnapshot('../EU'), null)
})

test('bad upstream shapes fail closed', async () => {
  assert.throws(() => normalizePrices({ error: 'upstream' }, [16001]))
  assert.throws(() => normalizePrices({ ...stone, id: 999 }, [16001]))
  assert.throws(() => normalizePrices({ ...stone, name: undefined }, [16001]))
  assert.throws(() => normalizeVariants({ id: 16001, sid: 0, basePrice: 123 }, [16001]))
  assert.throws(() => normalizeHistory({ id: 16001, sid: 0, history: [] }, 16001, 0))
  assert.throws(() => normalizeHistory({ id: 16001, sid: 0, history: { bad: 123 } }, 16001, 0))
  assert.throws(() => normalizeOrders({ id: 16001, sid: 1, orders: [] }, 16001, 0))
  assert.throws(() => normalizeOrders({ id: 16001, sid: 0, orders: [{ price: 2, buyers: -1, sellers: 2 }] }, 16001, 0))
  assert.throws(() => normalizeCatalog([{ ...stone, mainCategory: 30, subCategory: 1 }]))
  assert.throws(() => normalizeQueue({ status: 200 }))
  assert.throws(() => normalizeHot([{ status: 500 }]))
  const service = createMarketService({
    read: none,
    request: async () => ({ message: 'unexpected block page' }),
  })
  const result = await call(createMarketRouter(service), '/prices?ids=16001&region=EU')
  assert.equal(result.status, 503)
  assert.equal('prices' in result.body, false)
  assert.doesNotMatch(result.body.error, /unexpected block/)
})

test('batched equipment, grouped levels, ordered price history, bid depth and queue timestamps', () => {
  const rows = normalizeVariants(
    [
      [
        { ...variant, sid: 8, minEnhance: 8, maxEnhance: 10 },
        { ...variant, maxEnhance: 7 },
      ],
      { ...variant, id: 16002 },
    ],
    [16001, 16002],
  )
  assert.deepEqual(
    rows.map((v) => [v.id, v.sid, v.maxEnhance]),
    [
      [16001, 0, 7],
      [16001, 8, 10],
      [16002, 0, 0],
    ],
  )
  assert.equal(rows[0].lastSoldTime, 1798485397000)
  assert.equal(normalizeVariants(variant, [16001])[0].currentStock, 0)
  const history = normalizeHistory(
    { ...stone, sid: 0, history: { 1790640000000: 125871, 1790553600000: 127000, 1790467200000: 0 } },
    16001,
    0,
  )
  assert.deepEqual(history, [
    { at: 1790553600000, price: 127000 },
    { at: 1790640000000, price: 125871 },
  ])
  const orders = normalizeOrders(
    {
      ...stone,
      sid: 0,
      orders: [
        { price: 1, sellers: 0, buyers: 0 },
        { price: 2, sellers: 0, buyers: 1 },
        { price: 3, sellers: 10, buyers: 0 },
      ],
    },
    16001,
    0,
  )
  assert.deepEqual(
    orders.map((v) => v.price),
    [3, 2],
  )
  assert.equal(normalizeQueue([{ ...variant, price: 120000, liveAt: 1798485397 }])[0].liveAt, 1798485397000)
  const moves = normalizeHot(
    [1, 2].map((priceChangeDirection) => ({ ...variant, priceChangeDirection, priceChangeValue: 1000 })),
  )
  assert.deepEqual(
    moves.map((v) => v.change),
    [-1000, 1000],
  )
})

test('simultaneous misses coalesce, stale entries retain the successful timestamp and recover', async () => {
  let now = 1000,
    calls = 0
  const cache = createCache({ now: () => now, cooldown: 30, capacity: 3 })
  const load = async () => {
    calls++
    return calls
  }
  const [a, b] = await Promise.all([cache.get('one', 20, load), cache.get('one', 20, load)])
  assert.strictEqual(a, b)
  assert.equal(calls, 1)
  now = 1021
  const stale = await cache.get('one', 20, fail)
  assert.equal(stale.data, 1)
  assert.equal(stale.asOf, 1000)
  assert.equal(stale.stale, true)
  assert.match(stale.source, /last good/)
  assert.strictEqual(await cache.get('one', 20, load), stale)
  now = 1052
  const fresh = await cache.get('one', 20, load)
  assert.equal(fresh.data, 2)
  assert.equal(fresh.asOf, 1052)
  assert.equal(fresh.stale, false)
})

test('dated regional snapshots power catalog, variant and history fallbacks without inventing queue events', async () => {
  const service = createMarketService({ request: fail })
  const router = createMarketRouter(service)
  const result = await call(router, '/catalog?region=EU', { gzip: true })
  assert.equal(result.status, 200)
  assert.equal(result.headers['Content-Encoding'], 'gzip')
  assert.equal(result.body.stale, true)
  assert.match(result.body.source, /snapshot/)
  assert.ok(result.body.data.length > 10000)
  const quote = result.body.data.find((v) => v.id === 16001)
  const price = await call(router, '/prices?region=EU&ids=16001,16002')
  assert.deepEqual(Object.keys(price.body.prices), ['16001', '16002'])
  assert.equal(price.body.prices[16001], quote.basePrice)
  assert.match(price.body.source, /snapshot/)
  const na = await service.catalog('NA')
  assert.notStrictEqual(na.data, result.body.data)
  assert.equal(na.asOf, (await readSnapshot('NA')).asOf)
  const item = (await call(router, '/item/16001?region=EU&sid=0')).body
  assert.equal(item.history.stale, true)
  assert.ok(item.history.data.length > 30)
  assert.equal(item.orders.stale, true)
  assert.equal(item.quotes.stale, true)
  assert.deepEqual(item.samples, [])
  assert.equal((await call(router, '/queue?region=EU')).status, 503)
  assert.equal((await call(router, '/hot?region=EU')).body.stale, true)
})

test('a region without a fallback fails explicitly and cannot return another region’s data', async () => {
  const service = createMarketService({
    read: async (region) => (region === 'EU' ? readSnapshot('EU') : null),
    request: fail,
  })
  const router = createMarketRouter(service)
  assert.ok((await call(router, '/catalog?region=EU')).body.data.length)
  assert.equal((await call(router, '/catalog?region=JP')).status, 503)
  assert.equal((await call(router, '/prices?region=JP&ids=16001')).status, 503)
})

test('grade lookup covers fresh and saved listings, leaves unknown IDs ungraded and rejects partial refreshes', async () => {
  const ids = new Set([1, 2])
  assert.deepEqual(
    marketGrades(
      [
        { id: 1, grade: 0 },
        { id: 2, grade: 5 },
        { id: 3, grade: 1 },
      ],
      ids,
    ),
    { 1: 0, 2: 5 },
  )
  assert.throws(() => marketGrades([{ id: 2, grade: 1 }], ids))
  assert.throws(() =>
    marketGrades(
      [
        { id: 1, grade: 0 },
        { id: 2, grade: 6 },
      ],
      ids,
    ),
  )
  const snapshot = await readSnapshot('EU')
  assert.equal(snapshot.data.find((v) => v.id === 4001).grade, 0)
  const raw = [...snapshot.data, { ...stone, id: 99999999, mainCategory: 30, subCategory: 1, grade: 3 }]
  const service = createMarketService({ read: none, request: async () => raw })
  const { data } = await service.catalog('EU')
  assert.equal(data.find((v) => v.id === 16001).grade, 4)
  assert.equal(data.find((v) => v.id === 99999999).grade, undefined)
})

test('price fallback timestamps include only sources that supplied a matching quote', async () => {
  const read = async (_region, kind) =>
    kind === 'catalog'
      ? { data: [stone], asOf: 200 }
      : { variants: [{ ...variant, id: 16002, basePrice: 9000 }], asOf: 100 }
  const service = createMarketService({ read, request: fail })
  assert.equal((await service.prices('EU', [16001])).asOf, 200)
  assert.equal((await service.prices('EU', [16001, 999])).asOf, 200)
  assert.equal((await service.prices('EU', [16001, 16002])).asOf, 100)
  assert.equal((await service.prices('EU', [16002])).asOf, 100)
})

test('an order outage does not hide a valid variant or price series', async () => {
  const service = createMarketService({
    read: none,
    request: async (region, path) => {
      if (path.startsWith('GetWorldMarketSubList')) return variant
      if (path.startsWith('GetMarketPriceInfo')) return { ...variant, history: { 1790640000000: 130000 } }
      throw new Error('order outage')
    },
  })
  const info = await service.item('EU', 16001, 0)
  assert.equal(info.quotes.data[0].name, stone.name)
  assert.equal(info.history.data[0].price, 130000)
  assert.equal(info.orders, null)
  assert.equal(info.samples.length, 1)
})

test('Pearl sales compare observed counters only and skip resets or previously unknown items', () => {
  const observations = createObservations()
  const at = 1790640000000
  const snapshot = (asOf, counts) => ({
    asOf,
    data: counts.map((totalTrades, i) => ({ id: i + 1, totalTrades, mainCategory: 55 })),
  })
  const base = snapshot(at, [21, 5, 9])
  const later = snapshot(at + 3600000, [28, 0, 9, 10])
  observations.observe('EU', base)
  assert.equal(observations.activity('EU', base, 3).since, null)
  observations.observe('EU', later)
  const a = observations.activity('EU', later, 3)
  assert.deepEqual(a.newIds, [4])
  assert.deepEqual(a.trades, { 1: 7, 3: 0 })
  assert.equal(a.since, at)
  assert.equal(observations.activity('NA', later, 3).since, null)
  assert.equal(observations.activity('EU', snapshot(at + 7 * 3600000, [30]), 3).since, null)
})

test('frequent item checks preserve separate hourly readings and ignore stale results', () => {
  const observations = createObservations(),
    at = 1790640000000
  for (let m = 0; m < 130; m += 2)
    observations.track('EU', { asOf: at + 60000 * m, data: [{ ...variant, currentStock: m }] })
  observations.track('EU', { asOf: at + 10 * 3600000, stale: true, data: [variant] })
  assert.deepEqual(
    observations.samples('EU', 16001, 0).map((v) => v.stock),
    [58, 118, 128],
  )
  assert.equal(observations.samples('EU', 16001, 1).length, 0)
})

test('restart retains last regional quotes and real hourly observations without treating them as current', async (t) => {
  const { DatabaseSync } = await import('node:sqlite')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'cronline-market-')),
    file = join(dir, 'market.sqlite')
  let db = new DatabaseSync(file)
  t.after(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const eu = await readSnapshot('EU')
  const stone = eu.data.find((v) => v.id === 16001),
    pearl = eu.data.find((v) => v.mainCategory === 55)
  const hour = 3600000
  let time = eu.asOf + hour
  const now = () => time
  const data = eu.data.map((row) => ({ ...row }))
  const request = async (_region, path) => (path === 'market' ? data : [{ ...variant, currentStock: 5 }])
  const first = createMarketService({ db, read: none, request, now })
  await first.catalog('EU')
  await first.variants('EU', [16001])
  const firstTime = time
  time += hour
  data.find((r) => r.id === pearl.id).totalTrades += 120
  data.find((r) => r.id === 16001).basePrice += 5000
  await first.catalog('EU')
  db.close()
  db = new DatabaseSync(file)
  const second = createMarketService({ db, request: fail, read: none, now: () => time + hour })
  const prices = await second.prices('EU', [16001])
  assert.equal(prices.stale, true)
  assert.equal(prices.data[16001], stone.basePrice + 5000)
  const last = await second.catalog('EU')
  assert.equal(last.asOf, time)
  assert.equal(last.stale, true)
  assert.match(last.source, /last good/)
  const activity = await second.activity('EU', 3)
  assert.equal(activity.since, firstTime)
  assert.equal(activity.trades[pearl.id], 120)
  await assert.rejects(second.catalog('NA'))
  const third = createMarketService({
    db,
    read: none,
    request: async () => [{ ...variant, currentStock: 9 }],
    now: () => time + hour,
  })
  const item = await third.item('EU', 16001, 0)
  assert.deepEqual(
    item.samples.map((v) => v.stock),
    [5, 9],
  )
  assert.deepEqual(
    item.samples.map((v) => v.at),
    [firstTime, time + hour],
  )
})

test('item-language dictionaries expose only dated display names and never ask for regional prices', async () => {
  const { labelLanguages, labelIndex, readLabels } = await import('../server/market/labels.mjs')
  const router = createMarketRouter({ catalog: fail })
  const labels = {
    de: 'Schwarzstein',
    fr: 'Pierre noire',
    es: 'Piedra oscura',
    ru: 'Черный камень',
    pt: 'Pedra Negra',
    jp: 'ブラックストーン',
    kr: '블랙스톤',
    th: 'หินดำ',
    cn: '黑石',
    tw: '黑石',
    tr: 'Kara Taş',
  }
  assert.deepEqual(labelLanguages, Object.keys(labels))
  for (const [lang, stone] of Object.entries(labels)) {
    const { status, body } = await call(router, '/names/' + lang + '?region=NA')
    assert.equal(status, 200)
    assert.deepEqual(Object.keys(body), ['lang', 'asOf', 'names'])
    assert.equal(body.lang, lang)
    assert.ok(body.asOf >= Date.UTC(2026, 11, 28))
    assert.ok(Object.keys(body.names).length >= 11000)
    assert.equal(body.names[16001], stone)
    assert.ok(Object.entries(body.names).every(([id, label]) => /^[1-9]\d{0,8}$/.test(id) && typeof label === 'string'))
  }
  assert.equal((await call(router, '/names/xx')).status, 400)
  assert.equal((await call(router, '/names/constructor')).status, 400)
  assert.equal(await readLabels('../EU'), null)
  assert.throws(() => labelIndex([stone], 'de', Date.now()), /Incomplete/)
  assert.throws(() => labelIndex([stone, { ...stone, name: 'Other' }], 'de', Date.now()), /Conflicting/)
})
