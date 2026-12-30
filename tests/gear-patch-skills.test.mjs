import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const read = (path) => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'))
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const { findSkill, searchSkills, skillCatalog } = await gear('skillCatalog')
const { patchSkillForName, skillIconUrl, skillForName, skillKey } = await gear('loadoutArtwork')
const { blankBuild } = await gear('build')
const { loadoutImageRows } = await gear('loadoutImage')
const { garmothPresetCode } = await gear('presetCodes')
const { publicDocumentFor, readDocument } = await gear('validation')
const evidence = read('docs/sources/gear-patch-skills.json')
const sprites = read('src/features/gear/catalog/patchSkills.json')
const artwork = read('docs/sources/planner-artwork.json')

test('each dated PC skill and alias resolves to its exact class image, including share images', () => {
  const b = blankBuild('Skill search', 'test')
  let primary = 0,
    supplemental = 0,
    aliases = 0,
    extra = 0
  const files = new Set()
  assert.equal(evidence.classes.length, 32)
  for (const [cls, url, count, hash, extras] of evidence.classes) {
    assert.match(url, /^https:\/\/bdocodex\.com\/us\/skills\/\w+\/$/)
    b.cls = cls
    assert.equal(skillCatalog[cls].length, count)
    const actual = skillCatalog[cls].map(({ name, aliases: names = [], source }) => {
      const src = skillIconUrl(cls, name)
      const patch = patchSkillForName(cls, name)
      assert.ok(artwork[src], cls + ' ' + name)
      if (patch) {
        assert.equal(skillForName(cls, name), undefined, name)
        assert.equal(src, '/gear/skills/patch/' + patch.sprite + '.webp')
        supplemental++
      } else {
        assert.ok(skillForName(cls, name), name)
        primary++
      }
      b.addons[0].skill = name
      assert.equal(loadoutImageRows(b, 'addons')[0].src, src)
      for (const alias of names) {
        aliases++
        assert.equal(skillIconUrl(cls, alias), src, alias)
        assert.equal(findSkill(cls, alias), findSkill(cls, name))
        assert.ok(searchSkills(cls, 'Awakening', alias, { allStyles: true }).some((r) => r.name === name))
      }
      return [name, names, source, patch?.id ?? null, src]
    })
    assert.equal(digest(actual), hash, cls)
    assert.equal(digest(sprites[cls] ?? []), extras, cls)
    for (const [name, id, sprite, rank] of sprites[cls] ?? []) {
      const label = name + (rank ? ' ' + rank : '')
      const src = '/gear/skills/patch/' + sprite + '.webp'
      assert.equal(skillIconUrl(cls, label), src, label)
      assert.deepEqual(patchSkillForName(cls, label), { id, sprite }, label)
      assert.ok(artwork[src], label)
      files.add(src)
      extra++
    }
  }
  assert.deepEqual(
    { catalog: primary + supplemental, primary, supplemental, aliases, additionalTypedVariants: extra - supplemental },
    evidence.positions,
  )
  assert.deepEqual(
    [...files].sort(),
    Object.keys(artwork)
      .filter((p) => p.startsWith('/gear/skills/patch/'))
      .sort(),
  )
})

test('old patch wording resolves by class while visually similar forms stay distinct', () => {
  for (const cls of ['Witch', 'Wizard']) {
    assert.equal(patchSkillForName(cls, 'Prime: Flame Explosion: Scatter')?.id, 4943)
    assert.equal(findSkill(cls, 'Prime: Flame Explosion: Spread')?.seconds, 9)
    assert.deepEqual(
      searchSkills(cls, 'Succession', 'prime blizzard').map((row) => patchSkillForName(cls, row.name).id),
      [4949, 4950],
    )
    assert.equal(skillIconUrl(cls, 'Prime: Blizzard'), undefined)
  }
  assert.equal(skillIconUrl('Corsair', 'Perilous Waltz'), '/gear/skills/pfw_skill_6701.webp')
  assert.notEqual(skillIconUrl('Maegu', 'Perilous Waltz'), skillIconUrl('Corsair', 'Perilous Waltz'))
  assert.equal(skillIconUrl('Mystic', 'Swirling Sea'), '/gear/skills/pcw_skill_2803.webp')
  assert.equal(findSkill('Dark Knight', 'Seed of Void')?.seconds, 7)
  assert.equal(findSkill('Dark Knight', 'Flow: Darkness Outpouring')?.seconds, 0)
  assert.equal(skillIconUrl('Hashashin', 'Prime: Shadow Splitter'), undefined)
  assert.equal(skillIconUrl('Warrior', 'Ground Roar IV'), '/gear/skills/patch/phm_skill_0219.webp')
  assert.equal(skillIconUrl('Valkyrie', 'Prime: Judgment of Light III'), '/gear/skills/patch/pvw_skill_4148.webp')
  assert.equal(skillIconUrl('Ranger', 'Dusk Slash'), undefined)
  assert.equal(skillIconUrl('Warrior', '../skills/missing.webp'), undefined)
  assert.equal(skillIconUrl('__proto__', 'Dusk Slash'), undefined)
})

test('Wukong punctuation and empowering stay distinct in native exports and never create public eligibility', () => {
  const b = blankBuild('Fighting Buddha', 'test')
  b.cls = 'Wukong'
  for (const name of ['Stretch', 'Crush', 'Hold It', 'Pierce', 'Extend', 'Scorch', 'Impale', "It Ain't Over"]) {
    assert.notEqual(skillKey(name + '!'), skillKey(name + ' I'))
    assert.ok(skillForName('Wukong', name + ' I'))
    assert.equal(skillForName('Wukong', name + '!'), undefined)
    assert.notEqual(skillIconUrl('Wukong', name + '!'), skillIconUrl('Wukong', name + ' I'))
  }
  const names = [
    'Pierce I',
    'Pierce!',
    'Scorch It All!',
    'Fighting Buddha: Scorch It All!',
    'Extend Longer!',
    'Fighting Buddha: Extend Longer',
  ]
  b.addons.forEach((row, i) => (row.skill = names[i]))
  const loaded = readDocument(publicDocumentFor(b, 'addons')).build
  assert.deepEqual(
    loaded.addons.map((row) => row.skill),
    names,
  )
  assert.equal(garmothPresetCode(loaded, 'addons'), undefined)
  assert.deepEqual(
    loadoutImageRows(loaded, 'addons').map((row) => row.src.split('_').at(-1)),
    [9537, 9623, 9662, 9663, 9553, 9629].map((n) => n + '.webp'),
  )
})

test('preset images retain socket order, visible categories, and source effect timing', () => {
  const b = blankBuild('Image order', 'test')
  b.crystals[0] = 15677
  b.crystals[14] = 15672
  const crystalRows = loadoutImageRows(b, 'crystals')
  assert.deepEqual(
    crystalRows.map((r) => r.src),
    ['/gear/items/15672.webp', '/gear/items/15677.webp'],
  )
  b.session.ids = [732, 9692]
  assert.deepEqual(
    loadoutImageRows(b, 'consumables').map((r) => r.detail.split(' · ')[0]),
    ['Cron Meal', 'Elixir (Defensive)'],
  )
  assert.deepEqual(b.session.ids, [732, 9692])
  b.addons[0] = {
    skill: 'Dusk Slash',
    tier: 3,
    effectTiers: [1, 2],
    effects: ['recovery', 'targetMove'],
    note: 'Personal',
  }
  const image = loadoutImageRows(b, 'addons')[0]
  assert.match(image.detail, /Instantly recover .* HP per target +\/ +Movement Speed -5% for 4 sec to target/)
  assert.doesNotMatch(JSON.stringify(image), /Personal/)
})
