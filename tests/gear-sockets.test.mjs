import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { templateBuild, withPiece, calculate } = await gear('build')
const { pieceByKey, equipmentFor, canReforge } = await gear('equipment')
const { selectedPiece } = await gear('equipmentSelection')
const { socketValues, socketChoices, selectedSocket } = await gear('socketSelection')
const { equipmentLines } = await gear('itemEffects')
const { railStats, formatStat } = await gear('railModel')
const { documentFor, readDocument } = await gear('validation')

const data = JSON.parse(readFileSync(new URL('../docs/sources/gear-socket-checks.json', import.meta.url)))
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

for (const { name, steps, fractional } of data.groups)
  test(name + ' match the public socket controls and Stats through ' + steps.length + ' changes', () => {
    let build = templateBuild('empty', 'trial')
    const fractions = new Map(fractional)
    for (const [index, step] of steps.entries()) {
      const [slot, choice, id, options] = step
      const context = name + ', step ' + (index + 1) + ' in ' + slot
      let piece = build.gear[slot]
      const equip = typeof choice === 'string'
      const item = pieceByKey.get(equip ? choice : piece.key)
      let names
      if (equip) piece = selectedPiece(item, build.cls, piece)
      else {
        const offered = socketChoices(item, socketValues(item, piece), choice)
        assert.ok(id === null || offered.some((row) => row.id === id), context)
        names = [...offered.map((row) => row.name), 'None']
        piece = selectedSocket(item, piece, choice, id ?? undefined)
      }
      build = withPiece(build, slot, piece)
      const values = socketValues(item, piece)
      const current = values.map((n, i) => socketChoices(item, values, i).find((row) => row.id === n))
      const after = current.map((row) => row?.name ?? 'None')
      if (!equip) {
        const effects = current.flatMap((row, i) =>
          row ? ['Crystal Slot ' + (i + 1), ...equipmentLines(row.stats).flatMap((r) => [r.label, r.amount])] : [],
        )
        assert.equal(digest([names, effects]), options, context + ' menu and effects')
      }
      const stats = railStats(build, calculate(build)).flatMap((group) => [
        group.name.toUpperCase(),
        ...group.rows.flatMap((row) => [row.name, formatStat(row.value, row.unit)]),
      ])
      if (fractions.has(index)) {
        // The public Stats row floors 0.6 + 0.6 + 0.6 to 1.79. Keep the
        // complete original reading, and require the precise sum locally.
        const i = stats.indexOf('Black Spirit Recovery') + 1
        assert.equal(stats[i], '1.8%', context)
        assert.equal(digest([after, stats.toSpliced(i, 1, '1.79%')]), fractions.get(index), context)
      }
      assert.equal(digest([after, stats]), step.at(-1), context + ' equipped sockets and Stats')
      assert.deepEqual(readDocument(documentFor(build, 'build'))?.build.gear[slot], piece, context + ' saved item')
    }
  })

test('all four Resolute armor slots preserve a gap and their second crystal in both directions', () => {
  for (const type of ['helmet', 'chest', 'gloves', 'shoes']) {
    const [dr, evasion] = equipmentFor(type, 'Warrior').filter((g) => g.family === 'Arena of Solare')
    const piece = selectedSocket(dr, selectedPiece(dr, 'Warrior'), 1, 2)
    const swapped = selectedPiece(evasion, 'Warrior', piece)
    assert.deepEqual(swapped.solare, [0, 2])
    assert.deepEqual(selectedPiece(dr, 'Warrior', swapped), piece)
    assert.equal(selectedPiece(equipmentFor(type, 'Warrior')[0], 'Warrior', swapped).solare, undefined)
  }
})

test('reforms and Arena sockets stay in their own catalogs, with independent effects and gaps', () => {
  const weapons = equipmentFor('main', 'Warrior')
  const arena = weapons.find((g) => g.family === 'Arena of Solare')
  const world = weapons.find(canReforge)
  const a = selectedSocket(arena, selectedPiece(arena, 'Warrior'), 1, 8)
  const bare = selectedPiece(world, 'Warrior', a)
  assert.deepEqual(socketValues(world, bare), Array(5).fill(undefined))
  assert.equal(bare.solare, undefined)
  const r = selectedSocket(world, bare, 4, 0)
  assert.deepEqual(r.reforges, [0])
  assert.deepEqual(r.reforgeSlots, [4])
  assert.equal(selectedSocket(world, r, 2, 11), r)
  assert.equal(selectedSocket(world, r, 5, 12), r)
  assert.equal(selectedSocket(world, r, 4, 11).reforges[0], 11)
  assert.deepEqual(selectedSocket(world, r, 4), bare)
  assert.equal(selectedPiece(arena, 'Warrior', r).reforges, undefined)
  assert.equal(selectedSocket(arena, a, 0, 9), a)
})
