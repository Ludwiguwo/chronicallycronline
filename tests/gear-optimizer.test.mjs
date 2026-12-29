import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, templateBuild, withClass, calculate } = await gear('build')
const { searchLoadout, standardSearch, categories, eligibleSlots } = await gear('optimizeLoadout')
const { findSet, stoneById } = await gear('lightstones')
const { recipePlans } = await gear('stonePlans')
const { crystalError, lockReason, crystalById, crystalBonuses } = await gear('crystals')
const { huntingOverview } = await gear('hunting')
const { buffById, buffConflicts } = await gear('consumables')
const { readDocument, publicDocumentFor, readLibrary } = await gear('validation')
const { mergePreset } = await gear('presets')
const { presetPurchases } = await gear('pricing')
const { merit, optimize } = await gear('optimizer')
const { defaultTarget, asZone, zones, project } = await gear('combat')

const starter = () => {
  const b = templateBuild('sovereign', 'test')
  b.stones.fill(0)
  b.crystals.fill(0)
  b.session.ids = []
  b.gear.main.price = 100
  b.gear.awake.custom = { hp: 40 }
  b.session.prices = { 795: 20 }
  b.session.inventory = { 795: 2 }
  b.session.durations = { 795: 90 }
  return b
}
function search(b, settings = {}, target = defaultTarget()) {
  const original = structuredClone(b)
  const opts = { ...standardSearch, ...settings }
  const job = searchLoadout(b, target, opts)
  let step = job.next(),
    tested = 0
  while (!step.done) {
    assert.ok(step.value.tested > tested && step.value.pass <= 2)
    tested = step.value.tested
    step = job.next()
  }
  const { build, summary, base, gain } = step.value
  assert.deepEqual(b, original)
  assert.ok(readLibrary({ active: build.id, builds: [build] }))
  assert.deepEqual(calculate(build), summary)
  assert.equal(merit(build, target, opts.objective) - base, gain)
  assert.ok(gain >= 0)
  assert.deepEqual(build.session.prices, b.session.prices)
  assert.deepEqual(build.session.inventory, b.session.inventory)
  assert.deepEqual(build.session.durations, b.session.durations)
  assert.deepEqual(build.unlocks, b.unlocks)
  assert.deepEqual(build.artifacts, b.artifacts)
  assert.equal(build.gear.main?.price, b.gear.main?.price)
  assert.deepEqual(build.gear.awake?.custom, b.gear.awake?.custom)
  assert.ok(build.crystals.every((id, i) => !crystalError(build.crystals, i, id)))
  assert.ok(build.crystals.every((id, i) => !lockReason(i, b.gear, b.unlocks) || id === b.crystals[i]))
  const picks=build.session.ids.map(id=>buffById.get(id))
  assert.ok(picks.every((item,i)=>picks.slice(0,i).every(other=>!buffConflicts(item,other))))
  return step.value
}

test('complete presets respond to published monster caps, improve the selected projection and round-trip without prices', () => {
  const b = starter()
  const atZone = (name) =>
    asZone(
      { ...defaultTarget(), critical: 90, back: 5 },
      zones.find((z) => z.name === name),
    )
  const low = atZone('Mirumok Ruins'),
    high = atZone('Sycraia Ruins (Lower)')
  const first = search(b, {}, low),
    second = search(b, {}, high)
  assert.ok(first.tested > 1000 && first.gain > 0 && second.gain > 0)
  assert.deepEqual(new Set(first.changes.map((x) => x.category)), new Set(categories))
  assert.notDeepEqual(first.build.session.ids, second.build.session.ids)
  assert.notDeepEqual(first.build.stones, second.build.stones)
  assert.ok(project(first.build, low).index > project(second.build, low).index)
  assert.ok(project(second.build, high).index > project(first.build, high).index)
  const data = readDocument(JSON.parse(JSON.stringify(publicDocumentFor(first.build, 'loadout'))))
  assert.equal(data.part, 'loadout')
  assert.deepEqual(data.build.session.prices, {})
  assert.deepEqual(data.build.session.inventory, {})
  assert.deepEqual(mergePreset(b, data.build, data.part).build, first.build)
})
test('fill-only preserves occupied and dormant slots, group limits, pinned lightstones and weapon grade', () => {
  const b = starter()
  b.gear.main.reforges = [1, 12 + 1, 19, 4, 10]
  b.gear.awake.reforges = [2, 4, 8]
  b.gear.sub = { key: 'bs-sub', level: 5 }
  b.stones = [758203, 0, 0, 758011]
  b.session.ids = [9691, 791]
  b.crystals[0] = 15227
  b.crystals[12] = 15736
  b.crystals[17] = 15267
  b.unlocks = { heart: 0, quest: 0, outfit: false }
  const { build } = search(b, { fillOnly: true, han: true, amplified: true })
  assert.deepEqual(eligibleSlots(b, true).weapons, ['awake'])
  for (const [i, n] of b.crystals.entries()) if (n) assert.equal(build.crystals[i], n)
  assert.equal(build.crystals.filter((id) => id === 15736).length, 1)
  assert.ok(!build.crystals.slice(0, 12).some((n) => crystalById.get(n)?.group === 'Primordial'))
  assert.deepEqual(build.gear.main, b.gear.main)
  assert.deepEqual(build.gear.sub, b.gear.sub)
  assert.deepEqual(build.gear.awake.reforges.slice(0, 3), [2, 4, 8])
  assert.equal(build.gear.awake.reforges.length, 5)
  assert.ok(build.gear.awake.reforges.slice(3).every((n) => n >= 11))
  assert.ok(b.session.ids.every((id) => build.session.ids.includes(id)))
  assert.equal(build.stones[0], 758203)
  assert.equal(build.stones[3], 758011)
  assert.ok(build.stones.slice(1, 3).every((n) => !!stoneById[n]))
})
test('single and complete lightstone suggestions only change usable artifact sockets and handle a spare stone', () => {
  const b = blankBuild('One artifact', 'a')
  b.artifacts = ['', 'marsh']
  b.stones = [764005, 764013, 0, 0]
  b.buffsOn = false
  const opts = { categories: ['Lightstones', 'Reforge stones', 'Consumables'], objective: 'power', amplified: true }
  const { build, changes } = search(b, opts)
  assert.deepEqual(build.stones, [764005, 764013, 758203, 758203])
  assert.deepEqual(build.session, b.session)
  assert.ok(changes.every((x) => x.category === 'Lightstones'))
  const singles = optimize(b, defaultTarget(), 'power', true, false, 'Lightstone')
  assert.ok(singles.suggestions.length > 0)
  assert.ok(singles.suggestions.every((s) => s.build.stones[1] === 764013 && s.build.stones[0] === 764005))
  b.artifacts[0] = 'marsh'
  b.stones = [764005, 0, 764005, 764005]
  const plans = [...recipePlans(b, true, true, true)]
  assert.ok(plans.some((p) => p.set.ids.length === 3 && p.stones[1] === 758203))
  assert.ok(plans.some((p) => p.set.name === 'Legendary Marksman' && p.stones[1] === 766101))
  assert.ok(
    plans.every(
      (p) => p.set === findSet(p.stones) && p.stones[0] === 764005 && p.stones[2] === 764005 && p.stones[3] === 764005,
    ),
  )
})
test('Sovereign and Primordial Sol rows keep distinct families and HAN grades, even when replacing a full row', () => {
  const b = withClass(starter(), 'Shai')
  b.gear.main.reforges = [12, 13, 16, 19, 7]
  const opts = { categories: ['Reforge stones'], han: true }
  const { build } = search(b, opts, { ...defaultTarget(true), critical: 30, back: 60 })
  assert.equal(build.gear.awake.key, 'psol')
  for (const p of [build.gear.main, build.gear.awake, build.gear.sub]) {
    assert.ok(p.reforges.includes(11) && p.reforges.includes(16) && p.reforges.includes(17) && p.reforges.includes(20))
    assert.ok(p.reforges.length <= 5)
    assert.equal(new Set(p.reforges.map((id) => id % 11)).size, p.reforges.length)
  }
  const shield = search(b, { ...opts, objective: 'dr', han: false })
  assert.ok(shield.build.gear.main.reforges.includes(13))
  assert.ok(shield.build.gear.awake.reforges.includes(2))
  assert.ok(shield.build.gear.sub.reforges.includes(2))
  const boss = templateBuild('blackstar')
  assert.deepEqual(search(boss, opts).changes, [])
})
test('Dawn sacrifices follow the total AP floor and Edanian benefits depend on selected species', () => {
  const b = starter()
  const params = { categories: ['Crystals'], objective: 'dr' }
  const free = search(b, params)
  const guarded = search(b, { ...params, keepDefense: true })
  assert.equal(free.summary.sheet,calculate(b).sheet)
  assert.ok(free.summary.common < calculate(b).common)
  assert.ok(guarded.summary.common >= calculate(b).common)
  assert.ok(free.gain > guarded.gain && guarded.summary.sheet >= calculate(b).sheet)
  assert.ok(guarded.summary.dp >= calculate(b).dp)
  assert.ok(crystalBonuses(guarded.build.crystals).some((x) => x.group === 'HAN Hoom' && x.count === 2))
  const edanian = search(b, { ...params, objective: 'power' }, { ...defaultTarget(), species: 'edania' })
  assert.ok(edanian.build.crystals.includes(-17))
  assert.ok(!search(b, { ...params, objective: 'power' }).build.crystals.includes(-17))
})
test('hunt specialization counts universal and Hunting stats and never changes firearm', () => {
  const b = templateBuild('hunting')
  const result = search(b, { objective: 'huntingExp' })
  assert.ok(result.gain > 0)
  assert.ok(result.summary.stats.huntingExp > 0)
  assert.ok(result.summary.stats.lifeExp > calculate(b).stats.lifeExp)
  assert.deepEqual(result.build.gear.main, b.gear.main)
  const guarded = search(b, { objective: 'huntingExp', keepHuntingBracket: true })
  const threshold = huntingOverview(b, calculate(b))
  assert.ok(huntingOverview(result.build, result.summary).items < threshold.items)
  assert.ok(huntingOverview(guarded.build, guarded.summary).items >= threshold.items)
  assert.ok(guarded.gain > 0 && guarded.gain < result.gain)
  assert.deepEqual(search(b, { categories: [] }).build, b)
})
test('preset purchase counts reuse matching stones across sockets and keep missing HAN quotes explicit', () => {
  const before = starter()
  before.crystals[0] = 15227
  before.stones[1] = 758003
  before.gear.main.reforges = [1, 0]
  const after = structuredClone(before)
  after.crystals.fill(15227, 0, 3)
  after.stones = [758003, 0, 0, 0]
  after.gear.main.reforges = [0, 12]
  const estimate = presetPurchases(before, after, { prices: { 15227: 50 }, variants: {} })
  assert.equal(estimate.value, 100)
  assert.equal(estimate.missing, 1)
  assert.equal(estimate.count, 3)
  assert.equal(estimate.groups.find((x) => x.row.id === 15227).count, 2)
  assert.equal(
    estimate.groups.some((x) => x.row.id === 758003),
    false,
  )
})

test('the recommendation budget leaves a large personal food and elixir selection intact',async()=>{
  const {buffs,selectBuff,buffCategory}=await gear('consumables')
  const b=starter()
  const stack=buffs.filter(x=>['Meal','Elixir'].includes(buffCategory(x))&&x.group.includes(' · ')).map(x=>x.id).reduce(selectBuff,[])
  assert.ok(stack.length>300)
  b.session.ids=stack
  assert.ok(readLibrary({active:b.id,builds:[b]}))
  const {build}=search(b,{categories:['Consumables'],buffLimit:2})
  assert.ok(stack.every(id=>build.session.ids.includes(id)))
  assert.ok(build.session.ids.every(id=>buffCategory(buffById.get(id))!=='Draught'))
  const preserved=readDocument(publicDocumentFor(build,'consumables'))
  assert.deepEqual(preserved.build.session.ids,build.session.ids)
})
