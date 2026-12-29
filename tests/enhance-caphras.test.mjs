import test from 'node:test'
import assert from 'node:assert/strict'
import {
  caphrasCosts,
  grades,
  pieces,
  caphrasLevel,
  infused,
  caphrasStats,
  planCaphras,
  extractCaphras,
} from '../src/features/enhance/caphras.ts'

test('all Caphras classes have 20 positive steps and reversible quantity thresholds', () => {
  const totals = {
    greenWeapon: [494, 3990, 9615],
    greenArmor: [360, 1950, 6612],
    blueWeapon: [1123, 10763, 20964],
    blueArmor: [580, 3630, 10104],
    mainWeapon: [1590, 15378, 29403],
    awakening: [1823, 17689, 33768],
    bossArmor: [1483, 9729, 21744],
    dimTree: [1706, 11189, 24460],
  }
  for (const [key, sets] of Object.entries(caphrasCosts)) {
    grades.forEach((grade, idx) => {
      const costs = sets[grade]
      assert.equal(costs.length, 20)
      assert.equal(infused(costs, 20), totals[key][idx])
      for (let i = 1; i <= 20; i++) {
        assert.ok(Number.isInteger(costs[i - 1]) && costs[i - 1] > 0)
        const n = infused(costs, i)
        assert.deepEqual(caphrasLevel(costs, n), { level: i, left: 0, next: costs[i] ?? 0 })
        assert.deepEqual(caphrasLevel(costs, n - 1), { level: i - 1, left: costs[i - 1] - 1, next: 1 })
      }
    })
  }
})
test('Dim Tree, Red Nose and Dandelion have independent C10 requirements', () => {
  assert.equal(infused(caphrasCosts.bossArmor.PEN, 10), 7224)
  assert.equal(infused(caphrasCosts.dimTree.PEN, 10), 8260)
  assert.equal(infused(caphrasCosts.awakening.PEN, 10), 10260)
  assert.equal(infused(caphrasCosts.mainWeapon.PEN, 10), 8895)
})
test('stat gains are totals, displayed DP excludes hidden evasion and DR', () => {
  const red = pieces.find((p) => p.id === 11014)
  assert.deepEqual(caphrasStats(red, 'PEN', 10), {
    DP: 10,
    Evasion: 5,
    'Extra evasion': 6,
    DR: 5,
    'Extra DR': 5,
    HP: 110,
  })
  for (const p of pieces)
    for (const g of grades) {
      const base = caphrasStats(p, g, 0)
      assert.ok(Object.values(base).every((x) => x === 0))
      let prev = base
      for (let i = 1; i <= 20; i++) {
        const after = caphrasStats(p, g, i)
        assert.ok(
          Object.entries(after).every(([k, x]) => x >= prev[k]),
          p.name + ' ' + g + ' C' + i,
        )
        prev = after
      }
    }
})
test('partial progress, dust and owned Black Stones reduce purchases and constrain reachable level', () => {
  const plan = planCaphras(caphrasCosts.bossArmor.PEN, {
    from: 1,
    to: 2,
    progress: 100,
    owned: 100,
    dust: 57,
    blackStones: 6,
  })
  assert.equal(plan.required, 130)
  assert.equal(plan.craft, 11)
  assert.equal(plan.buyBlack, 5)
  assert.equal(plan.buy, 19)
  assert.deepEqual(plan.reachable, { level: 1, left: 206, next: 24 })
  assert.equal(plan.current, 253)
})
test('overstock and invalid or maxed inputs never give negative purchases or extrapolated levels', () => {
  const costs = caphrasCosts.mainWeapon.PEN
  const p = planCaphras(costs, { from: 21, to: 1, progress: 100, owned: 5, dust: -1, blackStones: NaN })
  assert.deepEqual([p.required, p.progress, p.buy, p.buyBlack, p.craft], [0, 0, 0, 0, 0])
  assert.deepEqual(p.reachable, { level: 20, left: 5, next: 0 })
  assert.equal(caphrasLevel(costs, -1).level, 0)
  assert.equal(infused(costs, NaN), 0)
})
test('extraction rounds down once on the entire infused stack, with fee per returned stone', () => {
  assert.deepEqual(extractCaphras(7224), { recovered: 6862, lost: 362, fee: 686200000 })
  assert.deepEqual(extractCaphras(8260), { recovered: 7847, lost: 413, fee: 784700000 })
  assert.deepEqual(extractCaphras(0), { recovered: 0, lost: 0, fee: 0 })
})
