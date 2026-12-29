import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import 'tsx/esm'
import { utilityIndex } from '../src/features/gear/buildUtilityListings.mjs'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, templateBuild, calculate, withPiece } = await gear('build')
const { readLibrary, documentFor, publicDocumentFor, readDocument, scenarioSchema } = await gear('validation')
const { mergePreset, utilityParts, presetPaths } = await gear('presets')
const {
  orbExp,
  orbPlan,
  upgradeShards,
  lifeBonuses,
  activeLifeStones,
  lifePairEffects,
  copyLifePair,
  knotSkills,
  lifeKeys,
  emptyLifeGear,
  evergreenOrb,
  evergreenShard,
} = await gear('lifeGear')
const { nodeProjection, nodeRows } = await gear('nodeWar')
const { equipmentTotals, equipSet, emptyHorse, horseSchema, horseSets, hulls, shipSchema, shipSlots, utilityNames } =
  await gear('vehicles')
const { utilityListings } = await gear('utilityListings')
const { vehicleBonus, completedFalasi, falasi } = await gear('vehicleStats')
const { combatProfile, treasures } = await gear('character')
const { asZone, defaultTarget, filterZones, zones } = await gear('combat')
const { includeVariants } = await gear('pricing')
const { costOptions, rankOptions, equipmentQuotes, swapEffects } = await gear('silverEfficiency')
const { caphrasId } = await gear('enhancing')
const { jarCosts, bowlQuotes } = await gear('bowl')
const snapshot = JSON.parse(gunzipSync(readFileSync(new URL('../server/market/snapshots/EU.json.gz', import.meta.url))))
const blank = () => blankBuild('Test', 'id')
const decode = (doc) => JSON.parse(JSON.stringify(doc))

test('independent regional index partitions 83 life, 30 horse and 48 ship listings and excludes donkey equipment', () => {
  assert.deepEqual(utilityIndex(snapshot.items), utilityListings)
  assert.equal(utilityNames.size, 161)
  assert.equal(
    lifeKeys.reduce((n, k) => n + utilityListings[k].length, 0),
    83,
  )
  assert.equal(
    hulls.reduce((n, h) => n + shipSlots.reduce((a, s) => a + utilityListings[h + '.' + s].length, 0), 0),
    48,
  )
  assert.ok([...utilityNames.values()].every((n) => !n.includes('[Donkey]')))
  assert.equal(snapshot.items.find((i) => i.id === evergreenOrb).name, 'Evergreen Orb')
  assert.equal(snapshot.items.find((i) => i.id === evergreenShard).name, 'Evergreen Shard')
})
test('September Tier 1 limits include zero caps, unknown recovery and documented class exceptions', () => {
  assert.deepEqual(
    nodeRows.map((r) => r[2]),
    [395, 335, 650, 738, 20, 0, 0, 6500, 5, 2100, 100, 0.15, 20, 20],
  )
  const b = blank()
  b.extra = { ap: 430, dp: 400, hp: 7250, accuracyRate: 11, crit: 27, special: 9 }
  b.addonsOn = true
  b.addons[0] = { skill: 'Test', tier: 3, effects: ['human', ''], note: '' }
  b.nodeWar = {
    totals: { hp: 7600, crit: 0, rageRecovery: 0.19 },
    limits: { ap: 0 },
    skills: { hp: 350, crit: 10, special: 3 },
  }
  const r = Object.fromEntries(nodeProjection(b).map((row) => [row.key, row]))
  assert.ok(calculate(b).pvp > r.ap.base)
  assert.equal(r.ap.base, 483)
  assert.equal(r.ap.applied, 0)
  assert.equal(r.hp.base, 8622)
  assert.equal(r.hp.remaining, -1100)
  assert.equal(r.hp.applied, 6850)
  assert.equal(r.accuracyRate.applied, 0)
  assert.equal(r.hpRecovery.applied, undefined)
  assert.equal(r.rageRecovery.applied, 0.15)
  assert.equal(r.crit.applied, 10)
  assert.equal(r.special.applied, 12)
  assert.equal(r.drRate.base, calculate(b).dpRate)
  assert.equal(r.dr.base, calculate(b).dr)
})
test('Evergreen Orb creation consumes a shard and target estimates keep owned stock and missing prices distinct', () => {
  assert.equal(upgradeShards(undefined, 0), 1)
  assert.equal(upgradeShards(undefined, 15), 150)
  assert.equal(upgradeShards(0, 15), 149)
  assert.equal(upgradeShards(5, 9), 24)
  assert.equal(upgradeShards(9, 15), 120)
  assert.equal(upgradeShards(14, 13), 0)
  assert.deepEqual(orbPlan(5, 9, 10, 1300, 21000), { shards: 24, needed: 14, cost: 18200, gap: 2800 })
  assert.equal(orbPlan(5, 9, 0, undefined, 21000).cost, undefined)
  assert.equal(orbPlan(5, 9, 24, undefined, 21000).cost, 0)
  const b = blank()
  assert.equal(calculate(b).stats.lifeExp, 0)
  for (const [orb, exp] of orbExp.entries()) {
    b.lifeGear = { ...emptyLifeGear, orb }
    assert.equal(calculate(b).stats.lifeExp, exp)
  }
})
test('knots require a socket, tools use one named category and an existing chest piece counts once', () => {
  const b = blank()
  b.lifeGear = {
    claw: false,
    knots: [...knotSkills],
    orb: 15,
    tools: {
      'Gathering.clothes': { id: 705517, level: 19, mastery: 230, exp: 16 },
      'Fishing.float': { id: utilityListings['Fishing.float'][0][0], level: 10, exp: 4 },
    },
  }
  assert.deepEqual(lifeBonuses(b), { lifeExp: 90, gatheringMastery: 230, gatheringExp: 16, fishingExp: 4 })
  b.lifeGear.claw = true
  const stats = calculate(b).stats
  assert.deepEqual(
    [stats.mountExp, stats.huntingExp, stats.cookingExp, stats.alchemyExp, stats.farmingExp],
    [50, 30, 15, 15, 30],
  )
  assert.deepEqual([stats.cookTime, stats.alchemyTime, stats.harvestTime, stats.processRate], [-2, -2, -2, 3])
  const old = withPiece(b, 'chest', {
    key: 'custom',
    level: 19,
    listing: 705517,
    custom: { gatheringMastery: 190, gatheringExp: 11 },
  })
  assert.equal(calculate(old).stats.gatheringMastery, 190)
  assert.equal(calculate(old).stats.gatheringExp, 11)
  assert.ok(readDocument(documentFor(old, 'build')))
})
test('horse set skills follow matching pieces with no extrapolation between endpoint values', () => {
  for (const name of horseSets) {
    const g = { ...emptyHorse, parts: equipSet(name, 10) }
    assert.ok(horseSchema.safeParse(g).success)
    assert.equal(equipmentTotals(g).count, 5)
  }
  assert.equal(vehicleBonus(52906, 0).speed, 3)
  assert.equal(vehicleBonus(52906, 5), undefined)
  assert.equal(vehicleBonus(52906, 10).speed, 8)
  const parts = equipSet('Earth', 10)
  const g = { parts, base: { speed: 150, turn: 130 } }
  const result = equipmentTotals(g)
  assert.equal(result.combined.speed, 158)
  assert.equal(result.bonuses.turn, 11)
  assert.deepEqual(
    result.effects.map((e) => e.tier),
    [3, 4, 5],
  )
  parts.saddle = equipSet('Sea', 7).saddle
  parts.stirrups = equipSet('Wind', 0).stirrups
  assert.deepEqual(
    equipmentTotals(g).effects.map((e) => e.tier),
    [3],
  )
  assert.equal(equipmentTotals(g).missing, 2)
  parts.horseshoe.manual = { speed: 0, turn: 4.2 }
  assert.equal(equipmentTotals(g).combined.speed, 150)
  assert.equal(equipmentTotals(g).combined.turn, 134.2)
  assert.equal(equipmentTotals(g).manual, 1)
  delete parts.champron
  assert.equal(equipmentTotals(g).effects.length, 0)
})

test('manual skill bonuses retain their units and cannot inject combat stats or cross-category bonuses', () => {
  const b = blank()
  b.lifeGear = {
    ...emptyLifeGear,
    claw: true,
    knots: ['Cooking'],
    tools: {
      'Cooking.clothes': { id: 705037, level: 18, extra: { cookTime: -1.5 } },
      'Fishing.float': {
        id: utilityListings['Fishing.float'][0][0],
        level: 10,
        extra: { rareFish: 5, autoFish: -12 },
      },
    },
  }
  const s = calculate(b)
  assert.equal(s.stats.cookTime, -3.5)
  assert.equal(s.stats.autoFish, -12)
  assert.equal(s.stats.rareFish, 5)
  assert.ok(readDocument(documentFor(b, 'build')))
  b.lifeGear.tools['Fishing.float'].extra = { ap: 4 }
  assert.equal(readDocument(documentFor(b, 'build')), null)
  b.lifeGear.tools['Fishing.float'].extra = { gatherRate: 12 }
  assert.equal(readDocument(documentFor(b, 'lifeGear')), null)
})

test('separate life artifact pairs scope common effects to a single skill, preserve combat slots and retain inactive selections', () => {
  const b = templateBuild('life')
  const original = calculate(b)
  const hunting = copyLifePair(b, 'Hunting')
  const harvesting = { artifacts: ['sethra-Gathering', 'sethra-exp'], stones: [764003, 764003, 764003, 766101] }
  assert.deepEqual(lifePairEffects('Hunting', hunting), { huntingMastery: 59 })
  const inactive = { artifacts: ['sethra', ''], stones: [764002, 764002, 764002, 766101] }
  assert.deepEqual(activeLifeStones(inactive), [764002, 764002, 0, 0])
  assert.deepEqual(lifePairEffects('Hunting', inactive), { huntingMastery: 17 })
  // A stone or recipe with a different category must not boost that category
  // when placed in a Hunting setup.
  const mismatched = { artifacts: ['sethra', 'sethra'], stones: [764003, 764003, 764003, 0] }
  assert.deepEqual(lifePairEffects('Hunting', mismatched), { huntingMastery: 14 })
  b.lifeGear = { ...emptyLifeGear, separate: true, pairs: { Hunting: hunting, Gathering: harvesting } }
  const scoped = calculate(b)
  assert.equal(scoped.stats.mastery, original.stats.mastery - 59)
  assert.equal(scoped.stats.huntingMastery, original.stats.huntingMastery + 59)
  assert.ok(scoped.stats.gatheringMastery > original.stats.gatheringMastery)
  // The shared Sethra Life EXP artifact adds 3% to this pair's skill.
  assert.equal(scoped.stats.gatheringExp, original.stats.gatheringExp + 3)
  assert.equal(scoped.stats.fishingMastery, original.stats.fishingMastery)
  assert.deepEqual(readDocument(decode(publicDocumentFor(b, 'lifeGear'))).build.lifeGear, b.lifeGear)
  const combat = templateBuild('blackstar')
  const old = calculate(combat)
  combat.lifeGear = b.lifeGear
  assert.equal(calculate(combat).pve, old.pve)
  assert.deepEqual(copyLifePair(combat, 'Gathering'), { artifacts: ['', ''], stones: [0, 0, 0, 0] })
  b.lifeGear.separate = false
  assert.deepEqual(calculate(b), original)
  b.lifeGear.pairs.Fishing = harvesting
  assert.equal(readDocument(documentFor(b, 'build')), null)
  delete b.lifeGear.pairs.Fishing
  b.lifeGear.pairs.Gathering.stones[0] = 758003
  assert.equal(readDocument(documentFor(b, 'lifeGear')), null)
})
test('all 176 Falasi specialization pairs resolve for the matching hull and the +10 full reference remains separate', () => {
  let cells = 0
  for (const hull of ['Advance', 'Balance', 'Volante', 'Valor']) {
    for (let i = 0; i <= 10; i++) {
      const parts = equipSet("Falasi's", i, hull)
      assert.equal(Object.keys(parts).length, 4)
      const layout = { parts, base: { speed: 100 } }
      assert.ok(shipSchema.safeParse({ hull, layouts: { [hull]: layout } }).success)
      const projected = equipmentTotals(layout, hull)
      assert.equal(projected.missing, 0)
      for (const p of Object.values(parts)) {
        const [k, v, series] = falasi[p.id]
        assert.equal(series.length, 11)
        assert.deepEqual(vehicleBonus(p.id, i), { [k]: series[i][0], [v]: series[i][1] })
        cells++
      }
      assert.equal(projected.complete, i === 10 ? completedFalasi[hull] : undefined)
      assert.equal(projected.combined.speed, 100 + projected.bonuses.speed)
    }
  }
  assert.equal(cells, 176)
  const parts = equipSet("Falasi's", 10, 'Advance')
  const s = equipmentTotals({ parts, base: {} }, 'Advance')
  assert.equal(s.bonuses.speed, 8)
  assert.equal(s.complete.speed, 23)
  assert.equal(vehicleBonus(parts.figurehead.id, 10).weight, 1600)
  assert.equal(vehicleBonus(parts.sail.id, 10).weight, 1600)
  assert.equal(s.bonuses.weight, 3200)
  assert.equal(s.complete.weight, 10500)
  parts.cannon = equipSet("Chiro's", 10, 'Advance').cannon
  assert.equal(equipmentTotals({ parts, base: {} }, 'Advance').complete, undefined)
})

test('silver efficiency quotes only compatible market stages and computes a gross marginal price from the new build', () => {
  const b = blank()
  const request = equipmentQuotes(b)
  assert.ok(request.basic.split(',').includes('12031'))
  assert.ok(request.variants.split(',').includes('11014'))
  const book = { prices: { 12031: 20_000_000, 11014: 5_000_000 }, variants: {} }
  includeVariants(book, [
    { id: 12031, sid: 1, basePrice: 35_000_000, minEnhance: 1, maxEnhance: 1 },
    { id: 11014, sid: 16, basePrice: 100_000_000, minEnhance: 18, maxEnhance: 18 },
  ])
  const { rows, missing } = costOptions(b, book)
  assert.ok(missing > 0)
  assert.equal(rows.length, 6)
  const ap = rankOptions(rows, 'ap', true)
  assert.deepEqual(
    ap.map((r) => [r.gain, r.ratio]),
    [
      [5, 4_000_000],
      [5, 4_000_000],
      [8, 4_375_000],
      [8, 4_375_000],
    ],
  )
  assert.equal(rankOptions(rows, 'aap', true, 20_000_000).length, 2)
  assert.equal(rankOptions(rows, 'aap', true, 19_999_999).length, 0)
  const dp = rankOptions(rows, 'dp', true)
  assert.equal(dp.length, 2)
  assert.equal(dp[0].name, "Red Nose's Armor")
  assert.equal(dp[0].gain, 6)
  assert.equal(dp[0].ratio, 5_000_000 / 6)
  assert.equal(dp[1].name, "TRI: Red Nose's Armor")
  assert.equal(dp[1].gain, 79)
  assert.equal(dp[1].marketUrl, '/market/item/11014/16')
  assert.equal(dp[1].ratio, 100_000_000 / 79)
  assert.equal(
    costOptions(b, { prices: { 12031: -12, 11014: -5000 }, variants: { '12031:1': 0, '12031:2': Infinity } }).rows
      .length,
    0,
  )
  b.gear.ring1 = { key: 'crescent', level: 0, price: 200, custom: { dp: 6 } }
  const change = costOptions(b, book).rows.find((r) => r.slot === 'ring1')
  assert.equal(change.dp, -6)
  assert.equal(change.ap, 3)
  assert.equal(change.price, 35_000_000)
  assert.deepEqual(rankOptions([change], 'ap', true), [])
  assert.equal(rankOptions([change], 'ap', false)[0].ratio, 35_000_000 / 3)
  assert.equal(b.gear.ring1.price, 200)
  assert.equal(change.next.price, undefined)
  assert.deepEqual(calculate(withPiece(b, change.slot, change.next)), change.summary)
})
test('Caphras ranking subtracts already infused levels, ignores personal prices by default and preserves the enhanced item', () => {
  const b = withPiece(blank(), 'chest', { key: 'red', level: 5, caphras: 2, price: 4, custom: { hp: 30 } })
  const quote = { prices: { [caphrasId]: 3000000 }, variants: {}, manual: { caphras: 0 } }
  const { rows } = costOptions(b, quote)
  const c4 = rows.find((r) => r.next.caphras === 4)
  assert.equal(c4.stones, 614)
  assert.equal(c4.price, 614 * 3000000)
  assert.equal(c4.dp, 2)
  assert.equal(c4.next.price, 4)
  assert.equal(c4.next.custom.hp, 30)
  assert.equal(c4.source, 'Market')
  assert.equal(c4.kind, 'Caphras')
  assert.equal(costOptions(b, { ...quote, prices: {} }).rows.length, 0)
  const shared = costOptions(b, quote, true).rows
  assert.ok(shared.length)
  assert.ok(shared.every((r) => r.price === 0 && r.source === 'Shared price'))
})

test('silver swap warnings identify lost and reactivated Dawn crystals and disabled set thresholds', () => {
  const original = templateBuild('sovereign')
  const noSocket = withPiece(original, 'necklace', { key: 'deb-necklace', level: 5 })
  const lost = swapEffects(original, noSocket)
  assert.equal(lost.lost.length, 1)
  assert.match(lost.lost[0], /Necklace.*Dawn/i)
  assert.deepEqual(swapEffects(noSocket, original).gained, lost.lost)
  const noSet = withPiece(original, 'chest', { key: 'red', level: 5 })
  assert.deepEqual(swapEffects(original, noSet).lost, ["Dead God's Armor · 4 pieces"])
  assert.deepEqual(swapEffects(noSet, noSet), { lost: [], gained: [] })
})
test('regional snapshot can be used to rank real base gear without injecting a fallback price for an enhanced piece', () => {
  const b = blank()
  const ids = new Set(equipmentQuotes(b).basic.split(',').map(Number))
  const prices = Object.fromEntries(snapshot.items.filter((i) => ids.has(i.id)).map((i) => [i.id, i.basePrice]))
  const ranking = rankOptions(costOptions(b, { prices, variants: {} }).rows, 'ap', true)
  assert.ok(ranking.length > 0)
  assert.ok(ranking.every((r) => r.kind === 'Purchase' && r.next.level === 0 && r.source === 'Market' && r.price > 0))
  assert.ok(ranking.every((r, i) => !i || r.ratio >= ranking[i - 1].ratio))
  for (const row of ranking) {
    const id = Number(row.marketUrl.split('/')[3])
    assert.equal(row.price, prices[id])
  }
})
test('zone filtering pins favorites, sorts missing caps last and preserves choices through target changes', () => {
  const entries = [
    { name: 'Altinova', region: 'Mediah', ap: 165, dp: 150, level: 57, guide: 1 },
    { name: 'Mirumok', region: 'Kamasylvia', ap: 185, dp: 290, level: 58, cap: 600, guide: 1 },
    { name: 'Ash Forest', region: 'Kamasylvia', ap: 310, dp: 400, level: 63, cap: 1300, guide: 1 },
  ]
  const target = { ...defaultTarget(), favorites: ['Ash Forest'] }
  const s = { sheet: 300, dp: 350, pve: 950 }
  const run = (filter, favorites = target.favorites) =>
    filterZones(s, 62, favorites, filter, entries).map((z) => z.name)
  assert.deepEqual(run({}), ['Ash Forest', 'Altinova', 'Mirumok'])
  assert.deepEqual(run({ known: true }), ['Ash Forest', 'Mirumok'])
  assert.deepEqual(run({ onlyFavorites: true, ready: true }), [])
  assert.deepEqual(run({ region: 'Kamasylvia', query: 'miRu', ready: true }), ['Mirumok'])
  assert.deepEqual(run({ order: 'cap' }, []), ['Mirumok', 'Ash Forest', 'Altinova'])
  assert.deepEqual(run({ order: 'name' }, []), ['Altinova', 'Ash Forest', 'Mirumok'])
  assert.deepEqual(asZone(target, zones[0]).favorites, target.favorites)
  assert.equal(scenarioSchema.safeParse(defaultTarget()).success, true)
  assert.deepEqual(scenarioSchema.parse(target).favorites, target.favorites)
  assert.equal(scenarioSchema.safeParse({ ...target, favorites: ['duplicate', 'duplicate'] }).success, false)
  assert.equal(scenarioSchema.safeParse({ ...target, favorites: ['x'.repeat(151)] }).success, false)
})
test('Agent has a sourced Succession group only, and the Shining Bowl appends tokens without reassigning existing ones', () => {
  assert.equal(combatProfile('Agent', 'Succession').role, 'Skirmisher')
  assert.equal(combatProfile('Agent', 'Awakening').role, undefined)
  assert.equal(combatProfile('Agent', 'Succession').armor, undefined)
  assert.equal(treasures[8].name, 'Remitaronsom’s Lumaloft Lamp')
  assert.equal(treasures[9].name, 'Atanis’s Shining Bowl')
  const b = blank()
  b.treasures = ['8-0', '8-1', '9-0', '9-4']
  assert.deepEqual(readDocument(documentFor(b, 'build')).build.treasures, b.treasures)
  b.treasures.push('9-5')
  assert.equal(readDocument(documentFor(b, 'build')), null)
  const prices = { 54018: 1000, 54017: 600, 5406: 100, 5205: 200, 6656: 80, 9057: 90 }
  assert.deepEqual(bowlQuotes.basic.split(',').map(Number).sort(), Object.keys(prices).map(Number).sort())
  const shared = 100 * 100 + 100 * 200 + 50 * 80 + 30 * 90
  assert.deepEqual(
    jarCosts(prices).map((row) => row.total),
    [5000 * 1000 + shared, 8000 * 600 + shared],
  )
  delete prices[54018]
  assert.deepEqual(
    jarCosts(prices).map((row) => row.total),
    [undefined, 8000 * 600 + shared],
  )
  delete prices[6656]
  assert.deepEqual(
    jarCosts(prices).map((row) => row.missing),
    [2, 1],
  )
})
function saved() {
  const b = templateBuild('season', 'saved')
  b.notes = 'Private notes'
  b.gear.main.price = 888888
  b.lifeGear = {
    orb: 5,
    claw: true,
    knots: ['Farming'],
    tools: { 'Fishing.float': { id: utilityListings['Fishing.float'][0][0], level: 8, exp: 12 } },
  }
  b.horse = { base: { speed: 152 }, parts: equipSet('Granverre', 10) }
  b.ship = {
    hull: 'Volante',
    layouts: {
      Volante: { base: { speed: 110 }, parts: equipSet("Falasi's", 2, 'Volante') },
      Advance: { base: {}, parts: equipSet("Chiro's", 10, 'Advance') },
    },
  }
  b.nodeWar = { totals: { hp: 6800 }, limits: { crit: 0 }, skills: { hp: 100 } }
  return b
}
test('legacy saves and all four optional preset sections round-trip with strict, isolated payloads', () => {
  const old = blank()
  assert.deepEqual(readDocument(decode(documentFor(old, 'build'))).build, old)
  const b = saved()
  const data = { active: b.id, builds: [old, b] }
  assert.deepEqual(readLibrary(decode(data)), data)
  assert.deepEqual(readDocument(decode(documentFor(b, 'build'))).build, b)
  for (const key of utilityParts) {
    assert.ok(presetPaths[key].startsWith('/character/default/'))
    const doc = decode(publicDocumentFor(b, key))
    assert.deepEqual(Object.keys(doc.payload), [key])
    assert.doesNotMatch(JSON.stringify(doc), /Private notes|888888/)
    const imported = readDocument(doc)
    assert.equal(imported.part, key)
    assert.deepEqual(imported.build[key], b[key])
    const result = mergePreset(old, imported.build, key)
    assert.equal(result.canApply, true)
    assert.deepEqual(result.build, { ...old, [key]: b[key] })
    assert.equal(mergePreset(b, old, key).canApply, false)
    const missing = decode(doc)
    delete missing.payload[key]
    assert.equal(readDocument(missing), null)
    doc.payload.gear = b.gear
    assert.equal(readDocument(doc), null)
    assert.ok(readDocument(decode(documentFor(old, key))))
  }
})
test('rejects invalid fittings, cross-hull data, equipment levels, repeated knots and non-qualifying cap exceptions', () => {
  for (const edit of [
    (b) => (b.horse.parts.champron = b.horse.parts.stirrups),
    (b) => (b.horse.parts.champron.manual = { weight: 15 }),
    (b) => (b.horse.parts.champron.level = 11),
    (b) => (b.horse.base.speed = NaN),
    (b) => (b.horse.base.speed = -1),
    (b) => (b.horse.base.god = 3),
    (b) => (b.ship.layouts.Volante.parts.sail = b.ship.layouts.Advance.parts.sail),
    (b) => (b.ship.layouts.Volante.base.hp = Infinity),
    (b) => (b.ship.layouts.Advance.parts.cannon.id = 123456),
    (b) => (b.ship.layouts.Advance.parts.cannon.manual = { stamina: 5 }),
    (b) => (b.ship.hull = 'Unknown'),
    (b) => b.lifeGear.knots.push('Farming'),
    (b) => (b.lifeGear.orb = 16),
    (b) => (b.lifeGear.tools['Fishing.float'].id = 705517),
    (b) => (b.lifeGear.tools['Fishing.float'].exp = -5),
    (b) => (b.lifeGear.tools['Cooking.invalid'] = { id: 1, level: 0 }),
    (b) => (b.nodeWar.limits.ap = -1),
    (b) => (b.nodeWar.skills.ap = 50),
    (b) => (b.nodeWar.totals.hp = 1_000_001),
    (b) => (b.nodeWar.limits.typo = 50),
  ]) {
    const b = saved()
    edit(b)
    assert.equal(readDocument(documentFor(b, 'build')), null, edit.toString())
    assert.equal(readLibrary({ active: b.id, builds: [b] }), null, edit.toString())
  }
})
