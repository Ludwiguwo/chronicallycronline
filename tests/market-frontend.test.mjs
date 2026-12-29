import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { load } from './markup.mjs'
import { createMarketService, readSnapshot } from '../server/market/service.mjs'
import { marketOwnsAlerts } from '../src/features/market/conditions.ts'
import { recipes, boxValues, cookingQuantity } from '../src/features/market/recipes.ts'

const { MarketContext } = await import('../src/features/market/common.tsx')
const { MarketAlarms, Alerts } = await import('../src/features/market/alerts.tsx')
const { default: Catalog, QueueList } = await import('../src/features/market/Catalog.tsx')
const { default: Pearls } = await import('../src/features/market/Pearls.tsx')
const { default: Imperial } = await import('../src/features/market/Imperial.tsx')
const { default: Exchanges } = await import('../src/features/market/Exchanges.tsx')
const { ItemDetails } = await import('../src/features/market/Detail.tsx')
const market = createMarketService({
  request: async () => {
    throw new Error('test outage')
  },
})
const catalog = await readSnapshot('EU')
const items = catalog.data
const byId = new Map(items.map((item) => [item.id, item]))
const context = {
  region: 'EU',
  catalog,
  byId,
  items,
  refresh: 0,
  favorites: [],
  starred: new Set(),
  watching: new Set(),
}
const silver = (n) => n.toLocaleString('en-US')
function render(Page, path, props = {}, overrides = {}) {
  const view = h(
    MemoryRouter,
    { initialEntries: [path] },
    h(
      MarketContext.Provider,
      { value: { ...context, identities: overrides.byId ?? byId, ...overrides } },
      h(Page, props),
    ),
  )
  const markup = renderToStaticMarkup(view)
  assert.doesNotMatch(markup, /NaN|\bundefined\b|\bInfinity\b/)
  return load(markup)
}

test('global alarm hook hands off to the market suite on exactly its own routes', () => {
  for (const path of [
    '/market',
    '/market/',
    '/market/item/16001/0',
    '/market/favorites',
    '/market/alerts',
    '/market-alerts',
    '/pearl-items',
    '/imperial-crates',
    '/exchanges/',
  ]) {
    assert.ok(marketOwnsAlerts(path), path)
    assert.equal(render(MarketAlarms, path)('body').text(), '')
  }
  for (const path of ['/', '/gear-planner', '/guides/market', '/marketplace', '/market-alerts-guide', '/boss-timer']) {
    assert.equal(marketOwnsAlerts(path), false, path)
    assert.equal(render(MarketAlarms, path)('body').text(), '')
  }
  const manager = { rules: [], active: [], supported: false }
  const $ = render(Alerts, '/market-alerts', { manager })
  assert.match($('.mk-alert-status').text(), /0 active in EU/)
  assert.match($('.mk-alert-status').text(), /site is open/)
  assert.match($('.ui-empty').text(), /No alerts/)
})

test('desktop catalog renders the correct price, stock, sales, item URL and saved controls', () => {
  const black = byId.get(16001)
  const $ = render(
    Catalog,
    '/market?q=16001&category=30&stock=in',
    {},
    {
      starred: new Set(['16001:0']),
      watching: new Set(['16001:0']),
    },
  )
  assert.equal($('.mk-grid-row').length, 1)
  assert.equal($('.mk-grid-row a').attr('href'), '/market/item/16001/0')
  assert.match($('.mk-grid-row a').text(), /Black Stone/)
  assert.equal($('.mk-price').text(), silver(black.basePrice))
  assert.equal($('.mk-stock').text(), 'Stock ' + silver(black.currentStock))
  assert.equal($('.mk-trades').text(), 'Sold ' + silver(black.totalTrades))
  assert.equal($('.mk-markers button[aria-pressed=true]').length, 1)
  assert.equal($('.mk-marked').length, 1)
  assert.ok($('.mk-categories button').length >= 18)
  const empty = render(Catalog, '/market?q=16001&category=30&min=1000000000')
  assert.match(empty('.ui-empty').text(), /No matching items/)
})

test('category price sort survives opening a direct link and keeps virtualized output bounded', () => {
  const $ = render(Catalog, '/market?category=30&sort=basePrice%3Aasc')
  const lowest = items.filter((v) => v.mainCategory === 30).sort((a, b) => a.basePrice - b.basePrice || a.id - b.id)[0]
  assert.equal($('.mk-grid-row').first().find('a').attr('href'), '/market/item/' + lowest.id + '/0')
  assert.ok($('.mk-grid-row').length <= 12)
})

test('favorites preserve user order by default and accept a bookmarked sort or search', () => {
  const favorites = [16001, 4001, 44195].map((id) => ({ id, sid: 0, name: byId.get(id).name }))
  const page = (path) => render(Catalog, '/market/favorites' + path, {}, { favorites })
  const ids = ($) =>
    $('.mk-grid-row a')
      .toArray()
      .map((node) => Number($(node).attr('href').split('/')[3]))
  assert.deepEqual(
    ids(page('')),
    favorites.map((v) => v.id),
  )
  assert.deepEqual(
    ids(page('?sort=basePrice%3Aasc')),
    favorites
      .slice()
      .sort((a, b) => byId.get(a.id).basePrice - byId.get(b.id).basePrice)
      .map((v) => v.id),
  )
  assert.deepEqual(ids(page('?q=4001')), [4001])
})
test('grade filtering distinguishes ungraded listings from white and red grades', () => {
  for (const [id, grade, color] of [
    [4001, 0, 'White'],
    [16001, 4, 'Red'],
  ]) {
    const $ = render(Catalog, '/market?grade=' + grade + '&q=' + id)
    assert.equal($('.mk-grid-row a').attr('data-grade'), String(grade))
    assert.equal($('.mk-grid-row .ui-item').attr('title'), color + ' grade')
    assert.equal(render(Catalog, '/market?grade=3&q=' + id)('.mk-grid-row').length, 0)
  }
  const unknown = { ...byId.get(4001), grade: undefined }
  const overrides = { items: [unknown], byId: new Map([[unknown.id, unknown]]) }
  assert.equal(render(Catalog, '/market?grade=0', {}, overrides)('.mk-grid-row').length, 0)
  assert.equal(render(Catalog, '/market', {}, overrides)('.mk-grid-row').length, 1)
})

test('item detail renders real variant, order ladder, chart and partial failure independently', async () => {
  const data = await market.item('EU', 16001, 0)
  const v = data.quotes.data[0]
  const $ = render(ItemDetails, '/market/item/16001/0', {
    id: 16001,
    sid: 0,
    request: { data, loading: false },
  })
  assert.equal($('.mk-detail-head h2').text(), v.name)
  assert.equal($('.mk-detail-head .mk-stat').eq(1).find('strong').text(), silver(v.currentStock))
  assert.ok($('.mk-chart-canvas').attr('aria-label').includes(String(data.history.data.length)))
  assert.equal($('.mk-ladder button').length, data.orders.data.length)
  assert.match($('.mk-detail-head .mk-source').text(), /snapshot/)
  const partial = render(ItemDetails, '/market/item/16001/0', {
    id: 16001,
    sid: 0,
    request: { data: { ...data, orders: null }, loading: false },
  })
  assert.match(partial('.mk-orders').text(), /Order book unavailable/)
  assert.ok(partial('.mk-chart-canvas').length)
  const belt = await market.item('EU', 12237, 3)
  const graded = render(ItemDetails, '/market/item/12237/3', {
    id: 12237,
    sid: 3,
    request: { data: belt, loading: false },
  })
  assert.equal(graded('.mk-current button').text(), 'TRI')
  assert.equal(graded('.mk-variants tbody tr').length, belt.quotes.data.length)
  assert.equal(
    graded('.mk-detail-head .mk-stat').first().find('strong').text(),
    silver(belt.quotes.data.find((v) => v.sid === 3).basePrice),
  )
})

test('Pearl rankings filter to the selected type and class with regional cumulative counts', () => {
  const $ = render(Pearls, '/pearl-items?group=Sets&class=Ranger')
  const matching = items.filter(
    (v) => v.mainCategory === 55 && [1, 2].includes(v.subCategory) && v.name.startsWith('[Ranger]'),
  )
  assert.ok(matching.length)
  assert.equal($('.mk-pearl-summary .mk-stat').first().find('strong').text(), silver(matching.length))
  assert.equal(
    $('.mk-grid-row').first().find('.mk-trades').text(),
    'Sold ' + silver(Math.max(...matching.map((v) => v.totalTrades))),
  )
})

test('both delivery views display saved EU stock and profit only for priced recipes', () => {
  for (const trade of ['cooking', 'alchemy']) {
    const $ = render(Imperial, '/imperial-crates?trade=' + trade)
    const valid = recipes[trade]
      .map((v) => ({ ...v, units: cookingQuantity(v, undefined, trade === 'cooking') }))
      .filter((v) => v.units > 0)
    assert.equal($('tbody tr').length, valid.length)
    const row = $('tbody tr').first()
    const id = Number(row.find('a').attr('href').split('/')[3])
    const recipe = valid.find((v) => v.id === id)
    assert.ok(recipe)
    assert.equal(row.find('td').eq(2).text(), silver(150 * recipe.units))
    assert.equal(row.find('td').eq(5).text(), silver(byId.get(id).currentStock))
    assert.equal(
      row.find('td').eq(6).text(),
      silver(150 * (boxValues[recipe.grade] - recipe.units * byId.get(id).basePrice)),
    )
  }
  const estimated = render(Imperial, '/imperial-crates?q=9204')
  assert.match(estimated('tbody tr').text(), /Community/)
  const unknown = render(Imperial, '/imperial-crates?q=9494')
  assert.match(unknown('tbody tr').text(), /Set amount/)
  assert.match(unknown('body').text(), /Add quantities/)
})

test('imperial summary combines available stock and does not include unverified recipes', () => {
  const custom = [
    { ...byId.get(9213), currentStock: 60 * 70, basePrice: 1000 },
    { ...byId.get(9202), currentStock: 18 * 80, basePrice: 10000 },
    { ...byId.get(9494), currentStock: 100000, basePrice: 1 },
  ]
  const overrides = { items: custom, byId: new Map(custom.map((v) => [v.id, v])) }
  const $ = render(Imperial, '/imperial-crates', {}, overrides)
  assert.match($('.mk-order-link').text(), /2 recipes/)
  assert.equal(
    $('.mk-delivery-summary .mk-stat').last().find('strong').text(),
    silver(70 * (130000 - 60000) + 80 * (300000 - 180000)),
  )
  const short = render(Imperial, '/imperial-crates?q=9213', {}, overrides)
  assert.equal(short('.mk-order-link').length, 0)
  assert.match(short('.mk-delivery-summary').text(), /too little stock/)
})

test('the exchange library renders stock-bounded baskets and alternate tools from URLs', () => {
  const furniture = render(Exchanges, '/exchanges')
  assert.equal(furniture('tbody tr').length, 192)
  assert.match(furniture('.mk-basket').text(), /Lowest in-stock cost/)
  const crystals = render(Exchanges, '/exchanges?type=crystals')
  assert.equal(crystals('tbody tr').length, 88)
  assert.equal(crystals('.mk-exchange-settings h2').text(), 'Magical Lightstone Crystals')
  const purified = render(Exchanges, '/exchanges?type=purified')
  assert.equal(purified('.mk-method').length, 4)
  const custom = render(Exchanges, '/exchanges?type=custom')
  assert.match(custom('.mk-custom').text(), /Choose input/)
})

test('crystal crafts and separate seal types are accessible from bookmarked filters', () => {
  const $ = render(Exchanges, '/exchanges?type=crafts&recipe=other&batch=2&owned=1000&q=Evergreen')
  assert.equal($('tbody tr').length, 1)
  assert.match($('tbody tr').text(), /Evergreen Shard/)
  const row = $('tbody tr').first()
  assert.equal(row.find('td').eq(1).text(), '1,000')
  const cost = 2 * (byId.get(820979).basePrice + 30 * byId.get(5960).basePrice)
  assert.equal(row.find('td').eq(2).text(), silver(cost))
  assert.equal(row.find('td').eq(4).text(), silver(2 * byId.get(821469).basePrice - cost))
  assert.equal(render(Exchanges, '/exchanges?type=crafts&recipe=amplified')('tbody tr').length, 31)
  const training = render(Exchanges, '/exchanges?type=seals&seal=training&count=61')
  assert.equal(training('tbody tr').length, 5)
  assert.match(training('body').text(), /2 available/)
  assert.equal(training('.mk-new-list .mk-item').length, 6)
  const event = render(Exchanges, '/exchanges?type=seals&seal=event&count=149')
  assert.equal(event('tbody tr').length, 2)
  assert.equal(event('tbody tr').first().find('td').eq(2).text(), '0')
  assert.match(event('body').text(), /separate currency/)
})

test('registration queue honors a linked enhancement, filters, ordering and queue alert shortcuts', () => {
  const now = Date.UTC(2026, 11, 29)
  const data = [
    { id: 12237, sid: 3, name: byId.get(12237).name, liveAt: now + 120000, price: 200 },
    { id: 12237, sid: 4, name: byId.get(12237).name, liveAt: now + 1000, price: 300 },
    { id: 16001, sid: 0, name: byId.get(16001).name, liveAt: now + 10000, price: 100 },
    { id: 16001, sid: 0, name: byId.get(16001).name, liveAt: now - 600, price: 50 },
  ]
  const page = (query = '') =>
    render(
      QueueList,
      '/market/in-registration-queue' + query,
      {
        now,
        loading: false,
        source: { source: 'Sample', asOf: now, stale: false, data },
      },
      { starred: new Set(['12237:3']) },
    )
  const sorted = (query) =>
    page(query)('.mk-queue-row .mk-price')
      .toArray()
      .map((node) => node.children.map((child) => child.data).join(''))
  assert.deepEqual(sorted(), ['300', '100', '200'])
  assert.deepEqual(sorted('?sort=low&elapsed=1'), ['50', '100', '200', '300'])
  assert.deepEqual(sorted('?sort=high'), ['300', '200', '100'])
  assert.deepEqual(sorted('?sort=latest'), ['200', '100', '300'])
  assert.deepEqual(sorted('?favorites=1'), ['200'])
  const $ = page('?item=12237&sid=3')
  assert.equal($('.mk-queue-row').length, 1)
  assert.equal($('.mk-queue-row a').attr('href'), '/market/item/12237/3')
  assert.match($('.mk-queue-row').text(), /00:02:00/)
  assert.match($('.mk-markers button').last().attr('aria-label'), /registration alert/)
  assert.match(page('?item=12237&sid=5')('body').text(), /Registration alert/)
  assert.equal(page('?item=12237&sid=5')('.mk-queue-row').length, 0)
})
test('order summary, direct registration and watch links follow the selected item', async () => {
  const data = await market.item('EU', 4001, 0)
  const $ = render(
    ItemDetails,
    '/market/item/4001/0',
    { id: 4001, sid: 0, request: { data, loading: false } },
    { watching: new Set(['4001:0']) },
  )
  const asks = data.orders.data.filter((row) => row.sellers).map((row) => row.price)
  const bids = data.orders.data.filter((row) => row.buyers).map((row) => row.price)
  assert.equal($('.mk-order-summary strong').first().text(), silver(Math.min(...asks)))
  assert.equal($('.mk-order-summary strong').last().text(), silver(Math.max(...bids)))
  assert.match($('.mk-orders .mk-note').text(), new RegExp(silver(Math.min(...asks) - Math.max(...bids)) + ' silver'))
  assert.equal(
    $('.mk-detail-head a').last().attr('href').replace('&amp;', '&'),
    '/market/in-registration-queue?item=4001&sid=0',
  )
  assert.equal($('.mk-detail-head a').first().attr('href'), '/market-alerts?q=4001')
  const belt = await market.item('EU', 12237, 0)
  const bidOnly = render(ItemDetails, '/market/item/12237/0', {
    id: 12237,
    sid: 0,
    request: { data: belt, loading: false },
  })
  assert.equal(bidOnly('.mk-order-summary strong').first().text(), '—')
  assert.doesNotMatch(bidOnly('.mk-orders .mk-note').text(), /Spread/)
})
test('market alert filters scope matches and preserve the active total', () => {
  const rules = [
    {
      id: 16001,
      sid: 0,
      name: byId.get(16001).name,
      uid: 'b',
      kind: 'priceBelow',
      target: 100,
      enabled: true,
      firedAt: 1000,
      firedValue: 90,
    },
    {
      id: 12237,
      sid: 3,
      name: byId.get(12237).name,
      uid: 'c',
      kind: 'queue',
      target: 0,
      enabled: false,
      firedAt: 2000,
      firedValue: 10000,
    },
    { id: 12237, sid: 4, name: byId.get(12237).name, uid: 'd', kind: 'sold', target: 0, enabled: true },
  ]
  const page = (query) =>
    render(Alerts, '/market-alerts' + query, {
      manager: { rules, active: rules.filter((rule) => rule.enabled), supported: false },
    })
  const $ = page('?q=12237&state=paused')
  assert.equal($('.mk-rule').length, 1)
  assert.match($('.mk-rule').text(), /registration queue/)
  assert.equal($('.mk-hit').length, 1)
  assert.match($('.mk-alert-status').text(), /2 active in EU/)
  assert.match($('body').text(), /Clear shown matches/)
  assert.equal(page('?state=matched')('.mk-rule').length, 2)
  assert.equal(page('?state=active&kind=sold')('.mk-rule').length, 1)
  assert.match(page('?state=paused&kind=sold')('.ui-empty').text(), /No matching alerts/)
})

test('lantern shopping lists preserve enhancement links and include exchange material costs', async () => {
  const { FuelBasket } = await import('../src/features/market/Exchanges.tsx')
  const { lanternPlan } = await import('../src/features/market/lantern.ts')
  const { accessories } = await import('../src/features/market/exchangeData.ts')
  const variants = await market.variants('EU', accessories)
  const plan = lanternPlan(variants.data, 1200, byId, false)
  const $ = render(FuelBasket, '/exchanges?type=lantern&target=1200', { plan })
  assert.equal($('.mk-basket .mk-item').length, plan.buy.length)
  for (const [i, { item }] of plan.buy.entries())
    assert.equal($('.mk-basket .mk-item').eq(i).attr('href'), '/market/item/' + item.id + '/' + item.sid)
  assert.match($('.mk-basket .mk-note').text(), new RegExp(silver(plan.exchange.total) + ' silver included'))
  assert.match($('.mk-basket').text(), new RegExp(silver(plan.total) + ' silver'))
})

test('owned ingredient comparison displays the advantage of selling or delivering', async () => {
  const { OwnedComparison } = await import('../src/features/market/Imperial.tsx')
  const listing = byId.get(9213)
  const afterPacking = 130000
  const market = Math.floor((listing.basePrice * 60 * 845) / 1000)
  const $ = render(OwnedComparison, '/imperial-crates', {
    afterPacking,
    stacks: [{ price: listing.basePrice, quantity: 60 }],
  })
  assert.equal($('.mk-stat').eq(1).find('strong').text(), silver(market))
  assert.equal($('.mk-stat').last().find('strong').text(), silver(afterPacking - market))
})

test('a directory item can show delivery and conversion quantities without an implied price, stock or profit', () => {
  const identities = new Map(
    items.map(({ id, name, grade, mainCategory, subCategory }) => [id, { id, name, grade, mainCategory, subCategory }]),
  )
  const reference = { region: 'JP', catalog: undefined, items: [], byId: new Map(), identities }
  const delivery = render(Imperial, '/imperial-crates?q=9214', {}, reference)
  const cells = delivery('tbody tr').first().find('td')
  assert.equal(cells.eq(2).text(), '58,500')
  assert.deepEqual(
    [3, 4, 5, 6].map((i) => cells.eq(i).text()),
    ['—', '—', '—', 'Set cost'],
  )
  assert.equal(delivery('.mk-order-link').length, 0)
  const exchange = render(Exchanges, '/exchanges?type=lantern&q=12042&target=26', {}, reference)
  assert.equal(exchange('tbody tr').length, 3)
  assert.match(exchange('tbody tr').first().text(), /PRI/)
  assert.equal(exchange('tbody tr').first().find('td').eq(4).text(), '24')
  const seals = render(Exchanges, '/exchanges?type=seals&seal=cooking&count=150', {}, reference)
  assert.equal(seals('tbody tr').first().find('td').eq(2).text(), '300')
  assert.equal(seals('tbody tr').first().find('td').last().text(), '—')
})
