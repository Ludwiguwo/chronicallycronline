import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { planRestore } = await import('../src/lib/backup.ts')
const { initialLibrary, blankBuild } = await import('../src/features/gear/build.ts')
const { bracketDefaults, bracketInputs, bracketKey } = await import('../src/features/gear/bracketInputs.ts')
const { loadoutKinds, loadoutKey, exampleLoadout, saveShelf, readShelf, linkedLoadout, loadoutPatch } =
  await import('../src/features/gear/loadoutPresets.ts')
const first = initialLibrary.builds[0]
const backup = (data, local = {}, replace = false) =>
  planRestore({ version: 1, exportedAt: '2026-12-30T00:00:00.000Z', data }, local, replace, 'guest')
const json = (value) => JSON.parse(JSON.stringify(value))

test('planner library and all preset links restore with their order, inactive slots and display settings', () => {
  const data = {
    'gear.rail.favorites': ['Health Points', 'All AP'],
    'gear.lightstone-favorites.v1': ['The Wild', 'Fundamentals of Cooking'],
    'gear.equipment.sort': 'Dmg. Reduc.',
    'gear.crystals.animation': false,
    'gear.stat-display.v1': { score: false, species: 'edania', adventure: false },
    [bracketKey]: { ...bracketDefaults, AP: { current: 276, goal: 323 }, DR: { current: 489, goal: 570 } },
  }
  let equipped = structuredClone(first)
  for (const kind of loadoutKinds) {
    const example = exampleLoadout(equipped, kind)
    if (kind === 'crystals') example.crystals[17] = -4
    equipped = { ...equipped, ...loadoutPatch(equipped, example, kind) }
    data[loadoutKey(kind)] = saveShelf(
      {
        entries: [
          { id: 'second', build: blankBuild('Spare', 'x') },
          { id: 'original', build: example },
        ],
        links: { [first.id]: 'original', other: 'original' },
      },
      kind,
    )
  }
  data['gear.builds.v1'] = {
    active: first.id,
    builds: [equipped, { ...equipped, id: 'other', name: 'Copy' }],
    characterGroups: [[first.id, 'other']],
  }
  const plan = backup(json(data))
  assert.deepEqual(plan.skipped, [])
  const restored = Object.fromEntries(plan.ready)
  assert.deepEqual(json(restored), json(data))
  for (const kind of loadoutKinds) {
    const shelf = readShelf(restored[loadoutKey(kind)], kind, first)
    assert.deepEqual(
      shelf.entries.map((row) => row.id),
      ['second', 'original'],
    )
    for (const build of restored['gear.builds.v1'].builds)
      assert.equal(linkedLoadout(shelf, build, kind)?.id, 'original')
  }
})

test('an incomplete, duplicate, incompatible or mislinked preset never overwrites a working library', () => {
  const key = loadoutKey('crystals')
  const [crystal, food] = ['crystals', 'consumables'].map(
    (kind) => saveShelf({ entries: [{ id: 'one', build: exampleLoadout(first, kind) }], links: {} }, kind).entries[0],
  )
  const local = { [key]: { entries: [crystal], links: { first: 'one' } } }
  const bad = json(crystal)
  bad.id = 'two'
  bad.doc.payload.crystals[2] = 999999
  for (const value of [
    { entries: [crystal, bad], links: {} },
    { entries: [crystal, crystal], links: {} },
    { entries: [food], links: {} },
    { entries: [crystal], links: { first: 'other' } },
    { entries: [{ ...crystal, id: 'none' }], links: {} },
    { entries: [], links: { constructor: 'one' } },
    { entries: [crystal], links: JSON.parse('{"__proto__":"one"}') },
    { entries: Array.from({ length: 21 }, (_, i) => ({ ...crystal, id: 'entry-' + i })), links: {} },
  ]) {
    const plan = backup({ [key]: value, region: 'EU' }, local, true)
    assert.deepEqual(plan.skipped, [key], JSON.stringify(value).slice(-180))
    assert.deepEqual(plan.ready, [['region', 'EU']])
  }
  const empty = { [key]: { entries: [], links: {} } }
  assert.deepEqual(backup(empty, local).existing, [key])
  assert.deepEqual(Object.fromEntries(backup(empty, local, true).ready), empty)
})

test('bracket inputs use independent upper bounds and malformed preferences stay out of backups', () => {
  const limits = { AP: { current: 0, goal: 500 }, DP: { current: 700, goal: 999 }, DR: { current: 550, goal: 700 } }
  assert.deepEqual(bracketInputs(limits), limits)
  for (const mode of Object.keys(limits)) {
    const raw = { ...limits, [mode]: { current: 0, goal: limits[mode].goal + 1 } }
    assert.deepEqual(bracketInputs(raw), bracketDefaults)
    assert.deepEqual(backup({ [bracketKey]: raw }).skipped, [bracketKey])
  }
  const invalid = {
    'gear.stat-display.v1': { score: false, species: 'animal', adventure: false },
    'gear.crystals.animation': 1,
    'gear.equipment.sort': 'arbitrary',
    'gear.lightstone-favorites.v1': ['The Wild', 'The Wild'],
    'gear.rail.favorites': { name: 'All AP' },
  }
  assert.deepEqual(backup(invalid).skipped, Object.keys(invalid))
})
