import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { templateBuild, withClass, withPiece, calculate } = await gear('build')
const { classNames } = await import('../src/lib/classes.ts')
const { classChangeDetails, confirmClassChange } = await gear('classChange')
const { handSlots, transferWeapon, validReturnEnhancement } = await gear('weaponTransfer')
const { equipmentFor, equipmentName, pieceByKey, gearIcon, levelChoices, profileFor, isTrinaAxe, pieceLabel } =
  await gear('equipment')
const { selectedGrade, selectedPiece } = await gear('equipmentSelection')
const { caphrasDetails } = await gear('enhancing')
const { readLibrary, documentFor, readDocument } = await gear('validation')
const { addBuild, editBuild, restoreRevision, revision } = await gear('characterBuilds')
const { copyEquipment } = await gear('copyEquipment')
const { bill } = await gear('pricing')
const { screenshotData, screenshotDefaults } = await gear('screenshot')
const checks = JSON.parse(readFileSync(new URL('../docs/sources/gear-weapon-switches.json', import.meta.url)))
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const blank = (id = 'a') => templateBuild('empty', id)
const library = (b) => ({ active: b.id, builds: [b] })
const piece = (type, name, level, extra = {}) => ({
  key: equipmentFor(type, 'Warrior').find((g) => g.name === name).key,
  level,
  ...extra,
})

test('public class changes match weapon names, exact image IDs, enhancements, infusions and empty slots', () => {
  let count = 0
  const observed = new Set()
  for (const [from, to, inputs, hash] of checks.pairs) {
    const lists = handSlots.map((slot) => equipmentFor(slot, from))
    const base = { ...blank(), cls: from }
    const rows = inputs.map(([slotId, index, level, cap]) => {
      const source = lists[slotId][index]
      observed.add([from, slotId, index].join('/'))
      const slot = handSlots[slotId]
      const p = { key: source.key, level, ...(cap ? { caphras: cap } : {}) }
      const updated = withClass(withPiece(base, slot, p), to)
      const result = updated.gear[slot]
      const before = [equipmentName(source, from), gearIcon(source, from)]
      count++
      if (!result) return [...before, null]
      const target = pieceByKey.get(result.key)
      return [...before, equipmentName(target, to), gearIcon(target, to), result.level, result.caphras ?? 0]
    })
    assert.equal(digest(rows), hash, from + ' → ' + to)
  }
  assert.equal(count, checks.count)
  assert.equal(observed.size, 3986)
  assert.deepEqual(new Set(checks.pairs.map((row) => row[1])), new Set(classNames))
})

test('all weapon models convert at their maximum grade to a legal target or an empty slot', () => {
  let count = 0
  for (const from of classNames)
    for (const slot of handSlots)
      for (const g of equipmentFor(slot, from)) {
        const level = levelChoices(g, from).at(-1)
        const p = { key: g.key, level }
        if (caphrasDetails(g, p)) p.caphras = 20
        assert.equal(transferWeapon(slot, p, from, from), p)
        for (const to of classNames) {
          if (from === to) continue
          count++
          const row = transferWeapon(slot, p, from, to)
          if (!row) continue
          const target = pieceByKey.get(row.key)
          const label = from + ' ' + g.key + ' → ' + to + ' ' + target.key
          assert.equal(target.type, slot, label)
          assert.ok(target.models[to], label)
          assert.ok(gearIcon(target, to), label)
          assert.ok(Object.hasOwn(profileFor(target, to).levels, row.level), label)
          assert.ok(validReturnEnhancement(row, to), label)
        }
      }
  assert.equal(count, 3986 * 31)
})

test('a live class change converts each sibling separately and the warning names only genuinely lost items', () => {
  const first = blank()
  first.gear.awake = piece('awake', "Ultimate Mercenary's Steel Greatsword", 5, { caphras: 7 })
  first.gear.sub = piece('sub', 'Vangertz Shield', 5, { caphras: 7 })
  const sibling = blank('b')
  sibling.gear.sub = piece('sub', 'Kite Shield', 5, { caphras: 7 })
  const before = addBuild(library(first), sibling, first.id)
  assert.equal(confirmClassChange([first], 'Ranger'), false)
  assert.equal(confirmClassChange(before.builds, 'Ranger'), true)
  const notice = classChangeDetails(before.builds, 'Ranger')
  assert.match(notice, /all 2 builds/)
  assert.match(notice, /Kite Shield C7 will be unequipped/)
  assert.doesNotMatch(notice, /Vangertz/)
  const next = editBuild(before, withClass(sibling, 'Ranger'))
  assert.equal(pieceLabel(next.builds[0].gear.awake, 'Ranger'), "PEN: Ultimate Heiress's Kamasylven Sword C7")
  assert.equal(pieceLabel(next.builds[0].gear.sub, 'Ranger'), 'PEN: Bronze Dagger C7')
  assert.equal(next.builds[1].gear.sub, undefined)
  assert.deepEqual(readLibrary(next), next)
  assert.deepEqual(restoreRevision(next, revision(before, next)), before)
  assert.equal(pieceLabel(withClass(sibling, 'Berserker').gear.sub, 'Berserker'), 'PEN: Theos Ornamental Knot C7')
})

test('switches between Ninja and Kunoichi use the first matching offhand, including for a Shuriken', () => {
  for (const [from, to] of [
    ['Ninja', 'Kunoichi'],
    ['Kunoichi', 'Ninja'],
  ]) {
    for (const name of ['Sovereign Kunai', 'Sovereign Shuriken']) {
      const source = equipmentFor('sub', from).find((g) => equipmentName(g, from) === name)
      const p = { key: source.key, level: 8, price: 250000000, reforges: [20], reforgeSlots: [4] }
      const result = transferWeapon('sub', p, from, to)
      assert.equal(pieceLabel(result, to), 'OCT: Sovereign Kunai')
      assert.equal(gearIcon(pieceByKey.get(result.key), to), 930007)
      assert.deepEqual(result.reforgeSlots, [4])
      assert.equal(result.price, name.endsWith('Kunai') ? p.price : undefined)
      assert.equal(p.price, 250000000)
      const owner = withPiece(withClass(blank(), from), 'sub', p)
      const copy = copyEquipment(owner, withClass(blank('b'), to), 'sub')
      assert.equal(pieceLabel(copy.gear.sub, to), 'OCT: ' + name)
      assert.equal(copy.gear.sub.price, p.price)
      assert.equal(gearIcon(pieceByKey.get(copy.gear.sub.key), to), gearIcon(source, from))
      assert.deepEqual(readLibrary(library(copy)), library(copy))
    }
  }
})

test('a price follows the actual weapon and grade across classes, including a manual zero', () => {
  const b = withPiece(blank(), 'sub', { key: 'kutum', level: 5, price: 0 })
  assert.equal(confirmClassChange([b], 'Valkyrie'), false)
  assert.deepEqual(withClass(b, 'Valkyrie').gear.sub, b.gear.sub)
  assert.equal(confirmClassChange([b], 'Ranger'), true)
  assert.match(classChangeDetails([b], 'Ranger'), /Manual prices/)
  assert.deepEqual(withClass(b, 'Ranger').gear.sub, { key: 'kutum', level: 5 })
  assert.deepEqual(copyEquipment(b, withClass(blank('b'), 'Ranger'), 'sub').gear.sub, { key: 'kutum', level: 5 })
})

test('Agent uses the legal PEN stage, keeps DEC for a return and clones only the displayed grade', () => {
  const original = piece('sub', "Combatant's Tuvala Shield", 10)
  const warrior = withPiece(blank(), 'sub', original)
  const agent = withClass(warrior, 'Agent')
  const capped = agent.gear.sub
  assert.deepEqual(capped, { key: original.key, level: 5, returnEnhancement: 25 })
  assert.equal(pieceLabel(capped, 'Agent'), "PEN: Combatant's Tuvala Hexround")
  assert.equal(confirmClassChange([warrior], 'Agent'), true)
  assert.equal(calculate(agent).ap, calculate(withPiece(agent, 'sub', { key: original.key, level: 5 })).ap)
  const saved = readLibrary(library(agent)).builds[0]
  assert.deepEqual(withClass(saved, 'Warrior').gear.sub, original)
  assert.deepEqual(copyEquipment(saved, blank('b'), 'sub').gear.sub, { key: original.key, level: 5 })
  assert.deepEqual(copyEquipment(saved, withClass(blank('b'), 'Agent'), 'sub').gear.sub, capped)
  assert.deepEqual(selectedGrade(capped, 4), { key: original.key, level: 4 })
  assert.equal(validReturnEnhancement({ ...capped, returnEnhancement: 26 }, 'Agent'), false)
})

test('Shai retains a sparse Sovereign setup and the original grade without applying it to the fixed Sol', () => {
  const b = withPiece(blank(), 'awake', { key: 'sov-awake', level: 10, reforges: [20, 16], reforgeSlots: [1, 4] })
  const shai = withClass(b, 'Shai')
  const p = shai.gear.awake
  assert.deepEqual(p, { key: 'psol', level: 5, returnEnhancement: 10, reforges: [20, 16], reforgeSlots: [1, 4] })
  assert.equal(pieceLabel(p, 'Shai'), 'Primordial Artina Sol')
  assert.equal(calculate(shai).aap, 128)
  assert.equal(calculate(shai).stats.critDmg, 1.5)
  assert.equal(calculate(shai).stats.crit, 6)
  const restored = readDocument(JSON.parse(JSON.stringify(documentFor(shai, 'build')))).build
  assert.deepEqual(withClass(restored, 'Witch').gear.awake, b.gear.awake)
  assert.deepEqual(withClass(withPiece(shai, 'awake', { key: 'psol', level: 5 }), 'Witch').gear.awake, {
    key: 'sov-awake',
    level: 0,
  })
  assert.equal(readLibrary(library(withPiece(shai, 'awake', { ...p, returnEnhancement: 11 }))), null)
  assert.equal(readLibrary(library(withPiece(b, 'main', { key: 'sov-main', level: 5, returnEnhancement: 10 }))), null)
  assert.equal(readLibrary(library(withPiece(b, 'helmet', { key: 'labreska', level: 5, returnEnhancement: 10 }))), null)
  const fiery = piece('awake', 'Fiery Sovereign Greatsword', 10)
  assert.equal(withClass(withPiece(b, 'awake', fiery), 'Shai').gear.awake, undefined)
})

test('Artina keeps the C7 badge for a return to Dandelion without adding points or silver', () => {
  const p = { key: 'dandelion', level: 5, caphras: 7 }
  const b = withPiece(blank(), 'awake', p)
  const shai = withClass(b, 'Shai')
  const sol = shai.gear.awake
  assert.deepEqual(sol, { key: 'sol', level: 5, caphras: 7 })
  assert.equal(calculate(shai).aap, 128)
  assert.equal(caphrasDetails(pieceByKey.get(sol.key), sol), undefined)
  assert.equal(bill(shai, { prices: { 721003: 2000000 }, variants: {} }).length, 1)
  assert.deepEqual(readLibrary(library(shai)), library(shai))
  assert.deepEqual(withClass(shai, 'Warrior').gear.awake, p)
  assert.equal(selectedGrade(sol, 4).caphras, 7)
  assert.equal(selectedGrade(sol, 2).caphras, undefined)
  const fiery = equipmentFor('awake', 'Shai').find((g) => g.name === 'Fiery Artina Sol')
  assert.equal(selectedPiece(fiery, 'Shai', sol).caphras, undefined)
})

test('Solare crystals keep both the occupied and the empty positions across model changes', () => {
  const b = blank()
  for (const slot of handSlots) {
    const item = equipmentFor(slot, 'Warrior').find((g) => g.name.startsWith('[AoS]'))
    b.gear[slot] = { key: item.key, level: 0, solare: [0, 1] }
  }
  for (const cls of classNames) {
    const moved = withClass(b, cls)
    for (const slot of handSlots) assert.deepEqual(moved.gear[slot].solare, [0, 1], cls + ' ' + slot)
    assert.deepEqual(readLibrary(library(moved)), library(moved))
  }
})

test('Trina uses both hands, contributes once and clears on a class change, including in old and cloned builds', () => {
  const axe = piece('main', '[Combat] Trina Demolition Axe', 4)
  const shield = { key: 'kutum', level: 5, caphras: 20 }
  for (const cls of classNames) assert.equal(equipmentFor('main', cls).filter(isTrinaAxe).length, 1)
  const prior = withPiece(
    withPiece(blank(), 'awake', piece('awake', 'Fiery Dandelion Greatsword', 5, { caphras: 7 })),
    'sub',
    shield,
  )
  const b = withPiece(prior, 'main', axe)
  assert.equal(b.gear.sub, undefined)
  const { ap, aap, dp, score } = calculate(b)
  assert.deepEqual([ap, aap, dp, score], [110, 132, 17, 138])
  assert.equal(withPiece(b, 'sub', undefined).gear.main.key, axe.key)
  assert.deepEqual(withPiece(b, 'sub', shield), prior)
  assert.equal(withClass(b, 'Ranger').gear.main, undefined)
  const data = screenshotData(b, calculate(b), screenshotDefaults)
  assert.equal(data.details.filter((item) => item.id === 16433).length, 1)
  assert.equal(
    data.items.some((item) => item.slot === 'sub'),
    false,
  )
  const old = library({ ...b, gear: { ...b.gear, sub: shield } })
  assert.deepEqual(readLibrary(old), library(b))
  assert.deepEqual(old.builds[0].gear.sub, shield)
  const other = { ...prior, id: 'b' }
  assert.deepEqual(copyEquipment(b, other, 'main').gear, b.gear)
  assert.deepEqual(copyEquipment(other, b, 'sub').gear, prior.gear)
})
