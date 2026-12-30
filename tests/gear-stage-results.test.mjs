import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { templateBuild, withPiece, calculate } = await gear('build')
const { equipment, equipmentFor, equipmentName, levelChoices, profileFor, slotType, slots, roman } =
  await gear('equipment')
const { selectedPiece } = await gear('equipmentSelection')
const { caphrasDetails } = await gear('enhancing')
const { displayScores, stripGap } = await gear('buildDisplay')
const { railStats, formatStat } = await gear('railModel')
const { weaponTotals } = await gear('railCaps')
const { speciesPower, project, defaultTarget } = await gear('combat')
const checks = JSON.parse(readFileSync(new URL('../docs/sources/gear-stage-results.json', import.meta.url)))
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const blank = (cls = 'Warrior', spec = 'Awakening') => ({ ...templateBuild('empty', 'trial'), cls, spec })

function inspect(build) {
  const summary = calculate(build)
  const { ap, aap, dp, score } = summary
  function section(n, defense = false) {
    const next = stripGap(n, defense)
    return n + ' ' + (next ? '+' + next : '')
  }
  const strip = 'AP ' + section(ap) + ' AAP ' + section(aap) + ' DP ' + section(dp, true) + ' SCORE ' + score
  const lines = railStats(build, summary).flatMap((group) => [
    group.name.toUpperCase(),
    ...group.rows.flatMap((row) => [row.name, formatStat(row.value, row.unit)]),
  ])
  return [strip, digest(lines)]
}

function badge(item, n) {
  // The unenhanceable Primordial Sol carries PEN internally for old saves.
  return item.key === 'psol' ? '0' : n < 0 ? String(16 + n) : roman[n] || '0'
}
const profileKey = (item, cls) => [item.type, item.family, JSON.stringify(profileFor(item, cls).levels)].join('/')

test('each guest gear stage matches the score strip, bracket gaps, Stats order and automatic grade selection', () => {
  let records = 0,
    stages = 0
  const covered = new Set()
  for (const { cls, spec, slot, positions, stages: expected, hash } of checks.equipment) {
    const base = blank(cls, spec)
    const source = equipmentFor(slotType[slot] ?? slot, cls)
    const indices = Array.isArray(positions) ? positions : [...Array(positions).keys()]
    let last,
      count = 0
    const actual = indices.map((index) => {
      const item = source[index]
      const initial = selectedPiece(item, cls, last)
      const title = equipmentName(item, cls)
      const results = levelChoices(item, cls).map((level) => {
        last = { ...initial, level }
        const b = slots.includes(slot) ? withPiece(base, slot, last) : { ...base, extras: { [slot]: last } }
        count++
        return [badge(item, level), ...inspect(b)]
      })
      covered.add(profileKey(item, cls))
      return [index, title, badge(item, initial.level), results]
    })
    const label = [cls, spec, slot, indices[0]].join(' ')
    assert.equal(count, expected, label)
    assert.equal(digest(actual), hash, label)
    records += actual.length
    stages += count
  }
  assert.equal(records, 916)
  assert.equal(stages, 7167)
  for (const item of equipment.filter((g) => g.models)) {
    for (const cls of Object.keys(item.models)) {
      assert.ok(covered.has(profileKey(item, cls)), cls + ' ' + item.name)
    }
  }
})

test('all twenty Caphras steps on 35 representative items at TRI, TET and PEN reproduce costs and all displayed stats', () => {
  const base = blank()
  let stages = 0
  for (const { slot, index, title, stages: count, hash } of checks.caphras) {
    const item = equipmentFor(slotType[slot], base.cls)[index]
    assert.equal(equipmentName(item, base.cls), title)
    const actual = [3, 4, 5].map((level) => [
      level,
      Array.from({ length: 20 }, (_, i) => {
        const piece = { key: item.key, level, caphras: i + 1 }
        const { stones } = caphrasDetails(item, piece, 'planner')
        const b = withPiece(base, slot, piece)
        stages++
        return [piece.caphras, stones, ...inspect(b)]
      }),
    ])
    assert.equal(count, 60)
    assert.equal(digest(actual), hash, title)
  }
  assert.equal(stages, 2100)
})

test('all blue and green reformed awakening weapons keep the original cost table, including regional names', () => {
  const weapons = equipment.filter((item) => item.type === 'awake' && item.caphras)
  let pairs = 0
  for (const gear of weapons.filter((g) => g.name.startsWith('Ultimate '))) {
    const source = weapons.find((g) => g.name === gear.name.slice(9))
    assert.ok(source, gear.name)
    for (const level of [3, 4, 5]) {
      const cost = (g) => caphrasDetails(g, { key: g.key, level, caphras: 20 }).stones
      assert.equal(cost(gear), cost(source), gear.name)
    }
    pairs++
  }
  assert.equal(pairs, 59)
  const { stones, guideStones } = caphrasDetails(
    equipment.find((g) => g.id === 11017),
    { level: 5, caphras: 20 },
    'planner',
  )
  assert.equal(stones, checks.dimTreePENC20)
  assert.equal(guideStones, 24460)
})

test('Dim Tree uses the observed Silver quantity in estimates and the guide count for purchases', async () => {
  const { buildCosts } = await gear('comparisonRows')
  const { bill } = await gear('pricing')
  const { railSilver } = await gear('railSilver')
  const input = { prices: {}, variants: {}, manual: { caphras: 885000 } }
  for (const [level, planner, guide] of [
    [10, 7224, 8260],
    [20, 21744, 24460],
  ]) {
    const b = withPiece(blank(), 'chest', { key: 'dim', level: 5, caphras: level, price: 2_080_000_000 })
    const estimate = buildCosts(b, input, true)
    const purchase = buildCosts(b, input, false)
    assert.equal(estimate.caphras, planner)
    assert.equal(purchase.caphras, guide)
    assert.equal(estimate.total.value, 2_080_000_000 + planner * 885000)
    assert.equal(purchase.total.value, 2_080_000_000 + guide * 885000)
    assert.equal(bill(b, input).find((r) => r.key === 'chest-caphras').price, guide * 885000)
    assert.equal(railSilver(b, input).total, estimate.total.value)
  }
})

test('Shai displays the Sol and three Talent effects without averaging the Sol into her score', () => {
  let b = blank('Shai', 'Succession')
  const map = { main_weapon: 'main', awakening_weapon: 'awake', sub_weapon: 'sub', helmet: 'helmet' }
  for (const [key, index, title, grade, strip, hash] of checks.solSequence) {
    const slot = map[key]
    const item = equipmentFor(slotType[slot], b.cls)[index]
    if (item) assert.equal(equipmentName(item, b.cls), title)
    const piece = item ? selectedPiece(item, b.cls, b.gear[slot]) : undefined
    if (piece && grade !== '0') piece.level = roman.indexOf(grade)
    b = withPiece(b, slot, piece)
    assert.deepEqual(inspect(b), [strip, hash], key + ' ' + title)
    if (key === 'main_weapon' && index === 0) {
      const read = (adventure) => displayScores(b, calculate(b), { score: false, species: 'none', adventure })
      assert.deepEqual(read(false), [277, 124, 25, 302])
      assert.deepEqual(read(true), [224, 71, 25, 249])
    }
  }
})

test('Tuvala awakening midpoints use the guest AP in Caps, Stats and both damage projections across 73 grades', () => {
  for (const [cls, index, title, expected] of checks.tuvalaCaps) {
    const base = blank(cls, 'Succession')
    const gear = equipmentFor('awake', cls)[index]
    assert.equal(equipmentName(gear, cls), title)
    const actual = levelChoices(gear, cls).map((level) => {
      const b = withPiece(base, 'awake', { key: gear.key, level })
      const s = calculate(b)
      const values = weaponTotals(s, true)
      const rows = railStats(b, s).flatMap((g) => g.rows)
      assert.equal(values.zoneAP, rows.find((r) => r.name === 'Monster AAP').value)
      assert.equal(values.damageAP, values.zoneAP)
      return values.cappedPvp
    })
    assert.deepEqual(actual, expected, title)
  }
})

test('the Topaz ring adds animal damage to Normal AP and Kamasylvian damage only to matching zones', () => {
  const base = blank('Shai', 'Succession')
  const ring = equipmentFor('ring', base.cls)[44]
  assert.equal(ring.name, 'Manos Topaz Ring')
  const b = withPiece(base, 'ring1', { key: ring.key, level: 5 })
  const target = defaultTarget(false)
  const powers = speciesPower(b, target)
  assert.deepEqual(powers, { monster: 53, human: 53, kama: 74, normal: 74, demi: 53, edania: 53 })
  for (const species of ['normal', 'kama', 'demi', 'human', 'edania']) {
    assert.equal(project(b, { ...target, species }).raw, powers[species])
  }
  assert.equal(project(b, { ...target, species: 'normal', pvp: true }).raw, 53)
})

test('all observed enhancement and Caphras hover comparisons preserve labels, values, units and order', async () => {
  const { gradeChanges, caphrasChanges } = await gear('levelChanges')
  const format = (rows) => rows.map((row) => row.label + ': ' + row.text).join(' ')
  let total = 0
  for (const { cls, slot, kind, indices, count, hash } of checks.levelHovers) {
    const choices = equipmentFor(slotType[slot], cls)
    let values = 0
    const observed = indices.map((index) => {
      const g = choices[index]
      const levels = levelChoices(g, cls)
      const changes =
        kind === 'caphras'
          ? [3, 4, 5].map((level) => [
              roman[level],
              Array.from({ length: 20 }, (_, i) => {
                values++
                return [String(i + 1), format(caphrasChanges(g, { key: g.key, level }, i + 1))]
              }),
            ])
          : [
              [
                badge(g, levels[0]),
                levels.slice(1).map((level) => {
                  values++
                  return [badge(g, level), format(gradeChanges(g, cls, levels[0], level))]
                }),
              ],
            ]
      return [index, equipmentName(g, cls), changes]
    })
    assert.equal(values, count)
    total += count
    assert.equal(digest(observed), hash, [cls, slot, kind].join(' '))
  }
  assert.equal(total, 6021)
  const armor = equipmentFor('chest', 'Warrior')[11]
  const atMax = { key: armor.key, level: 5, caphras: 20 }
  assert.deepEqual(caphrasChanges(armor, atMax, 20), [])
  assert.deepEqual(gradeChanges(armor, 'Warrior', 5, 5), [])
  assert.equal(
    format(caphrasChanges(armor, atMax, 10)),
    'DP: -6 Evasion: -3 Hidden Evasion: -2 Damage Reduction: -3 Hidden Damage Reduction: -3 Health Points: -50 Caphras: -14,520',
  )
  assert.equal(
    format(gradeChanges(armor, 'Warrior', 5, 3)),
    'DP: -10 Damage Reduction: -6 Evasion: -4 Hidden Damage Reduction: -10 Hidden Evasion: -12',
  )
})

test('the selector carries an active Caphras setting across compatible items and clears it on a lower grade or unsupported piece', async () => {
  const { selectedGrade } = await gear('equipmentSelection')
  const map = {
    main_weapon: 'main',
    awakening_weapon: 'awake',
    sub_weapon: 'sub',
    helmet: 'helmet',
    armor: 'chest',
    shoes: 'shoes',
    gloves: 'gloves',
  }
  for (const { actions, hash } of checks.transitions) {
    const base = blank('Warrior', 'Succession')
    const slot = map[actions[0][1]]
    const options = equipmentFor(slotType[slot], base.cls)
    let piece, g
    const observed = actions.map((action) => {
      const [cmd, param, index, level] = action
      if (cmd === 'equip' || cmd === 'change') {
        g = options[cmd === 'equip' ? index : param]
        piece = g ? selectedPiece(g, base.cls, piece) : undefined
        if (piece && level) piece = selectedGrade(piece, roman.indexOf(level))
      } else if (cmd === 'cap') piece = { ...piece, caphras: param }
      else if (cmd === 'grade') piece = selectedGrade(piece, roman.indexOf(param))
      else assert.fail(cmd)
      const strip = inspect(withPiece(base, slot, piece))[0]
      return [
        action,
        g ? equipmentName(g, base.cls) : null,
        piece ? badge(g, piece.level) : null,
        piece && caphrasDetails(g, piece) ? String(piece.caphras ?? 0) : null,
        strip,
      ]
    })
    assert.equal(digest(observed), hash, slot)
  }
  const main = equipmentFor('main', 'Warrior')
  const old = { key: main[4].key, level: 5, caphras: 13, price: 8, custom: { critDmg: 7 } }
  assert.deepEqual(selectedPiece(main[16], 'Warrior', old), { key: main[16].key, level: 5, caphras: 13 })
  assert.deepEqual(selectedGrade(old, 4), { key: main[4].key, level: 4, caphras: 13, custom: old.custom })
  assert.equal(selectedPiece(equipmentFor('chest', 'Warrior')[11], 'Warrior', old).caphras, undefined)
})
