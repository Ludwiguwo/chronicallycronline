import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, withPiece, templateBuild, withClass, calculate } = await gear('build')
const { mergePreset, hasPersonalData } = await gear('presets')
const { readDocument, documentFor, publicDocumentFor, readLibrary } = await gear('validation')
const { huntingIndex, huntingOverview } = await gear('hunting')
const { listingStage, huntingWeapons } = await gear('equipment')
const { findSet } = await gear('lightstones')
const { merit } = await gear('optimizer')
const { defaultTarget } = await gear('combat')
const { lookupPiece, priceRequests, includeVariants } = await gear('pricing')
const jsonCopy = (value) => JSON.parse(JSON.stringify(value))

function example() {
  const b = templateBuild('sovereign', 'source')
  b.gear.main = { ...b.gear.main, price: 0, reforges: [11, 1, 13] }
  b.gear.awake = { ...b.gear.awake, price: 202220222, reforges: [5, 9] }
  b.session.prices = { 795: 0, 734: 949379385, 735: 91 }
  b.session.inventory = { 795: 32730, 734: 8, 735: 4 }
  b.session.durations = { 734: 33, 735: 120 }
  b.notes = 'Personal journal'
  return b
}
test('public and portable exports omit private quotes and quantities while personal backup restores both', () => {
  const b = example()
  const before = structuredClone(b)
  for (const part of ['build', 'consumables', 'loadout', 'reforms']) {
    const doc = jsonCopy(publicDocumentFor(b, part))
    assert.doesNotMatch(JSON.stringify(doc), /202220222|949379385|32730|"price":|enhance.prices/)
    const read = readDocument(doc)
    assert.equal(read.part, part)
    assert.equal(hasPersonalData(read.build, part), false)
    if (part !== 'build') assert.doesNotMatch(JSON.stringify(doc), /Personal journal|"gear":/)
    if (part !== 'reforms') assert.equal(read.build.session.durations[734], 33)
    if (part === 'loadout' || part === 'consumables') assert.equal(read.build.session.durations[735], undefined)
  }
  const personal = readDocument(jsonCopy(documentFor(b, 'build')))
  assert.ok(hasPersonalData(personal.build, personal.part))
  const target = blankBuild('New', 'new')
  assert.deepEqual(mergePreset(target, personal.build, 'build', { personal: true }).build, { ...b, id: 'new' })
  assert.equal(mergePreset(target, personal.build, 'build').build.gear.main.price, undefined)
  assert.deepEqual(b, before)
})

test('combo preset applies only compatible reforge slots and keeps target unlocks, inventory and item values by default', () => {
  const source = example()
  const target = templateBuild('blackstar', 'destination')
  target.gear.main = { key: 'sov-main', level: 10, price: 888, custom: { accuracy: 4 }, reforges: [3] }
  target.gear.sub = { key: 'sov-sub', level: 4, reforges: [7] }
  target.unlocks = { heart: 0, quest: 0, outfit: false, numberedDawn: true }
  target.session.prices = { 795: 50, 735: 200 }
  target.session.inventory = { 795: 8 }
  target.session.durations = { 795: 300, 735: 59 }
  const before = structuredClone(target)
  const { build: incoming } = readDocument(jsonCopy(documentFor(source, 'loadout')))
  const { build, warnings, canApply } = mergePreset(target, incoming, 'loadout')
  assert.equal(canApply, true)
  assert.equal(build.name, target.name)
  assert.deepEqual(build.artifacts, source.artifacts)
  assert.deepEqual(build.stones, source.stones)
  assert.deepEqual(build.crystals, source.crystals)
  assert.deepEqual(build.unlocks, target.unlocks)
  assert.deepEqual(build.gear.main, { ...target.gear.main, reforges: [11, 1, 13] })
  assert.deepEqual(build.gear.awake, target.gear.awake)
  assert.deepEqual(build.gear.sub, target.gear.sub)
  assert.deepEqual(build.session.prices, target.session.prices)
  assert.deepEqual(build.session.inventory, target.session.inventory)
  assert.deepEqual(build.session.durations, { 734: 33, 735: 59 })
  assert.match(warnings.join(' '), /Awakening skipped/)
  assert.match(warnings.join(' '), /6 locked crystals/)
  assert.deepEqual(readLibrary({ active: build.id, builds: [build] })?.builds, [build])
  const opt = mergePreset(target, incoming, 'loadout', { unlocks: true, personal: true }).build
  assert.deepEqual(opt.session.prices, { 795: 0, 734: 949379385, 735: 200 })
  assert.deepEqual(opt.session.inventory, { 795: 32730, 734: 8 })
  assert.deepEqual(opt.unlocks, source.unlocks)
  assert.deepEqual(target, before)
  assert.equal(mergePreset(templateBuild('blackstar'), incoming, 'reforms').canApply, false)
  const shai = withClass(templateBuild('sovereign'), 'Shai')
  const sol = mergePreset(shai, incoming, 'reforms').build.gear.awake
  assert.equal(sol.key, 'psol')
  assert.deepEqual(sol.reforges, source.gear.awake.reforges)
})

test('reform presets reject duplicate families, missing IDs, unrelated slots, invalid levels and injected prices', () => {
  const b = example()
  for (const part of ['reforms', 'loadout']) {
    for (const edit of [
      (r) => (r.main.reforges = [0, 11]),
      (r) => (r.main.reforges = [1, 2, 3, 4, 5, 6]),
      (r) => (r.main.reforges = []),
      (r) => (r.main.reforges = [22]),
      (r) => (r.main.level = 12),
      (r) => (r.main.key = 'sov-awake'),
      (r) => (r.main.key = 'bs-main'),
      (r) => (r.awake.price = 200),
      (r) => (r.necklace = r.main),
      (r) => (r.main.key = 'unknown'),
    ]) {
      const doc = jsonCopy(documentFor(b, part))
      edit(doc.payload.reforms)
      assert.equal(readDocument(doc), null, edit.toString())
    }
  }
})

test('all eight hunting firearms are accepted in the main slot across classes and never supply automatic combat AP', () => {
  const b = templateBuild('hunting')
  assert.equal(findSet(b.stones)?.name, 'Blink of an Eye')
  assert.equal(huntingWeapons.length, 8)
  const noWeapon = calculate(withPiece(b, 'main', undefined))
  for (const [id, name] of huntingWeapons) {
    const gun = { key: 'custom', listing: id, level: 0, custom: {} }
    const equipped = withPiece(b, 'main', gun)
    assert.equal(readDocument(documentFor(equipped, 'build'))?.build.gear.main.listing, id)
    assert.equal(withClass(equipped, 'Shai').gear.main.listing, id)
    assert.equal(readDocument(documentFor(withPiece(b, 'sub', gun), 'build')), null)
    assert.equal(readDocument(documentFor(withPiece(b, 'main', { ...gun, custom: { main: 100 } }), 'build')), null)
    const s = calculate(equipped)
    assert.deepEqual([s.ap, s.aap], [noWeapon.ap, noWeapon.aap])
    assert.equal(huntingOverview(equipped, s).reload, name.includes('Matchlock') ? 10 : undefined)
    assert.equal(listingStage(id, 9), '+9')
  }
  assert.equal(
    readDocument(
      documentFor(withPiece(b, 'main', { key: 'custom', level: 0, listing: 56519, custom: { reload: 5 } }), 'build'),
    ),
    null,
  )
  const quotes = { prices: { 56220: 99 }, variants: {} }
  includeVariants(quotes, [{ id: 56220, minEnhance: 5, maxEnhance: 7, sid: 3, basePrice: 356 }])
  const upgraded = { ...b.gear.main, level: 7 }
  assert.equal(lookupPiece(upgraded, b.cls, quotes).marketUrl, '/market/item/56220/3')
  assert.equal(lookupPiece(upgraded, b.cls, quotes).price, 356)
  assert.equal(lookupPiece({ ...upgraded, level: 8 }, b.cls, quotes).price, undefined)
  assert.match(priceRequests([withPiece(b, 'main', upgraded)]).variants, /56220/)
})

test('hunting uses entered mastery and weapon damage, shared thresholds, life bonuses and Hunting-specific objectives', () => {
  const b = blankBuild('Hunting', 'h')
  b.life[huntingIndex] = 910
  b.gear.main = {
    key: 'custom',
    listing: 56220,
    level: 0,
    custom: { huntingDamage: 2765, huntingMastery: 60, huntingExp: 3 },
  }
  b.extra = { mastery: 30, lifeExp: 5 }
  const s = calculate(b)
  const result = huntingOverview(b, s)
  assert.deepEqual([result.mastery, result.items, result.exp, result.damage, s.ap], [1000, 119, 8, 2765, 2])
  assert.equal(result.next.gap, 50)
  assert.equal(merit(b, defaultTarget(), 'hunting'), 1000)
  assert.equal(merit(b, defaultTarget(), 'huntingExp'), 8)
  b.life[huntingIndex] = 3100
  assert.equal(huntingOverview(b, calculate(b)).items, 375)
  assert.equal(huntingOverview(b, calculate(b)).next, undefined)
})

test('sparse reforge locations follow each preset through import, replace dense locations and reject a partial map',()=>{
  const source=example()
  source.gear.main.reforgeSlots=[0,2,4]
  const target=templateBuild('sovereign','target')
  target.gear.main={key:'sov-main',level:7,price:48,reforges:[2],reforgeSlots:[1]}
  for(const part of ['reforms','loadout','build']){
    const doc=jsonCopy(publicDocumentFor(source,part))
    const incoming=readDocument(doc)
    assert.deepEqual(incoming.build.gear.main.reforgeSlots,[0,2,4])
    const result=mergePreset(target,incoming.build,part).build
    assert.deepEqual(result.gear.main.reforges,source.gear.main.reforges)
    assert.deepEqual(result.gear.main.reforgeSlots,[0,2,4])
    assert.equal(result.gear.main.price,part==='build'?undefined:48)
    const broken=JSON.parse(JSON.stringify(doc).replace('"reforgeSlots":[0,2,4]','"reforgeSlots":[0,4]'))
    assert.equal(readDocument(broken),null)
    assert.equal(mergePreset(target,example(),part).build.gear.main.reforgeSlots,undefined)
  }
})
