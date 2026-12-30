import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { templateBuild, withPiece, calculate } = await gear('build')
const { pieceByKey, slotType, armorSets, familyCount, activeGearSets, roman } = await gear('equipment')
const { selectedPiece } = await gear('equipmentSelection')
const { equipmentLines } = await gear('itemEffects')
const { railStats, formatStat } = await gear('railModel')
const { defaultTarget, defaultDuel, guestDuel, duel, project, speciesPower } = await gear('combat')
const { groups } = JSON.parse(readFileSync(new URL('../docs/sources/gear-set-checks.json', import.meta.url)))
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

test('combat set counts, stack thresholds, removal and the full Stats readout follow 318 public selections', () => {
  const models = new Set(),
    bonuses = new Set()
  let changes = 0
  for (const [name, series] of Object.entries(groups)) {
    let b = templateBuild('empty', 'trial')
    for (const [i, [slot, key, grade, expected]] of series.entries()) {
      const context = name + ' step ' + (i + 1) + ' in ' + slot
      const g = pieceByKey.get(key)
      if (key) {
        assert.equal(g?.type, slotType[slot], context)
        models.add(key)
      }
      const p = g ? selectedPiece(g, b.cls, b.gear[slot]) : undefined
      b = withPiece(b, slot, p)
      const level = p?.level ?? 0
      assert.equal(level < 0 ? String(16 + level) : roman[level] || '0', grade, context)
      for (const set of activeGearSets(b.gear)) bonuses.add(set.family + ' ' + set.size)
      const effects =
        g?.sets?.flatMap((family) => {
          const list = armorSets.filter((s) => s.family === family),
            max = Math.max(...list.map((s) => s.size))
          return [
            family,
            familyCount(b.gear, family) + ' / ' + max,
            ...list.flatMap((s) => [
              s.size + '-Set Effect',
              ...equipmentLines(s.stats).flatMap((r) => [r.label, r.amount]),
            ]),
          ]
        }) ?? []
      const stats = railStats(b, calculate(b)).flatMap((group) => [
        group.name.toUpperCase(),
        ...group.rows.flatMap((row) => [row.name, formatStat(row.value, row.unit)]),
      ])
      assert.equal(digest([effects, stats]), expected, context)
      changes++
    }
    assert.deepEqual(b.gear, {})
  }
  assert.deepEqual([changes, models.size, bonuses.size], [318, 175, 51])
})

test('the Zereth three-piece bonus adds to five PvE species and leaves both adventurer totals and duel damage unchanged', () => {
  let b = templateBuild('empty', 'trial')
  for (const [slot, key] of groups.Zereth.slice(0, 3)) b = withPiece(b, slot, selectedPiece(pieceByKey.get(key), b.cls))
  const s = calculate(b)
  assert.equal(s.stats.species, 5)
  assert.deepEqual(speciesPower(b, defaultTarget(), s), {
    monster: 55,
    human: 60,
    kama: 60,
    normal: 60,
    demi: 60,
    edania: 60,
  })
  assert.equal(project(b, defaultTarget(true), s).raw, 55)
  const example = { ...guestDuel, extraDamage: 0 }
  const high = { ...example, skillPercent: 99999, hits: 99, pvpPercent: 100 }
  const cleared = { ...defaultDuel, skill: 'Awakening' }
  const readings = [example, high, { ...high, dr: 0 }, cleared].map((settings) => duel(b, b, settings))
  for (const r of readings) assert.deepEqual([r.pvpAP, r.pvpAAP, r.attack], [55, 55, 53])
  assert.deepEqual(
    readings.map((r) => Number(r.damage.toFixed(2))),
    [187.73, 196662.55, 651444.69, 14.46],
  )
})
