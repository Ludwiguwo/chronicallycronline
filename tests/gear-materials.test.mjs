import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, withClass } = await gear('build')
const { includeVariants } = await gear('pricing')
const { compactSilver, railSilver } = await gear('railSilver')
const { priceRoute } = await gear('progressionCosts')
const { valuationRows } = await gear('valuation')
const { screenshotSilver } = await gear('screenshot')
const { quote, materials, materialIcon } = await import('../src/features/enhance/prices.ts')
const { gearItemUrl } = await gear('itemArtwork')
const data = JSON.parse(readFileSync(new URL('../docs/sources/gear-material-checks.json', import.meta.url)))
const { prices, variants, region, fields, listed } = data
const book = { prices, region, variants: { ...variants } }
includeVariants(
  book,
  listed.map(([id, sid, minEnhance, maxEnhance, basePrice]) => ({
    id,
    sid,
    minEnhance,
    maxEnhance,
    basePrice,
  })),
)
const agent = () => withClass(blankBuild('Price check', 'id'), 'Agent')
const rows = (b, inputs) => railSilver(b, inputs).groups.flatMap((group) => group.items)

test('each of the 19 public fields has the observed initial quote and verified artwork', () => {
  assert.equal(new Set(fields.map(([, key]) => key)).size, 19)
  for (const [, key, value] of fields) {
    const current = quote(key, {}, prices)
    if (key === 'dim') assert.equal(current.source, 'Unpriced')
    else assert.equal(current.value, value, key)
    assert.equal(quote(key, { [key]: 0 }, prices).value, 0)
    const icon = materialIcon(materials[key])
    assert.ok(icon)
    const path = gearItemUrl(icon)
    assert.ok(path.startsWith('/gear/items/'), path)
    assert.ok(readFileSync(new URL('../public' + path, import.meta.url)).length > 0)
  }
})

test('EU Agent reproduces the nine baseline values and all 19 independent price controls', () => {
  const b = agent()
  b.gear = structuredClone(data.gear)
  const keys = Object.fromEntries(fields)
  const edited = new Set()
  assert.equal(data.controls.length, 25)
  assert.equal(data.order.length, 9)
  for (const [changes, readings] of data.controls) {
    const manual = Object.fromEntries(
      Object.entries(changes).map(([field, value]) => {
        edited.add(field)
        return [keys[field], value]
      }),
    )
    const inputs = { ...book, manual }
    const report = railSilver(b, inputs)
    assert.equal(report.missing, 0)
    const byName = new Map(report.groups.flatMap((group) => group.items).map((row) => [row.name, row]))
    for (const [index, name] of data.order.entries()) {
      const actual = compactSilver(byName.get(name).total)
      assert.equal(actual, readings[index], name + ' ' + JSON.stringify(changes))
    }
    assert.equal(screenshotSilver(b, inputs), report.total.toLocaleString('en-US'))
    assert.equal(
      valuationRows(b, inputs, true, {}).reduce((sum, r) => sum + r.price, 0),
      report.total,
    )
  }
  assert.deepEqual(edited, new Set(Object.keys(keys)))
})

test('every exchangeable Kharazad and Ekleta grade follows the public price changes across six Cron prices', () => {
  const b = agent()
  let count = 0
  for (const [cron, slot, key, expected] of data.accessories) {
    const inputs = { ...book, manual: { cron } }
    const kh = key.startsWith('kh-')
    assert.equal(expected.length, kh ? 6 : 11)
    for (const [i, value] of expected.entries()) {
      const level = i + (kh ? 5 : 0)
      b.gear = { [slot]: { key, level } }
      const item = rows(b, inputs).find((row) => row.key === slot)
      const actual = compactSilver(item.total)
      assert.equal(item.missing, 0)
      assert.equal(actual, value, [cron, slot, key, level].join(' '))
      if (!kh) {
        const viaDec = level >= 4 && cron <= 500000
        assert.equal(item.lines[0].detail.includes('DEC Kharazad → TET Ekleta'), viaDec)
        if (viaDec) assert.match(item.lines[1].detail, /Excludes Dawn Black Stone/)
      }
      count++
    }
  }
  assert.equal(count, 408)
})

test('DEC exchange is shared with replacement estimates, respects a Dawn override and cannot buy a lower grade', () => {
  const b = agent()
  const slot = 'ring1'
  const to = { key: 'ek-ring', level: 4 }
  const inputs = { ...book, manual: { cron: 0 } }
  const cost = (piece, prices) =>
    priceRoute('Succession', prices, 'expected')({ slot, to: piece, build: b, delta: { ap: 1, dp: 0, aap: 0 } })
  const quote = cost(to, inputs)
  assert.equal(compactSilver(quote.cost), '56.33 B')
  assert.match(quote.source, /TET Deboreka Ring · DEC Kharazad → TET Ekleta/)
  assert.deepEqual(quote.excluded, ['Dawn Black Stone'])
  assert.equal(quote.url, '/market/item/12094/4')
  assert.equal(compactSilver(cost({ ...to, level: 3 }, inputs).cost), '97.77 B')
  const expensive = cost(to, { ...inputs, manual: { cron: 0, dawnStone: 500e9 } })
  assert.doesNotMatch(expensive.source, /DEC Kharazad/)
  assert.ok(expensive.cost > quote.cost)
  assert.deepEqual(expensive.excluded, [])
  b.gear[slot] = { ...to, price: 0 }
  assert.equal(railSilver(b, inputs).total, 0)
})

test('Silver matches 1,178 Warrior quotes including changes to the chosen starting stacks', () => {
  const { batches } = JSON.parse(readFileSync(new URL('../docs/sources/gear-stack-checks.json', import.meta.url)))
  let count = 0
  for (const { initial, variants, gear, checks } of batches) {
    const b = blankBuild('Starting stacks', 'id')
    b.gear = Object.fromEntries(gear.map(([slot, key, level]) => [slot, { key, level }]))
    for (const [changes, expected] of checks) {
      const inputs = { region: 'EU', prices: {}, variants, manual: { ...initial, ...changes } }
      const bySlot = new Map(rows(b, inputs).map((row) => [row.key, row]))
      for (const [i, [slot, key]] of gear.entries()) {
        const row = bySlot.get(slot)
        const label = key + ' ' + JSON.stringify(changes)
        assert.equal(row.missing, 0, label)
        assert.equal(compactSilver(row.total), expected[i], label)
        count++
      }
    }
  }
  assert.equal(count, 1178)
})

test('a change in the second-cheapest sample can move the selected upgrade outside the earlier range', () => {
  const { batches } = JSON.parse(readFileSync(new URL('../docs/sources/gear-stack-checks.json', import.meta.url)))
  const { initial, variants } = batches[1]
  const b = blankBuild('PEN Edana', 'id')
  b.gear.helmet = { key: 'edana-helmet', level: 5 }
  function lastStack(overrides) {
    const manual = { ...initial, memory: 2720000, primordial: 38900000, ...overrides }
    const item = rows(b, { prices: {}, variants, manual }).find((row) => row.key === 'helmet')
    return item.lines.find((line) => line.kind === 'upgrade').stacks.at(-1)
  }
  assert.equal(lastStack({ refined: 2068390000 }), 156)
  assert.equal(lastStack({ refined: 2068400000 }), 130)
  assert.equal(lastStack({ primordial: 37839400 }), 156)
  assert.equal(lastStack({ primordial: 37839500 }), 140)
  assert.equal(lastStack({ primordial: 42564000 }), 130)
  assert.equal(lastStack({ primordial: 42565000 }), 156)
})
