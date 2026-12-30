import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import 'tsx/esm'
const gear = (file) => import('../src/features/gear/' + file + '.ts')
const { templateBuild, templates, calculate, withClass, withPiece } = await gear('build')
const { pieceIcon, pieceByKey, levelChoices, equipment, reforgeIcon, cups } = await gear('equipment')
const { caphrasId } = await gear('enhancing')
const { readLibrary } = await gear('validation')
const { statChanges, compareEquipment, equipmentRows, compareCosts, changeValue, shareKey } =
  await gear('comparisonRows')
const { compareSources } = await gear('comparisonSources')
const { railStats } = await gear('railModel')
const { comparisonDraft, comparisonSource, changeComparison, newComparison } =
  await gear('comparisonSession')
const { arenaIconId } = await gear('solare')
const { classNames } = await import('../src/lib/classes.ts')
const { gearItemUrl } = await gear('itemArtwork')
const { emptyPrices } = await gear('pricing')
const { crystalIconId, crystalSetCount } = await gear('crystals')
const { buffIconUrl } = await gear('loadoutArtwork')
const { defaultDuel, duel, duelHit, initialTarget } = await gear('combat')
const {
  milestones,
  planUpgrade,
  stepQuote,
  routePriceRequests,
  bracketPreview,
  bracketTable,
  attackFor,
  unrecordedRewards,
} = await gear('comparisonUpgrade')
const { upgradeMaterials } = await gear('materialCosts')
const { possibleEnhancements, upgradeRoute, optimize, preservesApDp } = await gear('optimizer')
const { eligibleSlots, loadoutDiff, searchLoadout, standardSearch } = await gear('optimizeLoadout')
const { materials } = await import('../src/features/enhance/prices.ts')
const fresh = () => templateBuild('empty', 'original')
const legal = (b) => !!readLibrary({ active: b.id, builds: [b] })
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' compared with ' + y)

test('comparison aligns slot and stat rows for every template and retains original objects', () => {
  const a = fresh()
  const labels = equipmentRows(a).map((x) => x.key)
  assert.equal(labels.length, new Set(labels).size)
  for (const name of Object.keys(templates)) {
    const b = templateBuild(name)
    const snapshot = structuredClone(b)
    const changes = compareEquipment(a, b)
    assert.deepEqual(
      changes.filter(r=>r.group!=='Consumables').map((r) => r.key),
      labels,
    )
    assert.equal(new Set(changes.map(r=>r.key)).size,changes.length)
    assert.equal(changes.filter(r=>r.group==='Consumables').length,b.session.ids.length)
    assert.ok(changes.every((r) => r.left.key === r.right.key))
    const stats = statChanges(a, b)
    assert.equal(stats.find((r) => r.name === 'Gear score').right, calculate(b).score)
    assert.equal(stats.find((r) => r.name === 'AP').left, calculate(a).ap)
    assert.ok(stats.every((r) => Number.isFinite(r.left) && Number.isFinite(r.right)))
    assert.equal(
      changes.some((r) => r.changed),
      name !== 'empty',
    )
    assert.deepEqual(b, snapshot)
  }
})
test('paired stat sources reconcile builder totals, asymmetric groups, class artwork and disabled food', () => {
  const left = fresh()
  for (const template of Object.keys(templates)) {
    const right = templateBuild(template)
    const { rows } = compareSources(left, right)
    const index = new Map(rows.map((r) => [r.group + '/' + r.name, r]))
    assert.equal(index.size, rows.length)
    for (const group of railStats(right, calculate(right))) {
      for (const row of group.rows) assert.equal(index.get(group.name + '/' + row.name).right, row.value)
    }
    for (const row of rows) {
      for (const side of ['left', 'right'])
        near(
          row.parts.reduce((n, p) => n + p[side], 0),
          row[side],
        )
      for (const { item } of row.parts) {
        const path = item.id ? gearItemUrl(item.id) : item.art
        if (path) assert.ok(existsSync(new URL('../public' + path, import.meta.url)), item.name + ' · ' + path)
      }
    }
  }
  const right = withClass(templateBuild('sovereign'), 'Ranger')
  const monster = (b) => compareSources(left, b).rows.find((r) => r.name === 'Monster AP')
  const sources = monster(right)
  assert.equal(sources.left, 53)
  assert.equal(sources.parts.filter((p) => p.item.name === 'Class').length, 2)
  assert.ok(sources.parts.find((p) => p.item.id === 9692)?.right > 0)
  assert.ok(!monster({ ...right, buffsOn: false }).parts.some((p) => p.item.id === 9692))
  const life = compareSources(left, { ...templateBuild('life'), kind: 'life' })
  assert.equal(life.mixed, true)
  assert.ok(life.rows.some((r) => r.name === 'Monster AP'))
})
test('comparison artwork follows class, bound crystals, buffs, HAN stones, cup variants and inactive effects', () => {
  const b = templateBuild('sovereign')
  b.extras = { book: { key: equipment.find((g) => g.type === 'book').key, level: 0 } }
  b.gear.main.reforges = [0, 12, 16]
  b.gear.belt.cup = cups.find((o) => o.type === 'belt').id
  b.crystals[12] = -17
  b.unlocks = { quest: 0, heart: 0, outfit: false }
  b.session.ids = [-1, 9692]
  b.buffsOn = false
  const lines = equipmentRows(b)
  const get = (key) => lines.find((o) => o.key === key)
  assert.equal(get('main').id, pieceIcon(b.gear.main, b.cls))
  assert.equal(get('belt').id, pieceIcon(b.gear.belt, b.cls))
  assert.equal(get('book').id, pieceIcon(b.extras.book, b.cls))
  assert.equal(get('belt-cup').id, b.gear.belt.cup)
  assert.equal(get('main-r0').id, reforgeIcon(0))
  assert.equal(get('main-r1').id, reforgeIcon(12))
  assert.equal(get('main-r2').id, reforgeIcon(16))
  assert.equal(get('crystal12').id, crystalIconId(-17))
  assert.equal(get('crystal12').inactive, true)
  assert.ok(lines.find((o) => o.art === buffIconUrl(-1))?.inactive)
  assert.ok(lines.find((o) => o.id === 9692)?.inactive)
  const other = withClass(b, 'Ranger')
  const main = compareEquipment(b, other).find((o) => o.key === 'main')
  assert.equal(main.changed, true)
  assert.notEqual(main.left.id, main.right.id)
})
test('costs distinguish explicit zero prices from missing quotes, count extras once, and separate Caphras', () => {
  const a = fresh()
  const b = withPiece(a, 'chest', { key: 'dim', level: 5, price: 0, caphras: 10 })
  b.extras = { book: { key: equipment.find((g) => g.type === 'book').key, level: 0, price: 5 } }
  b.gear.main = { key: 'sov-main', level: 2, reforges: [11] }
  b.session = { ...b.session, ids: [9692], prices: { 9692: 5500 } }
  const result = compareCosts(a, b, { ...emptyPrices, manual: { caphras: 25 } })
  const row = (key) => result.rows.find((r) => r.key === key)
  assert.equal(row('book').delta, 5)
  assert.equal(row('chest').delta, 0)
  assert.equal(row('main').delta, undefined)
  assert.equal(row('main-r0').delta, undefined)
  assert.equal(row('main-r0').right.art, reforgeIcon(11))
  assert.equal(row('chest-caphras').right.art, caphrasId)
  assert.equal(row('chest-caphras').group, 'Caphras')
  assert.equal(result.right.caphras, 8260)
  assert.equal(result.right.total.value, 5 + 8260 * 25)
  assert.equal(result.right.total.missing, 2)
  assert.equal(changeValue(result.left.total, result.right.total), undefined)
  assert.ok(result.right.buffs.hourly > 0)
  delete b.gear.main
  const done = compareCosts(b, a, { ...emptyPrices, manual: { caphras: 0 } })
  assert.equal(changeValue(done.left.total, done.right.total), -5)
})
test('hourly consumables pair by group, respect duration and zero overrides, and exclude disabled sessions', () => {
  const a = fresh(),
    b = fresh()
  a.session.ids = [9692, 795]
  b.session.ids = [9691, 795, -1]
  b.session.durations = { 795: 30 }
  b.session.prices = { 9691: 0 }
  const prices = { ...emptyPrices, prices: { 795: 100, 9692: 500, 9691: 600 } }
  const result = compareCosts(a, b, prices)
  const row = (group) => result.hourly.find((o) => o.group === group)
  assert.equal(row('Meal').delta, -250)
  assert.equal(row('Meal').right.source, 'Build override')
  assert.equal(row('Meal').left.source, 'Market')
  assert.equal(row('Draught').delta, -100)
  assert.equal(row('Draught').changed, true)
  assert.equal(row('Villa').delta, undefined)
  assert.equal(result.left.buffs.hourly, 550)
  assert.equal(result.right.buffs.hourly, 200)
  assert.equal(result.right.buffs.missing, 1)
  assert.equal(result.right.total.count, 0)
  const off = compareCosts(a, { ...b, buffsOn: false }, prices)
  assert.equal(off.right.buffs.hourly, 0)
  assert.equal(off.right.buffs.missing, 0)
  assert.equal(off.hourly.length, 2)
  assert.deepEqual(b.session.ids, [9691, 795, -1])
})
test('the comparison highlights item adjustments, debuffs and locked or duplicated add-ons', () => {
  const b = withPiece(fresh(), 'main', { key: 'sov-main', level: 0 })
  const right = structuredClone(b)
  right.gear.main.custom = { hp: 40 }
  right.level = 52
  right.addonsOn = true
  for (const [i, skill] of ['Test', ' test ', 'Locked'].entries()) {
    right.addons[i] = { skill, tier: 2, effects: ['shred', 'accuracy'], note: '' }
  }
  assert.ok(legal(right))
  const rows = compareEquipment(b, right)
  assert.equal(rows.find((r) => r.key === 'main').changed, true)
  assert.match(rows.find((r) => r.key === 'main').right.detail, /40/)
  const skills = rows.filter((r) => r.group === 'Skill add-ons' && r.changed)
  assert.deepEqual(
    skills.map((r) => r.right.inactive),
    [false, true, true],
  )
  const debuff = statChanges(b, right).find((row) => row.name === 'Enemy DP')
  assert.equal(debuff.right, -20)
  assert.ok(debuff.lower)
  right.session.ids = [9691, 3025]
  // The Swamp Ornament lists fall protection in Codex but contributes no
  // Fall Damage row in either the guest preset or the equipped Stats tab.
  assert.equal(statChanges(b,right).find(row=>row.name==='Fall Damage').right,0)
  right.gear.main.custom.fall = -20
  for (const name of ['Cooking Time', 'Alchemy Time', 'Fall Damage']) {
    const reduction = statChanges(b, right).find((row) => row.name === name)
    assert.ok(reduction.right < reduction.left && reduction.lower, name)
  }
})
test('a pasted share yields only a valid local lookup key', () => {
  assert.equal(shareKey('  one_2-3  '), 'one_2-3')
  assert.equal(shareKey('https://local.invalid/character/default?share=abc-123&x=3'), 'abc-123')
  for (const raw of [
    '',
    '../invalid',
    'https://local.invalid',
    'javascript:alert(1)',
    'https://example.invalid/?share=%2F',
    'a'.repeat(121),
  ])
    assert.equal(shareKey(raw), undefined)
})
test('comparison edits preserve the source identity and isolate validated nested state', () => {
  const b = templateBuild('sovereign')
  const source = structuredClone(b)
  const draft = comparisonDraft(b, { ...withClass(b, 'Ranger'), id: 'other', level: 65 })
  assert.equal(draft.id, b.id)
  assert.equal(draft.cls, 'Ranger')
  assert.equal(draft.level, 65)
  draft.gear.main.level = 5
  draft.session.ids.length = 0
  draft.crystals.fill(0)
  assert.deepEqual(b, source)
  for (const patch of [
    { level: 0 },
    { gear: { main: { key: 'labreska', level: 0 } } },
    { cls: 'Invalid class' },
    { stones: [1, 2, 3] },
  ])
    assert.equal(comparisonDraft(b, patch), undefined)
})
test('linked columns select independently and unlinked changes use a snapshot of the whole library', () => {
  let b = fresh()
  const saved = templateBuild('season', 'another')
  let session = newComparison()
  const library=()=>({active:b.id,builds:[b,saved]})
  const read = () => comparisonSource(session, b,library())
  const dispatch = (action) => {
    session = changeComparison(session, action)
  }
  const pick = (id) => dispatch({ type: 'select', id,library:library() })
  const edit = (patch) => dispatch({ type: 'edit', id: read().id, build: comparisonDraft(read().second, patch) })
  const revert = () => dispatch({ type: 'reset', id: read().id })
  assert.equal(read().linked, true)
  assert.equal(read().id, saved.id)
  pick(b.id)
  assert.equal(read().second,b)
  dispatch(read().toggle)
  assert.equal(read().linked,false)
  b = { ...b, level: 65 }
  assert.equal(read().second.level, 60)
  edit({ level: 64 })
  pick(saved.id)
  edit({ level: 66 })
  assert.equal(read().second.level,66)
  assert.equal(read().library.builds[0].level,64)
  assert.equal(saved.level, 61)
  pick('@sovereign')
  edit({ level: 69 })
  assert.equal(read().second.level, 69)
  revert()
  assert.equal(read().second.level, templateBuild('sovereign').level)
  pick(saved.id)
  assert.equal(read().second.level, 66)
  pick(b.id)
  assert.equal(read().second.level, 64)
  dispatch(read().toggle)
  assert.equal(read().linked, true)
  assert.equal(read().id,saved.id)
  pick(b.id)
  assert.equal(read().second.level,65)
  pick(saved.id)
  assert.equal(read().second.level,61)
  const legacy = templateBuild('sovereign')
  legacy.gear.main.price = 888
  legacy.extras = { book: { key: equipment.find((g) => g.type === 'book').key, level: 0, price: 250 } }
  legacy.session.prices = { 9692: 77 }
  legacy.session.inventory = { 9692: 5 }
  dispatch({ type: 'share', build: legacy,library:library() })
  assert.equal(read().second.gear.main.price, undefined)
  assert.equal(read().second.extras.book.price, undefined)
  assert.deepEqual(read().second.session.prices, {})
  assert.deepEqual(read().second.session.inventory, {})
  assert.equal(legacy.gear.main.price, 888)
  dispatch(read().toggle)
  pick('no-longer-saved')
  assert.equal(read().second, saved)
  const single={active:b.id,builds:[b]}
  assert.equal(comparisonSource(session,b,single).second,b)
})
test('equipment comparisons distinguish Solare crystals and preserve intentional gaps between reforges', () => {
  const item = equipment.find((g) => g.type === 'helmet' && g.sockets && g.name.startsWith('[AoS]'))
  const b = fresh()
  b.gear.helmet = { key: item.key, level: 0, solare: [0, 1] }
  b.gear.main = { key: 'sov-main', level: 3, reforges: [2, 12], reforgeSlots: [1, 4] }
  assert.ok(legal(b))
  const rows = equipmentRows(b)
  const get = (key) => rows.find((r) => r.key === key)
  assert.equal(get('helmet-arena0').name, 'Empty')
  assert.equal(get('helmet-arena1').id, arenaIconId(1))
  assert.equal(get('main-r0').name, 'Empty')
  assert.equal(get('main-r1').id, reforgeIcon(2))
  assert.equal(get('main-r4').id, reforgeIcon(12))
  const priced = compareCosts(fresh(), b, emptyPrices).rows.filter((r) => r.group === 'Reforge stones')
  assert.deepEqual(
    priced.map((r) => r.key),
    ['main-r1', 'main-r4'],
  )
  assert.deepEqual(
    priced.map((r) => r.right.art),
    [reforgeIcon(2), reforgeIcon(12)],
  )
  const opts = { ...standardSearch, categories: ['Reforge stones'], fillOnly: true }
  const run = searchLoadout(b, initialTarget(), opts)
  let step
  do step = run.next()
  while (!step.done)
  const result = step.value
  assert.ok(result.gain > 0)
  assert.ok(legal(result.build))
  const changed = compareEquipment(b, result.build).filter((r) => r.changed)
  assert.ok(changed.every((r) => r.group === 'Reforge stones' && r.left.name === 'Empty'))
  const one = optimize(b, initialTarget(), 'output', false, false, 'Reforge')
  assert.ok(one.suggestions.length > 0)
  assert.ok(one.suggestions.every((s) => legal(s.build)))
})
test('Warrior PvP estimate reproduces the observed unmodified hit, health, accuracy and DR examples', () => {
  const b = fresh()
  const original = duel(b, b)
  assert.equal(original.hit, 95.5)
  assert.equal(original.damage.toFixed(2), '76.25')
  assert.equal(original.health, 1372)
  assert.equal(original.accuracy, 421)
  assert.equal(original.evasion, 307)
  assert.equal(original.dr, 37)
  assert.equal(original.pvpAP, 53)
  for (const [accuracy, evasion, hit] of [
    [400, 307, 90.25],
    [400, 400, 67],
    [500, 400, 92],
    [800, 400, 100],
    [0, 400, 10],
  ])
    assert.equal(duelHit(accuracy, evasion), hit)
  const sword = withPiece(b, 'main', { key: 'sov-main', level: 0 })
  const settings = { ...defaultDuel, accuracy: 800, evasion: 400, modifier: 'none' }
  for (const [dr, expected] of [
    [37, '603.47'],
    [50, '544.35'],
    [150, '89.59'],
    [175, '38.59'],
  ]) {
    const result = duel(sword, b, { ...settings, dr })
    assert.equal(result.pvpAP, 212.5)
    assert.equal(result.pvpAAP, 71)
    assert.equal(result.damage.toFixed(2), expected)
  }
  const base = duel(sword, b, settings)
  for (const [modifier, multiplier] of [
    ['back', 1.2],
    ['down', 1.2],
    ['air', 1.7],
  ])
    near(duel(sword, b, { ...settings, modifier }).damage, base.damage * multiplier)
  near(duel(sword, b, { ...settings, protected: true }).damage, base.damage * 0.8)
  near(duel(sword, b, { ...settings, crit: 100, critDamage: 25 }).damage, base.damage * 2.25)
  assert.equal(duel(sword, b, { ...settings, skill: 'Absolute' }).blend, 0)
  assert.equal(duel(sword, b, { ...settings, health: 0 }).portion, undefined)
  assert.equal(duel(sword, b, { ...settings, reduction: 100 }).damage, 0)
  assert.equal(duel(sword, b, { ...settings, pvpPercent: 0 }).damage, 0)
})
test('typed combat stats are applied once, with the defender’s matching reduction and evasion', () => {
  const a = withClass(fresh(), 'Wizard')
  const b = withClass(fresh(), 'Sage')
  a.extra = { magicAp: 17, magicAccuracy: 12 }
  b.extra = { magicDr: 10, magicEva: 20 }
  const result = duel(a, b)
  assert.equal(result.pvpAP, calculate(a).pvp)
  assert.equal(result.accuracy, calculate(a).stats.accuracy)
  assert.equal(result.evasion, calculate(b).stats.eva + 20)
  assert.equal(result.dr, calculate(b).dr - 4 + 10)
})
test('blank upgrade paths are opt-in projections for the chosen weapons and give legal, cumulative equipment changes', () => {
  const original = fresh(),
    snapshot = structuredClone(original)
  for (const mode of ['Awakening', 'Succession', 'Both']) {
    const opts = { ...milestones[0], mode, fill: true, replace: false }
    const result = planUpgrade(original, opts)
    assert.equal(result.reached, true)
    assert.equal(result.steps[0].slot, 'sub')
    assert.equal(result.steps[0].delta.ap, 48)
    assert.equal(result.steps[0].summary.dp, 27)
    assert.equal(result.steps[1].delta[mode === 'Awakening' ? 'aap' : 'ap'], 136.5)
    assert.equal(!!result.build.gear.awake, mode !== 'Succession')
    assert.equal(!!result.build.gear.main, mode !== 'Awakening')
    assert.equal(result.build.spec, original.spec)
    assert.ok(attackFor(result.summary, mode) >= opts.ap && result.summary.dp >= opts.dp)
    for (const [i, row] of result.steps.entries()) {
      assert.equal(row.before, i ? result.steps[i - 1].build : original)
      assert.ok(legal(row.build), row.slot)
      assert.equal(row.build.gear[row.slot], row.to)
      if (row.kind === 'starter') assert.equal(row.from, undefined)
    }
    const empty = planUpgrade(original, { ...opts, fill: false })
    assert.equal(empty.steps.length, 0)
    assert.equal(empty.reached, false)
  }
  assert.deepEqual(original, snapshot)
  const shai = planUpgrade(withClass(original, 'Shai'), { ...milestones[0], mode: 'Both', fill: true, replace: false })
  assert.equal(shai.build.gear.awake.key, 'psol')
  assert.ok(legal(shai.build))
  assert.notEqual(shai.steps.find((r) => r.slot === 'awake').kind, 'starter')
})
test('catalog ordering goes from base through +15 to PRI and computes the weakest weapon for dual goals', () => {
  const key = 'bs-main'
  const legalLevels = levelChoices(pieceByKey.get(key), 'Warrior')
  assert.deepEqual(legalLevels.slice(0, 3), [0, -15, -14])
  for (const [i, level] of legalLevels.slice(0, -1).entries()) {
    const b = withPiece(fresh(), 'main', { key, level })
    b.spec = 'Succession'
    const next = possibleEnhancements(b)[0]
    assert.equal(next.to.level, legalLevels[i + 1])
    assert.ok(legal(next.build))
  }
  const b = withPiece(fresh(), 'main', { key, level: 0 })
  b.spec = 'Succession'
  const route = upgradeRoute(b, 500, 0)
  assert.deepEqual(
    route.steps.map((row) => row.to.level),
    legalLevels.slice(1),
  )
  assert.equal(route.effort, legalLevels.length - 1)
  const expensive = planUpgrade(b, { ...milestones.at(-1), mode: 'Both', fill: true, replace: false })
  assert.equal(expensive.reached, false)
  assert.equal(expensive.gap.ap, 420 - Math.min(expensive.summary.ap, expensive.summary.aap))
})
test('family reward guidance accounts for partial chapters, legacy series and event-only pages', () => {
  const b = fresh()
  assert.deepEqual(unrecordedRewards(b), { ap: 9, dp: 9 })
  b.journal = ['bartali', 'k.1', 'mother.1']
  assert.deepEqual(unrecordedRewards(b), { ap: 2, dp: 2 })
  const plan = planUpgrade(b, { ...milestones.at(-1), mode: 'Both', fill: true, replace: true })
  assert.deepEqual(plan.build.journal, ['bartali', 'k.1', 'mother.1'])
  b.journal = ['bartali', 'kzarka', 'main']
  assert.deepEqual(unrecordedRewards(b), { ap: 0, dp: 0 })
})
test('starter upgrades spread equal-effort choices and show earlier, more likely steps first', () => {
  const plan = planUpgrade(fresh(), { ...milestones[0], mode: 'Awakening', fill: true, replace: false })
  const upgraded = plan.steps.filter((row) => row.kind === 'enhancement')
  assert.deepEqual(
    upgraded.slice(0, 2).map((row) => [row.slot, row.to.level]),
    [
      ['sub', 1],
      ['awake', 1],
    ],
  )
  const levels = ['helmet', 'chest', 'gloves', 'shoes'].map((slot) => plan.build.gear[slot].level)
  assert.ok(Math.max(...levels) - Math.min(...levels) <= 1)
  for (const [index, row] of upgraded.entries()) {
    assert.ok(row.stage, row.to.key)
    if (index) assert.ok(row.stage.step.base <= upgraded[index - 1].stage.step.base)
    assert.equal(row.stage.step.target, row.to.level)
  }
})
function checkArtwork(icons, id, label) {
  if (icons.has(id)) return
  const url = gearItemUrl(id)
  assert.match(url, /^\/gear\/items\/\d+\.webp$/, label)
  assert.ok(existsSync(new URL('../public' + url, import.meta.url)), label + ' ' + url)
  icons.add(id)
}
test('every class can preview the dual weapon starter goal with valid pieces and bundled art', () => {
  const icons = new Set()
  for (const cls of classNames) {
    const b = withClass(fresh(), cls)
    const plan = planUpgrade(b, { ...milestones[0], mode: 'Both', fill: true, replace: false })
    assert.ok(plan.reached, cls)
    for (const row of plan.steps) {
      assert.ok(legal(row.build), cls + ' ' + row.slot)
      checkArtwork(icons, pieceIcon(row.to, cls), cls + ' ' + row.slot)
    }
  }
})
test('every suggested equipment replacement on an empty build is legal and resolves to the class artwork', () => {
  const icons = new Set()
  for (const cls of classNames) {
    const b = withClass(fresh(), cls)
    const { suggestions } = optimize(b, initialTarget(), 'power', false, false, 'Equipment')
    assert.ok(suggestions.length, cls)
    for (const { build, title } of suggestions) {
      assert.ok(legal(build), cls + ' ' + title)
      const piece = Object.values(build.gear)[0]
      const line = equipmentRows(build).find((r) => r.group === 'Equipment' && r.name !== 'Empty')
      assert.equal(line.id, pieceIcon(piece, cls))
      checkArtwork(icons, line.id, cls + ' ' + title)
    }
  }
})
test('catalog grades match the exact simulator targets from base through +15 and PRI', () => {
  for (const [slot, key] of [
    ['awake', 'tv-awake'],
    ['chest', 'tv-chest'],
  ]) {
    const levels = levelChoices(pieceByKey.get(key), 'Warrior')
    for (const [i, level] of levels.slice(0, -1).entries()) {
      const b = withPiece(fresh(), slot, { key, level })
      const [row] = upgradeMaterials(b)
      const next = levels[i + 1],
        target = next < 0 ? next + 1 : next
      assert.equal(row.nextLevel, next)
      assert.equal(row.step.target, target, key + ' ' + level)
      assert.ok(row.url.endsWith('&target=' + target))
      if (target <= 0) assert.equal(row.step.material, 'black')
      if (target === 1) assert.equal(row.step.material, 'concentrated')
    }
  }
  // The shared boss profile starts at PRI. A base piece cannot use its cost.
  assert.equal(upgradeMaterials(withPiece(fresh(), 'chest', { key: 'dim', level: 0 })).length, 0)
  assert.equal(upgradeMaterials(withPiece(fresh(), 'chest', { key: 'dim', level: -1 }))[0].step.target, 1)
})
test('optional equipment changes leave adjusted and custom items untouched, and price only matching attempts', () => {
  const original = templateBuild('season')
  original.gear.helmet = { key: 'custom', level: 0, name: 'Trusted', custom: { dp: 82 }, price: 25 }
  original.gear.gloves.custom = { hp: 77 }
  const path = planUpgrade(original, { ...milestones[0], mode: 'Both', fill: true, replace: true })
  assert.ok(path.steps.some((row) => row.kind === 'replacement'))
  assert.deepEqual(path.build.gear.helmet, original.gear.helmet)
  assert.equal(path.build.gear.gloves.key, original.gear.gloves.key)
  assert.deepEqual(path.build.gear.gloves.custom, { hp: 77 })
  assert.ok(legal(path.build))
  const row = path.steps.find((row) => row.stage?.step.material === 'primordial')
  assert.ok(row)
  const requests = routePriceRequests(original, path.steps, [])
  assert.ok(requests.basic.split(',').includes(String(materials.primordial.item)))
  const price = stepQuote(row, 'Both', { ...emptyPrices, manual: { primordial: 472017 } }, 'attempt', false)
  assert.equal(price.cost, 472017 * row.stage.step.count)
  assert.equal(price.url, row.stage.url)
  assert.equal(stepQuote(row, 'Both', emptyPrices, 'purchase', false).cost, undefined)
})
test('AP, DP and flat DR bracket previews report full inclusive bands, milestones and bonus changes', () => {
  const ap = bracketPreview('AP', 260, 270)
  assert.deepEqual([ap.gap, ap.points, ap.bonus, ap.gain], [1, 10, 54, 64])
  assert.equal(bracketPreview('AP', 309, 310).monster, 8)
  assert.equal(bracketPreview('AP', 400, 401).monster, 16)
  assert.equal(bracketPreview('AP', 450, 451).monster, undefined)
  assert.equal(bracketPreview('DP', 400, 401).bonus, 1)
  assert.equal(bracketPreview('DR', 399, 400).bonus, 3)
  assert.equal(bracketPreview('DR', 531, 536).gap, 5)
  assert.equal(bracketPreview('DR', 300, 320).bonus, 18)
  assert.equal(bracketPreview('DR', 696, 700).gap, undefined)
  assert.equal(bracketTable('DR').at(-1).to, 700)
  assert.equal(bracketTable('DR').at(-1).bonus, 134)
  assert.equal(bracketTable('DP').at(-1).to, 999)
  for (const mode of ['AP', 'DP', 'DR']) {
    const rows = bracketTable(mode)
    assert.equal(rows[0].from, 0)
    assert.ok(rows.every((r, i) => !i || r.from === rows[i - 1].to + 1))
    assert.ok(rows.every((r, i) => !i || r.diff === r.bonus - rows[i - 1].bonus))
  }
  assert.equal(bracketTable('AP').at(-1).bonus, 347)
  assert.equal(bracketTable('AP').at(-1).to, 500)
})
function optimizePreset(b, changes) {
  const job = searchLoadout(b, initialTarget(), { ...standardSearch, ...changes })
  let next
  do next = job.next()
  while (!next.done)
  return next.value
}
test('the AP and DP guard protects total AP when Dawn trades hidden AP for DR without changing the sheet', () => {
  const b = templateBuild('sovereign')
  b.crystals.fill(0)
  const start = calculate(b)
  const candidate = optimize(b, initialTarget(), 'dr', false, false, 'Crystal').suggestions.find((row) =>
    row.build.crystals.includes(15270),
  )
  assert.ok(candidate)
  const { summary } = candidate
  assert.equal(summary.sheet, start.sheet)
  assert.equal(summary.dp, start.dp)
  assert.equal(summary.common, start.common - 60)
  assert.equal(summary.dr, start.dr + 27)
  assert.equal(summary.stats.hiddenDr, start.stats.hiddenDr + 27)
  assert.equal(summary.stats.hp, start.stats.hp + 150)
  assert.equal(preservesApDp(start, summary), false)
  const total = statChanges(b, candidate.build).find((row) => row.name === 'Total AP')
  assert.equal(total.right - total.left, -60)
  for (const field of ['sheet', 'common', 'dp']) {
    assert.equal(preservesApDp(start, { ...start, [field]: start[field] - 1 }), false)
  }
  const opts = { categories: ['Crystals'], objective: 'dr' }
  const free = optimizePreset(b, opts)
  const guarded = optimizePreset(b, { ...opts, keepDefense: true })
  assert.equal(free.summary.sheet, start.sheet)
  assert.ok(free.summary.common < start.common)
  assert.ok(free.gain > guarded.gain && guarded.gain > 0)
  assert.ok(preservesApDp(start, guarded.summary))
  assert.ok(legal(guarded.build))
})
test('paired crystal improvements beat weaker thresholds and mixed Ultimate and HAN families retain their bonus', () => {
  const pinned = [15252, 15666, 15677, 15677, 15690, 15690, 15298, 15298, 15736]
  for (const [other, expected, gain, count] of [
    [[15606], [15280, 15280], 16, 2],
    [[15280, 15280], [15252, 15252], 11, 4],
  ]) {
    const b = fresh()
    b.unlocks.quest = other.length - 1
    const fixed = [...pinned, ...other]
    b.crystals.splice(0, fixed.length, ...fixed)
    const result = optimizePreset(b, { categories: ['Crystals'], fillOnly: true, objective: 'power' })
    assert.ok(legal(result.build))
    assert.equal(result.gain, gain)
    assert.deepEqual(result.build.crystals.filter(Boolean), [...fixed, ...expected])
    assert.equal(crystalSetCount(result.build.crystals, 'HAN Macalod'), count)
  }
})
test('search leaves dormant life slots and conflicting filled church groups in place', () => {
  const b = fresh()
  b.artifacts = ['sethra', 'marsh']
  b.stones = [764005, 764013, 764002, 0]
  b.lifeGear = { separate: true, orb: 0, claw: false, knots: [], pairs: {}, tools: {} }
  assert.deepEqual(eligibleSlots(b, false).stones, [3])
  const proposed = optimizePreset(b, { categories: ['Lightstones'], objective: 'power' })
  assert.deepEqual(proposed.build.stones.slice(0, 3), b.stones.slice(0, 3))
  assert.ok(proposed.build.stones[3])
  for (const item of optimize(b, initialTarget(), 'power', false, false, 'Lightstone').suggestions)
    assert.deepEqual(item.build.stones.slice(0, 3), b.stones.slice(0, 3))
  assert.equal(optimize(b, initialTarget(), 'power', false, false, 'Lightstone set').tested, 0)
  b.session.ids = [-5]
  const filled = optimizePreset(b, { categories: ['Consumables'], objective: 'power', fillOnly: true })
  assert.ok(filled.build.session.ids.includes(-5))
  assert.deepEqual(loadoutDiff(b, filled.build), filled.changes)
  assert.ok(filled.changes.every((r) => r.to === 'Empty' || r.proposed.id || r.proposed.art))
})
test('blank optimizer produces legal changes without silently selecting an artifact', () => {
  const b = fresh()
  const result = optimizePreset(b, {})
  assert.ok(result.tested > 0 && result.gain > 0 && result.changes.length > 0)
  assert.ok(legal(result.build))
  assert.deepEqual(result.build.artifacts, ['', ''])
  assert.deepEqual(b.session.ids, [])
  assert.ok(result.changes.some((r) => r.category === 'Crystals'))
  assert.ok(result.changes.some((r) => r.category === 'Consumables'))
})

test('weapon differences preserve half points while totals use the same display as the builder',()=>{
  const blackstar=fresh(),sovereign=fresh()
  blackstar.gear.main={key:'bs-main',level:5}
  sovereign.gear.main={key:'sov-main',level:3}
  const pairs=compareSources(blackstar,sovereign).rows
  const get=label=>{const {left,right,delta}=pairs.find(r=>r.name===label);return [left,right,delta]}
  assert.deepEqual(get('Total Attack AP'),[192,202,-10.5])
  assert.deepEqual(get('Monster AP'),[258,271,-13.5])
})
test('comparison and image values reconcile exchanges, cups and sparse sockets without charging twice',async()=>{
  const {railSilver,railRequests}=await gear('railSilver')
  const {valuationRequests}=await gear('valuation')
  const {screenshotSilver}=await gear('screenshot')
  const b=fresh(),c=fresh()
  b.gear.main={key:'sov-main',level:0,reforges:[0,1],reforgeSlots:[1,4]}
  b.gear.ring1={key:'kh-ring',level:4,price:0,cup:820975}
  b.gear.helmet={key:'edana-helmet',level:0}
  const book={prices:{820953:100,820954:200,820975:500},variants:{'715001:20':19400,'719897:4':75000}}
  assert.deepEqual(valuationRequests([b,c]),railRequests(b))
  const {left}=compareCosts(b,c,book,true)
  assert.equal(left.total.value,2*19400+75000+800)
  assert.equal(left.total.missing,0)
  assert.equal(left.total.value,railSilver(b,book).total)
  assert.equal(screenshotSilver(b,book),left.total.value.toLocaleString('en-US'))
  assert.equal(left.rows.find(r=>r.key==='main-r4').price,200)
  assert.equal(left.rows.find(r=>r.key==='ring1').price,0)
  b.gear.helmet.level=1
  const partial=compareCosts(b,c,book,true)
  assert.ok(partial.left.total.missing>0)
  assert.equal(partial.rows.find(r=>r.key==='helmet').delta,undefined)
  assert.match(screenshotSilver(b,book),/Known subtotal/)
})

test('PvP guest defaults, per-hit floor, weapon mix and modifier samples reproduce the public calculator',async()=>{
  const {guestDuel}=await gear('combat')
  const base=fresh()
  const a=withPiece(base,'main',{key:'sov-main',level:3})
  const amount=(patch={})=>duel(a,base,{...guestDuel,...patch}).damage.toFixed(2)
  assert.equal(duel(base,base,guestDuel).damage.toFixed(2),'164.26')
  assert.equal(amount(),'864.71')
  assert.equal(amount({skill:'Succession'}),'1640.25')
  assert.equal(amount({skill:'Absolute'}),'2129.51')
  assert.equal(amount({modifier:'back',extraDamage:10}),'936.77')
  assert.equal(amount({modifier:'air'}),'1225.00')
  assert.equal(amount({modifier:'none'}),'720.59')
  assert.equal(amount({skillPercent:99999,hits:99,pvpPercent:100}),'905876.86')
  for(const [accuracy,expected] of [
    [800,['1298.82','864.71','125.54','78.61','66.88','64.94','64.94']],
    [400,['1157.38','770.54','111.87','74.10','66.24','64.94','64.94']],
    [0,['246.78','164.29','71.00','66.31','65.13','64.94','64.94']]]){
    assert.deepEqual([0,37,100,104,105,106,199].map(dr=>amount({accuracy,dr})),expected)
  }
})
