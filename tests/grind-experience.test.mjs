import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { register } from 'tsx/esm/api'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const styles = registerHooks({
  load(url, context, next) {
    if (new URL(url).pathname.endsWith('.css'))
      return { format: 'module', shortCircuit: true, source: 'export default null;' }
    return next(url, context)
  },
})
const unregister = register()
const {
  levelInfo,
  levelRequirements,
  partyRates,
  remaining,
  monsterPace,
  samplePace,
  samplesBySpot,
  countPace,
  validObservation,
} = await import('../src/features/grind/experience.ts')
const { defaultFilters, expOrder, expRow, expSources, expZones, monsterGuides, zoneMatches } =
  await import('../src/features/grind/experienceData.ts')
const { pct } = await import('../src/features/grind/ExpReference.tsx')
const { default: Grind } = await import('../src/features/grind/index.tsx')
const { newSession } = await import('../src/features/grind/session.ts')
const { setSaved } = await import('../src/lib/state.ts')
unregister()
styles.deregister()

const approx = (v, expected) => assert.ok(Math.abs(v - expected) < 1e-8, String(v) + ' ≠ ' + expected)
const info = levelInfo(62, { total: 1_000_000 })
const run = (changes = {}) => ({
  mode: 'pve',
  level: 62,
  spot: 'Centaurus Herd',
  className: 'Guardian',
  exp: 1,
  expBonus: 100,
  seconds: 3600,
  kills: 100,
  ...changes,
})

test('the per-level reference uses documented limits and leaves unverified totals open', () => {
  for (let n = 1; n < 75; n++) {
    const row = levelInfo(n)
    assert.equal(row.valid, true)
    assert.ok(row.limit > 0 && row.limit <= 20)
    if (!levelRequirements.has(n)) {
      assert.equal(row.total, 0)
      assert.equal(row.rawCap, 0)
      assert.equal(remaining(row, 25).exp, null)
    }
  }
  assert.equal(levelInfo(64).total, 12_462_690_150)
  assert.equal(levelInfo(64).published, true)
  approx(levelInfo(64).rawCap, 2_492_538.03)
  assert.equal(levelInfo(64, { total: 0 }).published, false)
  assert.equal(levelInfo(64, { total: 0 }).rawCap, 0)
  assert.equal(levelInfo(64, { total: 15_000_000 }).total, 15_000_000)
  assert.equal(levelInfo(64).total, 12_462_690_150)
  assert.equal(levelInfo(61).limit, 0.2)
  assert.equal(levelInfo(62).limit, 0.02)
  assert.equal(levelInfo(65).limit, 0.01)
  for (const n of [0, -1, 62.2, 75, 76, NaN, Infinity]) {
    const invalid = levelInfo(n)
    assert.equal(invalid.valid, false)
    assert.equal(remaining(invalid, 20, 1), null)
    assert.equal(monsterPace(invalid, 350, 1200, 0, 1), null)
    assert.equal(samplePace(invalid, [run()], null).percent, null)
  }
})

test('exact caps override estimates only for the chosen level and consistent inputs', () => {
  const values = levelInfo(62, { total: 1e6, exact: 180 })
  assert.equal(values.rawCap, 180)
  approx(values.limit, 0.018)
  assert.equal(monsterPace(values, 100, 100, 100, 1).perKill, 180)
  approx(monsterPace(values, 100, 100, 100, 1).useful, 80)
  assert.equal(remaining(values, 0).minimumKills, 5556)
  assert.equal(levelInfo(62, { total: 1e6 }).rawCap, 200)
  const exactOnly = levelInfo(62, { exact: 200 })
  assert.equal(exactOnly.limit, 0.02)
  assert.equal(monsterPace(exactOnly, 100, 2000, 300, 1).hourly, 400_000)
  assert.equal(monsterPace(exactOnly, 100, 2000, 300, 1).percent, null)
  for (const input of [
    { total: 12, exact: 13 },
    { total: 0.1 },
    { exact: -1 },
    { total: NaN },
    { exact: Infinity },
    { total: 2 ** 53 },
  ])
    assert.equal(levelInfo(61, input).valid, false)
})

test('remaining EXP, capped kills and time round up without phantom units at decimal boundaries', () => {
  assert.deepEqual(remaining(info, 75, 5), { seconds: 18_000, exp: 250_000, minimumKills: 1250 })
  assert.deepEqual(remaining(info, 100), { seconds: 0, exp: 0, minimumKills: 0 })
  assert.deepEqual(remaining(levelInfo(70, { total: 1e12 }), 99.99, 0.01), { seconds: 3600, exp: 1e8, minimumKills: 1 })
  assert.equal(remaining(info, 99.99999999999999, 100).seconds, 1)
  assert.equal(remaining(info, 99.99999999999999, 100).minimumKills, 1)
  assert.equal(remaining(info, 34.0011, 0).exp, 659989)
  assert.equal(remaining(info, 99.9, 10).seconds, 36)
  assert.equal(remaining(info, 10, 0).seconds, null)
  for (const n of [-0.1, 100.1, Infinity, NaN]) assert.equal(remaining(info, n, 1), null)
})

test('party shares agree with the publisher table and apply before the per-player cap', () => {
  assert.deepEqual(
    partyRates.map((p) => p.share),
    [100, 60, 50, 50, 50],
  )
  assert.deepEqual(
    partyRates.map((p) => p.total),
    [100, 120, 150, 200, 250],
  )
  for (const p of partyRates) {
    assert.equal(p.share * p.size, p.total)
    const result = monsterPace(info, 100, 500, 0, p.size)
    assert.equal(result.share, p.share)
    assert.equal(result.hourly, p.share * 500)
    approx(result.useful, (200 / p.share - 1) * 100)
  }
  const duo = monsterPace(info, 200, 500, 100, 2)
  assert.equal(duo.share, 120)
  assert.equal(duo.raw, 240)
  assert.equal(duo.perKill, 200)
  assert.equal(duo.hourly, 100_000)
  assert.equal(duo.percent, 10)
  assert.equal(duo.capped, true)
  approx(duo.useful, 66.66666666666667)
  assert.equal(monsterPace(info, 200, 500, 0, 1).useful, 0)
  assert.equal(monsterPace(info, 201, 500, 0, 1).useful, 0)
  assert.equal(monsterPace(info, 100, 0, 100, 1).percent, null)
  assert.equal(monsterPace(info, 100, 0, 100, 1).useful, 100)
  const unknown = monsterPace(levelInfo(62), 300, 200, 100, 3)
  for (const key of ['percent', 'hourly', 'perKill', 'useful']) assert.equal(unknown[key], null)
  for (const size of [0, 2.1, 6, NaN]) assert.equal(monsterPace(info, 1, 1, 1, size), null)
  for (const bonus of [-1, 10_001, Infinity, NaN]) assert.equal(monsterPace(info, 10, 5, bonus, 1), null)
})

test('mixed bonuses use the measured duration, original buffs and per-run clipping', () => {
  const samples = [run(), run({ exp: 1.5, expBonus: 0, seconds: 1800 })]
  const before = structuredClone(samples)
  const original = samplePace(info, samples, null)
  approx(original.percent, 2.5 / 1.5)
  assert.equal(original.seconds, 5400)
  assert.equal(original.count, 2)
  approx(original.firstLimit, 100 / 3)
  assert.equal(original.useful, 300)
  const target = samplePace(info, samples, 100)
  assert.equal(target.percent, 2)
  assert.equal(target.hourly, 20_000)
  assert.equal(target.clipped, true)
  assert.equal(target.low, 1)
  assert.equal(target.high, 4)
  assert.equal(target.perKill, 150)
  approx(target.killsHourly, 200 / 1.5)
  assert.equal(samplePace(info, samples, 300).percent, 4 / 1.5)
  assert.deepEqual(samples, before)
})

test('missing kill counts never dilute kill speed or imply a bonus ceiling', () => {
  const list = [run({ seconds: 1800 }), run({ seconds: 5400, kills: 0 }), run({ seconds: 3600, exp: 0, kills: 400 })]
  const observed = samplePace(info, list, null)
  assert.equal(observed.count, 2)
  assert.equal(observed.countedRuns, 1)
  assert.equal(observed.percent, 1)
  assert.equal(observed.killsHourly, 200)
  assert.equal(observed.useful, null)
  approx(countPace(list), 500 / 1.5)
  const projection = samplePace(info, list, 200)
  assert.equal(projection.uncertain, true)
  assert.equal(projection.percent, 1.5)
  const faster = samplePace(info, list, 200, 500)
  assert.equal(faster.count, 1)
  assert.equal(faster.uncertain, false)
  assert.equal(faster.killsHourly, 500)
  assert.equal(faster.percent, 7.5)
  assert.equal(samplePace(info, [list[1]], null, 500).percent, null)
})

test('inconsistent or capped samples preserve the observation without inferring an unbuffed base', () => {
  const high = run({ exp: 3 })
  const observed = samplePace(info, [high], null)
  assert.equal(observed.percent, 3)
  assert.equal(observed.inconsistent, true)
  assert.equal(observed.useful, null)
  assert.equal(samplePace(info, [high], 100).percent, 3)
  assert.equal(samplePace(info, [high], 200).percent, 2)
  const capped = samplePace(info, [run({ exp: 2 })], null)
  assert.equal(capped.atLimit, true)
  assert.equal(capped.inconsistent, false)
  assert.equal(capped.useful, null)
  for (const patch of [
    { exp: 101 },
    { exp: 0 },
    { seconds: 0 },
    { seconds: 604801 },
    { expBonus: -1 },
    { kills: 4.2 },
    { kills: -1 },
    { exp: NaN },
  ])
    assert.equal(validObservation(run(patch)), false)
  assert.equal(samplePace(info, [high], NaN).percent, null)
  assert.equal(samplePace(info, [high], null, -100).percent, null)
  assert.equal(pct(1e-8), '<0.00001%')
  assert.equal(pct(null), '—')
})

test('spot estimates support a manual monster and kill-only runs without altering the recorded rate', () => {
  const zone = { name: 'Trial route', region: 'Valencia' }
  const runs = [run({ spot: zone.name }), run({ spot: zone.name, exp: 0, kills: 400 })]
  const original = expRow(zone, runs, {}, info, null, 5)
  assert.equal(original.percent, 1)
  assert.equal(original.speed, 100)
  assert.equal(original.useful, 300)
  assert.equal(original.raw, null)
  const manual = expRow(zone, runs, { base: 100 }, info, 100, 5)
  assert.equal(manual.raw.share, 50)
  assert.equal(manual.speed, 250)
  assert.equal(manual.percent, 2.5)
  assert.equal(manual.measured.percent, 1)
  assert.equal(expRow(zone, runs, { base: 100, killsHourly: 1000 }, info, 0, 1).percent, 10)
  assert.equal(expRow(zone, runs, { killsHourly: 1000 }, info, null, 1).percent, 10)
  assert.equal(expRow(zone, runs, { base: -1 }, info, null, 1).percent, null)
  assert.equal(expRow(zone, [], {}, info, null, 1).percent, null)
  assert.equal(expRow(zone, runs, {}, info, null, 1).percent, original.percent)
})

test('sample groups isolate level, class, activity and missing rates', () => {
  const list = [
    run(),
    run({ className: 'Witch' }),
    run({ mode: 'life' }),
    run({ level: 64 }),
    run({ exp: 0, kills: 0 }),
    run({ spot: 'Other', exp: 0 }),
  ]
  const groups = samplesBySpot(list, 62, 'Guardian')
  assert.deepEqual([...groups.keys()], ['Centaurus Herd', 'Other'])
  assert.deepEqual(groups.get('Centaurus Herd'), [list[0]])
  assert.equal(samplesBySpot(list, 62).get('Centaurus Herd').length, 2)
  assert.deepEqual(samplesBySpot(list, 64).get('Centaurus Herd'), [list[3]])
})

test('published zones supply individual monster amounts, never assumed speeds or spawn weights', () => {
  const guides = [...monsterGuides]
  assert.deepEqual(
    guides.map(([name]) => name),
    ['Aphrodon Temple', 'Event Horizon'],
  )
  assert.equal(guides[0][1].url, expSources.level)
  assert.equal(guides[1][1].url, expSources.monsters)
  assert.deepEqual(
    guides[0][1].monsters.map((m) => m.base),
    [85147, 88695, 106434, 133042],
  )
  assert.deepEqual(
    guides[1][1].monsters.map((m) => m.base),
    [191709, 193706, 195703, 197700, 219667, 259606, 359454],
  )
  for (const [name] of guides) {
    const row = expRow({ name, region: 'Inner Edania' }, [], {}, levelInfo(64), 100, 1)
    assert.equal(row.speed, 0)
    assert.equal(row.percent, null)
    assert.equal(row.useful, null)
    assert.equal(row.raw, null)
  }
})

test('a published range uses the selected party, target and speed until a specific monster is chosen', () => {
  const zone = { name: 'Event Horizon', region: 'Inner Edania' }
  const known = levelInfo(64)
  const preview = expRow(zone, [], { killsHourly: 1000 }, known, 100, 2)
  assert.equal(preview.percent, null)
  assert.equal(preview.examples.length, 7)
  assert.equal(preview.range.low.base, 191709)
  assert.equal(preview.range.high.base, 359454)
  approx(preview.range.low.rate.percent, ((191709 * 0.6 * 2 * 1000) / known.total) * 100)
  approx(preview.range.high.rate.percent, ((359454 * 0.6 * 2 * 1000) / known.total) * 100)
  const capped = expRow(zone, [], { killsHourly: 1000 }, known, 2000, 1)
  approx(capped.range.low.rate.percent, 20)
  approx(capped.range.high.rate.percent, 20)
  const recorded = expRow(zone, [run({ exp: 2, kills: 1000 })], {}, known, null, 3)
  assert.equal(recorded.range, null)
  assert.equal(recorded.percent, 2)
  const selected = expRow(zone, [run({ exp: 2, kills: 1000 })], { base: 359454 }, known, null, 3)
  assert.equal(selected.range, null)
  assert.equal(selected.percent, recorded.examples.at(-1).rate.percent)
  const countOnly = expRow(zone, [run({ exp: 0, kills: 1000 })], {}, known, null, 3)
  assert.equal(countOnly.range.high.rate.percent, selected.percent)
  assert.equal(countOnly.percent, null)
})

test('an uncapped timed recording agrees with monster calculations at every bracket and party size', () => {
  for (const level of [1, 6, 11, 16, 21, 26, 31, 36, 41, 48, 50, 56, 62, 65, 74]) {
    const levelData = levelInfo(level, { total: 1e9 })
    for (const { size } of partyRates) {
      const base = levelData.rawCap / 5
      const actual = monsterPace(levelData, base, 5, 50, size)
      const sample = run({ level, exp: actual.percent, expBonus: 50, kills: 5 })
      const estimate = samplePace(levelData, [sample], null)
      approx(estimate.percent, actual.percent)
      approx(estimate.useful, actual.useful)
      for (const bonus of [0, 100, 500, 2000]) {
        const fromBase = monsterPace(levelData, base, 5, bonus, size)
        const fromRun = samplePace(levelData, [sample], bonus)
        approx(fromRun.percent, fromBase.percent)
        assert.ok(fromRun.percent <= levelData.limit * 5 + 1e-10)
      }
    }
  }
})

test('zone and gear filters handle dated AP changes, variants, custom routes and unknown DP', () => {
  const custom = [
    { name: 'Orchard', territory: 'Secret', mode: 'pve', ap: 350, dp: 420 },
    { name: 'Herbs', mode: 'life' },
  ]
  const zones = expZones(custom, ['Private run', 'Orchard', 'Centaurus Herd'])
  const byName = new Map(zones.map((z) => [z.name, z]))
  assert.equal(byName.size, zones.length)
  assert.ok(byName.size >= 104)
  assert.ok(!byName.has('Herbs'))
  const check = (name, patch, samples = []) =>
    zoneMatches(byName.get(name), { ...defaultFilters, ...patch }, samples, ['Orchard'], false)
  assert.equal(byName.get('Honglim Base').ap, 305)
  assert.equal(byName.get('Honglim Base').dp, null)
  assert.equal(check('Honglim Base', { ap: 304 }), false)
  assert.equal(check('Honglim Base', { ap: 305 }), true)
  assert.equal(check('Honglim Base', { dp: 500 }), false)
  assert.equal(check('Fortunate Golden Pig Cave', { ap: 349 }), false)
  assert.equal(check('Private run', { ap: 9999 }), false)
  assert.equal(check('Private run', {}), true)
  assert.equal(check('Orchard', { region: 'Secret', type: 'custom', view: 'favorites', dp: 420, ap: 350 }), true)
  assert.equal(check('Orchard', { dp: 419 }), false)
  assert.equal(check('Orchard', { view: 'manual' }), false)
  assert.equal(check("Olun's Valley", { search: 'oluns', type: 'party' }), true)
  assert.equal(check('[Dehkia] Pila Ku Jail', { type: 'dehkia' }), true)
  assert.equal(check('Nymphamaré Castle', { search: 'nymphamare' }), true)
  assert.equal(check('Event Horizon', { view: 'guide' }), true)
  assert.equal(check('Event Horizon', { view: 'recorded' }), false)
  assert.equal(check('Centaurus Herd', { view: 'recorded' }, [run()]), true)
  assert.equal(check('Centaurus Herd', { view: 'recorded' }, [run({ exp: 0 })]), false)
  const rows = ['Private run', 'Honglim Base', 'Centaurus Herd'].map((name) =>
    expRow(byName.get(name), name === 'Centaurus Herd' ? [run()] : [], {}, info, null, 1),
  )
  assert.equal(rows.toSorted((a, b) => expOrder(a, b, 'rate'))[0].zone.name, 'Centaurus Herd')
  assert.equal(rows.toSorted((a, b) => expOrder(a, b, 'ap')).at(-1).zone.name, 'Private run')
  assert.equal(rows.toSorted((a, b) => expOrder(a, b, 'useful'))[0].zone.name, 'Centaurus Herd')
})

test('the EXP planner loads the latest matching personal observation and shows editable spot and reference controls', () => {
  const at = Date.UTC(2026, 11, 29, 6)
  const one = {
    ...newSession('EU'),
    date: at,
    level: 64,
    spot: 'A private loop',
    character: 'Ivy',
    exp: 2.4,
    seconds: 3600,
    expBonus: 100,
    kills: 1000,
    ap: 301,
    dp: 395,
  }
  const otherRegion = { ...one, region: 'NA', date: at + 10, id: 'other-region', spot: 'Private NA loop' }
  const otherMode = { ...newSession('EU', 'life'), date: at + 100, spot: 'Fishing session', exp: 4 }
  const zero = { ...one, id: 'empty', spot: 'Kill only', exp: 0, date: at + 100 }
  const render = (page = '/grind-tracker/combat-exp?view=planner') =>
    renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: [page] }, createElement(Grind)),
    )
  try {
    setSaved('grind.sessions.1', [one, otherRegion, otherMode, zero])
    const comparison = render('/grind-tracker/combat-exp')
    assert.match(comparison, /Plan with your sessions or custom EXP/)
    assert.match(comparison, /href="\/grind-tracker\/combat-exp\?view=planner"/)
    assert.equal((comparison.match(/class="gt-xp-row"/g) ?? []).length, 74)
    assert.doesNotMatch(comparison, /Private NA loop|A private loop|Fishing session|NaN|Infinity|\[object Object\]/)
    const html = render()
    assert.doesNotMatch(html, /Private NA loop|Fishing session|NaN|Infinity|\[object Object\]/)
    for (const text of [
      '<h1>Combat EXP</h1>',
      'EXP per level',
      'Party EXP',
      'EXP limits',
      'Maximum recommended AP',
      'Maximum recommended DP',
      'EXP territory',
      'Filter EXP by class',
      'My last gear · 301 / 395',
      'Latest session',
      'Level 64 → 65',
      '12,462,690,150',
      '41h 40m',
      'EXP details for A private loop',
      'Kills per hour at A private loop',
      '2.4%',
      '1,566.67%',
      'Use pace',
      'Sample kills',
      'Exact cap / kill',
      'EXP bonus cap',
    ])
      assert.ok(html.includes(text), text)
    assert.match(html, /aria-label="Sample bonus \(%\)"[^>]*value="100"/)
    assert.match(html, /aria-label="Sample kills"[^>]*value="1000"/)
  } finally {
    setSaved('grind.sessions.1', [])
  }
  const empty = render()
  assert.match(empty, /Level 62 → 63/)
  assert.match(empty, /Enter a timed EXP gain/)
  assert.match(empty, /EXP details for Aphrodon Temple/)
  assert.match(empty, /EXP details for Event Horizon/)
  assert.doesNotMatch(empty, /Latest session|A private loop|Use pace|12,462,690,150/)
})
