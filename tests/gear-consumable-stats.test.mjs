import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import 'tsx/esm'
const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, calculate } = await gear('build')
const { readGarmothPreset } = await gear('presetCodes')
const { setRanks, classPassives, commonPassives } = await gear('characterPassives')
const { buffs, buffEffects, buffById, compatibleBuffs, shopping } = await gear('consumables')
const { formatStat, presetStatGroups, railStats } = await gear('railModel')
const reference = JSON.parse(readFileSync(new URL('../docs/sources/gear-consumable-checks.json', import.meta.url)))
const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
const flat = (groups) =>
  groups.flatMap((g) => [g.name.toUpperCase(), ...g.rows.flatMap((r) => [r.name, formatStat(r.value, r.unit)])])
const preset = (ids) => flat(presetStatGroups(buffEffects(ids)))
function sampleStriker() {
  const b = blankBuild('Stat check', 'fixture')
  b.cls = 'Striker'
  b.spec = 'Succession'
  b.level = 60
  b.passives = setRanks(b, [...commonPassives, ...classPassives.Striker], 'max')
  for (const [slot, key] of Object.entries({
    ring1: 'deb-ring',
    ring2: 'ek-ring',
    ear1: 'deb-ear',
    ear2: 'deb-ear',
    belt: 'deb-belt',
    necklace: 'deb-necklace',
  }))
    b.gear[slot] = { key, level: 0 }
  b.crystals = readGarmothPreset(
    { name: 'Upper corners', export: { 1: 15672, 3: 15672, 4: 15677, 7: 15677, 15: 15641, 30: 15281 } },
    b,
  ).build.crystals
  b.unlocks.outfit = true
  b.buffsOn = true
  return b
}
test('all consumable preset totals match the guest planner including displayed order, names and units', () => {
  const rows = buffs
    .filter((b) => ![-5, -6, -7].includes(b.id))
    .map((item, i) => [i, item.id, item.name, preset([item.id])])
  assert.equal(rows.length, 902)
  assert.equal(rows.length, reference.entries)
  assert.equal(
    rows.reduce((n, [, , , lines]) => n + lines.filter((v) => /^[-+\d.]/.test(v)).length, 0),
    reference.statLines,
  )
  assert.equal(hash(rows), reference.single)
})
test('overlapping meals, elixirs, feasts, scrolls and events agree with mixed presets and equipped Stats', () => {
  const b = sampleStriker()
  assert.equal(reference.checks.length, 36)
  for (const { ids, preset: expected, equipped } of reference.checks) {
    assert.ok(compatibleBuffs(ids))
    assert.equal(hash(preset(ids)), expected, ids.join(','))
    assert.equal(hash(preset(ids.toReversed())), expected, 'reverse ' + ids.join(','))
    if (equipped) {
      b.session.ids = ids
      assert.equal(hash(flat(railStats(b, calculate(b)))), equipped)
    }
  }
})
test('food uses the highest numerical value per stat, keeps independent effects and charges every selection', () => {
  const b = blankBuild('Food', 'food')
  b.buffsOn = true
  b.session.ids = [9458, 9408, 820152, 9303, 9214, 9475, 9282, 9287]
  b.session.minutes = 60
  assert.ok(compatibleBuffs(b.session.ids))
  const summary = calculate(b)
  assert.equal(summary.sources.Consumables.energy, 21)
  assert.equal(summary.sources.Consumables.energyRecovery, 1)
  assert.equal(summary.sources.Consumables.strengthExp, 20)
  assert.equal(summary.sources.Consumables.cookTime, -0.3)
  assert.equal(summary.sources.Consumables.alchemyTime, -0.3)
  const rows = railStats(b, summary).flatMap((g) => g.rows)
  assert.equal(rows.find((r) => r.name === 'Attack Speed Level').value, 2)
  assert.equal(rows.find((r) => r.name === 'Casting Speed Level').value, 2)
  assert.deepEqual(
    rows.find((r) => r.name === 'Energy').parts.map((p) => [p.name, p.value]),
    [
      ['Fresh Whale Meat Salad', 20],
      ['Millennial Wild Ginseng', 1],
    ],
  )
  const plan = shopping(b.session, Object.fromEntries(b.session.ids.map((id) => [id, 1000])))
  assert.equal(plan.rows.length, b.session.ids.length)
  assert.equal(plan.rows.find((r) => r.item.id === 9214).count, 2)
  assert.equal(plan.total, 9000)
  assert.equal(buffById.get(9408).stats.energy, 10)
  assert.equal(buffEffects([9408]).energy, 10)
})
test('Harmony grants per-hit effects and shows the special damage multiplier once before equipping', () => {
  const stats = buffEffects([1399])
  assert.equal(stats.hpOnCrit, 17)
  assert.equal(stats.nullifyBack, 15)
  assert.equal(stats.nullifyCrit, 15)
  assert.equal(stats.special, 18)
  assert.ok(preset([1399]).includes('All Special Attack Extra Damage'))
  assert.ok(!preset([1399]).includes('Critical Hit Damage'))
  const b = blankBuild('Damage', 'damage')
  b.buffsOn = true
  b.session.ids = [1399]
  assert.equal(
    railStats(b, calculate(b))
      .flatMap((g) => g.rows)
      .find((r) => r.name === 'Critical Hit Damage').value,
    18,
  )
  assert.equal(shopping({ ...b.session, ids: [-17] }, {}).hourly, 600000)
})
test('tooltip-only bonuses do not enter the character or preset totals', () => {
  const ids = [9311, 9308, 820825, 820826, 3025]
  assert.ok(ids.every((id) => Object.keys(buffById.get(id).stats).length))
  assert.deepEqual(buffEffects(ids), {})
  const b = blankBuild('Food', 'fixture')
  b.buffsOn = true
  const before = calculate(b)
  b.session.ids = ids
  assert.deepEqual(calculate(b), before)
})
const { buffHeading, buffDuration, buffLines } = await gear('itemEffects')
const { buffQuote, regionalBuffPrices, buffHourly } = await gear('consumables')
const { priceRequests } = await gear('pricing')
const { valuationRequests } = await gear('valuation')
const { compareCosts } = await gear('comparisonRows')
const publicRows = buffs.filter((b) => ![-5, -6, -7].includes(b.id))
test('all 902 picker tooltips match the order, sections, levels, hidden defense and time units on the public screen', () => {
  const rows = publicRows.map((b, i) => [
    i,
    b.id,
    b.name,
    buffHeading(b),
    buffDuration(b.minutes),
    buffLines(b).flatMap(({ label, amount }) => [label, amount]),
  ])
  assert.equal(hash(rows), reference.tooltips)
  assert.equal(buffDuration(1 / 3), '20 sec')
  assert.equal(buffDuration(5.5), '5.5 min')
  assert.equal(buffDuration(0), '')
  const harmony = buffLines(buffById.get(1399))
  assert.ok(harmony.some((row) => row.label === 'Hidden Damage Reduction' && row.amount === '13'))
  assert.ok(!harmony.some((row) => row.label === 'Damage Reduction'))
})
test('all 733 public EU unit quotes and 724 hourly estimates agree at the same market inputs', () => {
  const book = regionalBuffPrices(reference.euInputs, 'EU')
  const values = publicRows.map((item, i) => {
    const { price } = buffQuote(item, book, {})
    const hourly = buffHourly(item, price, item.minutes)
    return [i, item.id, price ?? 0, Math.round(hourly ?? 0)]
  })
  assert.equal(values.filter((row) => row[2]).length, reference.unitQuotes)
  assert.equal(values.filter((row) => row[3]).length, reference.hourlyQuotes)
  assert.equal(hash(values), reference.cost)
})
test('event estimates use the proper regional ingredient, including Fiery Celerity, and obey private price overrides', () => {
  const sample = blankBuild('Event', 'event')
  for (const [id, ingredient] of [
    [-69, 1051],
    [-70, 792],
    [-71, 791],
    [-72, 795],
    [-73, 793],
    [-74, 757031],
    [-75, 794],
  ]) {
    sample.session.ids = [id]
    assert.equal(priceRequests([sample]).basic, String(ingredient))
    assert.ok(valuationRequests([sample], true).basic.split(',').includes(String(ingredient)))
    const regional = { prices: { [ingredient]: 300000 }, variants: {}, region: 'NA' }
    const result = compareCosts(sample, blankBuild('Empty', 'b'), regional)
    const left = result.hourly[0].left
    assert.equal(left.price, 600000)
    assert.equal(left.source, '2 × ' + buffById.get(ingredient).name)
    assert.equal(left.hourly, id === -74 ? 120000 : 600000)
    const manual = shopping({ ...sample.session, prices: { [id]: 0 } }, regional.prices)
    assert.equal(manual.hourly, 0)
    assert.equal(manual.rows[0].source, 'Build override')
    assert.equal(shopping(sample.session, {}).missing, 1)
  }
  sample.session.ids = [-112, -164]
  assert.equal(priceRequests([sample]).basic, '')
  assert.equal(shopping(sample.session, {}, 'NA').missing, 2)
  const eu = shopping(sample.session, {}, 'EU')
  assert.equal(eu.missing, 0)
  assert.ok(eu.rows.every((r) => r.source.includes('EU reference')))
})
test('multi-use furniture purchases, effective time, and prorated hourly values are accounted for separately', () => {
  const base = blankBuild('Furniture', 'a').session
  const purchases = shopping({ ...base, ids: [3564], minutes: 420 }, { 3564: 3000000 })
  assert.deepEqual(
    [purchases.rows[0].applications, purchases.rows[0].count, purchases.total, purchases.hourly],
    [3, 1, 3000000, 100000],
  )
  const ancient = shopping({ ...base, ids: [24841], inventory: { 24841: 1 }, minutes: 1440 }, { 24841: 1400000 })
  assert.deepEqual([ancient.rows[0].count, ancient.rows[0].need, ancient.buy, ancient.hourly], [2, 1, 1400000, 70000])
  assert.equal(shopping({ ...base, ids: [767969] }, { 767969: 47300000 }).hourly, 47300000)
  const bait = shopping({ ...base, ids: [9702], minutes: 60 }, { 9702: 4890 })
  assert.equal(bait.hourly, 53790)
  assert.equal(bait.total, bait.hourly)
})

test('the public replacement sequences preserve the same selections after every click', async () => {
  const { selectBuff } = await gear('consumables')
  const { selectPresetBuff, garmothPresetCode } = await gear('presetCodes')
  const fixture = JSON.parse(readFileSync(new URL('../docs/sources/gear-consumable-switches.json', import.meta.url)))
  const index = new Map(buffs.map((v, i) => [v.id, i]))
  const sort = (ids) => ids.toSorted((a, b) => index.get(a) - index.get(b))
  const choices = new Set()
  let peak = 0,
    steps = 0
  for (const [initial, actions, expected] of fixture.sequences) {
    let active = initial,
      editor = initial
    const observed = []
    for (const id of actions) {
      const prior = new Set(active)
      active = selectBuff(active, id)
      editor = selectPresetBuff(editor, id)
      const now = new Set(active)
      assert.ok(compatibleBuffs(active), buffById.get(id)?.name)
      assert.deepEqual(sort(editor), sort(active), buffById.get(id)?.name)
      observed.push([sort([...prior].filter((x) => !now.has(x))), sort(active.filter((x) => !prior.has(x)))])
      peak = Math.max(peak, active.length)
      choices.add(id)
      steps++
    }
    assert.equal(hash(observed), expected)
  }
  assert.deepEqual([peak, choices.size, steps], [344, 902, fixture.steps])
  const restored = readGarmothPreset(fixture.largePreset, blankBuild('Empty', 'target'))
  assert.equal(restored.build.session.ids.length, 274)
  assert.equal(restored.build.session.ids.filter((id) => buffById.get(id).section === 'Food').length, 273)
  assert.deepEqual(JSON.parse(garmothPresetCode(restored.build, 'consumables')), fixture.largePreset)
})

test('fixed, manual and reference costs never masquerade as a complete quote while market prices load', async () => {
  const { pendingBuffPrices } = await gear('consumables')
  const plan = blankBuild('Session', 'fixture').session
  const pending = (ids, prices = {}, quotes = {}, loading = true) =>
    pendingBuffPrices(shopping({ ...plan, ids, prices }, quotes, 'EU').rows, loading)
  assert.equal(pending([-17, -112]), false)
  assert.equal(pending([-17, 9692]), true)
  assert.equal(pending([-17, 9692], { 9692: 0 }), false)
  assert.equal(pending([-17, 9692], {}, { 9692: 400000 }), false)
  assert.equal(pending([-17, -73]), true)
  assert.equal(pending([-17, -73], {}, { 793: 500000 }), false)
  assert.equal(pending([-17, 9692], {}, {}, false), false)
})
