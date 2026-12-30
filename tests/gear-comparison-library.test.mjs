import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const gear = (file) => import('../src/features/gear/' + file + '.ts')
const { blankBuild, initialLibrary } = await gear('build')
const { addBuild, editBuild, removeBuild, reorderBuilds, restoreRevision, revision } = await gear('characterBuilds')
const { newComparison, changeComparison, comparisonSource, comparisonDraft, sharedSource } =
  await gear('comparisonSession')
const { readShelf, linkedLoadout, loadoutPatch, saveShelf } = await gear('loadoutPresets')
const { readLibrary } = await gear('validation')

const library = () => {
  const builds = ['first', 'second', 'third'].map((id, i) => blankBuild('Build #' + (i + 1), id))
  return { active: builds[0].id, builds }
}
const names = (l) => l.builds.map((b) => b.name)
test('undo and redo keep the new positions, default names and explicit build names after a drag', () => {
  const before = library()
  before.builds[2].name = 'Testing #3'
  const edit = { ...before.builds[0], gear: { main: { key: 'bs-main', level: 5 } } }
  const after = editBuild(before, edit)
  const moved = reorderBuilds(after, 'first', 'third')
  assert.deepEqual(names(moved), ['Build #1', 'Testing #3', 'Build #3'])
  const restored = restoreRevision(moved, revision(before, after))
  assert.deepEqual(names(restored), names(moved))
  assert.equal(restored.active, 'first')
  assert.equal(restored.builds[2].gear.main, undefined)
  assert.deepEqual(restoreRevision(restored, revision(moved, restored)), moved)
  const custom = editBuild(before, { ...before.builds[0], name: 'My Build #1' })
  const again = reorderBuilds(custom, 'first', 'third')
  const original = restoreRevision(again, revision(before, custom))
  assert.deepEqual(names(original), ['Build #1', 'Testing #3', 'Build #3'])
  assert.deepEqual(restoreRevision(original, revision(again, original)), again)
  assert.deepEqual(names(before), ['Build #1', 'Build #2', 'Testing #3'])
})

test('removing a build selects its successor, renumbers remaining defaults and removes only its character links', () => {
  const before = library()
  const l = addBuild(before, blankBuild('Scout', 'fourth'), 'second')
  assert.deepEqual(l.characterGroups, [['second', 'fourth']])
  const removed = removeBuild({ ...l, active: 'second' }, 'second')
  assert.equal(removed.active, 'third')
  assert.deepEqual(names(removed), ['Build #1', 'Build #2', 'Scout'])
  assert.equal(removed.characterGroups, undefined)
  assert.ok(readLibrary(removed))
  assert.equal(removeBuild(l, 'fourth').active, 'third')
  assert.equal(removeBuild(l, 'first').active, 'fourth')
  assert.equal(removeBuild(l, 'missing'), l)
  assert.equal(reorderBuilds(l, 'first', 'missing'), l)
  assert.equal(reorderBuilds(l, 'second', 'second'), l)
  assert.equal(removeBuild(initialLibrary, initialLibrary.active), initialLibrary)
})

function start(library) {
  const kind = 'consumables'
  const saved = readShelf(null, kind, library.builds[0])
  const shelves = { [kind]: saved }
  let session = newComparison()
  const read = () => comparisonSource(session, library.builds[0], library)
  const shelf = () => session.shelves[kind]
  const send = (action) => {
    session = changeComparison(session, action)
  }
  const pick = (id) => send({ type: 'select', id, library, shelves })
  const edit = (patch) => send({ type: 'edit', id: read().id, build: comparisonDraft(read().second, patch) })
  const equip = () => {
    const entry = shelf().entries[0],
      b = read().second
    send({
      type: 'shelf',
      kind,
      value: { ...shelf(), links: { ...shelf().links, [b.id]: entry.id } },
      patch: loadoutPatch(b, entry.build, kind),
    })
  }
  const link = (b) => linkedLoadout(shelf(), b ?? read().second, kind)?.id
  const change = (ids) => {
    const entry = shelf().entries[0]
    const build = { ...entry.build, session: { ...entry.build.session, ids } }
    send({
      type: 'shelf',
      kind,
      value: { ...shelf(), entries: [{ ...entry, build }] },
      patch: loadoutPatch(read().second, build, kind),
    })
  }
  return { read, send, pick, edit, equip, link, change, saved, shelves, shelf }
}

test('temporary clones keep their visible progress and inherit only temporary preset links, including after a reorder', () => {
  const l = library()
  const original = structuredClone(l)
  const { read, send, edit, equip, link, change, saved, shelves, shelf } = start(l)
  const originalShelf = saveShelf(saved, 'consumables')
  send({ ...read().toggle, shelves })
  edit({ level: 65 })
  equip()
  const source = read().second
  send({ type: 'clone', id: source.id, copy: { ...source, id: 'new', name: 'Build #4' } })
  assert.equal(read().id, 'new')
  assert.equal(read().second.level, 65)
  assert.equal(link(), 'example')
  assert.deepEqual(read().library.characterGroups, [['second', 'new']])
  edit({ level: 67 })
  assert.equal(read().library.builds[1].level, 67)
  send({ type: 'reset', id: 'new' })
  assert.equal(read().second.level, 65)
  assert.equal(read().library.builds[1].level, 65)
  change([9692])
  assert.deepEqual(
    read().library.builds.map((o) => o.session.ids),
    [[], [9692], [], [9692]],
  )
  send({ type: 'reorder', from: 'new', to: 'first' })
  assert.equal(read().id, 'new')
  assert.deepEqual(names(read().library), ['Build #1', 'Build #2', 'Build #3', 'Build #4'])
  assert.ok(readLibrary(read().library))
  send({ type: 'remove', id: 'second' })
  assert.deepEqual(shelf().links, { new: 'example' })
  assert.equal(read().library.characterGroups, undefined)
  assert.deepEqual(names(read().library), ['Build #1', 'Build #2', 'Build #3'])
  assert.equal(read().second.level, 65)
  assert.deepEqual(saveShelf(saved, 'consumables'), originalShelf)
  assert.deepEqual(l, original)
  send(read().toggle)
  assert.equal(read().id, 'second')
  assert.deepEqual(read().library.builds, l.builds)
  assert.equal(shelf(), undefined)
})

test('a shared build cannot inherit an identical saved ID or the virtual ID of a real build', () => {
  const l = library()
  l.builds[2].id = 'preview-shared'
  const { send, read, pick, change, equip, link, saved, shelves, shelf } = start(l)
  const share = {
    ...l.builds[1],
    name: 'Guest copy',
    notes: 'Visible note',
    session: { ...l.builds[1].session, prices: { 795: 123 }, inventory: { 795: 2 } },
  }
  send({ type: 'share', library: l, build: share, shelves })
  assert.equal(read().id, sharedSource)
  assert.notEqual(read().second.id, share.id)
  assert.ok(!l.builds.some((b) => b.id === read().second.id))
  assert.equal(read().second.notes, 'Visible note')
  assert.deepEqual(read().second.session.prices, {})
  assert.deepEqual(read().second.session.inventory, {})
  const id = read().second.id
  equip()
  assert.equal(link(), 'example')
  assert.deepEqual(shelf().links, { [id]: 'example' })
  pick('second')
  assert.equal(link(), undefined)
  assert.deepEqual(read().second.session.ids, [])
  equip()
  change([9692])
  pick(sharedSource)
  assert.deepEqual(read().second.session.ids, [9692])
  pick('@empty')
  equip()
  change([795])
  pick(sharedSource)
  assert.deepEqual(read().second.session.ids, [795])
  assert.deepEqual(
    read().library.builds.map((b) => b.session.ids),
    [[], [795], []],
  )
  assert.deepEqual(
    l.builds.map((b) => b.session.ids),
    [[], [], []],
  )
  assert.deepEqual(saved.links, {})
  send({ type: 'share', library: l, build: share })
  assert.deepEqual(read().second.session.ids, [])
  assert.equal(link(), undefined)
  assert.equal(Object.hasOwn(shelf().links, id), false)
  assert.equal(shelf().links.second, 'example')
  send(read().toggle)
  assert.equal(read().id, 'second')
  assert.equal(read().linked, true)
  assert.equal(shelf(), undefined)
})
