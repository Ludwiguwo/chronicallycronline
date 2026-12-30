import 'tsx/esm'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { templateBuild, calculate } = await gear('build')
const { railStats, statTooltip, formatStat } = await gear('railModel')
const { equipmentFor, slotType, equipmentName } = await gear('equipment')
const { setRanks, guildPassives, classPassives, commonPassives } = await gear('characterPassives')
const { journalPages, selectJournalPages } = await gear('characterJournals')
const { selectedPiece } = await gear('equipmentSelection')
const { builderRecipes } = await gear('builderLightstones')
const { stoneTier } = await gear('lightstones')

function item(b, slot, name, level = 0, properties = {}) {
  const type = slotType[slot] ?? slot
  const option = equipmentFor(type, b.cls).find((row) => equipmentName(row, b.cls) === name)
  assert.ok(option, name)
  const piece = { ...selectedPiece(option, b.cls), level, ...properties }
  if (slotType[slot]) b.gear[slot] = piece
  else b.extras = { ...b.extras, [slot]: piece }
}
function warrior(verify) {
  const b = templateBuild('empty', 'trial')
  // Deliberately equip the second earring and offhand first.
  item(b, 'ear2', 'Deboreka Earring')
  item(b, 'ear1', 'Deboreka Earring')
  item(b, 'necklace', 'Deboreka Necklace')
  item(b, 'belt', 'Deboreka Belt')
  item(b, 'ring2', 'Ekleta Ring')
  item(b, 'ring1', 'Deboreka Ring')
  item(b, 'sub', 'Blackstar Shield', 5)
  item(b, 'main', 'Sovereign Longsword', 3)
  item(b, 'helmet', "Griffon's Helmet", 5)
  item(b, 'chest', "Dim Tree Spirit's Armor", 5)
  item(b, 'gloves', "Bheg's Gloves", 5)
  item(b, 'shoes', "Urugon's Shoes", 5)
  verify(b, 'primary')
  item(b, 'main', 'Kzarka Longsword', 5)
  item(b, 'sub', 'Ultimate Rosar Shield', 5)
  const armor = { helmet: 'Helmet', chest: 'Armor', gloves: 'Gloves', shoes: 'Shoes' }
  for (const [slot, name] of Object.entries(armor)) item(b, slot, "Ultimate Fortuna's Luck " + name)
  item(b, 'ear1', 'Moonhushed Ekleta Earring')
  item(b, 'ear2', 'Moonhushed Kharazad Earring')
  item(b, 'belt', 'Duskborne Ekleta Belt')
  item(b, 'ring1', 'Sunstarved Apeiron Ring')
  item(b, 'ring2', 'Clouded Tungrad Ring')
  item(b, 'necklace', 'Dawnbound Kharazad Necklace')
  verify(b, 'cups')
  b.gear.main.caphras = 20
  verify(b, 'cap')
  item(b, 'main', 'Sovereign Longsword', 3, { reforges: [11, 1, 13, 3, 15] })
  item(b, 'awake', 'Dandelion Greatsword')
  verify(b, 'reforge')
  b.journal = selectJournalPages([], journalPages, true)
  verify(b, 'journal')
  const enableAll = () => {
    b.passives = setRanks(b, [...commonPassives, ...guildPassives, ...classPassives.Warrior], 'max')
  }
  enableAll()
  b.fitness = [30, 30, 30]
  b.fitnessOn = true
  b.fame = 900000
  verify(b, 'passive')
  b.level = 75
  b.spec = 'Succession'
  b.life[0] = 800
  b.lifeRanks = [180, ...Array(10).fill(0)]
  enableAll()
  verify(b, 'extended')
  Object.assign(
    b.crystals,
    [
      15666, 15667, 15666, 15677, 15672, 15667, 15666, 15666, 15667, 15667, 15672, 15736, 15665, 15665, 15252, 15677,
      -1, -4, 15261, 15261,
    ],
  )
  verify(b, 'crystals')
  b.session.ids = [-1, 9692, 734, 795]
  verify(b, 'consumables')
  b.artifacts = ['kabua-h', 'marsh-meleeAp']
  item(b, 'alchemy', "Shining Vell's Heart")
  verify(b, 'artifacts')
  b.stones = builderRecipes.find((x) => x.name === 'Deathblow').ids.slice()
  verify(b, 'recipe')
  b.stones = builderRecipes.find((x) => x.name === 'The Wild: Humans').ids.map((id) => stoneTier(id, true))
  verify(b, 'amplified')
  Object.assign(
    b.crystals,
    [
      15677, 15626, 15804, 15805, 15801, 15802, 15689, 15736, 15667, 15253, 15635, 15634, 15602, 15601, 15613, -23, -1,
      -7, -8, 15273, 15274, 15275,
    ],
  )
  verify(b, 'vitality')
  for (const [slot, name] of Object.entries(armor))
    item(b, slot, '[AoS] Resolute ' + name + ' - Damage Reduction', 0, { solare: [1, 2] })
  verify(b, 'arena')
  b.crystals.fill(0)
  Object.assign(
    b.crystals,
    [
      15736, 15667, 15667, 15672, 15677, 15672, 15666, 15666, 15252, 15252, 15253, 15667, 15665, 15251, 0, 0, -1, -7,
      -4, 15262,
    ],
  )
  verify(b, 'mixed')
  b.blessings = { sun: true, moon: true }
  verify(b, 'blessings')
  b.gear.necklace.level = 10
  verify(b, 'necklace')
  for (const slot of ['ring1', 'ring2', 'ear1', 'ear2', 'belt', 'awake'])
    b.gear[slot].level = ['ring2', 'awake'].includes(slot) ? 5 : 10
  verify(b, 'max')
  lifeSequence(b, verify)
}
const { lifeOptions } = await gear('lifeBuilderItems')
const { emptyLifeGear } = await gear('lifeGear')
const { equipLife, setLifeSockets } = await gear('lifeBuilderModel')
function lifeSequence(character, verify) {
  const b = {
    ...templateBuild('empty', 'life'),
    kind: 'life',
    level: character.level,
    spec: character.spec,
    cls: character.cls,
    journal: character.journal,
    passives: character.passives,
    life: character.life,
    lifeRanks: character.lifeRanks,
    fame: character.fame,
    fitnessOn: true,
    fitness: character.fitness,
    lifeGear: { ...emptyLifeGear, skill: 'Gathering' },
  }
  function equip(rows) {
    for (const [slot, name, level] of rows) {
      const skill = b.lifeGear.skill
      const item = lifeOptions(slot, skill).find((x) => x.name === name)
      assert.ok(item, name)
      b.lifeGear = equipLife(b.lifeGear, skill, slot, item, level)
    }
  }
  function recipe(name) {
    const ids = builderRecipes.find((x) => x.name === name).ids.slice()
    b.lifeGear = setLifeSockets(b.lifeGear, b.lifeGear.skill, ids)
  }
  equip([
    ['armor', "Manos Gatherer's Clothes", 20],
    ['artifact1', "Margahan's Artifact", 0],
    ['ring1', 'Preonne Ring', 10],
    ['ring2', 'Preonne Ring', 10],
    ['earring1', 'Preonne Earring', 10],
    ['earring2', 'Preonne Earring', 10],
    ['necklace', 'Preonne Necklace', 10],
    ['belt', 'Preonne Belt', 10],
    ['alchemy_stone', "Shining Khan's Heart: Life", 0],
    ['orb', 'Evergreen Orb', 15],
    ['book', 'Caphras - Journal of Nature', 0],
    ['artifact2', "Sethra's Artifact - Life Skill Mastery", 0],
  ])
  verify(b, 'life')
  equip([
    ['lumberingaxe', 'Manos Lumbering Axe', 20],
    ['fluidcollector', 'Manos Fluid Collector', 20],
    ['hoe', 'Manos Hoe', 20],
    ['pickaxe', 'Manos Pickaxe', 20],
    ['tanningknife', 'Manos Tanning Knife', 20],
    ['butcherknife', 'Manos Butcher Knife', 20],
    ['outfit_armor', "Professional Sailor's Clothes (Costume)", 0],
    ['back', "Lil' Otter Fishing Carrier", 0],
  ])
  verify(b, 'tools')
  recipe('Choice & Focus: Gathering')
  verify(b, 'gathering')
  equip([
    ['ring1', 'Manos Ring', 5],
    ['ring2', 'Floramos Ring', 0],
    ['earring1', 'Geranoa Earring', 5],
    ['earring2', 'Geranoa Earring', 5],
    ['belt', 'Loggia Belt', 5],
    ['necklace', 'Loggia Necklace', 5],
    ['outfit_armor', "Professional Gatherer's Uniform (Costume)", 0],
  ])
  verify(b, 'mixedLife')
  b.lifeGear = { ...b.lifeGear, skill: 'Cooking' }
  equip([
    ['armor', "Manos Cook's Clothes", 20],
    ['artifact1', "Sethra's Artifact - Life EXP", 0],
    ['artifact2', "Margahan's Artifact", 0],
    ['outfit_armor', 'Canape Clothes', 0],
    ['knot', 'Canape Knot', 0],
    ['ladle', 'Manos Ladle', 20],
  ])
  recipe('Fundamentals of Cooking')
  verify(b, 'cooking')
  b.crystals = character.crystals
  b.session = character.session
  verify(b, 'cookingBuffs')
}

// The planner retains a skill image for these generic public labels so
// the player can still identify the rank contribution on keyboard focus.
function parts(row) {
  const tip = statTooltip(row)
  const pieces = tip.parts.map((p) => [
    p.name,
    (p.count > 1 ? '×' + p.count + ':' : '') + formatStat(p.value, row.unit),
    p.grade ?? null,
    p.icon || (p.image && !['Guild Passive', 'Mastery', 'Repair Time'].includes(p.name))
      ? 'art'
      : p.name === 'Journals & Quests'
        ? 'book'
        : '',
  ])
  return [row.name + ':' + formatStat(tip.value, row.unit), ...pieces]
}
function rows(b) {
  return new Map(railStats(b, calculate(b)).flatMap((group) => group.rows.map((row) => [row.name, row])))
}
const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
const checks = JSON.parse(readFileSync(new URL('../docs/sources/gear-stat-sources.json', import.meta.url)))
const { gearItemUrl } = await gear('itemArtwork')
const { crystalIconId } = await gear('crystals')
test('the 292 observed source hovers retain totals, ordering, counts, rarity and artwork after each edit', () => {
  let checked = 0
  warrior((b, stage) => {
    const map = rows(b)
    for (const [name, title, n, digest] of checks.screens[stage]) {
      const row = map.get(name)
      const label = stage + ' · ' + name
      assert.ok(row, label)
      const lines = parts(row)
      assert.equal(lines[0], title, label)
      assert.equal(lines.length - 1, n, label)
      assert.equal(hash(lines), digest, label + ' ' + JSON.stringify(lines))
      checked++
    }
  })
  assert.equal(checked, 292)
})

test('all 25 observed combat families combine matching thresholds in the hover, even in reverse equip order', () => {
  let checked = 0
  for (const [family, { chosen, entries }] of Object.entries(checks.sets)) {
    const b = templateBuild('empty', 'trial')
    for (const [slot, name] of chosen.toReversed()) item(b, slot, name)
    const result = rows(b)
    for (const [stat, reference] of Object.entries(entries)) {
      const row = result.get(stat)
      assert.ok(row, stat)
      const actual = parts(row)
        .slice(1)
        .find((p) => p[0] === reference[0])
      assert.deepEqual(actual, reference, family + ' · ' + stat)
      checked++
    }
  }
  assert.equal(checked, 52)
})
test('mixed sets use the art of the threshold crystal and preserve separate comparison sources', () => {
  let seen = 0
  warrior((b, stage) => {
    if (stage !== 'mixed') return
    const map = rows(b)
    const accuracy = map.get('All Accuracy')
    const hovers = statTooltip(accuracy).parts
    for (const [variant, id] of [
      ['HAN', 15666],
      ['Ultimate', 15252],
    ]) {
      const bonus = hovers.find((p) => p.name === variant + ' Combined Magic Crystal - Macalod: Set')
      assert.equal(bonus.icon, crystalIconId(id))
      assert.equal(bonus.value, 4)
    }
    assert.ok(accuracy.parts.some((p) => p.name === 'HAN Macalod 2-Set'))
    assert.ok(accuracy.parts.some((p) => p.name === 'HAN Macalod 4-Set'))
    assert.ok(map.get('Inventory Slots').parts.every((p) => p.name.startsWith('Igor Bartali')))
    assert.equal(statTooltip(map.get('Inventory Slots')).parts.length, 1)
    for (const row of map.values()) {
      const list = statTooltip(row).parts
      assert.ok(Math.abs(list.reduce((t, p) => t + p.value, 0) - row.value) < 1e-6, row.name)
      for (const source of list) {
        const path = source.icon ? gearItemUrl(source.icon) : source.image
        if (!path) continue
        assert.ok(path.startsWith('/gear/'), source.name)
        assert.ok(existsSync(new URL('../public' + path, import.meta.url)), path)
        seen++
      }
    }
  })
  assert.ok(seen > 100)
})

test('Gathering shows the public raw tool time together with the effective minimum', () => {
  let checked = 0
  warrior((b, stage) => {
    if (!['life', 'tools', 'gathering', 'mixedLife'].includes(stage)) return
    const time = rows(b).get('Gathering Time')
    const tip = statTooltip(time)
    if (stage === 'life') {
      assert.equal(time.value, 3)
      assert.equal(tip.minimum, undefined)
    } else {
      assert.equal(tip.value, -8)
      assert.equal(tip.minimum, 1)
      assert.equal(time.value, 1)
      assert.deepEqual(
        tip.parts.map((x) => [x.name, x.value]),
        [
          ['Base Gathering Time', 3],
          ['Manos Lumbering Axe', -11],
        ],
      )
    }
    assert.equal(
      time.parts.reduce((n, part) => n + part.value, 0),
      time.value,
    )
    checked++
  })
  assert.equal(checked, 4)
})
