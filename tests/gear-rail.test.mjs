import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { classNames } = await import('../src/lib/classes.ts')
const { blankBuild, calculate, templateBuild, templates } = await import('../src/features/gear/build.ts')
const { classBonuses, magicDrAdjustment } = await import('../src/features/gear/railBase.ts')
const { statKeys } = await import('../src/features/gear/stats.ts')
const { railCaps } = await import('../src/features/gear/railCaps.ts')
const { railMastery, railSkills, masteryTotal } = await import('../src/features/gear/railMastery.ts')
const { railStats, favoriteOrder, filterStats, formatStat, statRowKey } = await import('../src/features/gear/railModel.ts')
const { equipmentFor } = await import('../src/features/gear/equipment.ts')
const { arenaByKey, arenaIconId } = await import('../src/features/gear/solare.ts')

const blank = () => blankBuild('Build #1', 'id')
test('Arena of Solare socket entries show the exact crystal artwork and do not duplicate item bonuses', () => {
  const b = blank()
  b.spec = 'Succession'
  const item = equipmentFor('main', b.cls).find((g) => g.family === 'Arena of Solare')
  b.gear.main = { key: item.key, level: 0 }
  const before = calculate(b)
  b.gear.main.solare = [2, 8]
  const after = calculate(b)
  const rows = rowMap(b)
  for (const [row, key, value] of [
    ['Hidden AP', 2, 3],
    ['Critical Hit Damage', 8, 5],
  ]) {
    const stone = arenaByKey.get(key)
    const part = rows[row].parts.find((p) => p.name === stone.name)
    assert.equal(part.icon, arenaIconId(key))
    assert.equal(part.value, value)
    assert.equal(part.count, 1)
  }
  assert.equal(after.stats.ap - before.stats.ap, 3)
  assert.equal(after.stats.special - before.stats.special, 5)
  assert.equal(rows['Total Attack AP'].value, after.common)
})
function rowMap(b) {
  const groups = railStats(b, calculate(b))
  return Object.fromEntries(groups.flatMap((g) => g.rows.map((r) => [r.name, r])))
}

// Public blank character readouts at level 60, including Happy Black Spirit.
// Class, melee DR, magic DR, evasion, HP, resource, LT.
const samples = [
  ['Berserker', 39, 39, 287, 2062, 160, 486],
  ['Ranger', 25, 25, 317, 1163, 676, 440],
  ['Sorceress', 25, 25, 327, 1188, 909, 440],
  ['Tamer', 25, 25, 327, 1125, 526, 440],
  ['Valkyrie', 34, 34, 307, 1372, 389, 456],
  ['Warrior', 37, 37, 307, 1372, 389, 464],
  ['Witch', 25, 25, 307, 1163, 1238, 446],
  ['Wizard', 25, 25, 327, 1163, 1238, 446],
  ['Musa', 32, 32, 330, 1262, 160, 458],
  ['Maehwa', 32, 32, 330, 1262, 160, 455],
  ['Ninja', 29, 29, 342, 1172, 110, 455],
  ['Kunoichi', 29, 29, 342, 1172, 110, 455],
  ['Dark Knight', 25, 25, 307, 1372, 676, 440],
  ['Striker', 37, 37, 307, 1660, 389, 464],
  ['Mystic', 37, 37, 307, 1660, 389, 464],
  ['Lahn', 25, 25, 327, 1125, 525, 440],
  ['Archer', 25, 25, 317, 1163, 676, 440],
  ['Shai', 25, 25, 327, 2600, 525, 790],
  ['Guardian', 39, 39, 287, 2062, 160, 486],
  ['Hashashin', 29, 25, 342, 1372, 389, 20],
  ['Nova', 39, 39, 282, 1372, 389, 456],
  ['Sage', 29, 25, 342, 1372, 1238, 446],
  ['Corsair', 32, 32, 330, 1262, 676, 20],
  ['Drakania', 39, 39, 287, 2062, 160, 486],
  ['Woosa', 37, 37, 307, 1430, 10, 20],
  ['Maegu', 25, 25, 342, 1430, 10, 20],
  ['Scholar', 37, 37, 307, 2062, 160, 486],
  ['Dosa', 32, 32, 317, 2062, 160, 486],
  ['Deadeye', 25, 25, 317, 1163, 676, 440],
  ['Wukong', 34, 34, 330, 2062, 160, 486],
  ['Seraph', 37, 37, 307, 2062, 160, 486],
  ['Agent', 25, 25, 317, 2062, 160, 486],
]
test('all 32 classes match blank readouts and have finite curves at every supported level', () => {
  assert.deepEqual(samples.map(([c]) => c).sort(), [...classNames].sort())
  for (const [cls, dr, magic, eva, hp, resource, weight] of samples) {
    const b = { ...blank(), cls }
    const s = calculate(b)
    assert.deepEqual(
      [s.dr, s.dr + magicDrAdjustment(cls), s.stats.eva, s.stats.hp, s.stats.resource, s.stats.weight],
      [dr, magic, eva, hp, resource, weight],
      cls,
    )
    for (let level = 1; level <= 75; level++) {
      const m = classBonuses({ cls, level })
      assert.equal(m.ap, 21 + Math.ceil(level / 2))
      assert.ok(
        [m.hp, m.resource, m.stamina, m.weight, m.eva, m.dr, m.accuracy, m.resist].every(Number.isFinite),
        cls + ' ' + level,
      )
      assert.equal(m.sheet, undefined)
      assert.equal(m.dp, undefined)
    }
  }
  assert.deepEqual(classBonuses({ cls: 'constructor', level: 60 }), {})
  for (const level of [0, 76, NaN, 1.5]) assert.deepEqual(classBonuses({ cls: 'Warrior', level }), {})
})

test('all supported stat keys have unique display rows and the requested effect units', () => {
  const b = blank()
  b.extra = Object.fromEntries(statKeys.map((key) => [key, 1]))
  const groups = railStats(b, calculate(b))
  const rows = groups.flatMap((group) => group.rows)
  assert.equal(new Set(rows.map(statRowKey)).size, rows.length)
  const jumps = rows.filter(row => row.name === 'Jump Height')
  assert.deepEqual(jumps.map(row => formatStat(row.value,row.unit)), ['1 Up','1m'])
  assert.deepEqual(filterStats(groups,'jump',jumps.map(statRowKey).reverse()).pinned,jumps.toReversed())
  const value = (name) => {
    const row = rows.find((row) => row.name === name)
    return formatStat(row.value, row.unit)
  }
  assert.equal(value('Underwater Breathing'), '1 sec')
  assert.equal(value('Ignore Stun/Stiffness/Freezing Resistance'), '1%')
  assert.equal(value('Attack Speed Level'), '2')
  assert.equal(value('Casting Speed Level'), '2')
  assert.equal(value('Attack Speed'), '2%')
  assert.equal(value('Casting Speed'), '2%')
  const life = { ...b, kind: 'life' }
  const lifeRows = railStats(life, calculate(life)).flatMap((group) => group.rows)
  assert.ok(!lifeRows.some((row) => row.name.startsWith('Misty Haze')))
})

test('fresh character includes every default rail group and separates hidden defense', () => {
  const b = blank(),
    s = calculate(b)
  assert.deepEqual([s.ap, s.aap, s.dp], [2, 2, 2])
  const groups = railStats(b, s)
  assert.deepEqual(
    groups.map((g) => g.name),
    [
      'Offense (Succession)',
      'Offense (Awakening)',
      'Offense',
      'Defense (Damage Reduction)',
      'Defense (Evasion)',
      'Basic',
      'Resistance',
      'Life',
      'Other',
    ],
  )
  assert.deepEqual(
    groups.map((g) => g.rows.map((r) => formatStat(r.value, r.unit))),
    [
      Array(8).fill('53'),
      Array(8).fill('53'),
      ['51', '421'],
      ['37', '37', '37', '2', '37', '37', '37'],
      ['307', '303', '307', '307', '307'],
      ['1372', '389', '1040'],
      Array(4).fill('20%'),
      ['3 sec'],
      ['464LT'],
    ],
  )
  assert.deepEqual(
    groups[0].rows[0].parts.map((p) => [p.name, p.value]),
    [
      ['Happy Black Spirit', 1],
      ['Class', 51],
      ['Level 60', 1],
    ],
  )
  const low = rowMap({ ...b, level: 1 }),
    high = rowMap({ ...b, level: 75 })
  assert.deepEqual(
    [low['Total Attack AP'].value, low['Health Points'].value, low['Damage Reduction'].value],
    [23, 180, 1],
  )
  assert.deepEqual(
    [high['Monster AP'].value, high['Health Points'].value, high['Monster Damage Reduction'].value],
    [79, 1867, 18],
  )
})

function equipped() {
  const b = blankBuild('Build #1', 'test')
  b.spec = 'Succession'
  for (const [slot, key, level] of [
    ['main', 'bs-main', 5],
    ['awake', 'sov-awake', 9],
    ['sub', 'sov-sub', 10],
    ['helmet', 'labreska', 3],
    ['chest', 'fallen', 5],
    ['gloves', 'dahn', 5],
    ['shoes', 'ator', 5],
    ['necklace', 'kh-necklace', 10],
    ['belt', 'kh-belt', 10],
    ['ear1', 'kh-ear', 10],
    ['ear2', 'kh-ear', 10],
    ['ring1', 'kh-ring', 10],
    ['ring2', 'kh-ring', 10],
  ])
    b.gear[slot] = { key, level }
  b.artifacts = ['marsh-meleeAp', 'kabua-h']
  b.stones = [758019, 0, 758219, 0]
  b.session.ids = [-16, 9692, 795, -23]
  return b
}

test('equipped Warrior reports brackets, grouped item contributions, types, resistances and special attacks once', () => {
  const b = equipped(),
    r = rowMap(b),
    s = calculate(b)
  assert.deepEqual([s.ap, s.aap, s.dp, s.score], [360, 377, 435, 803])
  const expected = {
    'Total Attack AP': 658,
    'Adventure AP': 686,
    'Monster AP': 1330,
    'Total Awakening AP': 682,
    'Adventure AAP': 710,
    'Monster AAP': 1490,
    'Melee AP': 4,
    'Hidden AP': 69,
    'All Accuracy': 909,
    'Melee Damage Reduction (PvP)': 527,
    'Damage Reduction': 321,
    'Hidden Damage Reduction': 171,
    'Monster Damage Reduction': 83,
    'Melee Monster Damage Reduction': 610,
    'Monster Damage Reduction Rate': 6,
    Evasion: 917,
    'Hidden Evasion': 710,
    'Bonus AP': 225,
    'Bonus AAP': 233,
    'Damage Reduction Rate': 30,
    'Bonus Extra AP Against Monsters': 408,
    'Bonus Extra AAP Against Monsters': 544,
    'Health Points': 4072,
    'MP/WP/SP': 489,
    Stamina: 1665,
    'All Resistance': 25,
    'Grapple Resistance': 45,
    'Critical Hit Damage': 27,
    'Additional Back Attack Damage': 15,
    'Additional Down Attack Damage': 10,
    'Additional Speed Attack Damage': 10,
    'Extra AP Against Monsters': 264,
    'Extra AP Against Adventurers': 28,
    'Attack Speed Level': 3,
    'Casting Speed Level': 6,
    'Movement Level': 4,
    'Critical Hit Level': 5,
    'Critical Hit Chance': 18,
    'Weight Limit': 764,
  }
  for (const [key, value] of Object.entries(expected)) assert.equal(r[key]?.value, value, key)
  assert.equal(s.stats.awake, 151.5)
  const part = (row, name) => r[row].parts.find((p) => p.name === name)
  assert.equal(part('Monster AP', 'Kharazad Ring').count, 2)
  assert.equal(part('Monster AP', 'Kharazad Ring').value, 52)
  assert.equal(part('Monster AP', 'Blackstar Longsword').icon, 715001)
  assert.equal(part('Monster AP', 'Blackstar Longsword').value, 200)
  assert.equal(part('Total Awakening AP', 'Sovereign Greatsword').value, 150)
  assert.equal(part('Total Awakening AP', 'Sheet rounding'), undefined)
  assert.equal(part('Damage Reduction', "Labreska's Helmet").value, 61)
  assert.equal(part('Melee Damage Reduction (PvP)', "Labreska's Helmet").value, 93)
  assert.equal(part('Melee Monster Damage Reduction', "Labreska's Helmet").value, 103)
  assert.equal(part('Critical Hit Chance', 'Crit Level to Crit Chance').value, 18)
  b.buffsOn = false
  const bare = rowMap(b)
  assert.equal(bare['Critical Hit Chance'].value, 12)
  assert.equal(bare['Attack Speed Level'].value, 1)
  assert.equal(bare['Casting Speed Level'].value, 4)
})

test('a pair of half-point weapons carries on the sheet, selects the new bracket and uses separate Stats and Caps rounding', () => {
  const b = blank()
  const shield = equipmentFor('sub', 'Warrior').find((item) => item.name === 'Roaring Magical Shield')
  b.gear = {
    main: { key: 'sov-main', level: 2 },
    sub: { key: shield.key, level: 0 },
    ring1: { key: 'kh-ring', level: 10 },
  }
  const s = calculate(b)
  assert.deepEqual([s.ap, s.aap, s.dp], [184, 45, 14])
  const rows = rowMap(b)
  const main = rows['Total Attack AP']
  assert.equal(main.value, 254)
  assert.equal(rows['Total Awakening AP'].value, 96)
  assert.deepEqual(
    main.parts.map((part) => part.value),
    [1, 51, 1, 138, 17, 26, 20],
  )
  const result = railCaps(b, s, 'Nodewar', 'Tier 1')
  assert.deepEqual(
    result.rows.slice(0, 2).map((row) => row.yours),
    [272.5, 114],
  )
})

test('stat search filters only row labels, preserves favorite order and tolerates invalid saved data', () => {
  const b = blank(),
    groups = railStats(b, calculate(b))
  assert.deepEqual(favoriteOrder({}), [])
  const names = favoriteOrder(['Grapple Resistance', 5, null, 'Total Attack AP', 'Grapple Resistance', 'Stamina'])
  const { visible, pinned } = filterStats(groups, 'aP', names)
  assert.deepEqual(
    pinned.map((r) => r.name),
    ['Grapple Resistance', 'Total Attack AP'],
  )
  assert.deepEqual(
    visible.map((g) => g.rows.length),
    [8, 8, 1, 1],
  )
  assert.deepEqual(filterStats(groups, 'total AP', names), { visible: [], pinned: [] })
  assert.deepEqual(filterStats(groups, 'offense', names), { visible: [], pinned: [] })
})

test('all four limit tables use independent required values and count each comparison once', () => {
  const b = blank(),
    s = calculate(b)
  for (const [mode, tier, stats, met, expected] of [
    ['Nodewar', 'Tier 1', 20, 1, [395, 738, 335, 20, 650, 6500]],
    ['Nodewar', 'Tier 2', 11, 0, [680, 908, 530, 30, 820, 11000]],
    ['Siege', 'Tier 1', 10, 0, [560, 768, 410, 20, 680, undefined]],
    ['Siege', 'Tier 2', 10, 0, [680, 908, 530, 30, 820, undefined]],
  ]) {
    const t = railCaps(b, s, mode, tier)
    assert.deepEqual([t.rows.length, t.met], [stats, met])
    assert.deepEqual(
      [0, 2, 5, 8, 9, 10].map((i) => t.rows[i]?.required),
      expected,
    )
  }
  const rich = equipped(),
    result = railCaps(rich, calculate(rich), 'Nodewar', 'Tier 1')
  assert.deepEqual(
    result.rows.slice(0, 2).map((row) => row.yours),
    [686, 711.5],
  )
  assert.equal(result.extraPvp, 28)
  assert.equal(result.met, 12)
  const modified = {
    ...b,
    cls: 'Sage',
    extra: { meleeDr: 4, rangedEva: 9, magicDr: 2, critLevel: 5, hpRegen: 5, rage: 0.15, special: 6, critDmg: 14 },
  }
  const cap = railCaps(modified, calculate(modified), 'Nodewar', 'Tier 1')
  assert.deepEqual(
    cap.rows.slice(2, 8).map((row) => row.yours),
    [342, 351, 342, 33, 29, 27],
  )
  assert.deepEqual(
    cap.rows.slice(11).map((row) => row.yours),
    [5, 1040, 100, 0.15, 18, 20, 6, 6, 6],
  )
})

test('mastery tables keep their public column order, precision, boundaries and active bracket', () => {
  let count = 0
  for (const skill of railSkills) {
    const table = railMastery(skill, 519)
    count += table.rows.length
    assert.deepEqual(
      table.rows.filter((r) => r.active).map((r) => r.minimum),
      [500],
    )
    for (const row of table.rows) {
      assert.equal(row.values.length, table.headings.length)
      assert.ok(row.values.every((cell) => !cell.includes('NaN')))
    }
    assert.equal(railMastery(skill, 5000).rows.at(-1).active, true)
  }
  assert.equal(count, 503)
  assert.deepEqual(railMastery('gathering', 500).rows[10].values, [
    '80.00%',
    '63.59%',
    '31.80%',
    '15.90%',
    '39.74%',
    '13.25%',
  ])
  assert.deepEqual(railMastery('cooking', 3000).rows.at(-1).values, [
    '76.45%',
    '76.45%',
    '24.20%',
    '100.00%',
    '181.25%',
  ])
  assert.deepEqual(railMastery('processing', 2).rows[0], { minimum: 2, active: true, values: ['10'] })
  for (const [mastery, level] of [
    [199, '+0'],
    [200, '+1'],
    [700, '+2'],
    [1200, '+3'],
  ]) {
    assert.equal(railMastery('fishing', mastery).rows.find((r) => r.active).values[1], level)
  }
  const b = blank()
  b.life[0] = 400
  b.extra = { mastery: 30, gatheringMastery: 5 }
  assert.equal(masteryTotal(b, calculate(b), 'gathering'), 435)
  assert.equal(masteryTotal(b, calculate(b), 'fishing'), 30)
})

test('every template reconciles to its itemized rows without mutating shared calculations', () => {
  for (const key of Object.keys(templates)) {
    const b = templateBuild(key),
      s = calculate(b)
    const snapshot = structuredClone([b, s])
    const rows = railStats(b, s).flatMap((g) => g.rows)
    assert.equal(rows.length, new Set(rows.map((r) => r.name)).size, key)
    for (const row of rows) {
      const sum = row.parts.reduce((n, part) => n + part.value, 0)
      assert.ok(Number.isFinite(row.value) && Math.abs(sum - row.value) < 1e-6, key + ' ' + row.name)
    }
    assert.deepEqual([b, s], snapshot)
  }
})

test('Arena Hoom and Macalod count sockets across items separately from regular presets', () => {
  for (const [key, world, field, amounts, row, family] of [
    [1, 15667, 'hp', [75, 300, 375, 600, 675, 750], 'Health Points', 'Hoom'],
    [2, 15666, 'ap', [3, 11, 14, 22, 25, 28], 'Hidden AP', 'Macalod'],
  ]) {
    const b = blank()
    b.crystals[0] = world
    const slots = ['helmet', 'chest', 'shoes']
    for (const slot of slots) {
      const item = equipmentFor(slot, b.cls).find((g) => g.family === 'Arena of Solare')
      b.gear[slot] = { key: item.key, level: 0, solare: [0, 0] }
    }
    const before = calculate(b)
    assert.equal(before.sources.Crystals[key === 1 ? 'hp' : 'stamina'], key === 1 ? 30 : 20)
    for (const [i, amount] of amounts.entries()) {
      b.gear[slots[Math.floor(i / 2)]].solare[i % 2] = key
      const after = calculate(b)
      const n = i + 1
      const tiers = Math.min(2, Math.floor(n / 2))
      const delta = k => after.stats[k] - before.stats[k]
      assert.equal(delta(field), amount, family + ' × ' + n)
      if (key === 1) {
        assert.equal(delta('dr'), n * 3 + tiers * 5)
        assert.equal(delta('eva'), n * 5 + tiers * 4)
        assert.equal(delta('accuracy'), n * 2 + (n >= 4 ? 8 : 0))
        assert.equal(delta('resist'), n + (n >= 4 ? 3 : 0))
      } else {
        assert.equal(delta('stamina'), n * 30 + tiers * 100)
        assert.equal(delta('accuracy'), tiers * 4)
        assert.equal(delta('combatExp'), n * 3 + (n >= 4 ? 5 : 0))
      }
      const parts = rowMap(b)[row].parts.filter(p => p.name.startsWith('[AoS] ' + family))
      assert.equal(parts.length, tiers)
      assert.ok(parts.every(p => p.icon === arenaIconId(key) && p.count === 1))
    }
    delete b.gear.chest
    delete b.gear.helmet
    assert.deepEqual(rowMap(b)[row].parts.filter(p => p.name.startsWith('[AoS] ' + family)).map(p=>p.name),
      ['[AoS] ' + family + ' 2-Set'])
  }
})

test('two Corrupted Light Crystals in an Arena weapon grant exactly 22% critical damage', () => {
  const b = blank()
  const item = equipmentFor('awake', b.cls).find((g) => g.family === 'Arena of Solare')
  b.gear.awake = { key: item.key, level: 0 }
  b.crystals[0] = 15672
  const before = calculate(b)
  b.gear.awake.solare = [11, 11]
  const after = calculate(b)
  assert.equal(after.stats.critDmg - before.stats.critDmg, 22)
  assert.equal(after.stats.ap - before.stats.ap, 4)
})
