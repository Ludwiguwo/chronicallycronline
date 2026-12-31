import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const gear = (file) => import('../src/features/gear/' + file + '.ts')
const { initialLibrary } = await gear('build')
const { pieceByKey, levelChoices, available, marketLevel } = await gear('equipment')
const { planProgression } = await gear('progression')
const { routePrices } = await gear('progressionCosts')
const { emptyPrices } = await gear('pricing')
const { upgradeForecast, upgradeItem, upgradeResources } = await gear('upgradeForecast')
const { gradeNumber, ruleKey } = await import('../src/features/enhance/lab/catalog.ts')
const { compileBook, expandKeys } = await import('../src/features/enhance/lab/resources.ts')
const { makeContext, forecast, rangePrice, defaults } = await import('../src/features/enhance/lab/cost.ts')
const b = initialLibrary.builds[0]
const route = planProgression(b, 'Both', 8).steps
const resources = upgradeResources(b.cls, [
  ...route.map((r) => r.to),
  { key: 'deb-ring', level: 2 },
  { key: 'bs-main', level: 4 },
])
const { book } = compileBook(expandKeys(resources.keys), 'example', {}, {}, {})
const ctx = makeContext(book)
const engine = upgradeForecast(b.cls, ctx)
const change = (key, from, to, slot = 'main', target = key) => ({
  slot,
  from: { key, level: from },
  to: { key: target, level: to },
  kind: key === target ? 'enhancement' : 'replacement',
  build: b,
  delta: { ap: 1, dp: 0, aap: 1 },
})
const quotes = (rows, e = engine, m = 'expected', market = emptyPrices, protect = false, resale = 0.845) =>
  routePrices(rows, 'Both', market, m, protect, resale, e)
const configured = (edits, options = {}, values = {}) =>
  upgradeForecast(b.cls, makeContext({ ...book, ...values }, { ...defaults, ...options }, edits))
const sovereign = change('sov-main', 4, 5)

test('Equipment tables follow the class weapon, hand, legal grade and exact exchange item', () => {
  const expected = [
    ['sov-main', 'Warrior', 'Sovereign Longsword', 'sovereign-0'],
    ['sov-main', 'Ranger', 'Sovereign Longbow', 'sovereign-0'],
    ['sov-awake', 'Warrior', 'Sovereign Greatsword', 'sovereign-1'],
    ['sov-sub', 'Warrior', 'Sovereign Shield', 'sovereign-2'],
    ['kh-ring', 'Warrior', 'Kharazad Ring', 'kharazad'],
    ['deb-ring', 'Warrior', 'Deboreka Ring', 'deboreka-12094'],
  ]
  for (const [key, cls, name, id] of expected) {
    const row = upgradeItem({ key, level: 3 }, cls)
    assert.equal(row.item.name, name)
    assert.equal(row.choice.id, id)
    assert.equal(row.stage, 3)
  }
  for (const p of [
    { key: 'bs-main', level: 6 },
    { key: 'sov-main', level: -1 },
    { key: 'sov-main', level: 2, custom: { ap: 4 } },
    { key: 'custom', level: 5, listing: 715001 },
    { key: 'kh-ring', level: 6, name: 'Private piece' },
  ]) {
    assert.equal(upgradeItem(p, 'Warrior'), undefined)
  }
  assert.equal(upgradeItem({ key: 'sov-main', level: 4 }, 'Unknown'), undefined)
  assert.equal(new Set(resources.keys).size, resources.keys.length)
  assert.equal(new Set(resources.variants).size, resources.variants.length)
  assert.ok(
    resources.keys.includes('primordial') && resources.keys.includes('cron') && resources.variants.includes(12094),
  )
})

test('All mapped planner levels match the cost calculator grade including +15 to PRI', () => {
  let mapped = 0
  for (const g of pieceByKey.values()) {
    if (!available(g, b.cls)) continue
    for (const level of levelChoices(g, b.cls)) {
      const row = upgradeItem({ key: g.key, level }, b.cls)
      if (!row?.stage) continue
      assert.equal(gradeNumber(row.choice, row.stage), marketLevel(g, level), g.name + ' ' + level)
      mapped++
    }
  }
  assert.ok(mapped > 200)
  const result = engine.forStep(change('bs-main', -1, 1))
  assert.equal(result.choice.stages[result.from], '+15')
  assert.equal(result.selected[0].rule.target, 'PRI')
  assert.equal(result.selected.length, 1)
  assert.equal(engine.forStep(change('bs-main', 0, -8)), undefined)
  assert.equal(engine.forStep(change('bs-main', -10, 4)), undefined)
  assert.equal(engine.forStep(change('bs-main', -9, -8)).selected[0].rule.target, '+8')
  assert.equal(engine.forStep(change('sov-main', 5, 4)), undefined)
  assert.equal(engine.forStep({ ...sovereign, kind: 'starter' }), undefined)
})

test('Guided route and standalone calculator agree on every modeled grade including multi-grade recovery', () => {
  const before = structuredClone(route)
  const results = quotes(route)
  let n = 0
  for (const [i, result] of results.entries()) {
    if (route[i].kind === 'starter') {
      assert.equal(result.cost, 0)
      assert.equal(result.range, undefined)
    }
    const { range } = result
    if (!range) continue
    const independent = forecast(range.choice, ctx)
    const compare = rangePrice(independent, range.from, range.to, ctx.book)
    assert.deepEqual(range.cost, compare)
    assert.deepEqual(range.selected, independent.slice(range.from, range.to))
    if (result.usesRange && !result.ingredients?.length)
      assert.equal(result.cost, compare.missing.length ? undefined : Math.round(compare.total))
    n++
  }
  assert.ok(n > 100)
  assert.ok(results.some((r) => r.range?.selected.length > 1))
  assert.deepEqual(route, before)
})

test('Changes to per-level failstacks, method, pity, attempts and free stacks recalculate matching routes', () => {
  const [base] = quotes([sovereign])
  const stage = base.range.selected[0]
  assert.equal(stage.fs, 220)
  assert.equal(stage.chance, 0.10787)
  const key = ruleKey(base.range.choice, stage.rule)
  const apply = (edit, options) => quotes([sovereign], configured({ [key]: edit }, options))[0]
  const higher = apply({ fs: 375 })
  assert.equal(higher.range.selected[0].fs, 375)
  assert.ok(higher.range.selected[0].chance > stage.chance)
  assert.notEqual(higher.cost, base.cost)
  const raw = apply({ method: 'raw' })
  assert.equal(raw.range.selected[0].method, 'raw')
  assert.ok(raw.range.selected[0].recoveryRate > 0)
  // A raw PEN attempt still needs protected TET recovery after downgrades.
  const roll = raw.range.selected[0]
  assert.equal(roll.direct.items.cron ?? 0, 0)
  assert.ok(roll.recovery.items.cron > 0)
  assert.equal(raw.range.cost.items.cron, roll.recovery.items.cron)
  const pity = apply({ pity: true })
  assert.equal(pity.range.selected[0].planned, stage.rule.pity + 1)
  assert.equal(pity.range.selected[0].pityPricing, true)
  const clicks = apply({ clicks: 2 })
  assert.equal(clicks.range.selected[0].planned, 2)
  assert.notEqual(clicks.cost, base.cost)
  assert.ok(apply({}, { free: true }).cost < base.cost)
  assert.equal(quotes([sovereign])[0].cost, base.cost)
})

test('One attempt buys only chosen protection and the material per grade, pure purchases ignore FS', () => {
  const [raw] = quotes([sovereign], engine, 'attempt')
  const [protectedRoll] = quotes([sovereign], engine, 'attempt', emptyPrices, true)
  const { rule } = raw.range.selected[0]
  assert.equal(raw.cost, rule.quantity * book[rule.material])
  assert.equal(protectedRoll.cost, raw.cost + rule.crons * book.cron)
  const [purchased] = quotes([change('bs-main', 4, 5)], engine, 'purchase', {
    prices: {},
    variants: { '715001:20': 36000000000 },
  })
  assert.equal(purchased.cost, 36000000000)
  assert.equal(purchased.range.selected[0].rule.target, 'PEN')
  assert.ok(!purchased.usesRange)
})

test('Missing resources stay unpriced while an explicit zero is valid', () => {
  const noMaterial = configured({}, {}, { primordial: undefined })
  const [missing] = quotes([sovereign], noMaterial)
  assert.equal(missing.cost, undefined)
  assert.equal(missing.perPoint, undefined)
  assert.ok(missing.missing.length)
  const [zero] = quotes([sovereign], configured({}, {}, { primordial: 0 }), 'attempt')
  assert.equal(zero.cost, 0)
  assert.equal(zero.perPoint, 0)
})

test('Fiery reform and Edana exchanges add exactly the required changes before enhancement', () => {
  const fieryKey = route.find((x) => x.from?.key === 'sov-main' && x.from.key !== x.to.key).to.key
  const heart = 4510000000
  const market = { prices: { 9771: heart }, variants: {} }
  const [reform, mixed, normal, edana] = quotes(
    [
      change('sov-main', 4, 4, 'main', fieryKey),
      change('sov-main', 4, 5, 'main', fieryKey),
      sovereign,
      change('labreska', 4, 2, 'helmet', 'edana-helmet'),
    ],
    engine,
    'expected',
    market,
  )
  assert.equal(reform.cost, heart)
  assert.equal(reform.range, undefined)
  assert.equal(mixed.cost, normal.cost + heart)
  assert.equal(mixed.range.transform, 'fiery')
  assert.equal(edana.range.transform, 'edana')
  assert.equal(edana.range.from, 0)
  assert.equal(edana.range.selected.length, 2)
  assert.equal(edana.cost, Math.round(edana.range.cost.total))
  assert.equal(quotes([change('sov-main', 4, 5, 'main', fieryKey)])[0].cost, undefined)
})

test('Cheaper exchanges and net purchases are distinguished from modeled enhancement alternatives', () => {
  const market = { prices: {}, variants: { '12094:5': 53000000000, '719897:3': 10000000000, '719897:4': 20000000000 } }
  const [trade, resale, direct] = quotes(
    [
      change('kh-ring', 5, 9, 'ring1'),
      change('labreska', 3, 4, 'helmet'),
      change('kh-ring', 10, 4, 'ring1', 'ek-ring'),
    ],
    engine,
    'expected',
    market,
  )
  assert.equal(trade.cost, 53000000000)
  assert.ok(trade.alternative > trade.cost && trade.range && !trade.usesRange)
  assert.equal(resale.cost, 11550000000)
  assert.equal(resale.variant, 'resale')
  assert.ok(resale.alternative > resale.cost && !resale.usesRange)
  assert.equal(direct.cost, 0)
  assert.equal(direct.range, undefined)
})

test('Replacements combine a traded base with each modeled enhancement range', () => {
  const market = { prices: {}, variants: { '12094:4': 18000000000, '715001:20': 20000000000 } }
  const [weapon, ring] = quotes(
    [change('tv-main', 5, 4, 'main', 'sov-main'), change('deb-ring', 3, 6, 'ring1', 'ek-ring')],
    engine,
    'expected',
    market,
  )
  assert.equal(weapon.cost, Math.round(40000000000 + weapon.range.cost.total))
  assert.equal(ring.range.choice.family, 'ekleta')
  assert.equal(ring.secondary.choice.family, 'kharazad')
  assert.equal(ring.cost, Math.round(18000000000 + ring.range.cost.total + ring.secondary.cost.total))
  assert.ok(ring.usesRange)
})

test('Raw accessory stages share only the last stack per item, even if another slot interrupts the path', () => {
  const raw = configured(
    Object.fromEntries(
      ['PRI', 'DUO', 'TRI'].map((k) => ['deboreka-12094:' + k, { method: 'raw', fs: k === 'PRI' ? 45 : 60 }]),
    ),
  )
  const row = (n, slot = 'ring1') => change('deb-ring', n, n + 1, slot)
  const parts = quotes([row(0), row(0, 'ring2'), row(1), row(1, 'ring2'), row(2)], raw)
  for (const i of [0, 1, 2]) assert.ok(parts[i].sharedStack > 0)
  for (const i of [3, 4]) assert.equal(parts[i].sharedStack, undefined)
  const full = quotes([change('deb-ring', 0, 3, 'ring1'), change('deb-ring', 0, 2, 'ring2')], raw)
  const sum = (rows) => rows.reduce((n, r) => n + r.cost, 0)
  assert.ok(Math.abs(sum(parts) - sum(full)) <= parts.length)
})
