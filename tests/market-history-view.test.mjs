import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { load } from './markup.mjs'
import { createMarketService } from '../server/market/service.mjs'
import { averageLabel, dailyRows, historyView } from '../src/features/market/historyView.ts'

const { MarketContext } = await import('../src/features/market/common.tsx')
const { ItemDetails } = await import('../src/features/market/Detail.tsx')
const { HistoryHover } = await import('../src/features/market/HistoryPanel.tsx')
const day = 86_400_000,
  hour = 3_600_000
const today = (n) => Date.UTC(2026, 0, 1) + n * day
const feed = (asOf, data) => ({ source: 'Arsha v2', asOf, data, stale: false })
const base = {
  id: 1,
  name: 'Test ring',
  localName: 'Testring',
  currentStock: 5,
  totalTrades: 123456,
  basePrice: 2600,
  mainCategory: 20,
  subCategory: 1,
}
const variant = {
  ...base,
  sid: 3,
  minEnhance: 3,
  maxEnhance: 3,
  priceMin: null,
  priceMax: null,
  lastSoldPrice: null,
  lastSoldTime: null,
}
const context = {
  region: 'EU',
  identities: new Map([[1, base]]),
  byId: new Map([[1, base]]),
  starred: new Set(),
  watching: new Set(),
}
const price = (date, price, captured) => ({ at: today(date), price, observedAt: today(captured) })
const reading = (n, stock, trades, sold, since = null, reset = false) => ({
  at: today(n) + hour,
  stock,
  trades,
  sold,
  since: since === null ? null : today(since) + hour,
  reset,
})
const data = {
  quotes: feed(today(10) + hour, [variant]),
  history: feed(today(10), [
    price(0, 100, 2),
    price(1, 130, 2),
    price(3, 120, 4),
    price(4, 140, 7),
    price(6, 140, 7),
    price(8, 160, 10),
    price(9, 170, 10),
  ]),
  orders: null,
  samples: [],
  daily: [
    reading(0, 3, 200, null),
    { ...reading(1, 0, 200, 0, 0), stockDelta: -3, stockSince: today(0) + hour },
    { ...reading(2, 7, 210, 10, 1), stockDelta: 7, stockSince: today(1) + hour },
    reading(4, 10, 300, null),
    { ...reading(5, 2, 2, null, null, true), stockDelta: -8, stockSince: today(4) + hour },
    reading(6, 8, 7, 5, 5),
    reading(10, 11, 100, null),
  ],
}
const view = (q = '', item = data) => historyView(item, new URLSearchParams(q))
function render(path, result, id = 1, sid = 3) {
  const tree = h(
    MemoryRouter,
    { initialEntries: [path] },
    h(
      MarketContext.Provider,
      { value: context },
      h(ItemDetails, { id, sid, request: { data: result, loading: false } }),
    ),
  )
  const html = renderToStaticMarkup(tree)
  assert.doesNotMatch(html, /NaN|undefined|Infinity|Invalid Date/)
  return load(html)
}

test('the 180-day selection exposes actual observations without inventing a row for a missing date', () => {
  const rows = dailyRows(data)
  assert.equal(rows.length, 10)
  assert.ok(!rows.some((row) => row.at === today(7)))
  assert.deepEqual(rows[1], {
    at: today(1),
    price: 130,
    priceObservedAt: today(2),
    stock: 0,
    stockAt: today(1) + hour,
    stockDelta: -3,
    stockSince: today(0) + hour,
    sales: 0,
    since: today(0) + hour,
    reset: false,
  })
  assert.equal(rows.find((row) => row.at === today(2)).price, null)
  assert.equal(rows.find((row) => row.at === today(3)).stock, null)
  const price = view()
  assert.equal(price.range, 180)
  assert.equal(price.metric, 'price')
  assert.equal(price.observedDays, 7)
  assert.equal(price.points.at(-1).at, today(9))
  assert.equal(price.points[0].primary, 100)
  assert.equal(price.points[2].primary, null)
  assert.equal(price.points[2].secondary, 120)
  assert.equal(price.points[4].isolated, true)
  assert.equal(price.points[5].isolated, false)
  assert.equal(price.previousWeek, undefined)
  assert.equal(price.averageSold, 5)
  assert.equal(price.saleCount, 3)
  assert.equal(price.average, (100 + 130 + 120 + 140 + 140 + 160 + 170) / 7)
  assert.equal(averageLabel(price.average), '137.14')
  assert.equal(price.min, 100)
  assert.equal(price.max, 170)
})

test('chart windows follow dates and omit uncertain intervals from the sales average', () => {
  const week = view('range=7')
  assert.deepEqual(
    week.points.map((point) => point.at),
    [3, 4, 6, 8, 9].map(today),
  )
  const stock = view('metric=stock&range=7')
  assert.deepEqual(
    stock.points.map((point) => point.at),
    [4, 5, 6, 10].map(today),
  )
  assert.equal(stock.average, 7.75)
  assert.equal(stock.averageSold, 5)
  assert.equal(stock.saleCount, 1)
  const sales = view('metric=sales')
  assert.deepEqual(
    sales.points.map((p) => p.value),
    [0, 10, 5],
  )
  assert.equal(sales.observedDays, 3)
  assert.equal(sales.average, 5)
  assert.equal(sales.min, 0)
  assert.equal(view('metric=bad&range=0').range, 180)
  const missing = view('metric=sales', {
    ...data,
    daily: [reading(2, 11, 275, null), reading(4, 12, 351, null)],
  })
  assert.equal(missing.average, null)
  assert.equal(missing.averageSold, null)
  assert.equal(missing.points.length, 0)
  assert.equal(averageLabel(null), '—')
})

test('hourly reading mode uses actual timestamps, skips hour gaps and never turns a reset into volume', () => {
  const samples = [0, 1, 3, 4, 5].map((n, i) => ({
    at: today(6) + n * hour + 15000,
    stock: i,
    trades: [100, 100, 190, 195, 3][i],
  }))
  const result = { ...data, samples }
  const hourly = view('metric=sales&series=hourly', result)
  assert.deepEqual(
    hourly.points.map((v) => v.value),
    [0, 5],
  )
  assert.equal(hourly.points[0].at, samples[1].at)
  assert.equal(hourly.points[0].since, samples[0].at)
  assert.equal(hourly.points[0].stockDelta, 1)
  assert.equal(hourly.rows[2].stockDelta, null)
  assert.equal(hourly.points[0].price, 140)
  assert.equal(hourly.averageSold, 5)
  assert.equal(hourly.average, 2.5)
  assert.equal(view('metric=stock&series=hourly', result).points.length, 5)
  assert.equal(view('metric=price&series=hourly', result).hourly, false)
  const hiddenReset = view('metric=sales&series=hourly', {
    ...result,
    daily: [reading(6, 4, 3, null, null, true)],
  })
  assert.equal(hiddenReset.points.length, 0)
})

test('the combined UTC tooltip distinguishes missing numbers, zeroes and reset status', () => {
  const rows = dailyRows(data)
  const hover = (n) => load(renderToStaticMarkup(h(HistoryHover, { row: rows.find((row) => row.at === today(n)) })))
  const $ = hover(1)
  assert.equal($('.mk-history-hover dd').length, 3)
  assert.equal($('.mk-history-hover dd').first().text(), '130')
  assert.equal($('.mk-history-hover dd').eq(1).text(), '0')
  assert.equal($('.mk-history-hover dd').last().text(), '0')
  assert.match($('.mk-history-hover').text(), /UTC/)
  assert.match($('.mk-history-hover').text(), /Since 1 Jan 2026, 01:00/)
  assert.match($('.mk-history-hover').text(), /Stock change -3/)
  assert.match(hover(2)('.mk-history-hover').text(), /Stock change \+7/)
  assert.match(hover(5)('.mk-history-hover').text(), /Stock change -8 since 5 Jan 2026, 01:00/)
  assert.match($('.mk-history-hover').text(), /Price retrieved 3 Jan 2026/)
  assert.equal(hover(2)('.mk-history-hover dd').first().text(), '—')
  assert.match(hover(3)('.mk-history-hover').text(), /No stock reading/)
  assert.match(hover(5)('.mk-history-hover').text(), /Trade counter reset/)
})

test('item detail preserves translated names, controls, averages and honest coverage on a dated snapshot', async () => {
  const $ = render('/market/item/1/3?range=180&metric=sales', data)
  assert.equal($('.mk-detail-head h2').text(), 'Testring')
  assert.match($('.mk-detail-head').text(), /Test ring/)
  assert.match($('.mk-detail-head').text(), /3 comparisons/)
  assert.match($('.mk-chart').text(), /180D/)
  assert.match($('.mk-chart').text(), /Partial · 3 of 180 days/)
  assert.match($('.mk-chart-key').text(), /Average 5/)
  assert.match($('.mk-chart-canvas').attr('aria-label'), /Units sold history · 3 observations/)
  const market = createMarketService({
    request: async () => {
      throw new Error('test outage')
    },
  })
  const saved = await market.item('EU', 16001, 0)
  const fallback = render('/market/item/16001/0', saved, 16001, 0)
  assert.match(fallback('.mk-chart').text(), /90 of 180 days/)
  assert.match(fallback('.mk-chart').text(), /snapshot/)
  assert.match(fallback('.mk-detail-head').text(), /No comparable days/)
  const short = render('/market/item/16001/0?range=30', saved, 16001, 0)
  assert.match(short('.mk-chart').text(), /30 of 30 days/)
  assert.doesNotMatch(short('.mk-chart').text(), /Partial/)
  assert.match(short('.mk-chart-canvas').attr('aria-label'), /30 observations/)
})

test('an archived enhanced item still exposes chart data without substituting a base quote', () => {
  const $ = render('/market/item/1/3', {
    ...data,
    quotes: null,
    history: { ...data.history, stale: true, source: 'Arsha v2 · last good' },
  })
  assert.equal($('.mk-detail-head h2').text(), 'Testring')
  assert.match($('.mk-detail-head').text(), /Quote unavailable/)
  assert.equal($('.mk-detail-head .mk-stat').length, 0)
  assert.equal($('.mk-chart-canvas').length, 1)
  assert.match($('.mk-chart').text(), /last good/)
  const stock = render('/market/item/1/3', { ...data, quotes: null, history: null })
  assert.match(stock('.mk-chart-canvas').attr('aria-label'), /Stock history/)
  assert.match(stock('.mk-chart').text(), /Saved reading/)
})

test('a measured zero uses a visible Recharts marker at the baseline', async () => {
  const { ReadingBar } = await import('../src/features/market/HistoryPanel.tsx')
  const markup = renderToStaticMarkup(h(ReadingBar, { x: 10, y: 15, width: 8, height: 0, fill: '#fff', value: 0 }))
  const $ = load(markup)
  assert.equal($('circle').attr('cx'), '14')
  assert.equal($('circle').attr('cy'), '15')
})

test('an hourly interval displays the actual start and end times in UTC', () => {
  const samples = [
    { at: today(1) + hour, stock: 0, trades: 0 },
    { at: today(1) + 3 * hour, stock: 5, trades: 5 },
  ]
  const $ = render('/market/item/1/3?range=7&metric=stock&series=hourly', { ...data, samples })
  assert.match($('.mk-history-period').text(), /2 Jan 2026, 01:00 – 2 Jan 2026, 03:00 · UTC/)
  assert.match($('.mk-history-period').text(), /1 of 7 days · 2 readings/)
  assert.match($('.mk-chart').text(), /Dots mark recorded zeroes/)
})
