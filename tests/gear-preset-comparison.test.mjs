import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, calculate } = await gear('build')
const { readGarmothPreset, garmothPresetCode } = await gear('presetCodes')
const { comparePresets, pairedStats, crystalStacks } = await gear('presetDifferences')
const { exampleLoadout } = await gear('loadoutPresets')
const blank = () => blankBuild('Test', 'fixture')
const read = (value) => readGarmothPreset({ name: 'Upper corners', export: value }, blank()).build
const gems = { 1: 15672, 3: 15672, 4: 15677, 7: 15677, 15: 15641, 30: 15281 }
const stats = (result) => result.groups.flatMap((group) => group.rows)
const values = (result) => Object.fromEntries(stats(result).map((row) => [row.label, row.diff]))
const gearPrices = { 15672: 110000000, 15677: 550000000 }
test('preset comparison includes planned crystals, separates inactive copies and counts sets once', () => {
  const left = read(gems),
    right = blank()
  const b = blank()
  b.gear.ring2 = { key: 'ek-ring', level: 0 }
  b.unlocks.outfit = true
  const result = comparePresets('crystals', left, right, b, gearPrices)
  assert.equal(result.a.cost, 1320000000)
  assert.equal(result.a.missing, 2)
  assert.deepEqual([result.higher, result.lower, result.equal], [6, 1, 0])
  assert.deepEqual(values(result), {
    'Hidden AP': 21,
    'Hidden Damage Reduction': -4,
    'Health Points': 350,
    'Critical Hit Damage': 22,
    'Extra AP Against Monsters': 10,
    'Movement Level': 2,
    'Skill EXP': 10,
  })
  assert.deepEqual(result.a.items, [
    { id: -4, count: 1 },
    { id: -1, count: 1 },
    { id: 15672, count: 1 },
    { id: 15677, count: 2 },
    { id: 15672, count: 1, inactive: true },
  ])
  assert.equal(result.first.length, 4)
  assert.equal(result.second.length, 0)
  assert.equal(result.shared.length, 0)
  const applied = calculate({ ...b, crystals: left.crystals })
  assert.equal(applied.sources.Crystals.ap, 19)
  assert.equal(applied.sources.Crystals.critDmg, 10)
  assert.deepEqual(
    crystalStacks(left.crystals).map((r) => r.count),
    [1, 1, 2, 2],
  )
})
test('swap preserves stat order, counts genuine differences and splits shared quantities', () => {
  const left = read(gems),
    right = read({ 4: 15672, 15: 15641 })
  const copy = structuredClone([left, right])
  const a = comparePresets('crystals', left, right, left, gearPrices)
  const b = comparePresets('crystals', right, left, left, gearPrices)
  assert.deepEqual(a.shared, [
    { id: 15672, count: 1 },
    { id: -1, count: 1 },
  ])
  assert.deepEqual(a.first, b.second)
  assert.deepEqual(a.second, b.first)
  assert.equal(a.cost, -b.cost)
  assert.equal(a.higher, b.lower)
  assert.equal(a.lower, b.higher)
  assert.equal(a.equal, 1)
  assert.deepEqual(
    stats(a).map((r) => r.key),
    stats(b).map((r) => r.key),
  )
  assert.deepEqual(
    stats(a).map((r) => r.diff),
    stats(b).map((r) => -r.diff || 0),
  )
  assert.deepEqual([left, right], copy)
  assert.equal(new Set(pairedStats({ jump: 3, jumpMeters: 0.5 }, {}).flatMap((g) => g.rows.map((r) => r.key))).size, 2)
})
test('the 180 and 120 minute villas give 21 identical effect rows but two different items', () => {
  const left = read('43706,9692,795,761879'),
    right = exampleLoadout(blank(), 'consumables')
  const quotes = { 795: 1500000, 9692: 200000, 9691: 154000 }
  const a = comparePresets('consumables', left, right, right, quotes)
  assert.deepEqual([a.higher, a.lower, a.equal, a.cost], [0, 0, 21, 0])
  assert.deepEqual(a.first, [{ id: -1, count: 1 }])
  assert.deepEqual(a.second, [{ id: -16, count: 1 }])
  assert.equal(a.shared.length, 3)
  const seafood = read('43706,9691,795,761879')
  const b = comparePresets('consumables', seafood, right, right, quotes)
  assert.deepEqual([b.higher, b.lower, b.equal, b.cost], [6, 16, 6, -23000])
  assert.equal(values(b)['Cooking Time'], -0.6)
  assert.equal(values(b)['Weight Limit'], 150)
  assert.equal(b.shared.length, 2)
  seafood.session.durations[9691] = 60
  right.session.prices[9691] = 40000
  assert.equal(comparePresets('consumables', seafood, right, right, quotes).cost, -60000)
})
test('export of legacy active and dormant sockets uses matching numbered Dawn slots', () => {
  const b = blank()
  delete b.unlocks.numberedDawn
  b.gear.ring2 = { key: 'ek-ring', level: 1 }
  b.crystals[17] = 15270
  b.crystals[20] = -4
  const json = JSON.parse(garmothPresetCode(b, 'crystals'))
  assert.deepEqual(json.export, { 30: 15281, 31: 15270 })
  const received = readGarmothPreset(json, b).build
  assert.equal(received.unlocks.numberedDawn, true)
  assert.deepEqual(calculate({ ...received, gear: b.gear }).sources.Crystals, calculate(b).sources.Crystals)
})
