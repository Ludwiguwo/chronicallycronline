import test from 'node:test'
import assert from 'node:assert/strict'
import { gear, getGear, lines, pityKey, stepFor, stageLabel } from '../src/features/enhance/gear.ts'
import {
  simulate,
  chanceAt,
  forecast,
  attemptForChance,
  softcap,
  emptyTotals,
  accumulate,
} from '../src/features/enhance/simulation.ts'
import {
  materials,
  quote,
  includeIngredients,
  cronBudget,
  outfitBudget,
  VENDOR_CRON,
} from '../src/features/enhance/prices.ts'
import { originGain, stackPath } from '../src/features/enhance/stack.ts'

function trial(key = 'sovereign-0', rank = 5, other = {}) {
  const step = stepFor(getGear(key), rank)
  return {
    step,
    stack: step.reference,
    pity: 0,
    protected: true,
    artisan: false,
    failGain: 1,
    materialPrice: 110000000,
    fragmentPrice: 2000000,
    cronPrice: 3000000,
    ...other,
  }
}

test('published example rates are reproduced at their published stack counts', () => {
  const results = {
    sovereign: [59.85, 35.02, 20, 10.01, 7.504, 6.006, 4, 3.01, 1.5035, 0.7502],
    kharazad: [72.372, 51.1, 45.7, 40.46, 34.38, 27.09, 21.12, 15.39, 9.28, 5.332],
    edana: [68.9, 47.2, 31.35, 24.2, 14.87, 6.66, 5.89, 4.99, 2.32, 1.74],
    ekleta: [27.45, 25.905, 24.605, 22.755, 19.565, 16.79, 13.92, 12.1, 9.765, 6.4],
    apeiron: [22.75, 21.84, 20.405, 18.9, 17.325, 16.24, 14.455, 13.02, 11.466, 7.52],
    preonne: [25, 20, 15, 13, 11, 10, 9, 8.5, 8, 7.5],
  }
  for (const [key, expected] of Object.entries(results)) {
    const line = lines.find((l) => l.key === key)
    assert.deepEqual(
      line.steps.map((s) => chanceAt(s, s.reference)),
      expected,
    )
  }
})
test('all supported steps have a known material, a bounded chance, and the correct protection condition', () => {
  assert.equal(gear.length, new Set(gear.map((g) => g.id)).size)
  for (const piece of gear)
    for (const { target } of piece.steps) {
      const step = stepFor(piece, target)
      assert.ok(materials[step.material], piece.name)
      assert.ok(step.count >= 1)
      assert.equal(step.pity === 0, step.base === 100)
      assert.ok(chanceAt(step, 0) > 0 && chanceAt(step, 9999) <= (step.base === 100 ? 100 : 90))
      assert.equal(step.cron > 0 || !!step.manualCron, step.drop)
      assert.ok(Number.isInteger(step.cron))
    }
})
test('the first full increment can pass 70% before the fifth-rate increments begin', () => {
  const step = trial('kharazad-0', 1).step
  assert.equal(softcap(step.base), 33)
  assert.equal(chanceAt(step, 33), 70.09)
  assert.equal(chanceAt(step, 34), 70.416)
  assert.equal(chanceAt(step, 999), 90)
  assert.equal(chanceAt(step, -1), 16.3)
  assert.equal(chanceAt(trial('blackstar-0', 5).step, 200), 4.2)
})
test('a normal success consumes material, Crons and stack, then stops the batch', () => {
  const t = trial()
  const run = simulate(t, 25, () => 0)
  assert.equal(run.events.length, 1)
  assert.deepEqual([run.stack, run.pity], [0, 0])
  assert.equal(run.events[0].cost, 110000000 + 970 * 3000000)
  assert.equal(run.events[0].fragments, 0)
})
test('Agris pity activated by a protected failure consumes material only and keeps the stack', () => {
  const t = trial('sovereign-1', 5, { pity: 29, artisan: true })
  let calls = 0
  const { events, stack, pity } = simulate(t, 10, () => {
    calls++
    return 0.99
  })
  assert.equal(calls, 1)
  assert.equal(events.length, 2)
  assert.equal(events[0].cron, 970)
  assert.equal(events[0].fragments, 4)
  assert.equal(events[0].pityAfter, 30)
  assert.equal(events[1].guaranteed, true)
  assert.equal(events[1].cost, 110000000)
  assert.equal(events[1].cron, 0)
  assert.equal(stack, 151)
  assert.equal(pity, 0)
  const totals = accumulate(emptyTotals, events)
  assert.equal(totals.attempts, 2)
  assert.equal(totals.crons, 970)
  assert.equal(totals.cost, 3138000000)
  assert.equal(totals.guaranteed, 1)
  assert.equal(emptyTotals.attempts, 0)
})
test('an unprotected drop stops the batch and leaves the pity on that tier', () => {
  const t = trial('boss-0', 5, { protected: false, failGain: 6 })
  const result = simulate(t, 100, () => 0.99)
  assert.equal(result.events.length, 1)
  assert.equal(result.events[0].drop, true)
  assert.equal(result.events[0].cron, 0)
  assert.equal(result.pity, 1)
  assert.equal(result.stack, 116)
  assert.equal(forecast(t).rows.length, 1)
  assert.ok(Math.abs(forecast(t).downgrade - 96.4) < 1e-10)
  assert.equal(pityKey(getGear('boss-0'), t.step), pityKey(getGear('boss-1'), t.step))
  assert.notEqual(pityKey(getGear('ekleta-0'), t.step), pityKey(getGear('ekleta-1'), t.step))
})
test('fixed chance ignores stack on success and failure and still consumes multiple gems', () => {
  const t = trial('preonne-0', 10, { stack: 210, pity: 0 })
  const result = simulate(t, 5, () => 0.9)
  assert.equal(result.events.length, 5)
  assert.equal(result.stack, 210)
  assert.equal(simulate(t, 1, () => 0).stack, 210)
  assert.equal(result.events[0].cost, 25 * t.materialPrice + 2810 * t.cronPrice)
  const projection = forecast(t, 5)
  assert.ok(Math.abs(projection.success - (1 - 0.925 ** 5) * 100) < 1e-8)
  assert.equal(projection.remaining + projection.success, 100)
})
test('exact expectation weights the discounted final Anvil attempt and only repairs failures', () => {
  const t = trial('preonne-0', 2, { pity: 7 })
  const f = forecast(t)
  assert.equal(f.expected, 1.8)
  assert.equal(f.expectedCron, 360)
  assert.equal(f.anvil, 80)
  assert.equal(f.expectedCost, 1.8 * 16 * t.materialPrice + 360 * t.cronPrice)
  assert.equal(f.maxCron, 360)
  assert.equal(f.maxCost, 32 * t.materialPrice + 360 * t.cronPrice)
  assert.equal(f.success, 100)
  assert.equal(f.rows.length, 2)
})
test('chance budgets choose the first qualifying roll and include the free protection at pity', () => {
  const t = trial('preonne-0', 2)
  const f = forecast(t)
  assert.equal(attemptForChance(f, 20).attempt, 1)
  assert.equal(attemptForChance(f, 36).attempt, 2)
  assert.equal(attemptForChance(f, 50).attempt, 4)
  assert.equal(attemptForChance(f, 95).attempt, 9)
  assert.equal(attemptForChance(f, 100).cron, 8 * 360)
  const cap = attemptForChance(f, 50)
  assert.equal(cap.cost, accumulate(emptyTotals, simulate(t, cap.attempt, () => 0.99).events).cost)
  assert.equal(attemptForChance(forecast(t, 3), 50), undefined)
  for (const n of [0, 101, -1, NaN]) assert.equal(attemptForChance(f, n), undefined)
  const long = trial('slumbering-0', 5)
  const rounded = forecast({ ...long, step: { ...long.step, base: 80 } })
  assert.ok(rounded.rows[50].cumulative > 99.999999)
  assert.equal(attemptForChance(rounded, 100).attempt, 1001)
})
test('forecast handles a thousand failures and partial prices without overshooting guarantees', () => {
  const t = trial('slumbering-0', 5, { materialPrice: undefined, fragmentPrice: undefined })
  const f = forecast(t)
  const run = simulate(t, 99999, () => 0.999999)
  assert.equal(f.rows.length, 1001)
  assert.equal(run.events.length, 1001)
  assert.equal(f.maxCron, 4000000)
  assert.equal(f.success, 100)
  assert.equal(run.pity, 0)
  assert.equal(f.partial, true)
  assert.equal(simulate(t, 0).events.length, 0)
  assert.equal(forecast({ ...t, pity: 1000, materialPrice: 1 }).partial, false)
})
test('market and recipe pricing respects explicit zeros, incomplete quotes and manual overrides', () => {
  const market = { 4998: 2000000, 721003: 900000 }
  assert.deepEqual(quote('chaotic', {}, market), { value: 13000000, missing: ['pure'], source: 'Crafting' })
  assert.deepEqual(quote('chaotic', { pure: 0 }, market), { value: 13000000, missing: [], source: 'Crafting' })
  assert.equal(quote('chaotic', { chaotic: 500 }, market).value, 500)
  assert.equal(quote('cron', {}, {}).value, 3000000)
  assert.equal(quote('cron', { cron: 0 }, {}).value, 0)
  assert.equal(quote('memory', { memory: -4 }, { 44195: 0 }).value, undefined)
  assert.deepEqual(includeIngredients(['chaotic', 'caphras']), ['chaotic', 'flawless', 'sharp', 'pure', 'caphras'])
  assert.deepEqual(cronBudget(970, 3, 2000, 3000000), {
    total: 2910,
    purchase: 910,
    spent: 2730000000,
    value: 8730000000,
  })
})

test('whole outfit planning matches exhaustive purchases including vendor top-ups and ties', () => {
  for (const n of [0, 1, 25, 50, 99, 100, 101, 125, 195, 199, 200, 201, 3670])
    for (const count of [1, 87, 100, 993])
      for (const price of [20500000, 200000000, count * VENDOR_CRON, 2200000000, 5000000000]) {
        const best = outfitBudget(n, count, price)
        const possibilities = Array.from(
          { length: Math.ceil(n / count) + 1 },
          (_, outfits) => price * outfits + Math.max(0, n - outfits * count) * VENDOR_CRON,
        )
        assert.equal(best.cost, Math.min(...possibilities))
        assert.equal(best.outfits, possibilities.indexOf(best.cost))
        assert.equal(best.stones + best.outfits * count, n + best.surplus)
        assert.equal(best.wholeCost, possibilities.at(-1))
        assert.equal(best.saving, n * VENDOR_CRON - best.cost)
      }
  const mixed = outfitBudget(3670, 993, 2200000000)
  assert.equal(mixed.outfits, 3)
  assert.equal(mixed.stones, 691)
  assert.equal(mixed.cost, 8673000000)
  for (const wrong of [
    [10, 0, 5],
    [2, 1, 0],
    [1, 1, -3],
    [1.5, 1, 10],
    [-1, 3, 10],
    [NaN, 1, 1],
  ])
    assert.equal(outfitBudget(...wrong), undefined)
  const expensive = outfitBudget(99999000, 1, 99999999999)
  assert.equal(expensive.wholeCost, undefined)
  assert.equal(expensive.cost, 99999000 * VENDOR_CRON)
})

test('Dark Hunger gains respect each boundary and the upper cap', () => {
  for (const [id, pairs] of Object.entries({
    dim: [
      [99, 0],
      [100, 6],
      [104, 6],
      [105, 5],
      [209, 2],
      [210, 1],
      [299, 1],
      [300, 0],
    ],
    faint: [
      [100, 13],
      [267, 3],
      [268, 2],
      [298, 2],
      [299, 1],
    ],
    origin: [
      [100, 26],
      [101, 26],
      [102, 25],
      [176, 12],
      [297, 3],
      [298, 2],
      [299, 1],
    ],
  }))
    for (const [stack, gain] of pairs) assert.equal(originGain(id, stack), gain)
})
test('stack path compares direct purchases with mixed origin routes and never invents a price', () => {
  const costs = { black: 5, despair: 1, primordial: 100, origin: 10, faint: 1, dim: 0 }
  const path = stackPath(0, 121, costs, true)
  assert.equal(path.cost, 50)
  assert.equal(path.stack, 121)
  assert.equal(stackPath(0, 120, costs, true).cost, 2500)
  assert.equal(path.moves[0].item, 'despair')
  assert.equal(stackPath(0, 40, costs).cost, 4)
  assert.equal(stackPath(0, 40, costs, true).cost, 1150)
  assert.equal(stackPath(0, 20, {}), undefined)
  assert.equal(stackPath(55, 100, costs), undefined)
  assert.equal(stackPath(290, 270, costs), undefined)
  assert.equal(stackPath(299, 300, { faint: 4 }).cost, 4)
  assert.equal(stackPath(110, 110, {}).moves.length, 0)
})

import { origins, devour } from '../src/features/enhance/stack.ts'

test('Refined and Resplendent gains stop precisely at their own boundaries', () => {
  assert.equal(originGain('refined', 100), 52)
  assert.equal(originGain('refined', 290), 10)
  assert.equal(originGain('refined', 291), 9)
  assert.equal(originGain('refined', 299), 1)
  assert.equal(originGain('refined', 300), 0)
  assert.equal(originGain('resplendent', 299), 0)
  assert.equal(originGain('resplendent', 300), 1)
  assert.equal(originGain('resplendent', 349), 1)
  assert.equal(originGain('resplendent', 350), 0)
  assert.equal(devour('resplendent', 310, 500).unused, 460)
  assert.equal(devour('origin', 299, 3).moves.length, 1)
  assert.equal(stackPath(299, 350, { refined: 10, resplendent: 1 }, true, { resplendent: 2 }).cost, 58)
})

test('inventory-aware optimizer agrees with exhaustive paths, even when some quotes are missing', () => {
  function exhaustive(n, goal, prices, free, exact) {
    if (n >= goal) return exact && n !== goal ? Infinity : 0
    let best = Infinity
    for (const { id } of origins) {
      const gain = originGain(id, n)
      if (!gain) continue
      const left = free[id] ?? 0
      const price = left ? 0 : (prices[id] ?? Infinity)
      best = Math.min(best, price + exhaustive(n + gain, goal, prices, { ...free, [id]: Math.max(0, left - 1) }, exact))
    }
    return best
  }
  for (const prices of [
    { origin: 7, dim: 2, faint: 4, refined: 12, resplendent: 1 },
    { dim: 3, refined: 10, resplendent: 7 },
  ]) {
    for (const [start, goal] of [
      [100, 121],
      [116, 136],
      [290, 301],
      [295, 300],
    ]) {
      for (const owned of [{}, { origin: 1, faint: 2 }, { refined: 100, dim: 2, faint: 3, origin: 1 }, { dim: 50 }])
        for (const exact of [false, true]) {
          const best = exhaustive(start, goal, prices, owned, exact)
          assert.equal(stackPath(start, goal, prices, exact, owned)?.cost ?? Infinity, best)
        }
    }
  }
})

test('Tuvala covers base to DEC and the post-graduation table matches both published examples', () => {
  for (const key of ['tuvala-weapon-0', 'tuvala-armor-0']) {
    const piece = getGear(key)
    assert.equal(piece.steps.length, 25)
    assert.equal(stageLabel(piece, piece.steps[0]), 'Base → +1')
    assert.equal(stageLabel(piece, stepFor(piece, 0)), '+14 → +15')
    assert.equal(stageLabel(piece, stepFor(piece, 1)), '+15 → PRI')
    assert.deepEqual(
      piece.steps.slice(7, 15).map((s) => s.base),
      [70, 68, 67, 66, 65, 64, 60, 55],
    )
    assert.deepEqual(
      piece.steps.slice(-4).map((s) => [s.count, chanceAt(s, s.reference), s.cron, s.pity, s.drop]),
      [
        [15, 16.5, 0, 10, false],
        [25, 13, 220, 11, true],
        [35, 11.25, 260, 12, true],
        [50, 10.2, 355, 13, true],
      ],
    )
    const safe = trial(key, 7, { protected: false, copyPrice: 100000 })
    assert.equal(simulate(safe, 11, () => 0.99).events.length, 11)
    assert.equal(forecast(safe).downgrade, 0)
    const drop = trial(key, 8, { protected: false, copyPrice: 100000 })
    assert.equal(simulate(drop, 11, () => 0.99).events.length, 1)
  }
})
test('Tuvala PRI through TRI consume durability on guaranteed success but never fire the Anvil', () => {
  for (const rank of [1, 2, 3]) {
    const t = trial('tuvala-weapon-0', rank, { stack: 132, copyPrice: 100000, materialPrice: 1200000 })
    const run = simulate(t, 10, () => assert.fail('Safe upgrades skip the random draw'))
    const roll = run.events[0],
      stats = forecast(t)
    assert.deepEqual([run.stack, run.pity, run.events.length], [132, 0, 1])
    assert.deepEqual(
      [roll.success, roll.guaranteed, roll.durability, roll.copies, roll.fragments],
      [true, false, 20, 2, 0],
    )
    assert.deepEqual([stats.expectedCost, stats.maxCost, stats.expectedCopies, stats.anvil], [1400000, 1400000, 2, 0])
    assert.equal(roll.cost, stats.expectedCost)
    assert.equal(roll.partial, false)
    assert.equal(accumulate(emptyTotals, run.events).copies, 2)
  }
  assert.equal(simulate(trial('tuvala-armor-0', -14), 1).events[0].durability, 0)
})
test('Tuvala post-graduation material identity and manual Cron count respect failure and pity', () => {
  assert.equal(trial('tuvala-weapon-0', 6).step.material, 'ascentWeapon')
  assert.equal(trial('tuvala-armor-0', 6).step.material, 'ascentArmor')
  const t = trial('tuvala-armor-0', 5, { copyPrice: 100000 })
  assert.equal(t.step.manualCron, true)
  assert.equal(simulate(t, 4, () => 0.99).events[0].drop, true)
  const custom = { ...t, step: { ...t.step, cron: 123 } }
  const run = simulate(custom, 5, () => 0.99)
  assert.deepEqual(
    run.events.map((e) => e.cron),
    [123, 123, 123, 123, 0],
  )
  assert.equal(run.events[4].guaranteed, true)
  assert.equal(run.events[4].copies, 0)
  assert.equal(forecast(custom).maxCost, accumulate(emptyTotals, run.events).cost)
})

test('the most expensive failure path matches the forecast for every item and supported stage', () => {
  for (const piece of gear)
    for (const { target } of piece.steps) {
      for (const protect of [true, false]) {
        const t = trial(piece.id, target, { protected: protect, copyPrice: 100000 })
        if (t.step.manualCron) t.step = { ...t.step, cron: 123 }
        const predicted = forecast(t)
        const actual = simulate(t, 1001, () => 0.999999999)
        const label = piece.name + ' ' + stageLabel(piece, t.step)
        assert.equal(actual.events.length, predicted.rows.length, label)
        const totals = accumulate(emptyTotals, actual.events)
        assert.equal(totals.cost, predicted.maxCost, label)
        assert.equal(totals.crons, predicted.maxCron, label)
        assert.equal(totals.partial, false, label)
        assert.ok(predicted.expectedCost <= predicted.maxCost + 1, label)
        const terminal = actual.events.at(-1)
        assert.ok(terminal.success || terminal.drop, label)
        for (const [i, event] of actual.events.entries()) {
          assert.equal(event.chance, predicted.rows[i].chance, label)
          assert.equal(event.stack, predicted.rows[i].stack, label)
        }
      }
    }
})

import { stackPolicy } from '../src/features/enhance/stack.ts'

test('lowest-spend and fewest-action strategies make different choices with the same prices', () => {
  const quotes = { dim: 1, faint: 4, origin: 10 }
  const cheapest = stackPath(100, 110, quotes)
  const shortest = stackPath(100, 110, quotes, false, {}, 'actions')
  assert.deepEqual([cheapest.stack, cheapest.cost, cheapest.moves.length], [111, 2, 2])
  assert.deepEqual([shortest.stack, shortest.cost, shortest.moves.length], [113, 4, 1])
  assert.equal(stackPath(100, 110, quotes, true, {}, 'actions'), undefined)
  assert.equal(stackPath(100, 110, quotes, false, { faint: 1 }, 'actions').cost, 0)
})

test('per-material access and the owned-only strategy do not consume excluded or unquoted stock', () => {
  const quotes = { dim: 1, faint: 4, origin: 10, refined: 0 }
  const stock = { origin: 10, faint: 1, dim: 2 }
  const policy = { origin: 'skip', faint: 'owned', refined: 'skip' }
  const options = stackPolicy(quotes, stock, policy)
  assert.deepEqual(options, { prices: { dim: 1 }, owned: { dim: 2, faint: 1 } })
  const path = stackPath(100, 144, options.prices, false, options.owned, 'actions')
  assert.equal(path.moves.filter((m) => m.item === 'faint').length, 1)
  assert.ok(path.moves.every((m) => m.item === 'faint' || m.item === 'dim'))
  assert.ok(path.cost > 0)
  const free = stackPolicy(quotes, stock, policy, true)
  assert.equal(stackPath(100, 144, free.prices, false, free.owned), undefined)
  assert.equal(stackPath(100, 110, free.prices, false, free.owned).cost, 0)
  assert.deepEqual(stackPolicy({ dim: NaN, faint: -1 }, { dim: Infinity, faint: -1 }), { prices: {}, owned: {} })
  assert.equal(quotes.refined, 0)
  assert.equal(stock.origin, 10)
})

test('Ekleta and Apeiron apply the observed tier-specific reduced stack gains',()=>{
  for(const [key,expected] of [
    ['ekleta',[373,309,291,261,210,264,335,445,636,990]],
    ['apeiron',[760,586,510,419,308,348,399,467,540,842]],
  ]){
    const {steps}=lines.find(l=>l.key===key)
    assert.deepEqual(steps.map(s=>softcap(s.base,s.softcapRate)),expected)
  }
  const ekleta=lines.find(l=>l.key==='ekleta')
  assert.deepEqual(ekleta.steps.map(s=>Number(chanceAt(s,350).toFixed(2))),[65.88,51.37,41.60,32.06,22.57,21.26,20.18,15.84,11.16,7.2])
})
