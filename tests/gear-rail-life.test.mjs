import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'

const { blankBuild, calculate } = await import('../src/features/gear/build.ts')
const { lifeCatalog } = await import('../src/features/gear/lifeBuilderItems.ts')
const { emptyLifeGear } = await import('../src/features/gear/lifeGear.ts')
const { equipLife, setLifeSockets } = await import('../src/features/gear/lifeBuilderModel.ts')
const { railStats } = await import('../src/features/gear/railModel.ts')
const { masteryTotal } = await import('../src/features/gear/railMastery.ts')
const { railRequests, railSilver } = await import('../src/features/gear/railSilver.ts')

function lifeBuild() {
  const b = { ...blankBuild('Build #2', 'life'), kind: 'life' }
  let gear = { ...emptyLifeGear, skill: 'Gathering' }
  for (const [name, level] of [
    ["Manos Sailor's Clothes", 20],
    ["Sethra's Artifact - Sailing Mastery", 0],
    ["Manos Gatherer's Clothes", 20],
    ['Preonne Ring', 5],
    ["Khan's Heart: Life", 0],
    ['Caphras - Journal of Nature', 0],
    ['Evergreen Orb', 15],
  ]) {
    const item = lifeCatalog.find((item) => item.name === name)
    const skill = name.includes('Sailing Mastery') ? 'Sailing' : (item.skill ?? 'Gathering')
    gear = equipLife(gear, skill, item.slot, item, level)
  }
  b.lifeGear = gear
  return b
}

test('life stats use the active skill, each dialog previews its own skill, and neither switches the build', () => {
  const b = lifeBuild(),
    s = calculate(b)
  const groups = railStats(b, s)
  const rows = Object.fromEntries(groups.flatMap((g) => g.rows.map((r) => [r.name, r.value])))
  assert.deepEqual(
    groups.map((g) => g.name),
    ['Bonuses', 'Enhancement', 'Mastery', 'Life', 'Other'],
  )
  assert.deepEqual(
    groups.map((g) => g.rows.length),
    [1, 3, 23, 7, 1],
  )
  for (const [name, n] of Object.entries({
    'Damage Reduction Rate': 11,
    'Movement Level': 3,
    'Gathering Level': 2,
    'Fishing Level': 2,
    'All Mastery': 135,
    'Gathering Mastery': 535,
    'Hoe Mastery': 535,
    'Pickaxe Mastery': 535,
    'Sailing Mastery': 135,
    'Grinding Mastery': 135,
    'Trading Mastery': 135,
    'Life EXP': 110,
    'Gathering Time': 3,
    'Gathering Item Drop Rate': 12,
    'Cooking Time': -1.3,
    'Alchemy Time': -1.3,
    'Processing Success Rate': 13,
    'Gathering EXP': 40,
    'Weight Limit': 534,
  }))
    assert.equal(rows[name], n, name)
  assert.equal(masteryTotal(b, s, 'gathering'), 535)
  assert.equal(masteryTotal(b, s, 'sailing'), 545)
  assert.equal(masteryTotal(b, s, 'fishing'), 135)
  assert.equal(b.lifeGear.skill, 'Gathering')
})

test('tool mastery stays specific and the gathering time floor is itemized', () => {
  const b = lifeBuild()
  for (const name of ['Manos Lumbering Axe', 'Manos Hoe']) {
    const item = lifeCatalog.find((item) => item.name === name)
    b.lifeGear = equipLife(b.lifeGear, 'Gathering', item.slot, item, 0)
  }
  const rows = railStats(b, calculate(b)).flatMap((group) => group.rows)
  const value = (name) => rows.find((r) => r.name === name).value
  assert.equal(value('Hoe Mastery'), 540)
  assert.equal(value('Lumbering Axe Mastery'), 540)
  assert.equal(value('Pickaxe Mastery'), 535)
  assert.equal(value('Gathering Time'), 1)
  assert.equal(rows.find((r) => r.name === 'Gathering Item Drop Rate').parts.length, 2)
})

test('life-specific socket effects retain their percent suffix and bundled image', () => {
  const b = lifeBuild()
  b.lifeGear = { ...setLifeSockets(b.lifeGear, 'Sailing', [-1, 0, 0, 0]), skill: 'Sailing' }
  const rows = railStats(b, calculate(b)).flatMap((group) => group.rows)
  const disrupt = rows.find((row) => row.name === 'Special Attack Evasion Rate')
  assert.equal(disrupt.value, 1)
  assert.equal(disrupt.unit, '%')
  assert.match(disrupt.parts[0].image, /760004/)
  assert.ok(!railRequests(b).basic.includes('-1'))
})

test('life Silver prices shared slots once, includes inactive loadouts and nests lightstones under the equipped artifact', () => {
  const b = lifeBuild()
  assert.deepEqual(railRequests(b), { basic: '4987,5000,44195,45514,705032,705517,705535', variants: '705032,705517,705535,933601' })
  const book = {
    prices: { 45514: 3970 },
    variants: { '705535:5': 50000, '705032:20': 36000, '705517:20': 40500, '933601:15': 41900 },
  }
  const result = railSilver(b, book)
  assert.deepEqual(
    result.groups.map((g) => [g.name, g.total]),
    [
      ['Shared', 95870],
      ['Gathering', 40500],
      ['Sailing', 36000],
    ],
  )
  assert.equal(result.total, 172370)
  assert.equal(result.missing, 0)
  assert.equal(result.groups[0].items.find((i) => i.name === 'Evergreen Orb').mark, '+15')
  b.lifeGear = setLifeSockets(b.lifeGear, 'Sailing', [764002, 0, 0, 0])
  b.crystals[0] = 15741
  assert.deepEqual(railRequests(b), { basic: '4987,5000,15741,44195,45514,705032,705517,705535,764002', variants: '705032,705517,705535,933601' })
  const expanded = railSilver(b, { ...book, prices: { ...book.prices, 764002: 22, 15741: 378 } })
  assert.equal(expanded.total, 172770)
  assert.equal(expanded.preset.total, 378)
  assert.equal(expanded.groups[2].items.length, 2)
  assert.equal(expanded.groups[2].items[1].total, 22)
  assert.equal(expanded.groups[2].items[1].lines[0].label, 'Lightstones')
})
