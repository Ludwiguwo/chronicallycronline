import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const gear = (file) => import('../src/features/gear/' + file + '.ts')
const { templateBuild, calculate, withPiece } = await gear('build')
const { readLibrary } = await gear('validation')
const { preservesApDp } = await gear('optimizer')
const { standardSearch, searchLoadout, loadoutProjection } = await gear('optimizeLoadout')
const {
  optimizerAreas,
  optimizerMinCap,
  optimizerAreaByName,
  areaTarget,
  capRows,
  initialTarget,
  spotPower,
  speciesPower,
  spotLink,
} = await gear('combat')
const { scanPower, filterPower, powerDefaults, pricePower, rankPower, spotLeaders, gainFor, cheapestThreshold } =
  await gear('powerRanking')
const { upgradeForecast, upgradeResources } = await gear('upgradeForecast')
const { caphrasId } = await gear('enhancing')
const { emptyPrices } = await gear('pricing')
const { compileBook, expandKeys } = await import('../src/features/enhance/lab/resources.ts')
const { makeContext } = await import('../src/features/enhance/lab/cost.ts')
const target = initialTarget()
function finish(iterator) {
  let batch = iterator.next()
  while (!batch.done) batch = iterator.next()
  return batch.value
}
const original = templateBuild('sovereign', 'first')
const frozen = structuredClone(original)
const data = finish(scanPower(original, target))
const { keys } = upgradeResources(original.cls, Object.values(original.gear))
const { book } = compileBook(expandKeys(keys), 'example', {}, {}, {})
const engine = upgradeForecast(original.cls, makeContext(book))
// Give each requested market ID a stable independent unit price. Deliberately
// leave enhanced listings out to test partial regional coverage.
const prices = {
  prices: Object.fromEntries(
    data.request.basic.split(',').map((id) => [id, id === '9771' ? 4510000000 : Number(id) * 100]),
  ),
  variants: {},
  region: 'EU',
}
const changes = pricePower(original, data.changes, prices, engine)
const safe = filterPower(changes, powerDefaults)
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' vs ' + y)

test('Optimizer restricts recommendations to high softcaps with complete bands, while full caps retain early spots', () => {
  assert.equal(optimizerMinCap, 1000)
  assert.equal(optimizerAreas.length, 50)
  assert.equal(optimizerAreas[0].name, 'Event Horizon')
  assert.ok(!optimizerAreaByName.has('Protty Cave'))
  for (const [i, a] of optimizerAreas.entries()) {
    assert.ok(a.band.initial < a.cap && a.cap >= optimizerMinCap && a.carry >= 0 && a.carry <= 100)
    assert.doesNotMatch(a.name, / C\d+\//)
    if (i) assert.ok(a.cap <= optimizerAreas[i - 1].cap)
    assert.equal(new URL(spotLink(a), 'http://localhost').searchParams.get('zone'), a.name)
  }
  const favorite = 'Protty Cave'
  const all = capRows(original, { ...target, favorites: [favorite] }, undefined, 0, { order: 'cap', descending: true })
  assert.equal(all[0].area.name, 'Event Horizon')
  assert.ok(all.some((row) => row.starred && row.area.name === favorite))
  for (let i = 1; i < all.length; i++) assert.ok((all[i - 1].area.cap ?? 0) >= (all[i].area.cap ?? 0))
})

test('Effective AP prices each side of both thresholds separately', () => {
  const area = optimizerAreas[0]
  const { initial, cap } = area.band
  near(spotPower(-36, area), 0)
  near(spotPower(initial, area), initial * 0.02)
  near(spotPower(initial + 3, area) - spotPower(initial - 5, area), 3.1)
  near(spotPower(cap + 6, area) - spotPower(cap - 4, area), 4 + (6 * area.carry) / 100)
  near(spotPower(cap + 24, area) - spotPower(cap + 14, area), area.carry / 10)
  const before = { zones: { [area.species]: cap - 1 } }
  const after = { zones: { [area.species]: cap + 9 } }
  near(gainFor(before, after, 'spot', area), 1 + (9 * area.carry) / 100)
})

test('Market, enhancement, crystal, lightstone, reforge, artifact, cup and one-hour proposals are legal, independent edits', () => {
  assert.ok(data.tested > 1000 && changes.length > 100)
  assert.deepEqual(original, frozen)
  const summary = calculate(original)
  assert.equal(data.before.monster, summary.pve)
  assert.equal(data.before.total, summary.common)
  assert.deepEqual(data.before.zones, speciesPower(original, target, summary))
  for (const section of [
    'Equipment',
    'Enhancement',
    'Crystal',
    'Crystal set',
    'Lightstone',
    'Lightstone set',
    'Reforge',
    'Reform',
    'Exchange',
    'Artifact',
    'Cup',
    'Consumable',
  ]) {
    assert.ok(
      changes.some((c) => c.section === section),
      section,
    )
  }
  assert.ok(changes.some((c) => !c.safe))
  for (const row of changes) {
    const checked = readLibrary({ active: row.build.id, builds: [row.build] })
    assert.ok(checked, row.title)
    const result = calculate(row.build)
    assert.equal(row.safe, preservesApDp(summary, result))
    assert.equal(row.after.monster, result.pve)
    assert.equal(row.after.total, result.common)
    assert.deepEqual(row.after.zones, speciesPower(row.build, target, result))
  }
  assert.ok(safe.every((c) => c.safe && c.section !== 'Consumable'))
  assert.ok(
    safe.some((c) => c.section === 'Reforge' && c.after.sheet === summary.sheet && c.after.total > summary.common),
  )
  assert.equal(filterPower(changes, { ...powerDefaults, guard: false, type: 'all' }).length, changes.length)
  assert.deepEqual(original, frozen)
})

test('Silver per AP sorts by incremental gain, distinguishes monster and total AP and never treats missing quotes as free', () => {
  const monster = rankPower(data.before, safe, 'monster')
  const total = rankPower(data.before, safe, 'total')
  assert.notEqual(monster[0].option.key, total[0].option.key)
  for (const [metric, rows] of [
    ['monster', monster],
    ['total', total],
  ]) {
    assert.ok(rows.some((x) => x.ratio != null))
    assert.ok(rows.some((x) => x.ratio == null))
    for (const [i, row] of rows.entries()) {
      assert.ok(row.gain > 0)
      near(row.gain, row.option.after[metric] - data.before[metric])
      if (row.option.cost == null) assert.equal(row.ratio, undefined)
      else near(row.ratio, row.option.cost / row.gain)
      if (i) assert.ok((row.ratio ?? Infinity) >= (rows[i - 1].ratio ?? Infinity))
    }
    const priced = rows.filter((r) => r.ratio != null)
    assert.equal(
      rankPower(data.before, safe, metric, 'cost')[0].option.cost,
      Math.min(...priced.map((r) => r.option.cost)),
    )
    assert.equal(rankPower(data.before, safe, metric, 'gain')[0].gain, Math.max(...priced.map((r) => r.gain)))
  }
  const budget = monster[0].option.cost
  const allowed = filterPower(changes, { ...powerDefaults, budget })
  assert.ok(allowed.length && allowed.every((c) => c.cost <= budget))
  assert.ok(
    filterPower(changes, { ...powerDefaults, query: 'Macalod', type: 'Crystal set' }).every(
      (c) => c.section === 'Crystal set' && c.title.includes('Macalod'),
    ),
  )
})

test('Spot summaries agree with independent per-zone rankings, with species bonuses and unquoted choices', () => {
  const leaders = spotLeaders(data.before, safe)
  assert.equal(leaders.length, optimizerAreas.length)
  assert.ok(new Set(leaders.map((x) => x.best.option.key)).size > 1)
  for (const { area, ap, gap, best } of leaders) {
    assert.equal(ap, data.before.zones[area.species])
    near(gap, area.cap - ap)
    const first = rankPower(data.before, safe, 'spot', 'ratio', area)[0]
    assert.equal(best.option.key, first.option.key)
    near(best.ratio, first.ratio)
    near(best.rawGain, best.option.after.zones[area.species] - ap)
    near(best.gain, spotPower(ap + best.rawGain, area) - spotPower(ap, area))
  }
  assert.ok(
    spotLeaders(
      data.before,
      safe.filter((x) => x.cost == null),
    ).every((x) => !x.best),
  )
})

test('Spot preset uses the same AP as ranked upgrades and preserves sheet, total and defense when locked', () => {
  const area = optimizerAreas.find((a) => a.species === 'kama')
  const t = areaTarget(target, area)
  const options = {
    ...standardSearch,
    categories: ['Lightstones', 'Reforge stones'],
    objective: 'power',
    keepDefense: true,
    useSpotBands: true,
  }
  const out = finish(searchLoadout(original, t, options))
  const projected = loadoutProjection(out.build, t, out.summary, options)
  near(out.base, spotPower(data.before.zones[area.species], area))
  near(projected.effective, out.base + out.gain)
  near(projected.effective, spotPower(speciesPower(out.build, t)[area.species], area))
  assert.ok(out.gain > 0 && out.changes.length > 0)
  assert.ok(preservesApDp(calculate(original), out.summary))
  assert.ok(readLibrary({ active: out.build.id, builds: [out.build] }))
  assert.deepEqual(original, frozen)
})

test('Consumable estimates respect a one-hour shopping list, price overrides and existing inventory', () => {
  const setup = {
    ...original,
    session: { ...original.session, durations: { 9693: 10 }, prices: { 9693: 1500000 }, inventory: { 9693: 4 } },
  }
  const pick = (b) => {
    const scan = finish(scanPower(b, target))
    const row = scan.changes.find((c) => c.section === 'Consumable' && c.build.session.ids.includes(9693))
    return pricePower(b, [row], emptyPrices, engine)[0]
  }
  const row = pick(setup)
  assert.equal(row.cost, 3000000)
  assert.equal(row.lines[0].count, 2)
  assert.ok(!row.build.session.ids.includes(9692))
  assert.equal(row.build.session.minutes, original.session.minutes)
  const free = pick({ ...setup, session: { ...setup.session, inventory: { 9693: 6 } } })
  assert.equal(free.cost, 0)
  assert.match(free.source, /inventory/)
})

test('Caphras costs charge only additional levels and accept a deliberate zero manual price', () => {
  const b = withPiece(templateBuild('empty', 'cap'), 'awake', { key: 'dandelion', level: 5, caphras: 2 })
  const scan = finish(scanPower(b, target))
  const row = scan.changes.find((c) => c.section === 'Caphras' && c.build.gear.awake.caphras === 4)
  assert.ok(scan.request.basic.split(',').includes(String(caphrasId)))
  const quote = (book) => pricePower(b, [row], book, engine)[0]
  const priced = quote({ prices: { [caphrasId]: 3000000 }, variants: {} })
  assert.equal(priced.cost, (556 + 662) * 3000000)
  assert.equal(priced.lines[0].count, 1218)
  assert.equal(priced.title.match(/C4/g).length, 1)
  assert.equal(quote({ ...emptyPrices, manual: { caphras: 0 } }).cost, 0)
  assert.equal(quote(emptyPrices).cost, undefined)
})

test('Kharazad exchanges can rank as free upgrades without mutating the old necklace', () => {
  const b = templateBuild('edana', 'late')
  const scan = finish(scanPower(b, target))
  const trades = pricePower(
    b,
    scan.changes.filter((c) => c.section === 'Exchange'),
    emptyPrices,
    engine,
  )
  const row = trades.find((c) => c.slot === 'necklace')
  assert.equal(row.cost, 0)
  assert.equal(row.build.gear.necklace.key, 'ek-necklace')
  assert.equal(b.gear.necklace.key, 'kh-necklace')
  assert.ok(readLibrary({ active: b.id, builds: [row.build] }))
  assert.equal(rankPower(scan.before, trades, 'monster')[0].ratio, 0)
})

test('Multi-grade upgrades in the optimizer consume the entire cost range, including recovery', () => {
  const row = changes.find((c) => c.section === 'Enhancement' && c.slot === 'awake' && c.build.gear.awake.level === 7)
  const route = engine.forStep({ slot: 'awake', from: original.gear.awake, to: row.build.gear.awake })
  assert.equal(route.selected.length, 3)
  assert.equal(row.cost, Math.round(route.cost.total))
  assert.ok(row.cost > route.selected.at(-1).level.total)
  const partial = upgradeForecast(original.cls, makeContext({ ...book, primordial: undefined }))
  const missing = pricePower(original, [row], prices, partial)[0]
  assert.equal(missing.cost, undefined)
  assert.ok(missing.missing.length)
})

test('Fiery reform spends one heart and carries non-contiguous reforge slots to the new weapon', () => {
  const equipped = { ...original.gear.awake, reforges: [0, 1], reforgeSlots: [1, 4] }
  const b = withPiece(original, 'awake', equipped)
  const scan = finish(scanPower(b, target))
  const row = scan.changes.find((r) => r.section === 'Reform' && r.slot === 'awake')
  assert.ok(scan.request.basic.split(',').includes('9771'))
  assert.match(row.title, /Fiery Sovereign Greatsword/)
  assert.equal(row.build.gear.awake.level, equipped.level)
  assert.deepEqual(row.build.gear.awake.reforges, equipped.reforges)
  assert.deepEqual(row.build.gear.awake.reforgeSlots, equipped.reforgeSlots)
  assert.equal(pricePower(b, [row], prices, engine)[0].cost, 4510000000)
  assert.equal(pricePower(b, [row], emptyPrices, engine)[0].cost, undefined)
  assert.ok(readLibrary({ active: b.id, builds: [row.build] }))
})

test('Exchange candidates price the exact base grades and account for the equipped ingredient only once', () => {
  let b = withPiece({ ...templateBuild('empty', 'trades'), spec: 'Succession' }, 'main', { key: 'bs-main', level: 5 })
  b = withPiece(b, 'ring1', { key: 'deb-ring', level: 5 })
  const scan = finish(scanPower(b, target))
  const inputs = scan.changes.filter((x) => x.section === 'Exchange')
  const rows = pricePower(
    b,
    inputs,
    { prices: {}, variants: { '715001:20': 19000000000, '12094:4': 8200000000, '12094:5': 53000000000 } },
    engine,
  )
  assert.ok(scan.request.variants.split(',').includes('715001'))
  assert.equal(rows.find((c) => c.slot === 'main').cost, 19000000000)
  assert.equal(rows.find((c) => c.slot === 'ring1').cost, 0)
  assert.equal(rows.find((c) => c.slot === 'ring2' && c.build.gear.ring2.level === 9).cost, 53000000000)
  assert.equal(rows.find((c) => c.slot === 'ring2' && c.build.gear.ring2.level === 5).cost, 8200000000)
  const missing = pricePower(b, inputs, emptyPrices, engine)
  assert.equal(missing.find((c) => c.slot === 'main').cost, undefined)
  assert.equal(missing.find((c) => c.slot === 'ring1').cost, 0)
})

test('The one-change threshold quote minimizes actual silver among options that reach the target', () => {
  const area = optimizerAreas[0]
  const before = { zones: { [area.species]: area.cap - 10 } }
  const change = (gain, cost) => ({ after: { zones: { [area.species]: area.cap - 10 + gain } }, cost, key: gain })
  const options = [change(2, 1), change(12, 100), change(60, 106), change(400, undefined)]
  const ranked = rankPower(before, options, 'spot', 'ratio', area)
  assert.equal(ranked[0].option.cost, 1)
  const threshold = cheapestThreshold(before, ranked, area)
  assert.equal(threshold.target, area.cap)
  assert.equal(threshold.best.option.cost, 100)
  assert.equal(cheapestThreshold(before, ranked.slice(0, 1), area), undefined)
  const initial = { zones: { [area.species]: area.band.initial - 2 } }
  assert.equal(cheapestThreshold(initial, ranked.slice(0, 1), area).target, area.band.initial)
  assert.equal(cheapestThreshold({ zones: { [area.species]: area.cap } }, ranked, area), undefined)
})

test('Choosing the per-zone attack index also applies the initial contribution and overflow bands', () => {
  const area = optimizerAreas[0]
  const t = areaTarget(target, area)
  const options = {
    ...standardSearch,
    categories: ['Reforge stones'],
    objective: 'output',
    keepDefense: true,
    useSpotBands: true,
  }
  const out = finish(searchLoadout(original, t, options))
  const p = loadoutProjection(out.build, t, out.summary, options)
  near(p.effective, spotPower(p.raw, area))
  near(p.index, out.base + out.gain)
})
