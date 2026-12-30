import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'tsx/esm'
const { blankBuild, withClass, calculate } = await import('../src/features/gear/build.ts')
const { duel, guestDuel, defaultDuel } = await import('../src/features/gear/combat.ts')
const { railStats } = await import('../src/features/gear/railModel.ts')
const fixtures = JSON.parse(readFileSync(new URL('../docs/sources/gear-pvp-checks.json', import.meta.url)))
const character = (cls, spec) => ({ ...withClass(blankBuild(cls, cls), cls), spec })
const cleared = { ...defaultDuel, skill: 'Awakening' }
const example = { ...guestDuel, extraDamage: 0 }
const high = { ...example, skillPercent: 99999, hits: 99, pvpPercent: 100 }
const amount = (x) => Number(x.damage.toFixed(2))
const fields = (x) => [
  x.main.ap,
  x.awake.aap,
  x.pvpAP,
  x.pvpAAP,
  x.accuracy,
  x.evasion,
  x.critDamage,
  x.crit,
  x.extraDamage,
  x.health,
  x.reduction,
  x.dr,
]

test('all 58 attacker styles reproduce the four guest readings against each of the three defender roles', () => {
  assert.equal(new Set(fixtures.attackers.map(([c]) => c)).size, 32)
  assert.equal(new Set(fixtures.attackers.map(([c, s]) => c + s)).size, 58)
  assert.equal(fixtures.defenders.length, 3)
  for (const [cls, spec, role, type, ...indexes] of fixtures.attackers) {
    const a = character(cls, spec)
    for (const [i, [name, style, opponent, stats, hit]] of fixtures.defenders.entries()) {
      const d = character(name, style)
      const label = [cls, spec, 'vs', name, style].join(' ')
      const base = duel(a, d, cleared)
      assert.deepEqual(
        [base.attacker.role, base.attacker.type, base.defender.role, base.hit],
        [role, type, opponent, hit],
        label,
      )
      assert.deepEqual(fields(base), stats, label)
      assert.deepEqual(
        [example, high, { ...high, dr: 0 }, cleared].map((settings) => amount(duel(a, d, settings))),
        fixtures.damage[indexes[i]],
        label,
      )
    }
  }
})

function equipped(cls, spec, stage) {
  const b = character(cls, spec)
  if (!stage) return b
  const early = stage === 'early'
  b.gear = {
    main: { key: 'sov-main', level: early ? 3 : 10 },
    awake: { key: 'sov-awake', level: early ? 4 : 9 },
    sub: { key: 'sov-sub', level: early ? 6 : 10 },
    necklace: { key: 'kh-necklace', level: 10 },
    belt: { key: 'kh-belt', level: 10 },
    ear1: { key: 'kh-ear', level: 10 },
    ear2: { key: 'kh-ear', level: 10 },
    ring1: { key: 'kh-ring', level: 10 },
    ring2: { key: 'kh-ring', level: 10 },
  }
  if (early || stage === 'late') return b
  Object.assign(b.gear, {
    helmet: { key: 'edana-helmet', level: 7 },
    chest: { key: 'edana-chest', level: 9 },
    shoes: { key: 'edana-shoes', level: 6 },
    gloves: { key: 'edana-gloves', level: 5 },
  })
  b.artifacts =
    stage === 'armor' ? ['lesha-meleeDr', 'lesha-meleeEva'] : ['marsh-' + stage + 'Ap', 'marsh-' + stage + 'Accuracy']
  return b
}

test('weapon split, role advantage, typed defenses, DP reduction and attack artifacts match equipped examples', () => {
  for (const [cls, spec, stage, name, stats, normal, maximum, hit, damage] of fixtures.equipped) {
    const a = equipped(cls, spec, stage),
      d = equipped(name, 'Succession', name === 'Warrior' ? 'armor' : null)
    const base = duel(a, d, cleared)
    const label = [cls, spec, stage, 'vs', name].join(' ')
    assert.deepEqual(fields(base), stats, label)
    assert.deepEqual([base.hit, amount(base), amount(duel(a, d, example))], [hit, damage, normal], label)
    assert.deepEqual(
      ['Succession', 'Absolute', 'Awakening'].map((skill) => amount(duel(a, d, { ...high, skill, dr: 0 }))),
      maximum,
      label,
    )
  }
})

test('All Accuracy includes both off-type artifacts once and keeps them distinct in the source list', () => {
  const a = equipped('Warrior', 'Succession', 'armor'),
    d = structuredClone(a)
  a.artifacts = ['marsh-rangedAccuracy', 'marsh-magicAccuracy']
  const s = calculate(a),
    stats = railStats(a, s).flatMap((group) => group.rows)
  const row = (label) => stats.find((x) => x.name === label)
  assert.equal(row('All Accuracy').value, 967)
  for (const name of ['Ranged Accuracy', 'Magic Accuracy']) {
    assert.equal(row(name).value, 8)
    assert.ok(row('All Accuracy').parts.some((p) => p.name.endsWith(name) && p.value === 8))
  }
  const result = duel(a, d, cleared)
  assert.deepEqual([s.stats.accuracy, result.accuracy, result.hit, amount(result)], [967, 967, 51, 352.52])
})

test('all 33 Sovereign awakening variants preserve the sheet while applying the public Stats and Caps ranges', async () => {
  const { equipmentFor } = await import('../src/features/gear/equipment.ts')
  const { railCaps } = await import('../src/features/gear/railCaps.ts')
  const { speciesPower, areaProjection, areaByName, initialTarget } = await import('../src/features/gear/combat.ts')
  const piece = (type, name, level) => ({
    key: equipmentFor(type, 'Warrior').find((row) => row.name === name).key,
    level,
  })
  const b = equipped('Warrior', 'Awakening', 'armor')
  b.artifacts = ['marsh-rangedAccuracy', 'marsh-magicAccuracy']
  b.gear.main.level = 2
  b.gear.sub = piece('sub', 'Roaring Magical Shield', 0)
  for (const [name, sheet, cap] of fixtures.variants) {
    for (const [level, aap] of sheet.entries()) {
      b.gear.awake = piece('awake', name, level)
      const s = calculate(b)
      const caps = railCaps(b, s, 'Nodewar', 'Tier 1')
        .rows.slice(0, 2)
        .map((row) => row.yours)
      assert.deepEqual([s.ap, s.aap, ...caps], [324, aap, 607.5, cap[level]], name + ' ' + level)
    }
  }
  b.gear.awake = { key: 'sov-awake', level: 9 }
  for (const [spec, ap] of [
    ['Succession', 818],
    ['Awakening', 943],
  ]) {
    b.spec = spec
    const t = initialTarget(),
      s = calculate(b)
    assert.equal(speciesPower(b, t, s).monster, ap)
    assert.equal(speciesPower(b, t, s, 0, 'damageAP').monster, ap + 0.5)
    assert.equal(areaProjection(b, t, areaByName.get('Protty Cave'), s).raw, ap + 0.5)
  }
})
