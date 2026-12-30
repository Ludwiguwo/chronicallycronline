import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const gear = (file) => import('../src/features/gear/' + file + '.ts')
const { blankBuild, templateBuild, templates } = await gear('build')
const { compareCosts } = await gear('comparisonRows')
const { silverOverview, priceMark } = await gear('comparisonSilver')
const { enhanceMark, reforgeIcon, cups } = await gear('equipment')
const { caphrasDetails } = await gear('enhancing')
const { artifactByKey } = await gear('lightstones')
const { pieceByKey } = await gear('equipment')
const { equipLife, setLifeSockets } = await gear('lifeBuilderModel')
const { emptyLifeGear } = await gear('lifeGear')
const { lifeOptions } = await gear('lifeBuilderItems')
const empty = () => blankBuild('Build #1', 'build')
const book = { prices: {}, variants: {} }

test('the Silver price list uses market marks while each wheel retains the original enhancement', () => {
  const b = empty()
  for (const [slot, key, level, overlay, price] of [
    ['main', 'sov-main', 3, 'III', '+3'],
    ['main', 'sov-main', 10, 'X', '+10'],
    ['helmet', 'edana-helmet', 7, 'VII', '+7'],
    ['helmet', 'labreska', 2, 'II', '+2'],
    ['main', 'bs-main', 3, 'III', 'III'],
    ['ring1', 'kh-ring', 5, 'V', 'V'],
    ['ring1', 'kh-ring', 10, 'X', 'X'],
    ['main', 'sov-main', 0, '', ''],
  ]) {
    const piece = { key, level }
    b.gear[slot] = piece
    assert.equal(enhanceMark(piece), overlay)
    assert.equal(priceMark(b, slot, overlay), price)
    assert.equal(priceMark(b, slot + '-r2', undefined), undefined)
  }
})

test('Caphras, sparse reforges, cups and Lightstones are included once in their parent slot and once in the category ledger', () => {
  const b = empty()
  const cup = cups.find((o) => o.type === 'ring')
  b.gear = {
    helmet: { key: 'edana-helmet', level: 7, price: 170 },
    chest: { key: 'dim', level: 5, price: 0, caphras: 10 },
    main: { key: 'sov-main', level: 8, price: 480, reforges: [2], reforgeSlots: [3] },
    ring2: { key: 'kh-ring', level: 5, price: 220, cup: cup.id },
  }
  b.artifacts = ['', 'kabua']
  b.stones = [0, 0, 758010, 758011]
  b.crystals[0] = 15672
  const prices = {
    ...book,
    manual: { caphras: 1 },
    prices: { 820955: 135, [cup.id]: 27, [artifactByKey.get('kabua').id]: 407, 758010: 190, 758011: 6, 15672: 77 },
  }
  const result = compareCosts(b, empty(), prices)
  const compact = silverOverview(result)
  const cost = (key) => compact.rows.find((r) => r.key === key)?.left
  assert.deepEqual(
    compact.rows.map((r) => r.key),
    ['main', 'helmet', 'chest', 'ring2', 'artifact1'],
  )
  assert.equal(cost('chest').price, caphrasDetails(pieceByKey.get('dim'), b.gear.chest).stones)
  assert.equal(cost('main').price, 615)
  assert.equal(cost('main').parts[1].key, 'main-r3')
  assert.equal(cost('main').parts[1].art, reforgeIcon(2))
  assert.equal(cost('ring2').price, 247)
  assert.equal(cost('artifact1').price, 603)
  assert.deepEqual(
    compact.left.map((g) => [g.group, g.value, g.missing]),
    [
      ['Gear', 1304, 0],
      ['Caphras', 8260, 0],
      ['Crystals', 77, 0],
      ['Reforge stones', 135, 0],
      ['Lightstones', 196, 0],
    ],
  )
  assert.equal(
    compact.left.reduce((n, r) => n + r.value, 0),
    result.left.total.value,
  )
  assert.equal(compact.rows.reduce((n, r) => n - r.delta, 0) + 77, result.left.total.value)
  assert.ok(compact.rows.every((r) => r.changed))
  assert.deepEqual(result.left.buffs.rows, [])
})

test('incomplete socket prices do not make a misleading known difference and zero is a valid override', () => {
  const a = empty(),
    b = empty()
  a.gear.main = { key: 'sov-main', level: 3, price: 0 }
  b.gear.main = { key: 'sov-main', level: 3, price: 0, reforges: [11], reforgeSlots: [4] }
  const partial = silverOverview(compareCosts(a, b, book))
  const row = partial.rows[0]
  assert.equal(row.left.price, 0)
  assert.equal(row.right.price, undefined)
  assert.equal(row.right.partial, 0)
  assert.equal(row.changed, true)
  assert.equal(row.delta, undefined)
  assert.equal(partial.right[3].missing, 1)
  b.gear.main = { key: 'sov-main', level: 3, price: 0 }
  assert.deepEqual(
    silverOverview(compareCosts(a, b, book)).rows.map((r) => [r.delta, r.changed]),
    [[0, false]],
  )
})

test('artifacts in different Lifeskill tabs keep their own Lightstone pairs and imagery', () => {
  const b = { ...empty(), kind: 'life' }
  let loadout = emptyLifeGear
  for (const [skill, slot, stones] of [
    ['Gathering', 'artifact2', [0, 0, 758010, 758011]],
    ['Cooking', 'artifact1', [758011, 0, 0, 0]],
  ]) {
    const item = lifeOptions(slot, skill).find((o) => o.id === 933501)
    assert.ok(item)
    loadout = equipLife(loadout, skill, slot, item)
    loadout = setLifeSockets(loadout, skill, stones)
  }
  b.lifeGear = loadout
  const comparison = compareCosts(empty(), b, { ...book, prices: { 933501: 110, 758010: 210, 758011: 311 } })
  const summary = silverOverview(comparison)
  const amounts = Object.fromEntries(summary.rows.map((r) => [r.key, r.right.price]))
  assert.equal(amounts['life-Gathering-artifact2'], 631)
  assert.equal(amounts['life-Cooking-artifact1'], 421)
  assert.ok(summary.rows.every((row) => row.right.image || row.right.art))
  assert.equal(
    summary.right.reduce((sum, c) => sum + c.value, 0),
    1052,
  )
})

test('slot totals and category totals reconcile the complete bill across the supplied examples', () => {
  for (const id of Object.keys(templates)) {
    const comparison = compareCosts(templateBuild(id), empty(), book, true)
    const result = silverOverview(comparison)
    const total = result.left.reduce((sum, row) => sum + row.value, 0)
    assert.equal(total, comparison.left.total.value, id)
    assert.equal(
      result.left.reduce((sum, row) => sum + row.missing, 0),
      comparison.left.total.missing,
      id,
    )
    assert.equal(
      result.left.reduce((sum, row) => sum + row.count, 0),
      comparison.left.rows.length,
      id,
    )
    assert.equal(
      total,
      result.rows.reduce((sum, row) => sum + (row.left?.price ?? row.left?.partial ?? 0), 0) + result.left[2].value,
      id,
    )
  }
})
