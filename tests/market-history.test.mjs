import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createObservations } from '../server/market/history.mjs'
import { dailyComparisons, mergePrices, recordDaily, historyDays, seriesLimit } from '../server/market/daily.mjs'
import { marketStorage } from '../server/market/storage.mjs'
import { createMarketService } from '../server/market/service.mjs'

const hour = 3_600_000,
  day = 24 * hour,
  origin = Date.UTC(2025, 0, 1)
const date = (n) => origin + n * day
const none = async () => null
const outage = async () => {
  throw new Error('test outage')
}
const sample = (at, stock, trades) => ({ at, stock, trades })
const quote = (sid = 0, stock = 20, trades = 430, id = 1) => ({
  id,
  sid,
  name: 'Test item',
  basePrice: 800,
  currentStock: stock,
  totalTrades: trades,
  minEnhance: sid,
  maxEnhance: sid,
})
const feed = (asOf, data, stale = false) => ({ data, asOf, source: 'Arsha v2', stale })
function dates(first, length, price = 100) {
  return Array.from({ length }, (_, i) => ({ at: date(first + i), price: price + i }))
}
const rawHistory = (id, sid, rows) => ({
  id,
  sid,
  history: Object.fromEntries(rows.map((row) => [row.at, row.price])),
})

test('overlapping Arsha reports keep exact UTC dates, retrieval times, corrections and gaps', () => {
  const first = mergePrices(null, feed(date(90), dates(0, 90)))
  const second = mergePrices(first, feed(date(150), dates(60, 90, 800)))
  assert.equal(first.data.length, 90)
  assert.equal(second.data.length, 150)
  assert.deepEqual(second.data[59], { at: date(59), price: 159, observedAt: date(90) })
  assert.deepEqual(second.data[60], { at: date(60), price: 800, observedAt: date(150) })
  assert.equal(first.data[60].price, 160, 'prior responses must not change')
  const third = mergePrices(second, feed(date(182), dates(151, 31, 900)))
  assert.equal(third.data.length, 179, 'only 179 actual days in the 180-day range')
  assert.equal(third.data[0].at, date(2))
  assert.equal(third.data.at(-1).at, date(181))
  assert.equal(
    third.data.find((row) => row.at === date(150)),
    undefined,
  )
  assert.strictEqual(mergePrices(third, feed(date(200), dates(182, 18), true)), third)
  assert.strictEqual(mergePrices(third, feed(date(150), dates(60, 90))), third)
  assert.strictEqual(mergePrices(third, feed(date(240), [])), third)
  assert.strictEqual(
    mergePrices(
      third,
      feed(date(240), [
        { at: date(239), price: 0 },
        { at: date(241), price: 500 },
      ]),
    ),
    third,
  )
  const later = mergePrices(third, feed(date(600), dates(598, 2)))
  assert.deepEqual(
    later.data.map((row) => row.at),
    [date(598), date(599)],
  )
  assert.strictEqual(mergePrices(later, feed(date(601), dates(1, 5))), later)
})

test('price windows fold repeated reports on one UTC date without changing the source timestamp', () => {
  const at = date(10)
  const data = mergePrices(
    undefined,
    feed(date(11), [
      { at: at + hour, price: 5 },
      { at, price: 3 },
      { at: at + 2 * hour, price: 7 },
      { at: at + hour, price: 2 },
    ]),
  )
  assert.deepEqual(data.data, [{ at: at + 2 * hour, price: 7, observedAt: date(11) }])
  const correction = mergePrices(data, feed(date(12), [{ at, price: 12 }]))
  assert.deepEqual(correction.data, [{ at, price: 12, observedAt: date(12) }])
})

test('daily closes preserve real zeroes and reject resets, gaps, stale and out-of-order readings', () => {
  const observations = createObservations()
  const at = (d, h) => date(d) + h * hour
  function input(d, h, stock, trades, stale = false) {
    observations.track('EU', feed(at(d, h), [quote(2, stock, trades)], stale))
  }
  input(0, 12, 100, 150)
  input(0, 22, 10, 160)
  input(1, 1, 1, 190)
  input(1, 19, 0, 200)
  input(1, 15, 80, 900)
  input(1, 21, 0, 0, true)
  input(2, 15, 0, 200)
  input(4, 17, 5, 280)
  input(5, 20, 10, 20)
  input(5, 20.5, 50, 400)
  input(6, 19, 100, 401)
  const rows = observations.daily('EU', 1, 2)
  assert.deepEqual(
    rows.map((row) => row.at),
    [at(0, 22), at(1, 19), at(2, 15), at(4, 17), at(5, 20.5), at(6, 19)],
  )
  assert.deepEqual(
    rows.map((row) => row.stock),
    [10, 0, 0, 5, 50, 100],
  )
  assert.deepEqual(
    rows.map((row) => row.stockDelta),
    [null, -10, 0, null, 45, 50],
  )
  assert.deepEqual(
    rows.map((row) => row.stockSince),
    [null, at(0, 22), at(1, 19), null, at(4, 17), at(5, 20.5)],
  )
  assert.deepEqual(
    rows.map((row) => row.sold),
    [null, 40, 0, null, null, 1],
  )
  assert.deepEqual(
    rows.map((row) => row.since),
    [null, at(0, 22), at(1, 19), null, null, at(5, 20.5)],
  )
  assert.deepEqual(
    rows.map((row) => row.reset),
    [false, false, false, false, true, false],
  )
  assert.deepEqual(observations.daily('EU', 1, 1), [])
  assert.deepEqual(observations.daily('NA', 1, 2), [])
  assert.deepEqual(observations.daily('EU', 2, 2), [])
})

test('daily activity outlives the hourly ring and includes the prior baseline only for comparisons', () => {
  const rows = []
  for (let n = 0; n < 200; n++) recordDaily(rows, sample(date(n) + hour, n, n * 5))
  assert.equal(rows.length, historyDays + 1)
  assert.equal(rows[0].at, date(19) + hour)
  const visible = dailyComparisons(rows)
  assert.equal(visible.length, 180)
  assert.deepEqual(visible[0], {
    at: date(20) + hour,
    stock: 20,
    stockDelta: 1,
    stockSince: date(19) + hour,
    trades: 100,
    reset: false,
    since: date(19) + hour,
    sold: 5,
  })
  const observations = createObservations()
  for (let n = 0; n < 24 * 182; n++) observations.track('EU', feed(origin + n * hour, [quote(0, n, n * 2)]))
  assert.equal(observations.samples('EU', 1, 0).length, 360)
  assert.equal(observations.daily('EU', 1, 0).length, 180)
  assert.equal(observations.daily('EU', 1, 0)[0].sold, 48)
  assert.equal(observations.daily('EU', 1, 0)[0].at, date(2) + 23 * hour)
  observations.track('EU', feed(date(600), [quote(0, 1, 10000)]))
  assert.deepEqual(observations.daily('EU', 1, 0), [
    {
      at: date(600),
      stock: 1,
      stockDelta: null,
      stockSince: null,
      trades: 10000,
      reset: false,
      sold: null,
      since: null,
    },
  ])
})

test('SQLite joins real history windows across restarts without refreshing a failed response', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'market-history-'))
  const path = join(dir, 'test.sqlite')
  let db = new DatabaseSync(path)
  t.after(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  let time = date(90) + 12 * hour,
    rows = dates(0, 90),
    stock = 7,
    trades = 90,
    available = true
  const now = () => time
  const request = async (region, path) => {
    if (!available) throw new Error('unavailable')
    const sid = Number(path.split('sid=')[1] || 0)
    if (path.startsWith('GetMarketPriceInfo'))
      return rawHistory(
        1,
        sid,
        rows.map((r) => ({ ...r, price: r.price + (region === 'NA' ? 1000 : 0) + 10 * sid })),
      )
    if (path.startsWith('GetWorldMarketSubList')) return [quote(0, stock, trades), quote(3, stock + 10, trades + 100)]
    throw new Error('no orders')
  }
  const restart = () => {
    db.close()
    db = new DatabaseSync(path)
    return createMarketService({ db, now, read: none, request })
  }
  let market = restart()
  const original = await market.item('EU', 1, 0)
  const na = await market.item('NA', 1, 0)
  const tri = await market.item('EU', 1, 3)
  assert.equal(original.history.data.length, 90)
  assert.equal(na.history.data[0].price, 1100)
  assert.equal(tri.history.data[0].price, 130)
  assert.equal(original.daily[0].sold, null)
  time += day
  rows = dates(1, 90, 200)
  stock = 0
  trades = 110
  market = restart()
  const updated = await market.item('EU', 1, 0)
  assert.deepEqual(updated.history.data.slice(0, 2), [
    { at: date(0), price: 100, observedAt: original.history.asOf },
    { at: date(1), price: 200, observedAt: time },
  ])
  assert.equal(updated.history.data.length, 91)
  assert.equal(updated.history.stale, false)
  assert.equal(updated.daily.at(-1).sold, 20)
  assert.equal(updated.daily.at(-1).stock, 0)
  assert.equal(updated.daily.at(-1).stockDelta, -7)
  const quotedAt = time
  time += day
  available = false
  const stale = await market.item('EU', 1, 0)
  assert.equal(stale.history.stale, true)
  assert.equal(stale.history.asOf, quotedAt)
  assert.deepEqual(stale.history.data, updated.history.data)
  assert.deepEqual(stale.daily, updated.daily)
  market = restart()
  const offline = await market.item('EU', 1, 0)
  assert.deepEqual(offline.quotes.data, updated.quotes.data)
  assert.equal(offline.quotes.asOf, quotedAt)
  assert.equal(offline.quotes.stale, true)
  assert.match(offline.quotes.source, /last good/)
  assert.equal(offline.orders, null)
  assert.deepEqual(offline.history, stale.history)
  assert.deepEqual(offline.daily, updated.daily)
  assert.deepEqual(offline.samples, updated.samples)
  assert.match(offline.history.source, /last good/)
  assert.equal((await market.item('NA', 1, 0)).history.data[0].price, 1100)
  assert.equal((await market.item('EU', 1, 3)).history.data[0].price, 130)
  assert.equal((await market.item('EU', 1, 3)).daily.at(-1).stock, 10)
  await assert.rejects(market.item('TW', 1, 0))
  await assert.rejects(market.item('EU', 2, 0))
  await assert.rejects(market.item('EU', 1, 5))
  time += day
  rows = dates(3, 90, 501)
  available = true
  const restored = await market.item('EU', 1, 0)
  assert.equal(restored.history.stale, false)
  assert.equal(restored.history.data.length, 93)
  assert.equal(restored.daily.at(-1).sold, null, 'a missed day cannot be a sales point')
})

test('a bundled fallback is dated and read-only and cannot manufacture past stock or a live price', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const windows = dates(0, 90)
  const read = async (region, type) =>
    region === 'EU' && type === 'detail' ? { asOf: date(90), history: { '1:0': windows }, variants: [quote()] } : null
  const stale = await createMarketService({ db, read, request: outage }).item('EU', 1, 0)
  assert.deepEqual(stale.history.data, windows)
  assert.equal(stale.history.stale, true)
  assert.match(stale.history.source, /snapshot/)
  assert.deepEqual(stale.samples, [])
  assert.deepEqual(stale.daily, [])
  assert.equal(db.prepare('SELECT count(*) AS n FROM market_daily_history').get().n, 0)
  const writer = createObservations(marketStorage(db))
  writer.priceHistory('EU', 1, 0, feed(date(92), dates(2, 90, 140)))
  const retained = await createMarketService({ db, read, request: outage }).item('EU', 1, 0)
  assert.equal(retained.history.asOf, date(92))
  assert.equal(retained.history.data[0].price, 140)
  assert.match(retained.history.source, /last good/)
  assert.equal(retained.history.stale, true)
  assert.deepEqual(retained.daily, [])
})

test('legacy hourly JSON remains readable and detected resets survive replacement within an hour', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const storage = marketStorage(db)
  const samples = [sample(date(0) + hour, 7, 10), sample(date(0) + 3 * hour, 8, 11), sample(date(1) + 2 * hour, 5, 20)]
  storage.writeVariant('EU:1:0', samples)
  const legacy = await createMarketService({ db, read: none, request: outage }).item('EU', 1, 0)
  assert.equal(legacy.history, null)
  assert.equal(legacy.quotes, null)
  assert.deepEqual(legacy.samples, samples)
  assert.deepEqual(
    legacy.daily.map((row) => row.sold),
    [null, 9],
  )
  const current = createObservations(storage)
  current.track('EU', feed(date(1) + 3 * hour, [quote(0, 12, 0)]))
  current.track('EU', feed(date(1) + 3 * hour + 3000, [quote(0, 15, 98)]))
  const restored = createObservations(marketStorage(db))
  const daily = restored.daily('EU', 1, 0)
  assert.equal(daily.at(-1).reset, true)
  assert.equal(daily.at(-1).sold, null)
  assert.equal(restored.samples('EU', 1, 0).length, 4)
  assert.equal(restored.samples('EU', 1, 0).at(-1).stock, 15)
})

test('the most recent 500 daily price and observation archives stay bounded independently', (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const observations = createObservations(marketStorage(db))
  for (let i = 1; i <= seriesLimit + 1; i++) {
    observations.priceHistory('EU', i, 0, feed(date(5) + i, dates(4, 1)))
    observations.track('NA', feed(date(5) + i, [quote(0, 10, 20, i)]))
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM market_variants').get().n, 500)
  for (const kind of ['counters', 'prices'])
    assert.equal(db.prepare('SELECT count(*) AS n FROM market_daily_history WHERE kind=?').get(kind).n, 500)
  const restored = createObservations(marketStorage(db))
  assert.equal(restored.priceHistory('EU', 1, 0, null), null)
  assert.deepEqual(restored.daily('NA', 1, 0), [])
  assert.equal(restored.priceHistory('EU', 2, 0, null).data.length, 1)
  assert.equal(restored.daily('NA', 2, 0).length, 1)
  assert.equal(restored.priceHistory('NA', 2, 0, null), null)
  assert.deepEqual(restored.daily('EU', 2, 0), [])
})

test('three successive overlapping 90-day reports fill and roll a real 180-day series', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  let end = 90
  const get = async () => {
    const service = createMarketService({
      db,
      read: none,
      now: () => date(end) + hour,
      request: async (_region, path) => {
        if (path.startsWith('GetMarketPriceInfo')) return rawHistory(1, 0, dates(end - 90, 90, end))
        throw new Error('test outage')
      },
    })
    return service.item('EU', 1, 0)
  }
  assert.equal((await get()).history.data.length, 90)
  end = 135
  assert.equal((await get()).history.data.length, 135)
  end = 180
  const full = (await get()).history
  assert.equal(full.data.length, 180)
  assert.deepEqual(
    full.data.map((v) => v.at),
    Array.from({ length: 180 }, (_, i) => date(i)),
  )
  assert.equal(full.data[0].observedAt, date(90) + hour)
  assert.equal(full.data[45].observedAt, date(135) + hour)
  assert.equal(full.data[90].observedAt, date(180) + hour)
  end = 195
  const rolling = (await get()).history
  assert.equal(rolling.data.length, 180)
  assert.equal(rolling.data[0].at, date(15))
  assert.equal(rolling.data.at(-1).at, date(194))
})

test('an empty upstream price report cannot discard or freshen the last usable series', async () => {
  let end = 90
  const service = createMarketService({
    read: none,
    now: () => date(end),
    request: async (_region, path) => {
      if (path.startsWith('GetMarketPriceInfo'))
        return rawHistory(1, 0, end === 90 ? dates(0, 90) : [{ at: date(90), price: 0 }])
      throw new Error('test outage')
    },
  })
  const first = (await service.item('EU', 1, 0)).history
  end++
  const second = (await service.item('EU', 1, 0)).history
  assert.equal(second.stale, true)
  assert.equal(second.asOf, first.asOf)
  assert.deepEqual(second.data, first.data)
})

test('a read-only legacy database can still serve saved readings and collect new data in memory', (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const warning = t.mock.method(console, 'warn', () => {})
  const legacy = marketStorage(db)
  legacy.writeVariant('EU:1:0', [sample(date(1) + hour, 3, 200)])
  db.exec('DROP TABLE market_daily_history; PRAGMA query_only=ON')
  const storage = marketStorage(db)
  const reader = createObservations(storage)
  reader.track('EU', feed(date(2) + hour, [quote(0, 0, 205)]))
  reader.priceHistory('EU', 1, 0, feed(date(2) + hour, dates(1, 2)))
  assert.deepEqual(
    reader.daily('EU', 1, 0).map((row) => row.sold),
    [null, 5],
  )
  assert.equal(reader.priceHistory('EU', 1, 0, null).data.length, 2)
  assert.equal(reader.priceHistory('EU', 1, 0, null).stale, true)
  assert.deepEqual(storage.readVariant('EU:1:0'), [sample(date(1) + hour, 3, 200)])
  assert.equal(warning.mock.callCount(), 1)
})

test('daily observations remain available when only their hourly store is missing', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const storage = marketStorage(db)
  const active = createObservations(storage)
  active.track('EU', feed(date(1) + hour, [quote(0, 0, 200)]))
  active.track('EU', feed(date(2) + hour, [quote(0, 2, 208)]))
  storage.forgetVariant('EU:1:0')
  const market = createMarketService({ db, request: outage, read: none })
  const saved = await market.item('EU', 1, 0)
  assert.deepEqual(saved.samples, [])
  assert.deepEqual(
    saved.daily.map((row) => row.sold),
    [null, 8],
  )
  assert.equal(saved.quotes, null)
  assert.equal(saved.history, null)
  await assert.rejects(market.item('NA', 1, 0))
})

test('malformed stored series cannot supply fake zeroes, break a fresh quote or pollute its new baseline', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const storage = marketStorage(db)
  storage.writeSeries('prices', 'EU:1:0', date(3), [{ at: date(2), price: 0, observedAt: date(3) }])
  storage.writeSeries('counters', 'EU:1:0', date(3), [null, { ...sample(date(3), 100, 1), reset: false }])
  db.prepare('INSERT INTO market_variants VALUES(?,?,?)').run('EU:1:0', date(3), '{"stock":0}')
  const offline = createMarketService({ db, read: none, request: outage })
  await assert.rejects(offline.item('EU', 1, 0))
  const live = createMarketService({
    db,
    read: none,
    now: () => date(4),
    request: async (_region, path) => {
      if (path.startsWith('GetMarketPriceInfo')) return rawHistory(1, 0, dates(3, 1))
      if (path.startsWith('GetWorldMarketSubList')) return [quote()]
      throw new Error('test outage')
    },
  })
  const item = await live.item('EU', 1, 0)
  assert.equal(item.history.data.length, 1)
  assert.equal(item.history.data[0].price, 100)
  assert.deepEqual(item.samples, [sample(date(4), 20, 430)])
  assert.equal(item.daily[0].sold, null)
  assert.equal(item.daily[0].stockDelta, null)
  const recovered = await createMarketService({ db, read: none, request: outage }).item('EU', 1, 0)
  assert.deepEqual(recovered.daily, item.daily)
  assert.deepEqual(recovered.history.data, item.history.data)
})
