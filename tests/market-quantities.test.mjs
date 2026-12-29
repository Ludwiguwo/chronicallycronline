import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import directory from '../src/data/market-directory.json' with { type: 'json' }
const { quantityPlans, quantityPlan, priceKey, blessingPlan } = await import('../src/features/market/quantityPlan.ts')
const { exchangeAmounts, exchange } = await import('../src/features/market/math.ts')

test('each quantity recipe has a directory name and a whole batch for every input', () => {
  const ids = new Set(directory.rows.map((row) => row[0]))
  assert.deepEqual(
    Object.values(quantityPlans).map((rows) => rows.length),
    [192, 88, 78, 33, 12],
  )
  for (const rows of Object.values(quantityPlans)) {
    const keys = new Set()
    for (const plan of rows) {
      keys.add([plan.product, plan.method, priceKey(plan.materials[0])].join(':'))
      if (typeof plan.product === 'number') assert.ok(ids.has(plan.product))
      for (const material of plan.materials) {
        assert.ok(material.id ? ids.has(material.id) : material.label)
        assert.ok(Number.isInteger(material.count) && material.count > 0)
      }
      for (const n of [1, 42, 10000]) {
        const result = quantityPlan(plan, n)
        assert.equal(result.total, null)
        assert.ok(result.produced >= n && result.surplus < plan.amount)
        assert.ok(result.materials.every((m) => m.subtotal === null))
      }
    }
    assert.equal(keys.size, rows.length)
  }
})
test('unpriced costs, explicit free ingredients and enhancement grades are distinct', () => {
  const pri = quantityPlans.lantern.find((p) => p.materials[0].id === 12042 && p.materials[0].sid === 1)
  const duo = quantityPlans.lantern.find((p) => p.materials[0].id === 12042 && p.materials[0].sid === 2)
  const costs = { '12042:1': 12000, 'Magical Lightstone Crystals': 0 }
  const first = quantityPlan(pri, 26, costs)
  assert.deepEqual(
    first.materials.map((m) => [m.count, m.subtotal]),
    [
      [2, 24000],
      [20, 0],
    ],
  )
  assert.equal(first.surplus, 24)
  assert.equal(first.total, 24000)
  assert.equal(quantityPlan(duo, 26, costs).total, null)
  assert.equal(quantityPlan(pri, 26, { '12042:1': 12000 }).total, null)
  for (const price of [0.5, -1, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.equal(quantityPlan(pri, 26, { ...costs, '12042:1': price }).total, null)
  }
})
test('purification fees, Heating and both scroll sizes multiply across full batches', () => {
  const npc = quantityPlans.purified[0]
  assert.equal(quantityPlan(npc, 3, { '766104:0': 2000000 }).total, 66000000)
  assert.equal(quantityPlan(npc, 3).fee, 60000000)
  assert.equal(quantityPlan(npc, 3).total, null)
  assert.deepEqual(
    quantityPlan(quantityPlans.crafts[0], 3).materials.map((m) => m.count),
    [3, 90, 150, 300],
  )
  assert.deepEqual(
    quantityPlan(blessingPlan(0, 10, false), 21).materials.map((m) => m.count),
    [30, 1050, 3, 300],
  )
  assert.deepEqual(
    quantityPlan(blessingPlan(1, 100, true), 200).materials.map((m) => m.count),
    [200, 7200, 2, 200, 2],
  )
  assert.equal(quantityPlan(npc, 0), null)
  assert.equal(quantityPlan(npc, 10001), null)
})
test('custom quantities require safe whole units and separate optional silver amounts', () => {
  assert.deepEqual(exchangeAmounts(11, 3, 5), { required: 9, batches: 3, produced: 15, surplus: 4 })
  assert.equal(exchangeAmounts(3, Number.MAX_SAFE_INTEGER, 1), null)
  assert.equal(exchange(11, 3, 5, undefined), null)
  assert.equal(exchange(11, 3, 5, 0, 50).total, 150)
  assert.equal(exchange(2, 2, 1, 1.5), null)
})
