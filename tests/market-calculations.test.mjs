import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sale,
  saleRate,
  standardTax,
  allowance,
  delivery,
  deliveryComparison,
  exchange,
  numberFrom,
} from '../src/features/market/math.ts'
import { recipes, boxValues, packaging, substitution } from '../src/features/market/recipes.ts'
import { accessories, crystals, furniture, lantern, seals } from '../src/features/market/exchangeData.ts'
import { deliveryPlan, orderPlan } from '../src/features/market/plan.ts'
import { checkAlert, readCondition, shouldNotify, sameRule } from '../src/features/market/conditions.ts'
import { enhance, variantName, changePct, matches, pearlClass, orderSummary } from '../src/features/market/model.ts'
import { readSnapshot } from '../server/market/service.mjs'

test('market payouts use collection bonuses after tax and round down once', () => {
  const plain = { ...standardTax, valuePack: false }
  assert.equal(sale(1_000_000, 1, 0, plain).net, 650000)
  assert.equal(sale(1_000_000, 1, 0, standardTax).net, 845000)
  assert.equal(sale(1_000_000, 1, 0, { ...standardTax, fame: 1.5, bonus: 5 }).net, 887250)
  assert.equal(sale(101, 3, 44, standardTax).net, 256)
  assert.equal(sale(1_000_000, 1, 0, { ...standardTax, customRate: 100 }).net, 1000000)
  assert.equal(saleRate({ ...standardTax, bonus: 100 }), 1)
  assert.equal(sale(1e12, 9000, 0, standardTax).net, 7_605_000_000_000_000)
  assert.equal(sale(1e12, 10000, 0, standardTax), null)
  assert.equal(sale(-1, 1, 0, standardTax), null)
  assert.equal(sale(10, 0, 2, standardTax), null)
  assert.equal(sale(100, 1, 0, standardTax).roi, null)
  assert.equal(sale(0, 1, 0, standardTax).margin, null)
})

test('break-even, returns and margin have the intended denominators', () => {
  const r = sale(1000000, 2, 800000, standardTax)
  assert.equal(r.profit, 90000)
  assert.equal(r.margin, (90000 / 1690000) * 100)
  assert.equal(r.roi, (90000 / 1600000) * 100)
  assert.ok(sale(r.breakEven, 2, 800000, standardTax).profit >= 0)
  assert.ok(sale(r.breakEven - 1, 2, 800000, standardTax).profit < 0)
  assert.equal(numberFrom('1,320,000'), 1320000)
  assert.equal(numberFrom('-17'), 0)
  assert.equal(numberFrom('abc'), 0)
})

test('imperial daily allowances and mastery apply per discipline', () => {
  assert.equal(allowance(401, 0), 200)
  assert.equal(allowance(401, 37), 163)
  assert.equal(allowance(401, 210), 0)
  assert.equal(delivery(800000, 145, 1, 24, 10000, 0).perBox, 1264000)
  assert.equal(delivery(800000, 145, 1, 0, 10000, 0).breakEven, null)
  assert.deepEqual(delivery(300000, 0, 150, 18, 9000, 100), {
    perBox: 300000,
    required: 2700,
    cost: 24315000,
    revenue: 45000000,
    profit: 20685000,
    breakEven: 16661,
  })
  assert.deepEqual(packaging(215, '100', 1000, 4490), { cords: 21, powder: 2, cost: 29980 })
  assert.deepEqual(packaging(100, '10', 1000, 4490), { cords: 10, powder: 0, cost: 10000 })
  assert.deepEqual(packaging(100, 'single', 1000, 4490), { cords: 0, powder: 0, cost: 0 })
})

test('imperial IDs and NPC conversions resolve to actual EU listings', async () => {
  const catalog = await readSnapshot('EU')
  const ids = new Map(catalog.data.map((v) => [v.id, v]))
  const lookup = (id, trade = 'cooking') => recipes[trade].find((v) => v.id === id)
  assert.equal(lookup(9202).units, 18)
  assert.equal(lookup(9213).units, 60)
  assert.equal(lookup(9283).units, 20)
  assert.deepEqual(substitution(lookup(9213), 60), { id: 9283, units: 20 })
  assert.deepEqual(substitution(lookup(9283), 20), { id: 9213, units: 60 })
  assert.equal(substitution(lookup(9213), 17), null)
  assert.equal(substitution(lookup(9632), 27), null)
  assert.deepEqual(lookup(9601), { id: 9601, grade: 5, quality: false, units: 24 })
  assert.equal(lookup(9602).units, 8)
  assert.equal(lookup(1157, 'alchemy').units, 6)
  assert.equal(lookup(1160, 'alchemy').units, 2)
  assert.equal(lookup(761, 'alchemy').units, 9)
  assert.equal(recipes.alchemy.length, 91)
  assert.ok(recipes.cooking.length >= 200)
  for (const rows of Object.values(recipes)) {
    assert.equal(new Set(rows.map((v) => v.id)).size, rows.length)
    for (const row of rows) {
      assert.equal(ids.get(row.id).mainCategory, 35)
      assert.ok(boxValues[row.grade] > 0)
      assert.ok(Number.isInteger(row.units) && row.units >= 0)
    }
  }
  assert.ok(recipes.alchemy.every((v) => v.units > 0))
  assert.equal(lookup(9204).units, 0, 'unverified quantities require user input')
  for (const rows of [crystals, furniture, lantern, ...Object.values(seals)]) {
    assert.equal(new Set(rows.map((v) => v.id + ':' + v.sid)).size, rows.length)
    assert.ok(rows.every((v) => ids.has(v.id) && v.input > 0 && v.yield > 0))
  }
  assert.equal(crystals.length, 88)
  assert.equal(furniture.length, 192)
  assert.equal(new Set(accessories).size, 26)
  assert.equal(lantern.length, 78)
  assert.equal(lantern.find((v) => v.id === 12237 && v.sid === 3).yield, 1275)
})

test('mixed imperial orders optimize each recipe under its own stock and packaging limits', () => {
  const lots = [
    { id: 1, cost: 5, units: 4, available: 10, unitProfit: 100 },
    { id: 2, cost: 3, units: 5, available: 4, unitProfit: 96 },
    { id: 3, cost: 2, units: 5, available: 0, unitProfit: 99999 },
  ]
  const single = (n) => packaging(n, 'single', 1000, 0)
  const bulk = (n) => packaging(n, '10', 1000, 0)
  const basic = deliveryPlan(lots, 12, single)
  assert.equal(basic.profit, 1192)
  assert.equal(basic.cost, 230)
  assert.equal(basic.revenue, 1422)
  assert.deepEqual(
    basic.buy.map((v) => v.boxes),
    [10, 2],
  )
  const mixed = deliveryPlan(lots, 12, bulk)
  assert.equal(mixed.cords, 0)
  assert.deepEqual(
    mixed.buy.map((v) => v.boxes),
    [9, 3],
  )
  assert.equal(mixed.profit, 1188)
  assert.equal(deliveryPlan(lots, 14, bulk).profit, 384)
  assert.equal(deliveryPlan(lots, 15, bulk), null)
  assert.equal(deliveryPlan(lots, 0, single), null)
  assert.equal(deliveryPlan(lots, 501, single), null)
})

test('bulk imperial optimizer agrees with all feasible pairs, including loss-making orders', () => {
  const pack = (n) => packaging(n, '100', 130, 3700)
  const choices = [
    { id: 1, cost: 100, units: 3, available: 103, unitProfit: 5 },
    { id: 2, cost: 99, units: 5, available: 16, unitProfit: -20 },
  ]
  for (let n = 1; n < 122; n++) {
    let best = -Infinity
    for (let i = 0; i <= Math.min(103, n); i++) {
      if (n - i > 16) continue
      best = Math.max(best, i * 5 - (n - i) * 20 - pack(i).cost - pack(n - i).cost)
    }
    const result = deliveryPlan(choices, n, pack)
    assert.equal(result?.profit ?? -Infinity, best, n + ' boxes')
    if (result)
      assert.equal(
        result.buy.reduce((t, v) => t + v.boxes, 0),
        n,
      )
  }
})

test('exchange costs round to whole batches and include per-batch extras', () => {
  assert.deepEqual(exchange(26, 3, 25, 100, 10), {
    batches: 2,
    required: 6,
    produced: 50,
    surplus: 24,
    unitCost: 12.4,
    total: 620,
  })
  assert.equal(exchange(0, 1, 1, 1), null)
  assert.equal(exchange(1, 1, 0, 1), null)
  assert.equal(exchange(99999999, 1, 1, 99999999999), null)
})

test('stock-bounded optimizer beats a single exchange and never reuses a lot', () => {
  const offers = [
    { id: 1, yield: 3, price: 5, stock: 1 },
    { id: 2, yield: 5, price: 9, stock: 2 },
    { id: 3, yield: 1, price: 7, stock: 0 },
  ]
  const r = orderPlan(offers, 8)
  assert.equal(r.total, 14)
  assert.equal(r.produced, 8)
  assert.deepEqual(
    new Map(r.buy.map((v) => [v.id, v.count])),
    new Map([
      [1, 1],
      [2, 1],
    ]),
  )
  assert.equal(orderPlan(offers, 14), null)
  assert.equal(orderPlan(offers, 10001), null)
  assert.equal(orderPlan(offers, 9).total, 18)
})

test('optimizer agrees with an exhaustive search over small stock combinations', () => {
  for (let n = 1; n < 80; n++) {
    const offers = [1, 2, 3].map((id) => ({
      id,
      yield: ((id * n) % 5) + 1,
      price: ((id * n) % 13) + 2,
      stock: (id + n) % 5,
    }))
    const target = (n % 15) + 1
    let best = Infinity
    for (let i = 0; i <= offers[0].stock; i++)
      for (let j = 0; j <= offers[1].stock; j++)
        for (let k = 0; k <= offers[2].stock; k++) {
          const count = [i, j, k]
          if (offers.reduce((s, v, t) => s + count[t] * v.yield, 0) >= target)
            best = Math.min(
              best,
              offers.reduce((s, v, t) => s + count[t] * v.price, 0),
            )
        }
    const result = orderPlan(offers, target)
    assert.equal(result?.total ?? Infinity, best)
    if (result) {
      assert.ok(result.produced >= target)
      assert.equal(
        result.buy.reduce((s, v) => s + v.count * offers[v.id - 1].price, 0),
        best,
      )
      assert.ok(result.buy.every((v) => v.count <= offers[v.id - 1].stock))
    }
  }
})

test('alerts fire once per crossing, re-arm and ignore stale or out-of-order results', () => {
  const rule = { enabled: true, kind: 'priceBelow', target: 100 }
  let state = checkAlert(rule, 120, 1, false)
  assert.equal(state.firedAt, undefined)
  state = checkAlert(state, 100, 2, false)
  assert.equal(state.firedAt, 2)
  state = checkAlert(state, 90, 3, false)
  assert.equal(state.firedAt, 2)
  assert.strictEqual(checkAlert(state, 150, 4, true), state)
  assert.strictEqual(checkAlert(state, 150, 2, false), state)
  assert.strictEqual(checkAlert(state, undefined, 5, false), state)
  state = checkAlert(state, 130, 6, false)
  state = checkAlert(state, 95, 7, false)
  assert.equal(state.firedAt, 7)
  assert.equal(state.firedValue, 95)
  assert.equal(checkAlert({ ...rule, enabled: false }, 10, 12, false).firedAt, undefined)
})
test('restock, sale, stock, price and upcoming listing rules use the right quantities', () => {
  const q = { basePrice: 110, currentStock: 3, totalTrades: 12345 }
  assert.equal(readCondition('sold', q), 12345)
  assert.equal(readCondition('stockBelow', q), 3)
  assert.equal(readCondition('priceChange', q), 110)
  assert.equal(readCondition('queue', undefined, 1000), 1000)
  for (const [kind, last, current, trigger] of [
    ['restock', undefined, 3, false],
    ['restock', 0, 1, true],
    ['soldOut', 1, 0, true],
    ['soldOut', 0, 0, false],
    ['stockBelow', 12, 10, true],
    ['stockAbove', 10, 11, false],
    ['stockAbove', 9, 10, true],
    ['priceAbove', undefined, 10, true],
    ['priceChange', 121, 121, false],
    ['stockChange', 1, 9, true],
    ['sold', 11, 10, false],
    ['sold', 11, 12, true],
    ['queue', 0, 122, true],
    ['queue', 122, 122, false],
  ])
    assert.equal(shouldNotify({ kind, target: 10, last }, current), trigger, kind)
})

test('catalog handles grouped enhancements, exact IDs, punctuation and multi-word names', () => {
  assert.equal(enhance(20, 1), 'PEN')
  assert.equal(enhance(5, 20), 'PEN')
  assert.equal(variantName({ sid: 0, minEnhance: 0, maxEnhance: 7 }, 1), '+0 – +7')
  assert.equal(matches({ name: "Garmoth's Heart", id: 44362 }, 'HEART garmoths'), true)
  assert.equal(matches({ name: 'Memory Fragment', id: 44195 }, '#44195'), true)
  assert.equal(pearlClass({ name: '[Ranger] Outfit Set', subCategory: 2 }), 'Ranger')
  assert.equal(changePct(100, 0), null)
})

test('a duplicate alert is determined by the item, enhancement, condition and applicable target only', () => {
  const rule = { id: 16001, sid: 0, enabled: true, kind: 'stockAbove', target: 5 }
  assert.equal(sameRule(rule, { ...rule, uid: 'another', enabled: false, checkedAt: 50 }), true)
  for (const patch of [{ id: 16002 }, { sid: 1 }, { kind: 'priceBelow' }, { target: 3 }])
    assert.equal(sameRule(rule, { ...rule, ...patch }), false)
  assert.equal(sameRule({ ...rule, kind: 'queue' }, { ...rule, kind: 'queue', target: 0 }), true)
})
test('order book totals and best prices respect one-sided and unordered levels', () => {
  const ask = { price: 400, sellers: 5, buyers: 0 }
  const bid = { price: 100, sellers: 0, buyers: 90 }
  assert.deepEqual(orderSummary([]), {
    buyers: 0,
    sellers: 0,
    bid: null,
    ask: null,
    spread: null,
    largest: 0,
  })
  assert.equal(orderSummary([ask]).bid, null)
  assert.equal(orderSummary([bid]).ask, null)
  assert.deepEqual(
    orderSummary([ask, bid, { price: 200, buyers: 1, sellers: 0 }, { price: 250, buyers: 0, sellers: 100 }]),
    {
      buyers: 91,
      sellers: 105,
      bid: 200,
      ask: 250,
      spread: 50,
      largest: 100,
    },
  )
})

test('the Imperial optimizer keeps feasible mixes when the best unconstrained order lacks powder', () => {
  const first = { id: 1, cost: 10, units: 1, available: 300, unitProfit: 2000 }
  const second = { ...first, id: 2, available: 150, unitProfit: 1 }
  const lots = [first, second]
  const pack = (n) => packaging(n, '100', 0, 50)
  assert.equal(deliveryPlan(lots, 150, pack).powder, 1)
  assert.deepEqual(
    deliveryPlan(lots, 150, pack, 0).buy.map((row) => row.boxes),
    [99, 51],
  )
  assert.equal(deliveryPlan(lots, 199, pack, 0), null)
  assert.deepEqual(
    deliveryPlan(lots, 200, pack, 1).buy.map((row) => row.boxes),
    [199, 1],
  )
  assert.deepEqual(
    deliveryPlan(lots, 200, pack, 2).buy.map((row) => row.boxes),
    [200],
  )
  assert.equal(deliveryPlan(lots, 100, (n) => packaging(n, '100', 0, 0), 0).powder, 0)
  for (const powderStock of [0, 1, 2])
    for (const amount of [100, 120, 199, 204, 290, 300, 380]) {
      let best = -Infinity
      for (let i = 0; i <= Math.min(amount, first.available); i++) {
        const other = amount - i
        if (other > second.available || pack(i).powder + pack(other).powder > powderStock) continue
        best = Math.max(best, i * first.unitProfit + other * second.unitProfit - pack(i).cost - pack(other).cost)
      }
      const plan = deliveryPlan(lots, amount, pack, powderStock)
      assert.equal(plan?.profit ?? -Infinity, best, 'powder ' + powderStock + ' boxes ' + amount)
      if (plan) assert.ok(plan.powder <= powderStock)
    }
})

test('owned ingredients compare NPC payout after packing to separate market settlements', () => {
  const stacks = [
    { price: 101, quantity: 1 },
    { price: 103, quantity: 2 },
  ]
  assert.deepEqual(deliveryComparison(300, stacks, standardTax), {
    afterPacking: 300,
    market: 259,
    advantage: 41,
  })
  assert.equal(deliveryComparison(300, stacks, { ...standardTax, customRate: 100 }).advantage, -7)
  const fractional = [
    { price: 10, quantity: 1 },
    { price: 11, quantity: 1 },
  ]
  assert.equal(deliveryComparison(100, fractional, { ...standardTax, customRate: 50 }).market, 10)
  assert.equal(
    deliveryComparison(
      100,
      [
        { price: 1, quantity: 1 },
        { price: 1, quantity: 1 },
      ],
      standardTax,
    ).market,
    0,
  )
  assert.equal(deliveryComparison(100, [], standardTax), null)
  assert.equal(deliveryComparison(0, [{ price: 1e12, quantity: 10000 }], standardTax), null)
})

test('localized market searches combine the selected language, canonical name and exact item ID', () => {
  const listing = { id: 16001, name: 'Black Stone', localName: 'Kara Taş' }
  for (const term of ['tas', 'Kara taş #16001', '#16001', 'black taş', 'Stone']) assert.ok(matches(listing, term), term)
  for (const term of ['kara #16002', '1600', 'Wood']) assert.equal(matches(listing, term), false)
  for (const localName of ['Черный камень', '블랙스톤', 'ブラックストーン', 'หินดำ', '黑石']) {
    assert.ok(matches({ ...listing, localName }, localName))
  }
})
