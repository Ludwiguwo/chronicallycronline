import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { classNames } = await import('../src/lib/classes.ts')
const { blankBuild, socketedStones, withArtifact } = await gear('build')
const { readDocument, publicDocumentFor } = await gear('validation')
const { addonSkills } = await gear('loadoutSkills')
const { buffIconUrl, skillForName, skillGroups, skillIconUrl, skillKey } = await gear('loadoutArtwork')
const { buffs, buffById, buffConflicts, buffLabel, selectBuff, foodPresets, shopping, doseTimes } =
  await gear('consumables')
const {
  crystals,
  crystalIconId,
  crystalArtwork,
  crystalGroupCount,
  crystalSetCount,
  crystalError,
  crystalEffects,
  crystalBonuses,
  activeCrystals,
} = await gear('crystals')
const { artifacts, artifactByKey, artifactArtwork, artifactSortValue, stones, stoneTier, stoneEffects, findSet } =
  await gear('lightstones')
const { combinations } = await gear('combinations')
const { statKeys } = await gear('stats')
const { effectDuration, addonEffects } = await gear('addons')
const { loadoutImageRows } = await gear('loadoutImage')
const {
  currentId,
  activeLoadout,
  applyShelf,
  linkedLoadout,
  reconcileLinks,
  exampleLoadout,
  blankLoadout,
  filledLoadout,
  draftLoadout,
  loadoutLimit,
  loadoutPatch,
  sameLoadout,
  saveShelf,
  readShelf,
  upsertLoadout,
  removeLoadout,
} = await gear('loadoutPresets')
const blank = () => blankBuild('My build', 'current-build')
test('Ekleta in each of the six positions keeps the first Dawn socket active on a Kharazad swap', async () => {
  const { dawnSlots, lockReason } = await gear('crystals')
  const { slotType, cupVariant } = await gear('equipment')
  const { withPiece, calculate } = await gear('build')
  for (const slot of dawnSlots) {
    const type = slotType[slot],
      index = 17
    const equip = (b, family) => withPiece(b, slot, { key: family + '-' + type, level: 0 })
    for (const first of ['ek', 'kh', 'ap']) {
      const b = equip(blank(), first)
      assert.equal(lockReason(index, b.gear, b.unlocks), '', slot)
      assert.equal(crystalError(b.crystals, index, 15261), '', slot)
      b.crystals[index] = 15261
      assert.equal(calculate(b).sources.Crystals.ap, 4)
      const ek = withPiece(b, slot, { key: 'ek-' + type, level: 5 })
      assert.equal(ek.crystals[index], 15261)
      assert.equal(activeCrystals(ek.crystals, ek.gear, ek.unlocks)[index], 15261)
      assert.equal(calculate(ek).sources.Crystals.ap, 4)
      assert.equal(dawnSlots.filter((_, i) => !lockReason(17 + i, ek.gear, ek.unlocks)).length, 1)
      const reformed = withPiece(ek, slot, { key: cupVariant.get('ek-' + type).key, level: 5 })
      assert.equal(calculate(reformed).sources.Crystals.ap, 4)
      for (const other of [equip(ek, 'deb'), withPiece(ek, slot, undefined)]) {
        assert.match(lockReason(index, other.gear, other.unlocks), /Kharazad, Ekleta or Apeiron/)
        assert.equal(other.crystals[index], 15261)
        assert.equal(activeCrystals(other.crystals, other.gear, other.unlocks)[index], 0)
        assert.equal(calculate(other).sources.Crystals.ap ?? 0, 0)
        assert.equal(calculate(equip(other, 'ek')).sources.Crystals.ap, 4)
      }
    }
  }
})
const read = (path) => readFileSync(new URL('../' + path, import.meta.url))
const market = new Map(JSON.parse(read('src/data/market-directory.json')).rows)
const checkedArt = new Set()
function checkImage(src) {
  assert.match(src, /^\/gear\/(skills|items|buffs)\/[a-zA-Z0-9_-]+\.webp$/)
  if (checkedArt.has(src)) return
  const bytes = read('public' + src)
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', src)
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', src)
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, src)
  checkedArt.add(src)
}

test('every loadout catalog item has attributable art, a unique ID and valid market spelling', async () => {
  const { gearItemUrl } = await gear('itemArtwork')
  for (const list of [artifacts, stones, crystals, buffs]) {
    const ids = new Set()
    for (const entry of list) {
      const id = entry.id ?? entry.icon
      assert.ok(Number.isInteger(id) && id !== 0, entry.name)
      assert.ok(!ids.has(id), 'Duplicate ' + entry.name)
      ids.add(id)
      if (entry.id > 0) assert.equal(market.get(id), entry.name)
      for (const [key, n] of Object.entries(entry.stats)) {
        assert.ok(statKeys.includes(key), key)
        assert.ok(Number.isFinite(n), entry.name)
      }
      if (list === buffs) checkImage(buffIconUrl(id))
      else if (list === crystals) {
        if (id < 0) {
          assert.match(crystalArtwork[id], /^\d+_\d+$/)
          assert.equal(crystalIconId(id), 90_000_000 + Math.abs(id))
        }
        checkImage(gearItemUrl(crystalIconId(id)))
      } else {
        if (entry.icon) assert.match(artifactArtwork[id], /^img\/new_icon\/.+\.webp$/)
        checkImage(gearItemUrl(id))
      }
    }
  }
  assert.equal(artifacts.filter((a) => a.life).length, 24)
  assert.equal(artifacts.filter((a) => !a.life).length, 25)
  assert.equal(artifactByKey.get('sethra-exp').stats.lifeExp, 3)
  assert.equal(artifactByKey.get('sethra-Hunting-exp').stats.huntingExp, 5)
  assert.equal(buffIconUrl(-998), undefined)
  assert.equal(buffs.length, 905)
  assert.equal(buffs.filter((b) => b.id > 0).length, 722)
  assert.equal(new Set(buffs.filter((b) => b.id < 0).map((b) => buffIconUrl(b.id))).size, 149)
  assert.ok(buffs.every((b) => Object.keys(b.stats).length || b.detail))
})

test('same-name buffs retain separate effects and public tooltip-only effects are still discoverable', () => {
  assert.equal(new Set(buffs.map(buffLabel)).size, buffs.length)
  for (const [a, b] of [
    [-13, -169],
    [-37, -168],
    [-48, -170],
  ]) {
    const first = buffById.get(a),
      second = buffById.get(b)
    assert.equal(first.name, second.name)
    assert.equal(buffIconUrl(a), buffIconUrl(b))
    assert.notDeepEqual(first.stats, second.stats)
    assert.deepEqual(selectBuff([a], b), [a, b])
    assert.notEqual(buffLabel(first), buffLabel(second))
  }
  assert.equal(buffById.get(-169).stats.combatExp, 50)
  assert.equal(buffById.get(-168).stats.cookTime, -1)
  assert.equal(buffById.get(-170).stats.combatExp, undefined)
  assert.equal(buffById.get(3025).stats.fall, -20)
  assert.equal(buffById.get(820825).stats.jump, 50)
  assert.equal(buffById.get(9311).stats.climateResist, 10)
  assert.match(buffById.get(9366).detail, /Frostbite/)
  assert.match(buffById.get(761).detail, /concealment/)
  assert.match(buffById.get(667).detail, /15 HP/)
  assert.match(buffById.get(666).detail, /10 HP/)
  assert.equal(buffById.get(6394).name, 'Chowder')
  assert.equal(buffById.get(6394).minutes, 5)
})

test('artifact sorting covers class and life skill specific values without stacking them', () => {
  assert.equal(artifactSortValue(artifactByKey.get('marsh-meleeAccuracy'), 'accuracy'), 8)
  assert.equal(artifactSortValue(artifactByKey.get('lesha-rangedDr'), 'dr'), 6)
  assert.equal(artifactSortValue(artifactByKey.get('lesha-magicEva'), 'eva'), 12)
  assert.equal(artifactSortValue(artifactByKey.get('sethra-Processing'), 'mastery'), 10)
  assert.equal(artifactSortValue(artifactByKey.get('sethra-Farming-exp'), 'lifeExp'), 5)
  assert.equal(artifactSortValue({ stats: { meleeAp: 4, magicAp: 8 } }, 'ap'), 8)
})

test('all public skill choices resolve by class, rank and stance to their own tier and bundled icon', () => {
  assert.deepEqual(Object.keys(addonSkills).sort(), [...classNames].sort())
  for (const cls of classNames) {
    for (const spec of ['Awakening', 'Succession']) {
      const groups = skillGroups(cls, spec)
      const choices = groups.flatMap((g) => g.skills)
      assert.ok(choices.length >= 6, cls + ' ' + spec)
      assert.equal(new Set(choices.map(([name]) => skillKey(name))).size, choices.length, cls + ' ' + spec)
      for (const [name, tier, basename] of choices) {
        assert.ok([1, 2, 3].includes(tier), name)
        assert.deepEqual(skillForName(cls, name), [name, tier, basename], cls + ' ' + name)
        const src = skillIconUrl(cls, name)
        assert.equal(src, '/gear/skills/' + basename + '.webp')
        checkImage(src)
      }
    }
  }
  assert.equal(skillIconUrl('Warrior', ' SOLAR FLARE IV '), '/gear/skills/phm_skill_1733.webp')
  assert.equal(skillIconUrl('Warrior', '../../some-file'), undefined)
  assert.deepEqual(skillGroups('__proto__', 'Awakening'), [])
  assert.equal(skillForName('Drakania', 'Dragonblood: Savage Decree')[1], 2)
  assert.equal(skillForName('Drakania', 'Hexeblood: Savage Decree')[1], 1)
  assert.deepEqual(
    skillGroups('Agent', 'Awakening').map((group) => group.style),
    ['Main'],
  )
  assert.deepEqual(
    [1, 2, 3].map((t) => effectDuration('bleeding', t)),
    [9, 15, 27],
  )
  assert.deepEqual(
    [1, 2, 3].map((t) => effectDuration('enemyEva', t)),
    [7, 10, 12],
  )
})

test('skill rank spelling cannot activate a second pair of effects, and custom scripts stay distinct', () => {
  const b = blank()
  b.addons[0] = { skill: 'Solar Flare I', tier: 2, effects: ['speed', 'dr'], note: '' }
  b.addons[1] = { skill: '  SÓLAR  FLARE IV ', tier: 2, effects: ['critical', 'move'], note: '' }
  b.addons[2] = { skill: '斬撃', tier: 2, effects: ['back', ''], note: '' }
  b.addons[3] = { skill: '돌진', tier: 1, effects: ['air', ''], note: '' }
  assert.deepEqual(addonEffects(b.addons, 65).unique, ['speed', 'dr', 'back', 'air'])
  assert.equal(skillKey('     '), '')
  assert.notEqual(skillKey('斬撃'), skillKey('돌진'))
})

test('examples and empty presets round-trip as the advertised part on every class', () => {
  for (const kind of ['addons', 'consumables', 'crystals']) {
    for (const cls of classNames)
      for (const spec of ['Succession', 'Awakening']) {
        const b = { ...blank(), cls, spec }
        const shelf = readShelf(null, kind, b)
        const first = shelf.entries[0]
        assert.equal(first.build.name, 'Example Preset')
        assert.equal(activeLoadout(shelf, b, kind), undefined)
        assert.equal(filledLoadout(first.build, kind), kind !== 'crystals', cls + ' ' + spec + ' ' + kind)
        if (kind === 'addons') {
          assert.equal(first.build.addons.filter((row) => row.skill).length, 4)
          assert.ok(addonEffects(first.build.addons, b.level).unique.length)
        }
        const saved = saveShelf(shelf, kind)
        const restored = readShelf(JSON.parse(JSON.stringify(saved)), kind, b)
        assert.equal(restored.entries.length, 1)
        assert.ok(sameLoadout(first.build, restored.entries[0].build, kind))
        const equipped = { ...b, ...loadoutPatch(b, first.build, kind) }
        assert.equal(activeLoadout(restored, equipped, kind)?.id, kind === 'crystals' ? undefined : currentId)
        restored.links[b.id] = first.id
        assert.equal(activeLoadout(restored, equipped, kind).id, first.id)
        assert.ok(!filledLoadout(blankLoadout(equipped, kind), kind))
      }
  }
})

test('only explicit links receive saved edits, preserving build-specific controls and private data', () => {
  for (const kind of ['crystals', 'consumables', 'addons']) {
    const preset = exampleLoadout(blank(), kind)
    const original = blankLoadout(preset, kind)
    if (kind === 'crystals') preset.crystals[0] = crystals.find((x) => x.name === 'Rebellious Spirit Crystal').id
    const entries = [
      { id: 'one', build: original },
      { id: 'two', build: structuredClone(original) },
    ]
    const before = { entries, links: { a: 'one', b: 'one', c: 'two', stale: 'one' } }
    const builds = ['a', 'b', 'c', 'noLink', 'stale'].map((id) => ({ ...structuredClone(original), id }))
    const other = builds[1]
    other.unlocks = { heart: 2, quest: 1, outfit: true }
    other.notes = 'My private data'
    other.session.inventory = { 795: 12 }
    other.session.prices = { 795: 55555 }
    other.addonsOn = false
    other.buffsOn = false
    const stale = builds[4]
    if (kind === 'crystals') stale.crystals[1] = preset.crystals[0]
    if (kind === 'consumables') stale.session.ids = [795]
    if (kind === 'addons') stale.addons[0].note = 'Temporary change'
    const prior = structuredClone(builds)
    const library = { builds, active: 'a' }
    const after = applyShelf(
      library,
      kind,
      before,
      upsertLoadout(before, 'one', preset),
      loadoutPatch(builds[0], preset, kind, true),
    )
    const [a, b, c, noLink, unrelated] = after.library.builds
    assert.deepEqual(builds, prior)
    assert.equal(sameLoadout(a, preset, kind), true)
    assert.equal(sameLoadout(b, preset, kind), true)
    assert.deepEqual(
      [b.buffsOn, b.addonsOn, b.unlocks, b.session.inventory, b.session.prices, b.notes],
      [false, false, other.unlocks, other.session.inventory, other.session.prices, other.notes],
    )
    assert.equal(linkedLoadout(after.shelf, b, kind).id, 'one')
    assert.deepEqual(after.shelf.links, { a: 'one', b: 'one', c: 'two' })
    assert.equal(c, builds[2])
    assert.equal(noLink, builds[3])
    assert.equal(unrelated, stale)
    const removed = applyShelf(after.library, kind, after.shelf, removeLoadout(after.shelf, 'one'))
    assert.deepEqual(removed.shelf.links, { c: 'two' })
    assert.ok(removed.library.builds.slice(0, 2).every((x) => !filledLoadout(x, kind)))
    assert.deepEqual(removed.library.builds[1].session.inventory, { 795: 12 })
  }
})

test('explicit clones inherit preset links, new builds and local edits stay separate', () => {
  const a = blank(),
    clone = { ...a, id: 'clone' },
    fresh = { ...a, id: 'fresh' }
  const before = { active: a.id, builds: [a] },
    next = { active: clone.id, builds: [a, clone, fresh] }
  for (const kind of ['crystals', 'consumables', 'addons']) {
    const links = { [a.id]: 'empty' }
    assert.deepEqual(reconcileLinks(before, next, links, kind), links)
    const copied = reconcileLinks(before, next, links, kind, a.id)
    assert.deepEqual(copied, { ...links, clone: 'empty' })
    const changed = exampleLoadout(a, kind)
    if (kind === 'crystals') changed.crystals[0] = crystals[0].id
    const edited = { ...clone, ...loadoutPatch(clone, changed, kind) }
    assert.deepEqual(reconcileLinks(next, { ...next, builds: [a, edited, fresh] }, copied, kind), links)
    assert.deepEqual(reconcileLinks(next, { ...next, builds: [clone] }, copied, kind), { clone: 'empty' })
  }
})

test('the preset shelf validates entries, caps the library, keeps manual edits, and removes stale links', () => {
  const b = blank()
  const kind = 'crystals'
  let shelf = readShelf(null, kind, b)
  const example = shelf.entries[0]
  shelf.links[b.id] = example.id
  b.crystals[0] = 15736
  assert.equal(activeLoadout(shelf, b, kind).id, currentId)
  for (let i = 1; i < loadoutLimit; i++) shelf = upsertLoadout(shelf, 'new', { ...b, name: 'Preset ' + i })
  assert.equal(shelf.entries.length, loadoutLimit)
  assert.equal(upsertLoadout(shelf, 'new', b), null)
  assert.equal(upsertLoadout(shelf, example.id, b).entries.length, loadoutLimit)
  const saved = JSON.parse(JSON.stringify(saveShelf(shelf, kind)))
  saved.entries[1].doc.payload.crystals[0] = 700000
  saved.entries[2].id = '__proto__'
  saved.entries[3].id = example.id
  saved.entries[4].doc = publicDocumentFor(b, 'addons')
  saved.entries[5].id = 'new'
  saved.links.bad = 'missing'
  assert.equal(readShelf(saved, kind, b).entries.length, loadoutLimit - 5)
  assert.deepEqual(readShelf(saved, kind, b).links, { [b.id]: example.id })
  assert.deepEqual(removeLoadout(shelf, example.id).links, {})
  assert.deepEqual(readShelf({ entries: [] }, kind, b).entries, [])
})

test('drafts isolate gear, unlocks, exact session quantities and private fields', () => {
  const b = blank()
  b.notes = 'Private gear notes'
  b.character = 'My adventurer'
  b.session = { minutes: 45, ids: [9692], prices: { 795: 123456 }, inventory: { 795: 17 }, durations: { 9692: 11 } }
  const src = exampleLoadout(b, 'consumables')
  src.session.prices[795] = 999999
  src.session.inventory[795] = 99
  src.session.durations[795] = 15
  const draft = draftLoadout(b, src, 'consumables')
  assert.deepEqual(draft.session.prices, b.session.prices)
  assert.deepEqual(draft.session.inventory, b.session.inventory)
  assert.deepEqual(draft.session.durations, { 795: 15 })
  assert.equal(b.session.minutes, 45)
  const saved = JSON.stringify(saveShelf({ entries: [{ id: 'one', build: draft }], links: {} }, 'consumables'))
  assert.doesNotMatch(saved, /Private gear notes|My adventurer|123456|999999/)
  assert.match(saved, /"inventory":\{\}/)
  assert.match(saved, /"prices":\{\}/)
  const other = exampleLoadout(b, 'crystals')
  other.unlocks.outfit = true
  assert.equal(loadoutPatch(b, other, 'crystals').unlocks, undefined)
  assert.equal(loadoutPatch(b, other, 'crystals', true).unlocks.outfit, true)
  const restored = readShelf(
    saveShelf({ entries: [{ id: 'one', build: other }], links: {} }, 'crystals'),
    'crystals',
    b,
  )
  assert.equal(draftLoadout(b, restored.entries[0].build, 'crystals', true).unlocks.outfit, true)
  assert.equal(draftLoadout(b, restored.entries[0].build, 'crystals').unlocks.outfit, false)
  assert.equal(b.unlocks.outfit, false)
  const mismatch = { ...b, cls: 'Lahn' }
  assert.equal(loadoutPatch(b, mismatch, 'addons'), null)
  const crossStyle = { ...b, spec: 'Succession' }
  const onCharacter = { ...b, ...loadoutPatch(b, crossStyle, 'addons') }
  assert.equal(onCharacter.spec, 'Awakening')
  assert.equal(draftLoadout(b, crossStyle, 'addons').spec, 'Succession')
  assert.equal(sameLoadout(onCharacter, crossStyle, 'addons'), true)
  assert.deepEqual(Object.keys(loadoutPatch(b, b, 'addons')).sort(), ['addons', 'addonsOn'])
  const rotation = exampleLoadout(b, 'addons')
  rotation.addons[0].note = 'Private rotation'
  const image = loadoutImageRows(rotation, 'addons')
  assert.doesNotMatch(JSON.stringify(image), /Private rotation/)
  assert.ok(image.every((row) => row.src.startsWith('/gear/skills/')))
})

test('hidden defensive effects are included once in raw DR and evasion totals', () => {
  let found = 0
  for (const entry of [...crystals, ...artifacts, ...stones, ...buffs, ...combinations]) {
    const s = entry.stats
    if (s.hiddenDr !== undefined) {
      assert.equal(s.dr, s.hiddenDr, entry.name)
      found++
    }
    if (s.hiddenEva !== undefined) {
      assert.equal(s.eva, s.hiddenEva, entry.name)
      found++
    }
  }
  assert.ok(found > 0)
  assert.equal(crystals.find((c) => c.id === 15741).stats.dr, -2)
  assert.equal(buffById.get(1399).stats.dr, 13)
  assert.equal(buffById.get(1399).stats.eva, 13)
})

test('cross-group blessings replace only conflicting buffs and preserve quotes and exact refresh intervals', () => {
  for (const preset of foodPresets) assert.deepEqual(preset.ids.reduce(selectBuff, []), preset.ids, preset.name)
  const before = [-5, -6, -7, 9692, 795]
  assert.deepEqual(selectBuff(before, -23), [9692, 795, -23])
  assert.deepEqual(selectBuff([9692, -23], -6), [9692, -6])
  assert.ok(!buffConflicts(buffById.get(-6), buffById.get(-5)))
  const conflict = blank()
  conflict.session.ids = [-5, -23]
  assert.equal(readDocument(publicDocumentFor(conflict, 'consumables')), null)
  conflict.session.ids = [-5, -6, -7]
  assert.ok(readDocument(publicDocumentFor(conflict, 'consumables')))
  assert.deepEqual(selectBuff(before, 795), [-5, -6, -7, 9692])
  assert.equal(buffById.get(795).minutes, 20)
  const plan = { ...blank().session, minutes: 61, ids: [795, 9692], inventory: { 795: 1 } }
  const original = shopping(plan, { 795: 100 })
  assert.deepEqual(
    [original.rows[0].count, original.rows[0].need, original.buy, original.hourly, original.missing],
    [4, 3, 300, 300, 1],
  )
  const custom = shopping({ ...plan, durations: { 795: 15 }, prices: { 9692: 0 } }, { 795: 100 })
  assert.deepEqual(
    [custom.rows[0].count, custom.rows[0].need, custom.buy, custom.hourly, custom.missing],
    [5, 4, 400, 400, 0],
  )
  assert.equal(buffById.get(732).minutes, 1 / 3)
  assert.equal(shopping({ ...plan, minutes: 60, ids: [732] }, { 732: 50 }).rows[0].count, 180)
  assert.deepEqual(doseTimes(1, buffById.get(732).minutes), [0, 1 / 3, 2 / 3])
  const imagePlan = blank()
  imagePlan.session.ids = [732]
  assert.match(loadoutImageRows(imagePlan, 'consumables')[0].detail, /20s$/)
  imagePlan.session.durations[732] = 3
  assert.match(loadoutImageRows(imagePlan, 'consumables')[0].detail, /3m$/)
  for (const item of buffs) {
    const b = blank()
    b.session.ids = [item.id]
    assert.ok(readDocument(publicDocumentFor(b, 'consumables')), item.name)
    assert.ok(item.minutes >= 0 && Number.isFinite(item.minutes), item.name)
  }
})

test('special crystal sockets, locked bonuses, group limits and all lightstone recipe tiers remain valid', () => {
  const b = blank()
  b.crystals[0] = 15741
  b.crystals[1] = 15254
  b.crystals[16] = -1
  b.crystals[17] = -4
  assert.equal(crystalGroupCount(b.crystals, 'Special attack'), 2)
  assert.equal(crystalSetCount(b.crystals, 'Special attack'), 2)
  assert.equal(crystalError(b.crystals, 0, 15741), '')
  assert.match(crystalError(b.crystals, 2, 15741), /limited/)
  assert.match(crystalError(b.crystals, 16, 15741), /different socket/)
  assert.match(crystalError(b.crystals, 17, -1), /different socket/)
  assert.equal(activeCrystals(b.crystals, b.gear, b.unlocks).filter(Boolean).length, 2)
  assert.ok(readDocument(publicDocumentFor(b, 'crystals')))
  const kabua = withArtifact(b, 1, 'kabua')
  kabua.stones = [758003, 758003, 758003, 766101]
  assert.deepEqual(socketedStones(kabua), [0, 0, 758003, 766101])
  assert.equal(findSet(socketedStones(kabua)), undefined)
  const both = withArtifact(kabua, 0, 'kabua-h')
  assert.equal(findSet(socketedStones(both)).name, 'The Wild')
  assert.deepEqual(kabua.artifacts, ['', 'kabua'])
  for (const c of combinations) {
    const amplified = c.ids.map((id) => stoneTier(id, true))
    assert.equal(findSet(amplified), c)
    assert.ok(Object.keys(stoneEffects(amplified)).length, c.name)
  }
})

test('all crystal grades import into the intended sockets and mixed sets earn each threshold once', () => {
  const counts = {}
  for (const crystal of crystals) {
    const type = ['Dawn', 'Ancient Spirit'].includes(crystal.group) ? crystal.group : 'Standard'
    counts[type] = (counts[type] ?? 0) + 1
    const b = blank()
    const slot = type === 'Dawn' ? 17 : type === 'Ancient Spirit' ? 16 : 0
    b.crystals[slot] = crystal.id
    const saved = readDocument(publicDocumentFor(b, 'crystals'))
    assert.equal(saved?.build.crystals[slot], crystal.id, crystal.name)
  }
  assert.deepEqual(counts, { Standard: 159, 'Ancient Spirit': 3, Dawn: 23 })
  assert.deepEqual(crystalEffects([-44, -45, -46]), { lifeExp: 27 })
  assert.deepEqual(crystalEffects([15270]), { hp: 150, ap: -60, hiddenDr: 27, dr: 27 })
  assert.deepEqual(crystalEffects([15256]), { back: 1, monster: 7 })
  assert.deepEqual(crystalEffects([15808]), { attackLevel: 2, castLevel: 1, accuracy: 12 })
  assert.equal(crystalEffects([15736]).ap, undefined)
  assert.deepEqual(crystalEffects([15663, 15666, 15252, 15252]), { ap: 16, accuracy: 8, combatExp: 12, stamina: 280 })
  assert.deepEqual(
    crystalBonuses([15663, 15666, 15252, 15252, 15252]).map((s) => s.count),
    [2, 4],
  )
  assert.match(crystalError([15253, 15253, 15253, 15253], 4, 15253), /limited/)
  assert.equal(crystalError([15253, 15253, 15253, 15253], 4, 15667), '')
})

test('regular dishes, distinct elixirs and mixtures follow the visible replacement hints in both directions', async () => {
  const { compatibleBuffs } = await gear('consumables')
  const dishes = [9636, 9635, 9216, 9301]
  const elixirs = [699, 697, 717, 703, 704, 670]
  const stack = [...dishes, ...elixirs]
  assert.deepEqual(stack.reduce(selectBuff, []), stack)
  assert.deepEqual(selectBuff(stack, 9692), [...elixirs, 9692])
  assert.deepEqual(selectBuff([9692], 9216), [9216])
  assert.deepEqual(selectBuff(stack, 795), [...dishes, 795])
  assert.deepEqual(selectBuff([795], 699), [699])
  assert.deepEqual(selectBuff(stack, 769), [...dishes, 699, 697, 717, 703, 769])
  assert.deepEqual(selectBuff([769, 699], 704), [699, 704])
  assert.deepEqual(selectBuff(stack, 1157), [...dishes, 699, 697, 704, 670, 1157])
  assert.deepEqual(selectBuff([1157], 717), [717])
  assert.ok(compatibleBuffs(stack))
  for (const ids of [
    [...stack, 795],
    [...dishes, 9692],
    [769, 704],
    [717, 1157],
    [703, 1157],
    [705, 704],
    [9635, 9635],
  ]) {
    assert.equal(compatibleBuffs(ids), false)
    assert.equal(compatibleBuffs(ids.toReversed()), false)
    const b = blank()
    b.session.ids = ids
    assert.equal(readDocument(publicDocumentFor(b, 'consumables')), null)
  }
})

test('instant effects require one purchase, custom timers repeat, and large lists fit the PNG export pixel budget', async () => {
  const { loadoutSize } = await gear('loadoutImage')
  const { buffGroups } = await gear('consumables')
  const session = { ...blank().session, minutes: 120, ids: [9213] }
  assert.equal(buffById.get(9213).minutes, 0)
  assert.deepEqual(doseTimes(session.minutes, 0), [0])
  const once = shopping(session, { 9213: 500 })
  assert.deepEqual([once.rows[0].count, once.buy, once.hourly], [1, 500, 0])
  const repeating = shopping({ ...session, durations: { 9213: 5 } }, { 9213: 500 })
  assert.deepEqual([repeating.rows[0].count, repeating.buy, repeating.hourly], [24, 12000, 6000])
  for (const count of [1, 8, 9, 47, 200, buffGroups.length]) {
    const { w, h, columns, scale } = loadoutSize(count)
    assert.ok(w * scale <= 8192 && h * scale <= 8192)
    assert.ok(Math.floor(w * scale) * Math.floor(h * scale) <= 16_000_000)
    assert.ok(Math.ceil(count / columns) * 66 + 136 <= h)
  }
})

test('all displayed class choices keep their published order, usage markers and per-effect shares', async () => {
  const { addonChoices, addonUsage } = await gear('addonPopularity')
  const { addonEffectKeys } = await gear('addonEffects')
  const { addonKey } = await gear('addons')
  let rows = 0,
    tables = 0,
    markers = 0
  for (const [cls, categories] of Object.entries(addonSkills)) {
    for (const [style, skills] of Object.entries(categories)) {
      const listed = addonChoices(cls, style, skills)
      assert.equal(listed.length, skills.length + (cls === 'Witch' && style === 'Succession' ? 4 : 0))
      assert.equal(new Set(listed.map((r) => addonKey({ skill: r.name, variant: r.variant }))).size, listed.length)
      for (const row of listed) {
        rows++
        const usage = addonUsage(cls, style, row.name, row.variant)
        assert.ok(usage, cls + ' ' + style + ' ' + row.name)
        assert.equal(usage.share, row.share)
        if (row.share < 0) markers++
        if (!usage.effects) continue
        tables++
        assert.equal(usage.effects.length, addonEffectKeys.length)
        for (const v of usage.effects) assert.ok(v === null || (Number.isInteger(v) && Math.abs(v) <= 100))
      }
    }
  }
  assert.deepEqual([rows, markers, tables], [1381, 170, 774])
  assert.equal(addonUsage('__proto__', 'Main', 'Unknown'), undefined)
})

test('Witch alternate skills occupy independent rows without allowing a fabricated duplicate', async () => {
  const { addonUsage } = await gear('addonPopularity')
  const { editAddon } = await gear('addons')
  const skill = 'Prime: Bolide of Destruction'
  const first = { skill, tier: 2, effects: ['dr', 'flatEva'], note: '' }
  const second = { ...first, variant: 1, effects: ['flatAccuracy', 'speed'] }
  const b = { ...blank(), cls: 'Witch', spec: 'Succession' }
  b.addons.splice(0, 2, first, second)
  assert.equal(addonUsage('Witch', 'Succession', skill).share, 0)
  assert.equal(addonUsage('Witch', 'Succession', skill, 1).share, 6)
  assert.deepEqual(addonEffects(b.addons, 60).stats, { dr: 20, eva: 20, accuracy: 20, speed: 10 })
  assert.deepEqual(addonEffects([first, second, { ...second, effects: ['move', ''] }], 60).stats, {
    dr: 20,
    eva: 20,
    accuracy: 20,
    speed: 10,
  })
  const changed = editAddon(second, { skill: 'Blizzard I', tier: 3 })
  assert.equal(changed.variant, undefined)
  assert.equal(editAddon(second, { note: 'Alternate' }).variant, 1)
  const copy = structuredClone(b)
  delete copy.addons[1].variant
  assert.equal(sameLoadout(b, copy, 'addons'), false)
  for (const part of ['addons', 'build']) {
    const doc = publicDocumentFor(b, part)
    assert.equal(readDocument(doc).build.addons[1].variant, 1)
    assert.equal(readDocument(publicDocumentFor({ ...b, cls: 'Warrior' }, part)), null)
    const malformed = structuredClone(b)
    malformed.addons[1].skill = 'Blizzard I'
    assert.equal(readDocument(publicDocumentFor(malformed, part)), null)
    malformed.addons[1] = { ...second, variant: 2 }
    assert.equal(readDocument(publicDocumentFor(malformed, part)), null)
  }
})

test('the example preserves individual effect timings until reselected or replaced', async () => {
  const { effectTier, editAddon } = await gear('addons')
  const { effectText } = await gear('addonEffects')
  const b = exampleLoadout({ ...blank(), cls: 'Warrior', spec: 'Awakening' }, 'addons')
  const first = b.addons[0]
  assert.equal(first.skill, 'Solar Flare I')
  assert.equal(effectText(first.effects[0], effectTier(first, 0)), 'Attack/Casting Speed +10% for 12 sec')
  assert.equal(effectText(first.effects[1], effectTier(first, 1)), 'All DP -20 for 10 sec to target')
  const updated = editAddon(first, { effects: ['critDmg', first.effects[1]] })
  assert.deepEqual(updated.effectTiers, [1, 2])
  assert.equal(editAddon(updated, { tier: 3 }).effectTiers, undefined)
  const changed = editAddon(updated, { effects: ['critDmg', 'critical'] })
  assert.equal(changed.effectTiers, undefined)
  assert.equal(
    sameLoadout(b, { ...b, addons: b.addons.toSpliced(0, 1, { ...first, effectTiers: undefined }) }, 'addons'),
    false,
  )
  assert.deepEqual(
    [1, 2, 3].map((t) => effectDuration('targetMove', t)),
    [3, 4, 5],
  )
  assert.deepEqual(
    [1, 2, 3].map((t) => effectDuration('targetSpeed', t)),
    [3, 4, 5],
  )
})

test('new PCs have the two quest sockets and outfit, and both Corrupted crystals grant a single pair bonus', async () => {
  const { templateBuild } = await gear('build')
  const { crystalList, crystalShare, crystalHeading, crystalDescription } = await gear('crystalPicker')
  const { lockReason } = await gear('crystals')
  const b = templateBuild('empty', 'crystals', 'Crystal check')
  assert.equal(crystalList.length, 185)
  assert.equal(new Set(crystalList.map((r) => r.id)).size, 185)
  assert.equal(crystalList[0].id, 15741)
  assert.equal(crystalShare(15741), -65)
  assert.equal(crystalHeading(crystalList[0]), 'Increased Extra Damage')
  assert.match(crystalDescription(15741), /Critical Hit Damage \+10%/)
  assert.deepEqual(b.unlocks, { quest: 2, heart: 0, outfit: true, numberedDawn: true })
  assert.deepEqual(
    b.crystals.flatMap((id, i) => (!lockReason(i, b.gear, b.unlocks) ? i : [])),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16],
  )
  for (const a of [15672, 15741])
    for (const c of [15672, 15741]) {
      assert.equal(crystalEffects([a, c]).critDmg, 22)
      assert.equal(crystalEffects([a]).critDmg, 10)
      assert.equal(crystalBonuses([a, c]).filter((x) => x.group === 'Corrupted').length, 1)
    }
  assert.equal(
    crystalBonuses([15672, 15254]).some((x) => x.group === 'Corrupted'),
    false,
  )
})

test('all class-specific awakening variants open the matching Heart slots and keep planned crystals while locked', async () => {
  const { equipmentFor, equipmentName } = await gear('equipment')
  const { awakeningHeartSlots, crystalPositions, crystalOrder } = await gear('crystals')
  const { templateBuild, calculate } = await gear('build')
  const b = templateBuild('empty', 'hearts', 'Heart slots')
  b.crystals[14] = 15672
  b.crystals[15] = 15741
  assert.deepEqual(
    crystalPositions.filter(([, x, y]) => y === 1 && x !== 3).map(([i]) => i),
    [14, 15],
  )
  assert.deepEqual(
    crystalPositions.filter(([, x, y]) => y === 5 && x !== 3).map(([i]) => i),
    [12, 13],
  )
  assert.deepEqual(
    crystalOrder.toSorted((a, c) => a - c),
    b.crystals.map((_, i) => i),
  )
  const projected = () => activeCrystals(b.crystals, b.gear, b.unlocks).slice(14, 16)
  const totals = [0, 0, 0]
  for (const cls of classNames) {
    b.cls = cls
    for (const item of equipmentFor('awake', cls)) {
      const name = equipmentName(item, cls)
      const count = name.includes('Fiery ') ? 2 : name.includes('Storm Devoured ') ? 1 : 0
      b.gear.awake = { key: item.key, level: Number(Object.keys(item.levels)[0]) }
      assert.equal(awakeningHeartSlots(b.gear.awake), count, cls + ' ' + name)
      assert.deepEqual(projected(), [count ? 15672 : 0, count === 2 ? 15741 : 0], cls + ' ' + name)
      totals[count]++
    }
  }
  assert.deepEqual(totals, [698, 189, 186])
  b.cls = 'Warrior'
  for (const [name, damage] of [
    ['Fiery Sovereign Greatsword', 22],
    ['Storm Devoured Sovereign Greatsword', 10],
    ['Sovereign Greatsword', 0],
  ]) {
    const g = equipmentFor('awake', b.cls).find((g) => equipmentName(g, b.cls) === name)
    b.gear.awake = { key: g.key, level: 5 }
    assert.equal(calculate(b).sources.Crystals.critDmg ?? 0, damage, name)
    assert.equal(b.unlocks.heart, 0)
    assert.deepEqual(b.crystals.slice(14, 16), [15672, 15741])
  }
  b.unlocks.heart = 1
  assert.deepEqual(projected(), [15672, 0])
  delete b.gear.awake
  assert.deepEqual(projected(), [0, 0])
  const sub = equipmentFor('sub', 'Warrior').find((item) => item.name.includes('Fiery'))
  assert.equal(awakeningHeartSlots({ key: sub.key, level: 5 }), 0)
})

test('crystal cards keep public effect order and values and count each projected set once', async () => {
  const { crystalLines, crystalDescription, crystalList } = await gear('crystalPicker')
  const { crystalSetPreview } = await gear('crystals')
  let rows = 0
  for (const crystal of crystalList) {
    const lines = crystalLines(crystal.id)
    rows += lines.length
    const compact = lines
      .map((r) => {
        assert.match(r.amount, /^-?[\d.]+(%| sec|m|LT)?$/)
        return r.label + ' ' + (r.amount.startsWith('-') ? '' : '+') + r.amount
      })
      .join(', ')
    assert.equal(compact, crystalDescription(crystal.id), crystal.name)
  }
  assert.equal(rows, 429)
  assert.deepEqual(crystalLines(15270), [
    { label: 'Health Points', amount: '150' },
    { label: 'Hidden AP', amount: '-60' },
    { label: 'Hidden Damage Reduction', amount: '27' },
  ])
  const view = (item, active) => crystalSetPreview(item, active).map((s) => [s.family, s.count, s.size])
  assert.deepEqual(view(15667, [15253, 15667]), [
    ['Hoom', 2, 2],
    ['Hoom', 2, 4],
  ])
  assert.deepEqual(view(15672, [15672, 15741]), [['Corrupted Magic Crystal', 2, 2]])
  assert.deepEqual(view(15254, [15254, 15741]), [])
})
test('swapping compatible crystal slots keeps the original build and excludes locked slots', async () => {
  const { swapCrystals } = await gear('crystals')
  const { templateBuild } = await gear('build')
  const b = templateBuild('empty', 'crystals', 'Swap')
  b.crystals[0] = 15677
  b.crystals[1] = 15672
  b.crystals[14] = 15667
  b.crystals[16] = -1
  b.crystals[17] = 15261
  const swap = (from, to) => swapCrystals(b.crystals, from, to, b.gear, b.unlocks)
  assert.deepEqual(swap(0, 1).slice(0, 3), [15672, 15677, 0])
  assert.deepEqual(swap(1, 2).slice(0, 3), [15677, 0, 15672])
  assert.deepEqual(b.crystals.slice(0, 3), [15677, 15672, 0])
  for (const [a, c] of [
    [0, 14],
    [14, 0],
    [0, 16],
    [16, 1],
    [0, 17],
    [17, 18],
    [0, 24],
    [0, -1],
    [0, 0],
    [3, 0],
  ])
    assert.equal(swap(a, c), b.crystals)
  b.gear.necklace = { key: 'ek-necklace', level: 5 }
  b.gear.belt = { key: 'kh-belt', level: 5 }
  assert.deepEqual(swap(17, 18).slice(17, 19), [0, 15261])
  assert.equal(swap(17, 1), b.crystals)
})

test('every accessory and cup variant matches the Dawn socket count observed in the public picker', async () => {
  const { equipmentFor, slotType } = await gear('equipment')
  const { dawnSlots, dawnCount, lockReason, crystalSlotLabel } = await gear('crystals')
  const reference = JSON.parse(read('docs/sources/gear-dawn-checks.json'))
  const b = blank()
  const opened = () =>
    dawnSlots.flatMap((_, i) => (lockReason(17 + i, b.gear, b.unlocks) ? [] : [crystalSlotLabel(17 + i, b.unlocks)]))
  for (const slot of dawnSlots) {
    const type = slotType[slot]
    const observed = reference.slots[type]
    const choices = equipmentFor(type, 'Warrior')
    assert.equal(choices.filter((x) => x.family !== 'Preonne').length, observed.choices, slot)
    for (const item of choices) {
      b.gear = { [slot]: { key: item.key, level: 0 } }
      const unlocked = observed.unlock.includes(item.name)
      assert.equal(dawnCount(b.gear), Number(unlocked), item.name)
      assert.deepEqual(opened(), unlocked ? ['Dawn 1'] : [], slot + ' ' + item.name)
    }
  }
  b.gear = {}
  b.crystals.fill(15261, 17)
  const names = []
  for (const [i, slot] of ['ear2', 'ear1', 'belt', 'ring2', 'necklace', 'ring1'].entries()) {
    b.gear[slot] = { key: ['ap', 'kh', 'ek'][i % 3] + '-' + slotType[slot], level: 0 }
    names.push('Dawn ' + (i + 1))
    assert.deepEqual(opened(), names)
    assert.equal(activeCrystals(b.crystals, b.gear, b.unlocks).filter(Boolean).length, i + 1)
  }
  delete b.gear.ear2
  assert.deepEqual(opened(), names.slice(0, -1))
  assert.equal(activeCrystals(b.crystals, b.gear, b.unlocks)[22], 0)
  assert.equal(b.crystals[22], 15261)
})

test('old accessory assignments retain all effects and convert without activating dormant crystals', async () => {
  const { numberDawnSlots, crystalSlotLabel } = await gear('crystals')
  const { readLibrary } = await gear('validation')
  const saved = blank()
  delete saved.unlocks.numberedDawn
  const load = (b) => readLibrary({ builds: [b], active: b.id }).builds[0]
  assert.equal(load(saved).unlocks.numberedDawn, true)
  saved.gear = {
    ring2: { key: 'ek-ring', level: 0 },
    ear2: { key: 'kh-ear', level: 2 },
    necklace: { key: 'deb-necklace', level: 4 },
  }
  saved.crystals.splice(17, 6, 15261, 0, 0, -4, 0, 15270)
  const old = load(saved)
  assert.deepEqual(old, saved)
  assert.equal(crystalSlotLabel(20, old.unlocks), 'Ring II')
  const upgrade = {
    ...old,
    crystals: numberDawnSlots(old.crystals, old.gear, old.unlocks),
    unlocks: { ...old.unlocks, numberedDawn: true },
  }
  assert.deepEqual(upgrade.crystals.slice(17), [-4, 15270, 15261, 0, 0, 0])
  for (const b of [old, upgrade, load(upgrade)]) {
    assert.deepEqual(activeCrystals(b.crystals, b.gear, b.unlocks).filter(Boolean), [-4, 15270])
    const saved = readDocument(publicDocumentFor(b, 'crystals')).build
    const target = {
      ...blank(),
      gear: b.gear,
      unlocks: { ...b.unlocks, quest: 2, numberedDawn: b === old ? true : undefined },
    }
    const equipped = { ...target, ...loadoutPatch(target, saved, 'crystals') }
    assert.equal(equipped.unlocks.quest, 2)
    assert.equal(equipped.unlocks.numberedDawn, b.unlocks.numberedDawn)
    assert.deepEqual(activeCrystals(equipped.crystals, equipped.gear, equipped.unlocks).filter(Boolean), [-4, 15270])
    assert.equal(sameLoadout(equipped, saved, 'crystals'), true)
  }
  assert.equal(sameLoadout(old, { ...old, unlocks: upgrade.unlocks }, 'crystals'), false)
  assert.equal(numberDawnSlots(upgrade.crystals, upgrade.gear, upgrade.unlocks), upgrade.crystals)
})
