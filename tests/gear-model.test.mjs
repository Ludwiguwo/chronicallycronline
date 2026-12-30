import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'

const fromGear = (name) => import('../src/features/gear/' + name + '.ts')
const { classNames } = await import('../src/lib/classes.ts')
const {
  blankBuild,
  templateBuild,
  templates,
  calculate,
  withClass,
  withPiece,
  withArtifact,
  applyPart,
  socketedStones,
  initialLibrary,
  partNames,
} = await fromGear('build')
const { equipment, levelChoices, marketId, marketLevel, pieceByKey, pieceStats, slots } = await fromGear('equipment')
const { statKeys, describe, matches } = await fromGear('stats')
const { combinations } = await fromGear('combinations')
const { stoneById, stones, findSet, stoneEffects, stoneTier } = await fromGear('lightstones')
const { crystals, crystalById, crystalError, activeCrystals, crystalEffects, crystalPresets } =
  await fromGear('crystals')
const { buffs, buffById, foodPresets, selectBuff, shopping, doseTimes } = await fromGear('consumables')
const { blankAddon, skillTier, availableSkills, addonEffects, applyAddonTemplate } = await fromGear('addons')
const { combatProfile, advantage } = await fromGear('character')
const { asZone, defaultTarget, project, cappedAp, zoneGaps, zones } = await fromGear('combat')
const { upgradeRoute, possibleEnhancements, optimize, merit } = await fromGear('optimizer')
const { bill, subtotal, priceRequests, lookupPiece, emptyPrices } = await fromGear('pricing')
const { documentFor, readDocument, readLibrary, sizeOf } = await fromGear('validation')
const blank = () => blankBuild('Test', 'id')
const decode = (value) => JSON.parse(JSON.stringify(value))

test('gear totals separate sheet, species, PvE, PvP, flat DR and brackets', () => {
  const b = blank()
  b.extra = { main: 301, awake: 302, sheet: 8, ap: 12, monster: 10, pvp: 14, dr: 13, dp: 401 }
  const awake = calculate(b)
  assert.deepEqual([awake.ap, awake.aap, awake.sheet, awake.dp, awake.score], [311, 312, 312, 403, 714])
  assert.deepEqual(
    [awake.bonus, awake.monsterBracket, awake.pve, awake.pvp, awake.dr, awake.dpRate],
    [200, 24, 609, 589, 131, 30],
  )
  const succ = calculate({ ...b, spec: 'Succession' })
  assert.deepEqual([succ.sheet, succ.bonus, succ.monsterBracket, succ.pve, succ.pvp], [311, 200, 16, 600, 588])
  assert.equal(calculate({ ...b, extra: { sheet: -3, dp: -5 } }).score, 0)
})
test('persistent rewards, guild fame and optional alchemy effects stack once', () => {
  const b = blank()
  b.level = 73
  b.gear.alchemy = { key: 'vell', level: 0 }
  b.journal = ['bartali', 'main', 'kzarka', 'anniversary']
  b.fame = 900000
  const s = calculate(b)
  assert.deepEqual(
    [s.sheet, s.dp, s.stats.hp, s.stats.mastery, s.stats.drop, s.stats.monster, s.stats.monsterDr, s.stats.ap],
    [15, 12, 1944, 50, 20, 20, 12, 66],
  )
  const off = calculate({ ...b, stoneOn: false, fame: 899999 })
  assert.equal(off.sheet, 15)
  assert.equal(off.stats.ap, 58)
  assert.equal(off.stats.monster, 12)
})
test('equipment levels, set bonuses, reforge grades and cups apply independently', () => {
  assert.deepEqual(pieceStats({ key: 'sov-main', level: 10, reforges: [0, 12, 20], custom: { hp: 30 } }), {
    main: 153.5,
    accuracy: 233,
    monster: 76,
    pvp: 18,
    speedLevel: 3,
    ap: 3,
    critDmg: 3.5,
    hp: 30,
  })
  assert.deepEqual(pieceStats({ key: 'kh-ring', level: 10, cup: 820975 }), {
    sheet: 26,
    accuracy: 15,
    hp: 125,
    critDmg: 3,
  })
  const base = templateBuild('blackstar')
  const mid = withPiece(withPiece(base, 'ring1'), 'ring2')
  const low = withPiece(withPiece(mid, 'ear1'), 'ear2')
  assert.deepEqual(
    [base, mid, low].map((b) => calculate(b).sources['Gear sets'].ap ?? 0),
    [20, 12, 0],
  )
  assert.equal(calculate(base).sources['Gear sets'].hp, 550)
  assert.equal(calculate(withPiece(base, 'gloves')).sources['Gear sets'].hp, 400)
})
test('all offered templates survive switching class, save and full import', () => {
  assert.deepEqual(readLibrary(initialLibrary), initialLibrary)
  for (const preset of Object.keys(templates))
    for (const cls of classNames) {
      const b = withClass(templateBuild(preset, 'id'), cls)
      const doc = decode(documentFor(b, 'build'))
      assert.deepEqual(readDocument(doc)?.build, b, preset + ' · ' + cls)
      assert.ok(sizeOf(doc) < 22000)
      assert.ok(Number.isFinite(calculate(b).pve))
    }
})
test('changing class resets rotation, handles Shai Sol and leaves original intact', () => {
  const b = templateBuild('sovereign')
  b.addons[0].skill = 'Solar Flare'
  b.addonsOn = true
  const shai = withClass(b, 'Shai')
  assert.equal(shai.gear.awake.key, 'psol')
  assert.deepEqual(shai.addons[0], blankAddon())
  assert.equal(shai.addonsOn, false)
  assert.deepEqual(withClass(shai, 'Witch').gear.awake, b.gear.awake)
  assert.equal(b.gear.awake.key, 'sov-awake')
  assert.equal(b.addons[0].skill, 'Solar Flare')
})
test('all lightstone sets resolve as multisets with replacement by amplified tiers', () => {
  assert.ok(combinations.length >= 164)
  for (const combo of combinations) {
    assert.ok([3, 4].includes(combo.ids.length))
    assert.ok(combo.ids.every((id) => stoneById[id]))
    const enhanced = combo.ids.toReversed().map((id) => stoneTier(id, true))
    assert.equal(findSet(combo.ids.toReversed())?.name, combo.name)
    assert.equal(findSet(enhanced)?.name, combo.name)
    assert.deepEqual(
      enhanced.map((id) => stoneTier(id, false)),
      combo.ids.toReversed(),
    )
  }
})
test('full recipes beat partial recipes and unmounted stones give no effects', () => {
  const tri = [762004, 762005, 758003]
  assert.equal(findSet([...tri, 758003]).name, 'Well-prepared')
  assert.equal(findSet([...tri, 760001]).name, 'Prayer for Victory')
  assert.equal(stoneEffects([...tri, 758003]).monster, 8)
  const b = templateBuild('season')
  assert.equal(calculate(b).sources.Lightstones.monster, 18)
  const half = withArtifact(b, 1, '')
  assert.deepEqual(socketedStones(half), [758003, 758003, 0, 0])
  assert.equal(calculate(half).sources.Lightstones.monster, 6)
  assert.equal(calculate(withArtifact(half, 1, 'marsh')).sources.Lightstones.monster, 18)
})
test('crystal groups include different tiers and count replacements once', () => {
  const b = blank()
  b.crystals[0] = 15736
  assert.match(crystalError(b.crystals, 1, 15735), /limited to 1/)
  assert.equal(crystalError(b.crystals, 0, 15735), '')
  assert.ok(crystalError(b.crystals, 0, 15261))
  assert.ok(crystalError(b.crystals, 17, 15736))
  assert.ok(crystalError(b.crystals, 16, 15736))
  assert.equal(crystalError(b.crystals, 16, -3), '')
  assert.deepEqual(crystalEffects([15666, 15666, 15666, 15666]), { ap: 10, stamina: 280, accuracy: 8, combatExp: 9 })
  for (const { ids } of crystalPresets) assert.ok(ids.every((id, i) => !crystalError(ids, i, id)))
})
test('planned crystals survive closing a socket without giving their effects', () => {
  const b = blank()
  b.crystals.splice(12, 6, 15227, 15227, 15227, 15227, -1, 15270)
  b.unlocks = { heart: 2, quest: 1, outfit: true }
  assert.deepEqual(activeCrystals(b.crystals, b.gear, b.unlocks).slice(12, 18), [15227, 0, 0, 0, -1, 0])
  b.gear.awake = { key: 'sov-awake', level: 1 }
  b.gear.necklace = { key: 'kh-necklace', level: 10 }
  const s = calculate(b)
  const base = calculate({ ...b, crystals: b.crystals.toSpliced(17, 1, 0) })
  // Current JIN Dawn changes hidden AP and DR without touching the sheet.
  assert.deepEqual([s.ap, s.aap, s.dp], [base.ap, base.aap, base.dp])
  assert.deepEqual([s.common - base.common, s.dr - base.dr, s.stats.hp - base.stats.hp], [-60, 27, 150])
  assert.deepEqual([s.sources.Crystals.mastery, s.sources.Crystals.moveLevel], [30, 2])
  assert.equal(calculate(withPiece(b, 'necklace')).sources.Crystals.dr, undefined)
  assert.equal(b.crystals[17], 15270)
})
test('buff slot replacement, on-hand, rounded doses, unit costs and partial pricing', () => {
  assert.deepEqual(selectBuff([9692, 795], 9691), [795, 9691])
  assert.deepEqual(selectBuff([9692, 795], 795), [9692])
  for (const { ids } of foodPresets) {
    assert.ok(ids.every((id) => buffById.has(id)))
    assert.equal(new Set(ids.map((id) => buffById.get(id).group)).size, ids.length)
  }
  const b = blank()
  b.session = {
    minutes: 61,
    ids: [795, 9692, 734],
    inventory: { 795: 2, 9692: 3 },
    prices: { 9692: 200 },
    durations: { 9692: 60, 795: 15 },
  }
  const res = shopping(b.session, { 795: 50, 9692: 100 })
  assert.deepEqual(doseTimes(61, 15), [0, 15, 30, 45, 60])
  assert.deepEqual(doseTimes(60, 15), [0, 15, 30, 45])
  assert.deepEqual(
    res.rows.map((r) => [r.count, r.need, r.price]),
    [
      [5, 3, 50],
      [2, 0, 200],
      [4, 4, undefined],
    ],
  )
  assert.deepEqual([res.total, res.buy, res.hourly, res.missing], [650, 150, 400, 1])
  assert.equal(calculate(b).stats.monster, 60)
  assert.equal(calculate({ ...b, buffsOn: false }).stats.monster, 0)
})
test('skill cooldown tier, level gates and overlapping effects are handled explicitly', () => {
  assert.deepEqual(
    [5, 6, 12, 13].map((n) => skillTier(n, false)),
    [1, 2, 2, 3],
  )
  assert.equal(skillTier(13, true), 2)
  assert.deepEqual([49, 50, 51, 52, 59, 60, 75].map(availableSkills), [0, 1, 1, 2, 5, 6, 6])
  const b = blank()
  b.addons = applyAddonTemplate(b.addons, 'Monster damage')
  b.addons.forEach((row, i) => (row.skill = 'Test ' + i))
  const result = addonEffects(b.addons, 62)
  assert.equal(result.duplicates, 2)
  assert.equal(result.stats.monster, 30)
  assert.equal(calculate(b).stats.monster, 0)
  assert.equal(calculate({ ...b, addonsOn: true }).stats.monster, 30)
  b.addons[1].skill = ' test 0 '
  assert.deepEqual(addonEffects(b.addons, 52).unique, ['monster', 'speed'])
})
test('target projection responds to overflow, species, hit, critical and Super Armor', () => {
  assert.deepEqual(
    [cappedAp(900, 850, 30), cappedAp(900, 850, 0), cappedAp(900, 0, 0), cappedAp(800, 850, 30)],
    [865, 850, 900, 800],
  )
  const b = blank()
  b.extra = { ap: 900, demi: 30, pvp: 20, accuracyRate: 5, targetDr: -20 }
  const target = { ...defaultTarget(), cap: 850, carry: 30 }
  const p = project(b, { ...target, species: 'demi', dr: 30, hit: 45, critical: 100 })
  assert.deepEqual([p.raw, p.effective, p.wasted, p.dr, p.hit, p.index], [983, 889.9, 983-889.9, 10, 50, 879.9])
  const t = project(b, { ...defaultTarget(true), protected: true, spec: 'Succession', cap: 1 })
  assert.deepEqual([t.raw, t.effective, t.armor, t.classBonus], [973, 973, 15, 5])
  assert.equal(advantage('Vanguard', 'Skirmisher'), 0)
  assert.equal(combatProfile('Witch', 'Awakening').armor, 20)
  assert.equal(combatProfile('unknown', 'Succession').armor, undefined)
  const z = zones.find((z) => z.name === 'Mansha Forest')
  assert.deepEqual(zoneGaps(calculate(b), b.level, z), { level: 0, ap: 48, dp: 98, gap: undefined })
  assert.equal(asZone(target, z).cap, 0)
})
test('pricing uses market variants for enhanced gear and separates missing prices from zero', () => {
  const b = blank()
  b.gear.main = { key: 'kzarka', level: 5 }
  b.gear.ring1 = { key: 'tun-ring', level: 4 }
  b.gear.ring2 = { key: 'tun-ring', level: 4, price: 0 }
  b.gear.necklace = { key: 'kh-necklace', level: 10, cup: 820974 }
  const book = { prices: { 10010: 1, 12061: 100, 820974: 50 }, variants: { '10010:20': 500 } }
  assert.equal(marketId(pieceByKey.get('kzarka'), 'Ranger'), 10210)
  assert.equal(marketLevel(pieceByKey.get('bs-sub'), 4), 19)
  assert.equal(lookupPiece(b.gear.ring1, 'Warrior', book).price, undefined)
  assert.equal(lookupPiece(b.gear.ring2, 'Warrior', book).price, 0)
  assert.deepEqual(priceRequests([b]), { basic: '820974', variants: '10010,12061' })
  assert.deepEqual(subtotal(bill(b, book)), { value: 550, count: 5, missing: 2 })
  assert.equal(subtotal(bill(b, emptyPrices)).missing, 4)
})
test('optimization reports real improvements without mutation, illegal sockets or unavailable buffs', () => {
  const b = templateBuild('sovereign')
  b.buffsOn = false
  const orig = decode(b)
  const t = defaultTarget()
  const { base, suggestions, tested } = optimize(b, t, 'power', true, true)
  assert.ok(tested > 100)
  assert.ok(suggestions.length > 1)
  let last = Infinity
  for (const item of suggestions) {
    assert.notEqual(item.section, 'Consumable')
    assert.ok(item.gain > 0 && item.gain <= last)
    assert.equal(item.gain, merit(item.build, t, 'power') - base)
    assert.ok(readDocument(documentFor(item.build, 'build')), item.title)
    last = item.gain
  }
  assert.deepEqual(b, orig)
})
test('upgrade route applies only attainable tiers and resets price overrides', () => {
  const b = blank()
  b.gear.awake = { key: 'sov-awake', level: 8, price: 1 }
  b.gear.chest = { key: 'fallen', level: 4 }
  const options = possibleEnhancements(b)
  assert.equal(options.find((o) => o.slot === 'awake').to.price, undefined)
  const result = upgradeRoute(b, 155, 116)
  assert.equal(result.reached, true)
  assert.equal(result.steps.length, 3)
  assert.equal(upgradeRoute(b, 156, 116).reached, false)
  assert.equal(upgradeRoute(b, 140, 110).steps.length, 0)
  assert.equal(b.gear.awake.price, 1)
})
test('partial documents contain only their advertised fields and apply to the active build', () => {
  const b = templateBuild('sovereign')
  b.notes = 'only in the private build'
  b.character = 'My adventurer'
  for (const part of Object.keys(partNames).filter((k) => k !== 'build')) {
    const data = decode(documentFor(b, part))
    assert.doesNotMatch(JSON.stringify(data), /private build|My adventurer|reforges|"gear"/)
    const result = readDocument(data)
    assert.equal(result?.part, part)
    const merged = applyPart(blank(), result.build, part)
    assert.deepEqual(merged.gear, {})
    assert.equal(merged.id, 'id')
    assert.deepEqual(documentFor(merged, part).payload, data.payload)
    data.payload.notes = 'not allowed'
    assert.equal(readDocument(data), null)
  }
})
test('incompatible documents, duplicates, unknown IDs and invalid edits never replace a saved library', () => {
  const b = templateBuild('sovereign', 'test')
  const bad = [
    (x) => (x.cls = 'Unknown'),
    (x) => (x.gear.necklace.level = 11),
    (x) => (x.gear.awake = x.gear.sub),
    (x) => (x.gear.head = x.gear.chest),
    (x) => (x.gear.main.reforges = [0, 11]),
    (x) => (x.gear.sub.cup = 820975),
    (x) => (x.gear.ring1.key = 'constructor'),
    (x) => (x.stones[0] = 999),
    (x) => (x.artifacts[0] = 'unknown'),
    (x) => (x.session.ids = [9691, 9692]),
    (x) => (x.crystals[0] = 15261),
    (x) => x.crystals.fill(15736, 0, 2),
    (x) => (x.session.durations[795] = 0),
    (x) => (x.extra = { unexpected: 3 }),
    (x) => (x.addons[0].effects = ['dr', 'dr']),
    (x) => (x.name = ' '),
    (x) => (x.notes = 'x'.repeat(801)),
  ]
  for (const edit of bad) {
    const copy = decode(b)
    edit(copy)
    assert.equal(readDocument(documentFor(copy, 'build')), null, edit.toString())
  }
  assert.equal(readLibrary({ active: 'test', builds: [b, b] }), null)
  assert.equal(readLibrary({ active: 'no', builds: [b] }), null)
  assert.equal(readDocument({ ...documentFor(b, 'build'), version: 2 }), null)
  assert.equal(readDocument({ ...documentFor(b, 'build'), part: '__proto__' }), null)
})
test('catalog IDs and stat names are consistent and searchable', () => {
  assert.equal(equipment.length, pieceByKey.size)
  assert.deepEqual(Object.keys(stoneById).map(Number).sort(),[...stones.map(s=>s.id),-1].sort())
  assert.equal(stoneById[-1].name,'Lightstone of Earth: Disrupt')
  assert.equal(crystals.length, crystalById.size)
  assert.equal(buffs.length, buffById.size)
  assert.equal(slots.length, 14)
  const groups = [
    ...stones,
    ...crystals,
    ...buffs,
    ...combinations,
    ...equipment.flatMap((g) => Object.values(g.levels).map((stats) => ({ stats }))),
  ]
  for (const { stats } of groups)
    for (const [key, value] of Object.entries(stats)) {
      assert.ok(statKeys.includes(key), key)
      assert.ok(Number.isFinite(value))
    }
  assert.ok(matches('vell’s AP', "Vell's Heart", describe({ sheet: 3 })))
})

test('Ekleta and Apeiron take the same cups and converge on DEC stats', () => {
  for (const category of ['necklace', 'ring', 'ear', 'belt']) {
    const ek = { key: 'ek-' + category, level: 10 }
    const ap = { key: 'ap-' + category, level: 10 }
    assert.deepEqual(pieceStats(ek), pieceStats(ap))
    assert.equal(marketId(pieceByKey.get(ek.key), 'Warrior'), undefined)
    assert.ok(marketId(pieceByKey.get(ap.key), 'Warrior') > 0)
  }
  assert.deepEqual(pieceStats({ key: 'ap-necklace', level: 10, cup: 820974 }), {
    sheet: 50,
    accuracy: 41,
    dp: 6,
    dr: 11,
    hiddenDr: 8,
    eva: 9,
    hiddenEva: 6,
    hp: 300,
  })
  assert.equal(pieceStats({ key: 'ek-belt', level: 0 }).weight, 100)
  const b = withPiece(blank(), 'ring2', { key: 'ap-ring', level: 5, cup: 820975 })
  assert.deepEqual(readDocument(documentFor(b, 'build'))?.build, b)
})
test('Preonne effects accrue for each pair and apply only while equipped', () => {
  let b = templateBuild('life')
  assert.equal(calculate(b).sources.Equipment.mastery, 595)
  assert.equal(calculate(b).sources.Equipment.lifeExp, 60)
  assert.equal(calculate(b).sources['Gear sets'].lifeExp, 30)
  b = withPiece(b, 'ring2')
  assert.equal(calculate(b).sources['Gear sets'].lifeExp, 20)
  assert.equal(pieceStats({ key: 'pre-necklace', level: 10 }).mastery, 250)
  assert.equal(pieceStats({ key: 'pre-ring', level: 10 }).mastery, 225)
})
test('Edania and HAN Dawn crystals have legal placements with no fake market IDs', () => {
  const b = blank()
  b.crystals[0] = -17
  b.crystals[17] = -4
  b.gear.necklace = { key: 'kh-necklace', level: 10 }
  assert.ok(crystalError(b.crystals, 1, -10))
  assert.ok(crystalError(b.crystals, 0, -8))
  assert.equal(readDocument(documentFor(b, 'build')).build.crystals[0], -17)
  assert.deepEqual(priceRequests([b]), { basic: '', variants: '' })
  const baseline = { ...b, crystals: b.crystals.map(() => 0) }
  const target = { ...defaultTarget(), species: 'edania' }
  assert.equal(project(b, target).raw - project(baseline, target).raw, 180 + 7)
  assert.equal(calculate(b).stats.monsterDr - calculate(baseline).stats.monsterDr, 20)
  assert.equal(crystalEffects([15288, 15288]).mastery, 30)
  assert.equal(crystalEffects([15744, 15742]).monster, 8)
})
test('boss Caphras bonus totals, infused stones, price and enhancement resets', async () => {
  const { caphrasDetails, caphrasId } = await fromGear('enhancing')
  const b = blank()
  b.gear.main = { key: 'kzarka', level: 5, caphras: 20 }
  b.gear.awake = { key: 'dandelion', level: 4, caphras: 4 }
  b.gear.chest = { key: 'dim', level: 5, caphras: 10 }
  b.gear.sub = { key: 'kutum', level: 5, caphras: 7 }
  const s = calculate(b)
  assert.deepEqual([s.ap, s.aap, s.dp], [169, 157, 122])
  const infused = caphrasDetails(pieceByKey.get('dim'), b.gear.chest)
  assert.equal(infused.stones, 8260)
  assert.equal(infused.stats.eva, 11)
  assert.equal(infused.stats.dr, 10)
  const row = bill(b, { prices: { [caphrasId]: 3000000 }, variants: {} }).find((r) => r.key === 'chest-caphras')
  assert.equal(row.price, 8260 * 3000000)
  assert.ok(priceRequests([b]).basic.includes(String(caphrasId)))
  assert.equal(possibleEnhancements(b).find((r) => r.slot === 'awake').to.caphras, undefined)
  assert.deepEqual(readDocument(documentFor(b, 'build')).build, b)
  for (const p of [
    { key: 'dim', level: 2, caphras: 1 },
    { key: 'fallen', level: 5, caphras: 2 },
    { key: 'dim', level: 5, caphras: 21 },
  ]) {
    assert.equal(readDocument(documentFor(withPiece(b, 'chest', p), 'build')), null)
  }
})
test('simulation links always resolve to supported item families and target levels', async () => {
  const { simulationLink } = await fromGear('enhancing')
  const { gear } = await import('../src/features/enhance/gear.ts')
  let linked = 0
  for (const g of equipment)
    for (const level of Object.keys(g.levels).map(Number)) {
      const link = simulationLink(g, { key: g.key, level })
      if (!link) continue
      linked++
      const levels=levelChoices(g)
      const next=levels[levels.indexOf(level)+1]
      assert.notEqual(next,undefined)
      const target=next<0?next+1:next
      const url = new URL(link, 'https://test.invalid')
      assert.equal(url.pathname, '/enhancing-simulator')
      const line = gear.find((x) => x.id === url.searchParams.get('gear'))
      assert.ok(
        line?.steps.some((s) => s.target === target),
        g.key + ' ' + level,
      )
      assert.equal(Number(url.searchParams.get('target')), target)
    }
  assert.ok(linked > 200)
  assert.equal(
    simulationLink(pieceByKey.get('ek-ring'), { key: 'ek-ring', level: 8 }),
    '/enhancing-simulator?gear=ekleta-2&target=9',
  )
})

test('upgrade search can take a flat stage and declines an unnecessary DP loss', () => {
  const b = withPiece(blank(), 'ear1', { key: 'kh-ear', level: 1 })
  const plan = upgradeRoute(b, 18, 0)
  assert.equal(plan.reached, true)
  assert.equal(plan.effort, 2)
  assert.deepEqual(
    plan.steps.map((step) => step.to.level),
    [2, 3],
  )
  const a = withPiece(blank(), 'ear1', { key: 'distortion', level: 0 })
  a.gear.necklace = { key: 'ek-necklace', level: 0 }
  a.gear.chest = { key: 'fallen', level: 0 }
  const safer = upgradeRoute(a, 52, 102)
  assert.equal(safer.reached, true)
  assert.equal(safer.effort, 1)
  assert.equal(safer.steps[0].slot, 'necklace')
  const c = withPiece(blank(), 'awake', { key: 'dandelion', level: 4, caphras: 20 })
  assert.equal(upgradeRoute(c, 129, 0).reached, false)
})
test('upgrade search agrees with exhaustive scoring for interacting accessory choices', () => {
  const b = blank()
  b.gear = {
    ear1: { key: 'distortion', level: 1 },
    ear2: { key: 'kh-ear', level: 2 },
    chest: { key: 'fallen', level: 3 },
  }
  const states = []
  for (let a = 1; a <= 5; a++)
    for (let d = 2; d <= 10; d++)
      for (let c = 3; c <= 5; c++) {
        const gear = {
          ear1: { key: 'distortion', level: a },
          ear2: { key: 'kh-ear', level: d },
          chest: { key: 'fallen', level: c },
        }
        states.push({ s: calculate({ ...b, gear }), effort: a + d + c - 6 })
      }
  for (const [ap, dp] of [
    [35, 110],
    [27, 112],
    [31, 113],
    [40, 111],
    [47, 118],
    [33, 109],
  ]) {
    const gap = (s) => Math.max(0, ap - s.sheet) + Math.max(0, dp - s.dp)
    const best = states.toSorted((a, c) => gap(a.s) - gap(c.s) || a.effort - c.effort)[0]
    const plan = upgradeRoute(b, ap, dp)
    assert.deepEqual([gap(plan.summary), plan.effort], [gap(best.s), best.effort])
  }
})
test('zone presets distinguish sheet AP, cap and map level revisions', () => {
  const zone = (name) => zones.find((z) => z.name === name)
  assert.ok(zones.length >= 90)
  assert.ok(zones.filter((z) => z.cap).length >= 42)
  assert.equal(zones.length, new Set(zones.map((z) => z.name)).size)
  const honglim = zone('Honglim Base')
  // The rebalance changed monster stats without publishing a new sheet DP.
  assert.deepEqual(
    [honglim.ap, honglim.dp, honglim.previousDp, honglim.cap, honglim.level, honglim.carry],
    [305, undefined, 360, 1080, 62, 5],
  )
  assert.equal(defaultTarget().cap, honglim.cap)
  assert.equal(zone('Jade Starlight Forest').level, 68)
  assert.equal(zone('Gyfin Rhasia Temple (Underground)').cap, 1595)
  assert.equal(zone('City of the Dead').ap, 330)
  assert.equal(zone('City of the Dead').cap, 1295)
  assert.equal(zone('Sycraia Ruins (Lower)').cap, 1935)
  assert.equal(asZone(defaultTarget(), zone('Magaia Temple')).species, 'edania')
  assert.ok(zones.every((z) => !z.cap || (z.capDate && z.capRef)))
})
test('each class has suggestions, exact style labels and an appropriate weapon model', async () => {
  const { skillSuggestions } = await fromGear('addons')
  const { specLabel } = await fromGear('character')
  const { weaponModels } = await fromGear('weapons')
  for (const cls of classNames) {
    assert.ok(skillSuggestions[cls]?.length >= 3, cls)
    assert.ok(weaponModels[cls]?.names[0], cls)
  }
  assert.equal(specLabel('Shai', 'Awakening'), 'Talent · AAP')
  assert.equal(specLabel('Wukong', 'Succession'), 'Ascension · AP')
  assert.equal(specLabel('Ranger', 'Succession'), 'Succession')
  assert.equal(weaponModels.Agent.names[1], 'Wraith Scythe')
  assert.equal(marketId(pieceByKey.get('bs-awake'), 'Agent'), 731131)
  assert.equal(marketId(pieceByKey.get('dandelion'), 'Agent'), 933202)
})

test('market detail links use the actual variant SID, including grouped levels', async () => {
  const { includeVariants } = await fromGear('pricing')
  const book = { prices: {}, variants: {} }
  const piece = { key: 'kzarka', level: 5 }
  assert.equal(lookupPiece(piece, 'Warrior', book).marketUrl, undefined)
  includeVariants(book, [
    { id: 10010, sid: 7, minEnhance: 19, maxEnhance: 20, basePrice: 1234 },
    { id: 10010, sid: 2, minEnhance: 16, maxEnhance: 16, basePrice: 0 },
  ])
  assert.equal(lookupPiece(piece, 'Warrior', book).marketUrl, '/market/item/10010/7')
  assert.equal(lookupPiece({ ...piece, level: 4 }, 'Warrior', book).price, 1234)
  assert.equal(lookupPiece({ ...piece, level: 1 }, 'Warrior', book).price, undefined)
})
test('optimizer can replace a full reforge row, apply a cup or infuse a Caphras level', () => {
  const b = blank()
  b.gear.main = { key: 'sov-main', level: 7, reforges: [2, 3, 4, 5, 6] }
  b.gear.belt = { key: 'ek-belt', level: 3 }
  b.gear.awake = { key: 'dandelion', level: 5 }
  const t = defaultTarget()
  for (const category of ['Reforge', 'Cup', 'Caphras']) {
    const { suggestions } = optimize(b, t, 'power', false, true, category)
    assert.ok(suggestions.length > 0, category)
    assert.ok(suggestions.every((x) => readDocument(documentFor(x.build, 'build'))))
    assert.equal(suggestions[0].build.gear.main.reforges.length, 5)
  }
  assert.deepEqual(b.gear.main.reforges, [2, 3, 4, 5, 6])
})
test('optional weapon sharing affects projected attack while retaining active brackets', () => {
  const b = blank()
  b.extra = { main: 278, awake: 308 }
  const expected = calculate(b)
  const p = project(b, { ...defaultTarget(), otherWeapon: 30 })
  assert.equal(p.blend, -9)
  assert.equal(p.raw, expected.pve - 9)
  const succ = { ...b, spec: 'Succession' }
  assert.equal(project(succ, { ...defaultTarget(), otherWeapon: 30 }).blend, 9)
  assert.equal(calculate(b).monsterBracket, 8)
})

test('a shared buff preset strips data from previously deselected items', () => {
  const b = blank()
  b.session = {
    minutes: 60,
    ids: [795],
    inventory: { 795: 4, 9691: 8888 },
    prices: { 9691: 12345678 },
    durations: { 9691: 33, 795: 20 },
  }
  const partial = readDocument(documentFor(b, 'consumables'))
  assert.deepEqual(partial.build.session, {
    minutes: 60,
    ids: [795],
    inventory: { 795: 4 },
    prices: {},
    durations: { 795: 20 },
  })
  assert.equal(readDocument(documentFor(b, 'build')).build.session.inventory[9691], 8888)
  assert.equal(b.session.prices[9691], 12345678)
  const result = shopping(partial.build.session, {})
  assert.equal(result.rows[0].buy, 0)
  assert.equal(result.rows[0].total, undefined)
})

test('offline equipment index covers the EU snapshot without mixing weapon classes or crafted costumes', async () => {
  const { readFileSync } = await import('node:fs')
  const { gunzipSync } = await import('node:zlib')
  const { indexListings } = await import('../src/features/gear/buildListings.mjs')
  const { listingGroups } = await fromGear('listingGroups')
  const { listingById, extraListings, available } = await fromGear('equipment')
  const input = JSON.parse(gunzipSync(readFileSync(new URL('../server/market/snapshots/EU.json.gz', import.meta.url))))
  assert.deepEqual(indexListings(input.items), listingGroups)
  assert.ok(listingById.size > 1000)
  const calculated = new Set()
  const manual = new Set()
  for (const cls of classNames) {
    for (const g of equipment) {
      const id = marketId(g, cls)
      if (id && available(g, cls)) calculated.add(id)
    }
    for (const slot of slots) {
      for (const [id, name] of extraListings(slot, cls)) {
        assert.equal(listingById.get(id)?.name, name)
        manual.add(id)
      }
    }
  }
  assert.equal(manual.intersection(calculated).size, 0)
  const known = new Set(listingById.keys())
  // Two independently verified Agent weapons have ladders but are absent
  // from the category list used to generate the manual listing picker.
  assert.deepEqual(calculated.difference(known), new Set([731131, 933202]))
  assert.deepEqual(known, manual.union(calculated.intersection(known)))
  assert.ok(extraListings('main', 'Berserker').every(([, name]) => !name.includes('Battle Axe')))
  assert.ok(extraListings('main', 'Guardian').some(([, name]) => name.includes('Battle Axe')))
  assert.equal(extraListings('awake', 'Shai').length, 0)
  assert.ok(extraListings('chest', 'Warrior').some(([, name]) => name.includes("Manos Cook's Clothes")))
  assert.ok(!extraListings('chest', 'Warrior').some(([, name]) => name.includes('[Warrior]')))
})
test('market-only gear uses entered stats, links the exact quote and survives compatible class changes', async () => {
  const { pieceLabel, pieceIcon } = await fromGear('equipment')
  const { includeVariants } = await fromGear('pricing')
  const sword = { key: 'custom', listing: 10003, level: 19, custom: { main: 90, accuracy: 85 } }
  const necklace = { key: 'custom', listing: 11625, level: 4, custom: { sheet: 9, dp: 8 } }
  const b = withPiece(withPiece(blank(), 'main', sword), 'necklace', necklace)
  assert.equal(pieceLabel(sword, b.cls), 'TET: Elsh Longsword')
  assert.equal(pieceLabel(necklace, b.cls), "TET: Sicil's Necklace")
  assert.equal(pieceIcon(sword, b.cls), 10003)
  const s = calculate(b)
  assert.deepEqual([s.ap, s.aap, s.dp, s.stats.accuracy], [101, 11, 10, 506])
  assert.deepEqual(readDocument(decode(documentFor(b, 'build')))?.build, b)
  assert.deepEqual(withClass(b, 'Valkyrie').gear, b.gear)
  assert.deepEqual(withClass(b, 'Witch').gear, { necklace })
  assert.deepEqual(priceRequests([b]), { basic: '', variants: '10003,11625' })
  const book = { prices: { 10003: 50 }, variants: {} }
  includeVariants(book, [{ id: 10003, sid: 19, minEnhance: 19, maxEnhance: 19, basePrice: 1000 }])
  assert.equal(lookupPiece(sword, b.cls, book).marketUrl, '/market/item/10003/19')
  assert.deepEqual(subtotal(bill(b, book)), { value: 1000, missing: 1, count: 2 })
  assert.equal(lookupPiece({ ...sword, price: 0 }, b.cls, book).price, 0)
  assert.equal(lookupPiece({ ...sword, level: 18 }, b.cls, book).price, undefined)
  assert.equal(lookupPiece({ ...sword, level: 0 }, b.cls, book).price, 50)
  for (const [slot, piece] of [
    ['main', { ...sword, listing: 999999 }],
    ['main', { ...sword, listing: 10010 }],
    ['main', { ...sword, name: 'Fake label' }],
    ['main', { ...sword, custom: { main: 0 } }],
    ['main', { ...sword, key: 'kzarka', level: 5 }],
    ['main', { ...sword, level: 21 }],
    ['necklace', { ...necklace, level: 6 }],
    ['necklace', sword],
    ['awake', sword],
    ['sub', necklace],
  ]) {
    assert.equal(readDocument(documentFor(withPiece(b, slot, piece), 'build')), null, slot + JSON.stringify(piece))
  }
})

test('defensive milestones follow the closer flat or percentage bracket, including past 401 DP', async () => {
  const { defenseMilestones } = await fromGear('enhancing')
  const { nextBracket } = await import('../src/features/enhance/brackets.ts')
  const next = (n) => nextBracket(defenseMilestones, n)?.[0]
  assert.deepEqual([252, 253, 399, 400, 401, 530, 531].map(next), [253, 256, 400, 401, 405, 531, undefined])
})
test('zone table uses the same species and weapon split as the selected damage calculation', async () => {
  const { zoneProjection } = await fromGear('combat')
  const b = blank()
  b.extra = { main: 200, awake: 230, species: 5, edania: 45, kama: 7, monster: 1600 }
  const zone = zones.find((z) => z.name === 'Dark Energy Floodlands')
  const t = { ...defaultTarget(), otherWeapon: 30 }
  const s = calculate(b)
  const base = zoneProjection(b, t, zone)
  assert.equal(base.raw, s.pve - 9 + 5 + 45)
  assert.equal(base.gap, zone.cap - base.raw)
  const custom = { ...asZone(t, zone), species: 'kama' }
  const selected = zoneProjection(b, custom, zone)
  const calculated = project(b, custom)
  assert.equal(selected.raw, calculated.raw)
  assert.equal(selected.effective, calculated.effective)
  assert.equal(selected.gap, zone.cap - selected.raw)
})

test('equipment optimization matches tiers, respects class slots and evaluates the full replacement', () => {
  const shai = withClass(blank(), 'Shai')
  const target = defaultTarget()
  const optimizeItems = (b, level) => optimize(b, target, 'power', false, false, 'Equipment', level).suggestions
  const empty = optimizeItems(shai)
  assert.ok(empty.length)
  for (const item of empty) {
    const gear = Object.values(item.build.gear)
    assert.equal(gear.length, 1)
    assert.equal(gear[0].level, item.build.gear.alchemy ? 0 : 5)
    assert.ok(readDocument(documentFor(item.build, 'build')))
    if (item.build.gear.awake) assert.equal(pieceByKey.get(gear[0].key).family, 'Shai')
  }
  const b = withPiece(blank(), 'ring1', { key: 'crescent', level: 3, price: 11, custom: { hp: 30 } })
  const replacement = optimizeItems(b).find((r) => r.build.gear.ring1?.key === 'kh-ring')
  assert.deepEqual(replacement.build.gear.ring1, { key: 'kh-ring', level: 3 })
  assert.equal(replacement.summary.stats.hp, calculate(blank()).stats.hp)
  assert.equal(b.gear.ring1.price, 11)
  const dec = optimizeItems(b, 10).find((r) => r.build.gear.ring1?.key === 'kh-ring')
  assert.equal(dec.build.gear.ring1.level, 10)
  const early = withPiece(blank(), 'main', { key: 'custom', level: 1, listing: 10003, custom: { main: 1 } })
  early.spec = 'Succession'
  assert.ok(optimizeItems(early).every((x) => x.build.gear.main.key === 'custom'))
  assert.ok(optimizeItems(early, 3).some((x) => x.build.gear.main.key === 'sov-main'))
  const tet = withPiece(early, 'main', { ...early.gear.main, level: 19 })
  assert.equal(optimizeItems(tet).find((x) => x.build.gear.main.key === 'sov-main').build.gear.main.level, 4)
})
