import test from 'node:test'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { choices, choiceOf, ruleKey, ekletaPreset } from '../src/features/enhance/lab/catalog.ts'
import {
  makeContext,
  blackstarQuote,
  forecast,
  rangePrice,
  defaults,
  chancePercent,
  overPercent,
} from '../src/features/enhance/lab/cost.ts'
import { sample } from '../src/features/enhance/lab/examples.ts'
import { defaultRequest, stackRoute } from '../src/features/enhance/lab/stackCost.ts'
import { weeklyPlan } from '../src/features/enhance/lab/weekly.ts'
import { types, stoneForecast, materialComparison, essenceQuote } from '../src/features/enhance/lab/alchemy.ts'
const ctx = makeContext(sample),
  black = blackstarQuote(sample)
const round = Math.round

test('every configured ladder has a distinct identity and reproduces the EU family totals', () => {
  const totals = new Map()
  assert.equal(choices.length, 81)
  assert.equal(new Set(choices.map((c) => c.id)).size, 81)
  assert.equal(choices.flatMap((c) => c.steps).length, 561)
  for (const c of choices) {
    assert.equal(choiceOf(c.id), c)
    const rows = forecast(c, ctx)
    for (const r of rows) {
      assert.ok(r.chance > 0 && r.chance <= 1)
      assert.ok(r.mean >= 1 && r.mean <= r.rule.pity + 1)
      assert.deepEqual(r.total.missing, [])
      assert.ok(r.total.total >= r.level.total)
    }
    totals.set(c.family, (totals.get(c.family) ?? 0) + round(rows.at(-1).total.total))
  }
  assert.deepEqual(
    [...totals.values()],
    [
      3809748749596, 2464012235296, 6180013171728, 406951190134, 6079382736698, 1139570336081, 183466438056,
      28804280110, 448066201459, 256543354108, 61063762731, 30952859062, 328984598317, 1030994734691, 853466815616,
      26136028901, 134279858383, 463451964356, 100159066358, 259078313731, 366307970245,
    ],
  )
})

// Compare the entire set of displayed EU rows, including the bonus split,
// method, protection, chance, attempts, pity, both costs and weekly units.
test('the 561 displayed rows match the December EU observations at display precision', () => {
  const matrix = choices.flatMap((c) =>
    forecast(c, ctx).map((r) => {
      const fixed = c.steps.every((s) => s.fixed),
        cron = c.steps.some((s) => s.crons)
      const s = r.rule
      return [
        s.target,
        r.method,
        fixed ? null : r.fs,
        fixed ? null : !!r.cry,
        cron ? s.crons : null,
        +chancePercent(s, r.fs).toFixed(4),
        +r.mean.toFixed(2),
        s.pity,
        r.pityPricing,
        round(r.level.total),
        round(r.total.total),
        +overPercent(r.over),
        +(r.pities * 100).toFixed(2),
        s.time || null,
        s.time ? +r.level.time.toFixed(1) : null,
        s.time ? +r.total.time.toFixed(1) : null,
      ]
    }),
  )
  assert.equal(
    createHash('sha256').update(JSON.stringify(matrix)).digest('hex'),
    'da2baebea5ecb24f9b78c5fe0dd3021cd0edb66ef91796bbd626ed2343ca2957',
  )
})

test('the stack solver reconciles direct, mixed, sales, pity and retry paths', () => {
  for (const [from, to, stack, total] of [
    [0, 46, 50, 240000000],
    [0, 115, 120, 1379000000],
    [0, 200, 200, 6364000000],
    [0, 300, 300, 20485000000],
    [0, 310, 310, 32421436472],
    [0, 350, 350, 84316365919],
    [0, 382, 382, 157202440706],
    [0, 520, 520, 1714584618463],
    [110, 170, 171, 3000000000],
    [305, 335, 335, 36575004652],
    [350, 382, 386, 79299880531],
  ]) {
    const path = stackRoute({ ...defaultRequest, from, to }, {}, sample, black)
    assert.equal(path.stack, stack)
    assert.equal(round(path.cost), total)
    assert.equal(round(path.steps.reduce((n, r) => n + r.cost, 0)), total)
  }
  assert.equal(stackRoute({ ...defaultRequest, to: 40 }, {}, sample, black).needed.black, 230)
  assert.equal(stackRoute({ ...defaultRequest, to: 40 }, {}, { ...sample, black: 84500 }, black).cost, 19435000)
  assert.equal(stackRoute({ ...defaultRequest, from: 15, to: 40 }, {}, sample, black).restarted, true)
  assert.equal(stackRoute(defaultRequest, { useDim: true, dimCount: 2 }, sample, black).cost, 19985000000)
  assert.equal(stackRoute(defaultRequest, { limits: { refined: 1 } }, sample, black).cost, 21546000000)
  assert.equal(
    stackRoute(defaultRequest, { source: { origin: 'essences' }, limits: { refined: 1 } }, sample, black).needed
      .essence,
    60,
  )
  assert.equal(
    stackRoute({ ...defaultRequest, from: 300, to: 350 }, { forceResplendent: true }, sample, black).cost,
    75e9,
  )
  assert.equal(stackRoute({ ...defaultRequest, to: 520 }, {}, sample), undefined)
  assert.equal(stackRoute({ ...defaultRequest, from: 350, to: 382, exact: true }, {}, sample, black), undefined)
  assert.equal(stackRoute({ ...defaultRequest, from: 370, to: 300 }, {}, sample, black).cost, 0)
})
test('selected Sovereign range keeps hidden prior grades, raw recovery and protected guarantees', () => {
  const c = choiceOf('sovereign')
  const price = (opts = {}, edit = {}) => {
    const local = makeContext(sample, { ...defaults, ...opts }, { [ruleKey(c, c.steps[7])]: edit })
    const rows = forecast(c, local)
    return round(rangePrice(rows, 7, 9, local.book).total)
  }
  assert.equal(price(), 672109282018)
  assert.equal(price({ free: true }), 614311989510)
  assert.equal(price({ valks: 13, permanent: 5 }), 660461304040)
  assert.equal(price({}, { clicks: 6 }), 537407133956)
  assert.equal(price({}, { method: 'raw' }), 2473205475465)
  const r = forecast(c, makeContext(sample, defaults, { 'sovereign:OCT': { pity: true } }))[7]
  assert.equal(r.stackPaid, 0)
  assert.equal(r.level.total, 513834400000)
  assert.equal(r.level.items.cron, 2250 * 75)
  assert.equal(rangePrice([r], 1, 0, sample).total, 0)
  assert.equal(round(forecast(c, ctx)[7].stackPaid), 19466854903)
})
test('destructive accessory ranges count the shared stack once', () => {
  const c = choiceOf('deboreka'),
    rows = forecast(c, ctx)
  assert.equal(round(rangePrice(rows, 4, 5, sample).total), 49839643263)
  const pair = rangePrice(rows, 3, 5, sample)
  assert.equal(round(pair.total), 53418621930)
  assert.equal(pair.items[c.base].toFixed(2), '437.27')
  assert.equal(round(rows[4].total.total), 54925322812)
})
test('time-limited material planning handles slow, impossible and zero supplies', () => {
  const crux = weeklyPlan(choiceOf('awakening'), ctx, 0, 10, 10, 40)
  assert.deepEqual([crux.before.weeks, crux.after.weeks, crux.fastest], [51, 40, 31])
  assert.deepEqual(
    crux.levels.map((r) => r.fs),
    [225, 285, 310, 310, 310, 310, 340, 358, 406, 412],
  )
  assert.equal(round(crux.budget.total), 843794943341)
  const edana = weeklyPlan(choiceOf('edana'), ctx, 0, 10, 5, 1)
  assert.deepEqual([edana.before.weeks, edana.after.weeks, edana.fastest], [26, 19, 19])
  assert.equal(edana.after.time.toFixed(1), '94.1')
  assert.equal(round(edana.budget.total), 12972662330733)
  assert.equal(weeklyPlan(choiceOf('edana'), ctx, 0, 10, 0, 0).fastest, undefined)
  const c = choiceOf('ekleta')
  const edits = Object.fromEntries(ekletaPreset.map((fs, i) => [ruleKey(c, c.steps[i]), { fs }]))
  assert.equal(round(forecast(c, makeContext(sample, defaults, edits)).at(-1).total.total), 835513637981)
})
test('all growth and polishing rows, eligibility, missing price and type-specific pity', () => {
  const settings = { pity: { 'destruction:0': true } }
  let count = 0
  const matrix = []
  for (const [k, type] of types.entries()) {
    const levels = stoneForecast(type, sample)
    assert.equal(levels.length, 5)
    assert.equal(levels[4].total.total, [1048400137858, 1043343051760, 1048924286777][k])
    for (const row of levels) {
      const materials = materialComparison(type, row.i, sample)
      assert.equal(materials.filter((r) => r.best).length, 1)
      assert.ok(!materials.some((r) => r.best && r.unlisted))
      matrix.push([
        [
          row.name,
          row.rate,
          row.pity,
          +(row.pities * 100).toFixed(2),
          +row.mean.toFixed(2),
          +(row.over * 100).toFixed(2),
          row.essence,
          row.perCycle,
          +row.days.toFixed(2),
          row.unit,
          row.byPity,
          row.cost.total,
          row.total.total,
          sample['stone' + row.item],
        ],
        materials.map((m) => [m.name, m.unit ?? null, m.unlisted, m.quantity, m.total ?? null, m.best]),
      ])
      count += materials.length
    }
  }
  assert.equal(count, 565)
  // 15 growth rows and all 113 materials for each of the five fill targets.
  assert.equal(
    createHash('sha256').update(JSON.stringify(matrix)).digest('hex'),
    '8596a6edf966e43159d2798560c8b8eacd1a9cf16951dbcf4b0c7f08352fbd8e',
  )
  assert.equal(stoneForecast('destruction', sample)[0].cost.total, 336862516)
  assert.equal(stoneForecast('destruction', sample, settings)[0].cost.total, 667762516)
  assert.equal(stoneForecast('destruction', sample, settings, 4082)[0].cost.total, 668446753)
  assert.equal(stoneForecast('protection', sample, settings)[0].byPity, false)
  assert.equal(essenceQuote({ ...sample, sharp: 4e6 }).essence.total, 9e7)
  assert.deepEqual(stoneForecast('life', sample, settings, 5469)[0].cost.missing, ['polish5469'])
})

test('bulk failstack quotes agree with independent routes with limited, forced and event sources', () => {
  const stacks = [15, 40, 115, 128, 165, 204, 238, 270, 300, 301, 318, 350, 382, 451, 520]
  for (const controls of [
    { limits: { refined: 1 } },
    { limits: { origin: 9, refined: 4, faint: 8 } },
    { useDim: true, dimCount: 2 },
    { skip: ['resplendent', 'faint'] },
    { forceResplendent: true, source: { refined: 'essences', resplendent: 'whole' } },
    { skip: ['primordial', 'despair'] },
  ]) {
    const c = makeContext(sample, defaults, {}, controls)
    for (const to of stacks) {
      const path = stackRoute({ ...defaultRequest, to }, controls, sample, black)
      assert.equal(round(c.stack(to)), round(path?.cost ?? Infinity), JSON.stringify({ to, ...controls }))
    }
  }
})

test('stock never becomes a negative purchase, including free quotes and four-essence substitutions', () => {
  const all = stackRoute({ ...defaultRequest, from: 300, to: 305, ownedOnly: true, stock: { resplendent: 5 } }, {}, {})
  assert.equal(all.needed.resplendent, 0)
  assert.equal(all.steps[0].count, 5)
  assert.equal(all.steps[0].owned, 5)
  const mixed = stackRoute(
    { ...defaultRequest, from: 300, to: 305, stock: { resplendent: 2 } },
    { source: { resplendent: 'essences' } },
    { resplendentEssence: 0 },
  )
  assert.equal(mixed.needed.resplendent, 0)
  assert.equal(mixed.needed.resplendentEssence, 12)
  assert.deepEqual(
    mixed.steps.map((r) => [r.from, r.to, r.count]),
    [
      [300, 302, 2],
      [302, 305, 12],
    ],
  )
  const low = stackRoute({ ...defaultRequest, to: 40, stock: { black: 160 } }, {}, { black: 0 })
  assert.equal(low.steps[0].count, 230)
  assert.equal(low.needed.black, 70)
  assert.equal(low.cost, 0)
})

test('event source switches supersede a previously saved Dim Origin inventory', () => {
  const legacy = { ...defaultRequest, stock: { dim: 2 } }
  assert.equal(stackRoute(legacy, {}, sample, black).cost, 19985000000)
  assert.equal(stackRoute(legacy, { useDim: false }, sample, black).cost, 20485000000)
  assert.equal(stackRoute(legacy, { useDim: true, dimCount: 0 }, sample, black).cost, 20485000000)
  assert.equal(
    stackRoute(legacy, { useDim: true, dimCount: 5 }, sample, black).cost,
    stackRoute(defaultRequest, { useDim: true, dimCount: 5 }, sample, black).cost,
  )
})

test('multiple copies preserve the range calculation and keep stack costs independent between items', () => {
  for (const id of ['deboreka', 'sovereign', 'edana', 'awakening', 'ekleta']) {
    const rows = forecast(choiceOf(id), ctx)
    const single = rangePrice(rows, 2, 5, ctx.book)
    const pair = rangePrice(rows, 2, 5, ctx.book, 2)
    assert.equal(pair.stacks, 2 * single.stacks)
    assert.equal(pair.total, 2 * single.total)
    assert.equal(pair.time, 2 * single.time)
    for (const [k, n] of Object.entries(single.items)) assert.equal(pair.items[k], n * 2)
  }
})

test('mixed raw and protected accessory ranges bill each run once, at every starting grade', () => {
  const deb = choiceOf('deboreka')
  const baseline = rangePrice(forecast(deb, ctx), 3, 5, ctx.book)
  assert.equal(round(baseline.recoveryStacks), 7555493965)
  assert.equal(round(baseline.stacks - baseline.recoveryStacks), 11974831676)
  for (const c of choices.filter((c) => c.steps[0].failure === 'break')) {
    for (let mask = 0; mask < 2 ** c.steps.length; mask++) {
      const edits = Object.fromEntries(
        c.steps.map((s, i) => [ruleKey(c, s), { method: mask & (1 << i) ? 'cron' : 'raw' }]),
      )
      const rows = forecast(c, { ...ctx, edits })
      for (let end = 1; end <= rows.length; end++) {
        assert.deepEqual(rangePrice(rows, 0, end, ctx.book), rows[end - 1].total)
        for (let start = 0; start < end; start++) {
          const slice = rows.slice(start, end)
          const billed = slice.filter((row, i) => row.method !== 'raw' || slice[i + 1]?.method !== 'raw')
          const cost = rangePrice(rows, start, end, ctx.book)
          assert.equal(
            cost.stacks,
            billed.reduce((n, r) => n + r.level.stacks, 0),
          )
          assert.equal(
            cost.recoveryStacks,
            billed.reduce((n, r) => n + r.recovery.stacks, 0),
          )
          assert.ok(!cost.missing.length && Number.isFinite(cost.total))
        }
      }
    }
  }
})
