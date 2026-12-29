import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createMarketService } from '../server/market/service.mjs'
import { quoteLimits } from '../server/market/quotes.mjs'
import { marketStorage } from '../server/market/storage.mjs'
import { normalizeVariants } from '../server/market/schema.mjs'

const none = async () => null
const outage = async () => {
  throw new Error('test outage')
}
const start = Date.parse('2026-12-29T04:30:00Z')
function quote(id, sid, basePrice) {
  return {
    id,
    sid,
    name: 'Sword ' + id,
    minEnhance: sid,
    maxEnhance: sid,
    basePrice,
    currentStock: 10,
    totalTrades: 1500,
    lastSoldTime: start / 1000,
  }
}
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'regional-quotes-'))
  const file = join(dir, 'market.sqlite')
  let db
  const restart = (request = outage, at = start, read = none) => {
    db?.close()
    db = new DatabaseSync(file)
    return createMarketService({ db, request, read, now: () => at })
  }
  t.after(() => {
    db?.close()
    rmSync(dir, { recursive: true, force: true })
  })
  return {
    restart,
    get db() {
      return db
    },
  }
}
test('regional item ladders and order books survive a restart and keep their original timestamps', async (t) => {
  const { restart } = fixture(t)
  const service = restart(async (region, path) => {
    if (path.startsWith('GetWorldMarketSubList')) return [[quote(27, 0, 500), quote(27, 18, 900)]]
    if (path.startsWith('GetBiddingInfoList'))
      return { id: 27, sid: 18, orders: [{ price: 890, buyers: 5, sellers: 0 }] }
    return outage()
  })
  const current = await service.item('EU', 27, 18)
  const after = restart(outage, start + 600000)
  const stale = await after.item('EU', 27, 18)
  assert.deepEqual(stale.quotes.data, current.quotes.data)
  assert.deepEqual(stale.orders.data, current.orders.data)
  assert.equal(stale.quotes.data[1].lastSoldTime, start)
  for (const value of [stale.quotes, stale.orders]) {
    assert.equal(value.stale, true)
    assert.equal(value.asOf, start)
    assert.match(value.source, /last good/)
  }
  assert.deepEqual(stale.samples, current.samples)
  assert.deepEqual(stale.daily, current.daily)
  assert.equal((await after.item('EU', 27, 0)).orders, null)
  await assert.rejects(after.item('NA', 27, 18))
  await assert.rejects(after.variants('EU', [28]))
})
test('overlapping batches recover each latest complete ladder and do not resurrect a removed stage', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  let at = start
  const service = createMarketService({
    db,
    now: () => at,
    read: none,
    request: async (region, path) => {
      if (at === start) return [quote(1, 0, 100), quote(1, 3, 200), quote(2, 0, 300)]
      if (at === start + 5000 && path.endsWith('id=1')) return quote(1, 0, 150)
      return outage()
    },
  })
  await service.variants('EU', [1, 2])
  at += 5000
  await service.variants('EU', [1])
  at += 180000
  const mixed = await service.variants('EU', [1, 2])
  assert.deepEqual(
    mixed.data.map((row) => [row.id, row.sid, row.basePrice]),
    [
      [1, 0, 150],
      [2, 0, 300],
    ],
  )
  assert.equal(mixed.asOf, start)
  assert.equal(mixed.stale, true)
  const newer = await service.variants('EU', [1])
  assert.equal(newer.asOf, start + 5000)
  assert.equal(newer.data.length, 1)
  assert.equal((await service.prices('EU', [1])).data[1], 150)
})
test('combined snapshot and last-good fallbacks age only the matching items and prefer a newer snapshot', async (t) => {
  const { restart } = fixture(t)
  const service = restart(async (region, path) =>
    path.startsWith('GetWorldMarketSearchList')
      ? [quote(1, 0, 140), quote(2, 0, 250)]
      : [quote(27, 0, 542), quote(28, 0, 865)],
  )
  await service.prices('EU', [1, 2])
  await service.variants('EU', [27, 28])
  const read = async (region, kind) =>
    region !== 'EU'
      ? null
      : kind === 'catalog'
        ? { asOf: start - 5000, data: [quote(1, 0, 128), quote(3, 0, 350)] }
        : {
            asOf: start - 5000,
            timestamps: { 28: start + 100 },
            variants: [quote(27, 0, 531), quote(28, 0, 999), quote(29, 0, 689)],
          }
  const second = restart(outage, start + 15000, read)
  const only = await second.prices('EU', [1, 2, 500])
  assert.deepEqual(only.data, { 1: 140, 2: 250 })
  assert.equal(only.asOf, start)
  const prices = await second.prices('EU', [1, 3])
  assert.deepEqual(prices.data, { 1: 140, 3: 350 })
  assert.match(prices.source, /last good \+ snapshot/)
  assert.equal(prices.asOf, start - 5000)
  const mix = await second.variants('EU', [27, 28])
  assert.deepEqual(
    mix.data.map((v) => v.basePrice),
    [542, 999],
  )
  assert.equal(mix.asOf, start)
  assert.match(mix.source, /last good \+ snapshot/)
  await assert.rejects(second.prices('NA', [1, 3]))
})
test('a later empty order book replaces old bids and never appears live on failure', async (t) => {
  const { restart } = fixture(t)
  const request = (orders) => async (region, path) =>
    path.startsWith('GetBiddingInfoList') ? { id: 7, sid: 2, orders } : outage()
  await restart(request([{ price: 910, buyers: 0, sellers: 2 }])).item('SA', 7, 2)
  await restart(request([]), start + 8000).item('SA', 7, 2)
  const stale = await restart(outage, start + 15000).item('SA', 7, 2)
  assert.deepEqual(stale.orders.data, [])
  assert.equal(stale.orders.asOf, start + 8000)
  assert.equal(stale.orders.stale, true)
  assert.equal(stale.quotes, null)
})
test('SQLite quote rows have a hard limit and invalid or crossed item IDs are ignored', (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const store = marketStorage(db)
  const total = quoteLimits.prices + 13
  const prices = Object.fromEntries(Array.from({ length: total }, (_, i) => [i + 1, 500]))
  store.writeQuote('prices', 'EU', { asOf: start, data: prices })
  assert.equal(db.prepare('SELECT count(*) AS n FROM market_quotes').get().n, quoteLimits.prices)
  assert.equal(store.readQuote('prices', 'EU', 1), undefined)
  assert.equal(store.readQuote('prices', 'EU', total).data, 500)
  store.writeQuote('variants', 'EU', { asOf: start, data: normalizeVariants(quote(7, 3, 200), [7]) })
  db.prepare('UPDATE market_quotes SET id=5 WHERE kind=?').run('variants')
  assert.equal(store.readQuote('variants', 'EU', 5), undefined)
  db.prepare('UPDATE market_quotes SET data=? WHERE kind=?').run('[-1]', 'variants')
  assert.equal(store.readQuote('variants', 'EU', 5), undefined)
  store.writeQuote('prices', 'EU', { asOf: start + 10000, data: { [total]: 1200 }, stale: true })
  assert.equal(store.readQuote('prices', 'EU', total).data, 500)
})
