import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'

const gear = (file) => import('../src/features/gear/' + file + '.ts')
const { blankBuild, calculate } = await gear('build')
const { equipmentRows, compareCosts } = await gear('comparisonRows')
const { silverOverview } = await gear('comparisonSilver')
const { railRequests, railSilver } = await gear('railSilver')
const { emptyLifeGear } = await gear('lifeGear')
const { lifeOptions } = await gear('lifeBuilderItems')
const { equipLife, setLifeSockets } = await gear('lifeBuilderModel')
const { screenshotDefaults, screenshotData, screenshotSilver } = await gear('screenshot')
const { screenshotSources } = await gear('screenshotCanvas')
const { plannedLightstones } = await gear('plannedStones')

// EU guest builder, 30 December 2026. Amplified The Wild: Edania with a
// non-market artifact on the left and the right artifact slot empty.
const kit = [758221, 758221, 758221, 766101]
const book = { prices: { 758221: 1_190_000_000, 766101: 1_960_000_000 }, variants: {} }
const blank = () => blankBuild('Test', 'blank')
const image = (b) => screenshotData(b, calculate(b), screenshotDefaults)

test('equipping the second artifact transfers 3.15 B into Artifacts without changing the 5.53 B total', () => {
  const b = blank()
  b.artifacts = ['marsh-meleeAp', '']
  b.stones = [...kit]
  const result = railSilver(b, book)
  assert.equal(result.total, 5_530_000_000)
  assert.equal(result.planned.total, 3_150_000_000)
  assert.deepEqual(result.shares, [{ name: 'Artifacts', value: 2_380_000_000, percent: 100 }])
  assert.equal(result.groups.find((g) => g.name === 'Artifacts').items[1].empty, true)
  assert.equal(calculate(b).stats.edania, 14)
  const comparison = compareCosts(b, blank(), book, true)
  const overview = silverOverview(comparison)
  assert.deepEqual(
    overview.rows.map((r) => [r.key, r.left.price ?? r.left.partial]),
    [['artifact0', 2_380_000_000]],
  )
  assert.equal(overview.left.find((r) => r.group === 'Lightstones').value, result.total)
  assert.equal(comparison.left.total.value, result.total)
  assert.deepEqual(
    image(b).gear.plannedStones.map((o) => [o.index, o.id]),
    [
      [2, 758221],
      [3, 766101],
    ],
  )
  b.artifacts[1] = 'marsh-meleeAp'
  assert.equal(railSilver(b, book).total, result.total)
  assert.equal(railSilver(b, book).planned.total, 0)
  assert.equal(railSilver(b, book).shares[0].value, result.total)
  assert.equal(calculate(b).stats.edania, 36)
  assert.equal(image(b).gear.plannedStones.length, 0)
  b.artifacts[1] = ''
  b.stones = [758221, 758221, 0, 0]
  assert.equal(railSilver(b, book).total, 2_380_000_000)
})

test('Lifeskill totals include plans across every discipline while the image shows only the chosen one', () => {
  const b = { ...blank(), kind: 'life' }
  const gathering = setLifeSockets(emptyLifeGear, 'Gathering', [0, 0, 758221, 766101])
  b.lifeGear = { ...gathering, skill: 'Gathering' }
  assert.equal(railRequests(b).basic, '758221,766101')
  const only = railSilver(b, book)
  assert.deepEqual([only.empty, only.total, only.shares], [false, 3_150_000_000, []])
  assert.equal(screenshotSilver(b, book), '3,150,000,000')
  assert.equal(image(b).details.length, 0)
  assert.deepEqual(
    image(b).gear.plannedStones.map((o) => o.index),
    [2, 3],
  )
  const item = lifeOptions('artifact1', 'Cooking').find((o) => o.name === "Sethra's Artifact - Life EXP")
  const cooking = setLifeSockets(equipLife(gathering, 'Cooking', 'artifact1', item), 'Cooking', [...kit])
  b.lifeGear = { ...cooking, skill: 'Cooking' }
  const one = railSilver(b, book)
  assert.equal(one.total, 8_680_000_000)
  assert.equal(one.planned.total, 6_300_000_000)
  assert.deepEqual(one.shares, [{ name: 'Cooking', value: 2_380_000_000, percent: 100 }])
  assert.equal(image(b).gear.plannedStones.length, 2)
  assert.equal(equipmentRows(b).filter((o) => o.inactive && o.group.endsWith(' gear')).length, 4)
  b.lifeGear = equipLife(b.lifeGear, 'Cooking', 'artifact2', item)
  const two = railSilver(b, book)
  assert.equal(two.total, one.total)
  assert.deepEqual(two.shares, [{ name: 'Cooking', value: 5_530_000_000, percent: 100 }])
  assert.equal(image(b).gear.plannedStones.length, 0)
  const comparison = compareCosts(b, blank(), book, true)
  assert.equal(comparison.left.total.value, two.total)
  assert.equal(silverOverview(comparison).rows.length, 2)
  assert.equal(silverOverview(comparison).left.find((o) => o.group === 'Lightstones').value, two.total)
})

test('a sparse plan preserves the second socket, exact artwork and unpriced status without requesting a bound ID', () => {
  for (const kind of ['combat', 'life']) {
    const b = { ...blank(), kind }
    const stones = [0, -1, 0, 0]
    if (kind === 'life') b.lifeGear = setLifeSockets(emptyLifeGear, 'Gathering', stones)
    else b.stones = stones
    const pending = plannedLightstones(b)
    assert.deepEqual(
      pending.map((o) => [o.index, o.id, o.icon]),
      [[1, undefined, 760004]],
    )
    assert.equal(railRequests(b).basic, '')
    assert.equal(railSilver(b, book).missing, 1)
    assert.equal(screenshotSilver(b, book), 'Unpriced')
    assert.ok(screenshotSources(image(b)).includes('/gear/items/760004.webp'))
    assert.equal(image(b).gear.plannedStones[0].index, 1)
  }
})

test('Cooking exports the knot before the orb, then the tool, with the third planned stone on the wheel alone', () => {
  let g = { ...emptyLifeGear, skill: 'Cooking' }
  for (const slot of ['orb', 'ladle', 'armor', 'knot', 'artifact1']) {
    const item = lifeOptions(slot, 'Cooking')[0]
    assert.ok(item, slot)
    g = equipLife(g, 'Cooking', slot, item, item.max)
  }
  const b = { ...blank(), kind: 'life', lifeGear: setLifeSockets(g, 'Cooking', [762004, 762005, 758001, 0]) }
  const shot = image(b)
  assert.deepEqual(
    shot.details.map((item) => item.slot),
    ['armor', 'artifact1', 'knot', 'orb', 'ladle'],
  )
  assert.deepEqual(
    shot.details[1].children.map((c) => c.id),
    [762004, 762005],
  )
  assert.deepEqual(
    shot.gear.plannedStones.map((s) => [s.index, s.id]),
    [[2, 758001]],
  )
  assert.ok(screenshotSources(shot).includes('/gear/items/758001.webp'))
  b.lifeGear.skill = 'Fishing'
  assert.equal(image(b).gear.plannedStones.length, 0)
  assert.ok(!screenshotSources(image(b)).includes('/gear/items/758001.webp'))
})
