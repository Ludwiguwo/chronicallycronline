import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { templateBuild } = await gear('build')
const { buffPresetOrder, selectPresetBuff, garmothPresetCode, readGarmothPreset, readPlannerInput } =
  await gear('presetCodes')
const { publicDocumentFor } = await gear('validation')
const { exampleLoadout, loadoutPatch } = await gear('loadoutPresets')
const { crystalList } = await gear('crystalPicker')
const { crystalOrder, crystalError } = await gear('crystals')
const { buffs } = await gear('consumables')
const { skillGroups } = await gear('loadoutArtwork')
const { addonChoices } = await gear('addonPopularity')
const { addonEffectKeys } = await gear('addonEffects')
const { plannerClassOrder } = await gear('character')
const fixture = JSON.parse(readFileSync('docs/sources/gear-preset-checks.json', 'utf8'))
const digest = (rows) => createHash('sha256').update(JSON.stringify(rows)).digest('hex')
const blank = () => templateBuild('empty', 'transfer', 'Personal build')
function transfer(b, part) {
  const code = garmothPresetCode(b, part)
  assert.ok(code, b.name + ' ' + part)
  const data = JSON.parse(code)
  const saved = readGarmothPreset(data, blank())
  assert.equal(saved?.part, part, code)
  return [data, saved.build]
}

test('the three public preset shapes preserve sparse positions, code IDs and legacy effect tiers', () => {
  const b = blank()
  b.unlocks = { quest: 0, outfit: false, heart: 1 }
  b.notes = 'Private note'
  const example = { name: 'Example Preset', export: '99999902,9692,795,761879' }
  const c = readGarmothPreset(example, b)
  assert.deepEqual(c.build.session.ids, [-16, 9692, 795, -23])
  assert.deepEqual(transfer(exampleLoadout(b, 'consumables'), 'consumables')[0], example)
  const gems = {
    name: 'Upper corners',
    export: { 1: 15672, 3: 15672, 4: 15677, 7: 15677, 15: 15641, 30: 15281, 35: 15282 },
  }
  const crystals = readGarmothPreset(gems, b)
  assert.deepEqual(crystals.build.unlocks, { ...b.unlocks, numberedDawn: true })
  assert.deepEqual(crystals.build.crystals.slice(14, 18), [15672, 0, -1, -4])
  assert.equal(crystals.build.crystals[22], -5)
  assert.deepEqual(transfer(crystals.build, 'crystals')[0], gems)
  const skills = {
    class_id: 5,
    spec: 0,
    name: 'Example Preset',
    addons: { 1: [1733, 14, 20], 2: [1758, 21, 3], 3: [1759, 20, 2], 4: [1748, 20, 29] },
  }
  const alt = readGarmothPreset(skills, b)
  assert.equal(alt.build.cls, 'Warrior')
  assert.equal(alt.build.spec, 'Awakening')
  assert.deepEqual(alt.build.addons[0], {
    skill: 'Solar Flare I',
    tier: 1,
    effects: ['speed', 'shred'],
    effectTiers: [2, 2],
    note: '',
  })
  assert.deepEqual(transfer(alt.build, 'addons')[0], skills)
  assert.deepEqual(transfer(exampleLoadout(b, 'addons'), 'addons')[0], skills)
  assert.equal(b.notes, 'Private note')
  assert.ok(b.crystals.every((x) => x === 0))
  assert.equal(readPlannerInput(publicDocumentFor(b, 'build'), b).build.name, b.name)
})

test('all 23 socket numbers and 185 public choices round-trip without substituting sprite IDs', () => {
  const sockets = [],
    choices = []
  const b = blank()
  for (let i = 0; i < 23; i++) {
    const c = crystalList.find((c) => !crystalError(b.crystals, i, c.id))
    b.crystals[i] = c.id
    const [data, restored] = transfer(b, 'crystals')
    const key = Number(Object.keys(data.export)[0])
    sockets.push([i, key])
    assert.equal(restored.crystals[i], c.id)
    assert.equal(crystalOrder.indexOf(i) + 1, i < 17 ? key : key - 12)
    b.crystals[i] = 0
  }
  for (const crystal of crystalList) {
    const i = b.crystals.findIndex((_, j) => !crystalError(b.crystals, j, crystal.id))
    assert.ok(i >= 0)
    b.crystals[i] = crystal.id
    const [data, restored] = transfer(b, 'crystals')
    choices.push([crystal.name, Object.values(data.export)[0]])
    assert.deepEqual(restored.crystals, b.crystals)
    b.crystals[i] = 0
  }
  assert.equal(choices.length, 185)
  assert.equal(new Set(choices.map((c) => c[1])).size, 185)
  assert.equal(digest(sockets), fixture.sockets)
  assert.equal(digest(choices), fixture.crystals)
})

test('all 902 exported consumables map to the correct rows without exposing prices, notes or inventory', () => {
  const b = blank()
  const rows = []
  b.notes = 'internal'
  for (const item of buffs) {
    b.session.ids = [item.id]
    b.session.inventory[item.id] = 10
    b.session.prices[item.id] = 999888777
    b.session.durations[item.id] = 231
    if ([-5, -6, -7].includes(item.id)) {
      assert.equal(garmothPresetCode(b, 'consumables'), undefined)
      continue
    }
    const [data, restored] = transfer(b, 'consumables')
    assert.deepEqual(Object.keys(data), ['name', 'export'])
    assert.deepEqual(restored.session.ids, [item.id])
    assert.deepEqual(restored.session.prices, {})
    assert.deepEqual(restored.session.inventory, {})
    assert.deepEqual(restored.session.durations, {})
    const patch = loadoutPatch(b, restored, 'consumables')
    assert.equal(patch.session.prices[item.id], 999888777)
    assert.equal(patch.session.inventory[item.id], 10)
    rows.push([item.name, Number(data.export)])
  }
  assert.equal(rows.length, 902)
  assert.equal(new Set(rows.map((r) => r[1])).size, 902)
  assert.equal(digest(rows), fixture.consumables)
})

test('public selections and codes order mixed foods, scrolls and elixirs by their category and exported ID', () => {
  const examples = [
    [[-130, 1152, -101, 508, 699, 505, 712, 504, 669, -1], '43706,627,504,505,508,699,712,669,1356,1152'],
    [
      [
        712, 505, 699, 504, 669, 508, 703, -130, 1152, -101, 506, -134, 509, -1, 821137, 9606, 9301, 25133, -11, -65,
        -174, -23, 25221, 3073, 24214, 25116, -35, -10, -59,
      ],
      '43706,821137,9301,9606,627,699,712,504,505,506,508,509,669,1356,612,1152,761879,100005004,25116,750298,761895,768898,16091,100001510',
    ],
  ]
  for (const [clicks, expected] of examples) {
    const b = blank()
    b.session.ids = clicks.reduce(selectPresetBuff, [])
    const before = [...b.session.ids]
    const [data, restored] = transfer(b, 'consumables')
    assert.equal(data.export, expected)
    assert.deepEqual(restored.session.ids, before)
    assert.deepEqual(buffPresetOrder(before), before)
    assert.deepEqual(b.session.ids, before)
  }
  const b = blank()
  b.session.ids = [-23, 795, 9692, -16]
  assert.equal(transfer(b, 'consumables')[0].export, '99999902,9692,795,761879')
  assert.deepEqual(b.session.ids, [-23, 795, 9692, -16])
  b.session.ids.push(987654321)
  assert.equal(garmothPresetCode(b, 'consumables'), undefined)
})

test('equipping a public rotation keeps resting stats until the user applies the effects', async () => {
  const {calculate} = await gear('build')
  const {railStats} = await gear('railModel')
  const base = {...blank(), cls:'Striker', spec:'Succession'}
  const effects = {class_id:13,spec:1,name:'Effect verification',addons:{
    1:[5372,2,5], 2:[5361,8,11], 3:[5362,14,17], 4:[2491,20,23], 5:[2541,50,53], 6:[2537,56,59],
  }}
  const preset = readGarmothPreset(effects,base).build
  assert.equal(preset.addonsOn,false)
  assert.equal(exampleLoadout(blank(),'addons').addonsOn,false)
  const b = {...base,...loadoutPatch(base,preset,'addons')}
  const stats=(b)=>railStats(b,calculate(b)).flatMap(g=>g.rows.map(r=>[r.name,r.value]))
  assert.deepEqual(stats(b),stats(base))
  const applied={...b,addonsOn:true}
  const before=Object.fromEntries(stats(b)), after=Object.fromEntries(stats(applied))
  assert.equal(after['All Accuracy']-before['All Accuracy'],20)
  assert.equal(after.Evasion-before.Evasion,20)
  assert.equal(after['Damage Reduction']-before['Damage Reduction'],20)
  assert.equal(readPlannerInput(publicDocumentFor(applied,'addons'),base).build.addonsOn,true)
  assert.deepEqual(transfer(preset,'addons')[0],effects)
})

test('each public add-on class, style and skill maps by selection including duplicate Witch rows', () => {
  const b = blank()
  const evidence = []
  for (const cls of plannerClassOrder) {
    b.cls = cls
    const seen = new Set()
    for (const spec of ['Awakening', 'Succession']) {
      b.spec = spec
      for (const { style, skills } of skillGroups(cls, spec)) {
        if (seen.has(style)) continue
        seen.add(style)
        const rows = []
        for (const { name, tier, variant } of addonChoices(cls, style, skills)) {
          b.addons[2] = { skill: name, tier, variant, note: 'Excluded', effects: ['speed', 'shred'] }
          const [data, restored] = transfer(b, 'addons')
          const row = restored.addons[2]
          assert.equal(row.skill, name)
          assert.equal(row.variant, variant)
          assert.equal(row.tier, tier)
          assert.deepEqual(row.effects, ['speed', 'shred'])
          assert.equal(row.note, '')
          assert.equal(restored.cls, cls)
          assert.equal(data.class_id, plannerClassOrder.indexOf(cls))
          assert.deepEqual(Object.keys(data.addons), ['3'])
          rows.push([name, data.addons[3][0]])
        }
        evidence.push([cls, style, rows])
      }
    }
  }
  assert.equal(
    evidence.reduce((total, row) => total + row[2].length, 0),
    1381,
  )
  assert.equal(digest(evidence), fixture.skills)
})
test('every one of the twenty public effects converts in either position and at every tier', () => {
  const b = blank()
  b.cls = 'Sorceress'
  b.spec = 'Awakening'
  const ids = []
  const options = skillGroups(b.cls, b.spec).flatMap(({ style, skills }) => addonChoices(b.cls, style, skills))
  for (let tier = 1; tier <= 3; tier++) {
    const name = options.find((r) => r.tier === tier).name
    const row = []
    for (const key of addonEffectKeys) {
      for (const side of [0, 1]) {
        const effects = ['', '']
        effects[side] = key
        b.addons[4] = { skill: name, tier, effects, note: '' }
        const [data, restored] = transfer(b, 'addons')
        assert.deepEqual(restored.addons[4], b.addons[4])
        if (!side) row.push(data.addons[5][1])
        else assert.equal(data.addons[5][2], row.at(-1))
      }
    }
    ids.push(row)
  }
  assert.equal(digest(ids), fixture.effects)
})

test('invalid exports fail as one unit and custom entries remain available in the original JSON format', () => {
  const b = blank()
  const name = 'Check'
  const skill = { name, class_id: 5, spec: 0 }
  const bad = [
    { name, export: '9692,9693' },
    { name, export: '795,795' },
    { name, export: '-1' },
    { name, export: '9692,0' },
    { name, export: '9692,999999999' },
    { name, export: '1,'.repeat(25000) },
    { name, export: '9692', notes: 'private' },
    { name, export: { 0: 15672 } },
    { name, export: { 18: 15672 } },
    { name, export: { 15: 15672 } },
    { name, export: { 30: 15672 } },
    { name, export: { 1: 15672, 2: 15741, 3: 15672 } },
    { name, export: { 1: 15672, 2: 999999999 } },
    { ...skill, addons: { 7: [1733, 14, 20] } },
    { ...skill, addons: { 1: [1733, 14, 14] } },
    { ...skill, addons: { 1: [1733, 14, 20], 2: [1733, 14, 20] } },
    { ...skill, addons: { 1: [1733, 0, 500] } },
    { ...skill, addons: { 1: [999999999, 0, 0] } },
    { ...skill, addons: { 1: [0, 1, 1] } },
    { ...skill, class_id: 32, addons: {} },
    { ...skill, spec: 3, addons: {} },
    { name: 'a'.repeat(101), export: {} },
    JSON.parse('{"name":"test","export":{"__proto__":15672}}'),
  ]
  for (const input of bad) assert.equal(readPlannerInput(input, b), null, JSON.stringify(input).slice(0, 110))
  b.addons[1] = { skill: 'Custom strike', tier: 2, effects: ['dr', 'speed'], note: 'training' }
  assert.equal(garmothPresetCode(b, 'addons'), undefined)
  const custom = readPlannerInput(publicDocumentFor(b, 'addons'), blank())
  assert.equal(custom.build.addons[1].skill, 'Custom strike')
})

test('all 60 effect labels agree with the picker in tier and display order', async () => {
  const { effectText } = await gear('addonEffects')
  const labels = [1, 2, 3].map((tier) => addonEffectKeys.map((key) => effectText(key, tier)))
  assert.equal(digest(labels), fixture.addonEffects.labels)
})

test('changing preset specialization retains exactly the shared choices and does not compact the six slots', async () => {
  const { specializationAddons } = await gear('loadoutArtwork')
  const { blankAddon } = await gear('addons')
  const { skills: codes } = JSON.parse(readFileSync('src/features/gear/catalog/presetCodes.json', 'utf8'))
  const sample = [],
    unchanged = []
  for (const cls of plannerClassOrder) {
    if (!codes[cls].Succession || !codes[cls].Main) continue
    for (const spec of ['Awakening', 'Succession']) {
      const target = spec === 'Succession' ? 'Awakening' : 'Succession'
      for (const { style, skills } of skillGroups(cls, spec)) {
        const rows = addonChoices(cls, style, skills).map(({ name, tier, variant }) => ({
          skill: name,
          tier,
          variant,
          effects: ['speed', 'dr'],
          note: 'After block',
        }))
        const next = specializationAddons(cls, target, rows)
        for (const [index, row] of rows.entries()) {
          const code = codes[cls][style][index],
            kept = next[index] === row
          if (kept) unchanged.push(row)
          else assert.deepEqual(next[index], blankAddon())
          sample.push([cls, spec, code, row.skill, kept])
        }
      }
    }
  }
  assert.equal(sample.length, fixture.addonTransitions.tested)
  assert.equal(unchanged.length, fixture.addonTransitions.retained)
  assert.equal(digest(sample), fixture.addonTransitions.labels)
  const shared = {
    skill: 'Binding Arrow',
    tier: 2,
    effects: ['speed', 'targetSpeed'],
    effectTiers: [1, 3],
    note: 'Hold the position',
  }
  const manual = { ...shared, skill: 'A manually entered skill' }
  const extra = { ...shared, skill: 'Waltz of Wind I' }
  assert.deepEqual(specializationAddons('Ranger', 'Succession', [shared, extra, manual]), [
    shared,
    blankAddon(),
    manual,
  ])
})
