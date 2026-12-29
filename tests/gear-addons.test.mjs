import assert from 'node:assert/strict'
import { test } from 'node:test'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { classNames } = await import('../src/lib/classes.ts')
const {
  findSkill,
  hasSkillTiming,
  matchesStyle,
  searchSkills,
  skillCatalog,
  skillSources,
  skillSourceURL,
  skillStyle,
} = await gear('skillCatalog')
const {
  addonEffects,
  applyAddonTemplate,
  effects,
  effectDuration,
  legacyEffects,
  skillSuggestions,
  skillTier,
  suggestedTier,
} = await gear('addons')
const { blankBuild, calculate } = await gear('build')
const { publicDocumentFor, readDocument } = await gear('validation')
const { mergePreset } = await gear('presets')

test('each class can fill six slots for every style with independently sourced names', () => {
  assert.deepEqual(Object.keys(skillCatalog).sort(), [...classNames].sort())
  for (const cls of classNames) {
    const rows = skillCatalog[cls]
    const names = rows.map((row) => row.name)
    assert.deepEqual(skillSuggestions[cls], names)
    assert.equal(new Set(names).size, rows.length, cls)
    for (const skill of rows) {
      assert.ok(skill.name.trim() === skill.name && skill.name.length > 0 && skill.name.length <= 80, skill.name)
      assert.equal(findSkill(cls, skill.name), skill, cls + ' ' + skill.name)
      assert.ok(Object.hasOwn(skillSources, skill.source))
      const url = new URL(skillSourceURL(skill.source))
      assert.equal(url.origin, 'https://blackdesert.pearlabyss.com')
      assert.equal(url.searchParams.get('_boardNo'), String(skill.source))
      if (skill.seconds !== undefined) assert.ok(Number.isFinite(skill.seconds) && skill.seconds >= 0)
      if (skill.tier !== undefined) assert.ok([1, 2, 3].includes(skill.tier))
    }
    for (const spec of ['Awakening', 'Succession']) {
      const shown = searchSkills(cls, spec)
      assert.ok(shown.length >= 6, cls + ' ' + spec)
      assert.ok(shown.every((skill) => matchesStyle(skill, cls, spec)))
      assert.ok(
        shown.some((skill) => skill.style === skillStyle(cls, spec)),
        cls + ' ' + spec,
      )
      assert.equal(searchSkills(cls, spec, '', { allStyles: true }).length, rows.length)
      assert.deepEqual(searchSkills(cls, spec, '', { timedOnly: true }), shown.filter(hasSkillTiming))
    }
  }
})

test('the picker follows specialization and leaves other variants discoverable', () => {
  const search = (cls, spec, text, filters) => searchSkills(cls, spec, text, filters).map(({ name }) => name)
  assert.deepEqual(search('Warrior', 'Awakening', 'grave dig'), ['Grave Digging'])
  assert.deepEqual(search('Warrior', 'Succession', 'grave dig'), [])
  assert.deepEqual(search('Warrior', 'Succession', 'grave dig', { allStyles: true }), ['Grave Digging'])
  assert.deepEqual(search('Warrior', 'Succession', 'dusk prime'), ['Prime: Scars of Dusk'])
  assert.deepEqual(search('Agent', 'Awakening', 'wraith'), ['Wraithfire'])
  assert.deepEqual(search('Agent', 'Succession', 'reaper mercy'), ["Prime: Reaper's Mercy"])
  assert.deepEqual(search('Agent', 'Awakening', 'last words'), ['Last Words'])
  assert.deepEqual(search('Dosa', 'Succession', 'taeguk'), ['Prime: Taeguk', 'Taeguk'])
  assert.deepEqual(search('Dosa', 'Awakening', 'wood bend'), ['Wood: Bend'])
  assert.deepEqual(search('Dark Knight', 'Succession', 'legacy'), ['Prime: Spirit Legacy'])
  assert.deepEqual(search('Dark Knight', 'Awakening', 'legacy'), ['Spirit Legacy'])
  assert.deepEqual(search('Dark Knight', 'Succession', 'legacy', { allStyles: true, timedOnly: true }), [
    'Spirit Legacy',
  ])
  for (const cls of ['Shai', 'Archer', 'Scholar', 'Deadeye', 'Wukong', 'Seraph']) {
    assert.equal(skillStyle(cls, 'Awakening'), cls === 'Shai' ? 'Talent' : 'Ascension')
    assert.deepEqual(searchSkills(cls, 'Awakening'), searchSkills(cls, 'Succession'))
  }
})

test('lookup accepts punctuation, case, accented letters and displayed ranks without crossing classes', () => {
  assert.equal(findSkill('Ranger', ' NATURE’S    Tremble III ')?.name, "Nature's Tremble")
  assert.equal(findSkill('Berserker', 'PRIME FIERCE STRIKE iv')?.seconds, 3.5)
  assert.equal(findSkill('Nova', 'Royal Fencing Flèche')?.name, 'Royal Fencing: Fleche')
  assert.equal(findSkill('Kunoichi', 'Prime: Flash Slash IV')?.tier, 2)
  assert.equal(findSkill('Ninja', 'Prime: Flash Slash IV'), undefined)
  assert.equal(findSkill('Warrior', 'My custom skill'), undefined)
  assert.equal(findSkill('toString', 'anything'), undefined)
  assert.deepEqual(searchSkills('__proto__', 'Succession'), [])
})

test('named tiers, cooldown estimates and unknown reuse stay distinct', () => {
  assert.equal(findSkill('Ranger', 'Regeneration').seconds, 7)
  assert.equal(findSkill('Ranger', 'Regeneration').source, 13292)
  assert.equal(findSkill('Maehwa', 'Petal Drill').tier, 1)
  assert.equal(findSkill('Maehwa', 'Flow: Cloud Stab').seconds, 0)
  assert.equal(findSkill('Valkyrie', 'Prime: Sword of Judgment').tier, 2)
  assert.equal(findSkill('Mystic', 'Prime: Fist Fury').seconds, undefined)
  assert.equal(suggestedTier(findSkill('Mystic', 'Prime: Fist Fury')), 2)
  assert.equal(suggestedTier(findSkill('Dark Knight', 'Flow: Spirit Blaze')), 1)
  assert.equal(findSkill('Dark Knight', 'Flow: Spirit Blaze').tier, undefined)
  assert.equal(suggestedTier(findSkill('Berserker', 'Prime: Fearsome Tyrant')), undefined)
  assert.equal(suggestedTier(findSkill('Musa', 'Prime: Carver')), undefined)
  assert.equal(suggestedTier(findSkill('Shai', 'Twirl')), undefined)
  assert.equal(suggestedTier({ seconds: 13, reusable: true }), 2)
  assert.equal(suggestedTier({ seconds: 13, reusable: false }), 3)
  assert.deepEqual(
    [0, 5, 5.1, 12.9, 13].map((n) => skillTier(n, false)),
    [1, 1, 2, 2, 3],
  )
})

test('duration groups distinguish historical timings from removed and per-hit effects', () => {
  for (const [effect, expected] of [
    ['speed', [7, 12, 20]],
    ['back', [5, 7, 10]],
    ['dr', [10, 15, 25]],
    ['targetEva', [7, 10, 12]],
    ['targetMove', [3, 4, 5]],
    ['targetSpeed', [3, 4, 5]],
  ])
    assert.deepEqual(
      [1, 2, 3].map((tier) => effectDuration(effect, tier)),
      expected,
    )
  const noTiming = effects.filter(({ key }) => effectDuration(key, 2) === undefined).map(({ key }) => key)
  assert.deepEqual(noTiming, [...legacyEffects, 'recovery', 'mp', 'downSmash', 'airSmash'])
  assert.equal(effectDuration('speed', 0), undefined)
})

test('templates, saved tiers and skill notes survive public sharing, preset merge and comparison', () => {
  const b = blankBuild('My rotation', 'source')
  b.cls = 'Lahn'
  b.spec = 'Awakening'
  b.addonsOn = true
  b.addons[0] = { skill: 'Eradication', tier: 3, effects: ['critical', 'speed'], note: 'Use after Tailspin' }
  b.addons[1] = { skill: 'Manual skill', tier: 1, effects: ['critical', 'dr'], note: 'Keep my custom name' }
  const before = structuredClone(b.addons)
  const template = applyAddonTemplate(b.addons, 'Monster damage')
  assert.deepEqual(b.addons, before)
  assert.equal(template[0].skill, 'Eradication')
  assert.equal(template[0].tier, 3)
  assert.equal(template[1].note, 'Keep my custom name')
  assert.equal(suggestedTier(findSkill(b.cls, b.addons[0].skill)), 1)
  const exported = JSON.parse(JSON.stringify(publicDocumentFor(b, 'addons')))
  assert.deepEqual(exported.payload.addons, before)
  assert.doesNotMatch(JSON.stringify(exported), /seconds|reusable|_boardNo/)
  const parsed = readDocument(exported)
  const merged = mergePreset(blankBuild('Local', 'local'), parsed.build, 'addons').build
  assert.deepEqual(merged.addons, before)
  assert.equal(merged.spec, b.spec)
  assert.equal(merged.cls, b.cls)
  assert.deepEqual(calculate(merged).stats, calculate(b).stats)
  assert.equal(addonEffects(merged.addons, 62).duplicates, 1)
  assert.equal(addonEffects(merged.addons, 50).stats.dr, undefined)
  assert.equal(calculate({ ...merged, addonsOn: false }).stats.dr, 25)
  assert.equal(calculate(merged).stats.dr, 45)
  exported.payload.addons[0].seconds = 4
  assert.equal(readDocument(exported), null)
})
