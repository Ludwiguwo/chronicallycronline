import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { classNames } = await import('../src/lib/classes.ts')
const { blankBuild, calculate, withClass, withSpecialization, applyPart } = await gear('build')
const { documentFor, publicDocumentFor, readDocument, readLibrary } = await gear('validation')
const { treasures, guildFame, trades } = await gear('character')
const {
  journalBonuses,
  journalTotals,
  activeJournalPages,
  selectJournalPages,
  journals,
  bartaliChapters,
  bartaliPages,
  questPages,
  journalPages,
  journalSchema,
} = await gear('characterJournals')
const {
  passiveBonuses,
  classPassives,
  commonPassives,
  guildPassives,
  rankBonuses,
  learnableRanks,
  learnedRank,
  setRanks,
  guildRanks,
  passiveSchema,
  describePassive,
} = await gear('characterPassives')
const { fitnessBonuses, lifeGrade, masteryFromLevel, updateLifeRank } = await gear('characterProgress')
const { collectionProgress, treasureCards, toggleTreasure, treasureQuotes, partLabel } =
  await gear('characterTreasures')
const { statKeys } = await gear('stats')
const blank = () => blankBuild('Test', 'character')
const decode = (b, share = false) =>
  readDocument(JSON.parse(JSON.stringify((share ? publicDocumentFor : documentFor)(b, 'build'))))?.build
const allPages = journalPages.map((p) => p.key)

test('a current build and an earlier series-based save coexist in one library and survive full shares', () => {
  const legacy = {
    ...blank(),
    id: 'old',
    fitness: [20, 40, 60],
    journal: ['bartali', 'kzarka'],
    treasures: ['3-2', '9-4'],
  }
  const b = {
    ...blank(),
    character: 'Test character',
    notes: 'Build notes',
    spec: 'Succession',
    level: 62,
    fame: 900000,
    journal: allPages,
    fitness: [30, 30, 30],
    fitnessOn: true,
    treasures: treasureCards.flatMap((card) =>
      card.stages ? [card.tokens[1]] : [...card.tokens, ...card.additional.map((m) => m.key)],
    ),
  }
  b.passives = setRanks(b, [...commonPassives, ...guildPassives, ...classPassives[b.cls]], 'max')
  Object.assign(b, updateLifeRank(b.life, undefined, 0, 180))
  const library = { active: b.id, builds: [legacy, b] }
  assert.deepEqual(readLibrary(JSON.parse(JSON.stringify(library))), library)
  for (const build of library.builds) {
    const shared = decode(build, true)
    assert.deepEqual(shared, build)
    assert.deepEqual(calculate(shared), calculate(build))
  }
})

test('81 family rewards reconcile with character stats, keeping the four inventory slots separate', () => {
  assert.deepEqual(
    bartaliChapters.map((row) => row.pages.length),
    [3, 7, 5, 4, 4, 6, 4, 6, 4, 5, 5, 4, 6, 4, 4],
  )
  assert.equal(bartaliPages.length, 71)
  assert.equal(questPages.length, 10)
  assert.equal(new Set(allPages).size, 81)
  assert.deepEqual(journalTotals(allPages), {
    hp: 1000,
    stamina: 438,
    sheet: 10,
    accuracy: 29,
    inventory: 4,
    dp: 10,
    dr: 10,
    eva: 8,
    weight: 28,
  })
  assert.deepEqual(journalBonuses(questPages.map((p) => p.key)), { dp: 4, dr: 4, sheet: 4, hp: 123 })
  assert.deepEqual(journalBonuses(['b2.4']), {})
  const b = blank()
  const original = calculate(b)
  const next = calculate({ ...b, journal: allPages })
  assert.deepEqual([next.ap - original.ap, next.aap - original.aap, next.dp - original.dp], [10, 10, 10])
  assert.equal(next.stats.hp - original.stats.hp, 1000)
  assert.equal(next.stats.dr - original.stats.dr, 10)
  assert.equal('inventory' in next.stats, false)
})

test('old journal series expand only on edit and can never stack with a page from the same series', () => {
  const keys = journals.map((j) => j.key)
  assert.deepEqual(journalBonuses(keys), { sheet: 10, dp: 10, hp: 143 })
  assert.equal(activeJournalPages(keys).size, 81)
  assert.deepEqual(journalBonuses([...keys, 'k.2', 'ann.1', 'b1.1']), journalBonuses(keys))
  const changed = selectJournalPages(keys, [questPages[1]], false)
  assert.equal(changed.includes('bartali'), true)
  assert.equal(changed.includes('kzarka'), false)
  assert.equal(activeJournalPages(changed).size, 80)
  assert.deepEqual(journalTotals(changed), { sheet: 10, dp: 10, hp: 103, dr: 1 })
  const restored = selectJournalPages(changed, [questPages[1]], true)
  assert.equal(journalTotals(restored).hp, 123)
  assert.deepEqual(new Set(selectJournalPages(restored, journalPages, true)), new Set(allPages))
  assert.deepEqual(selectJournalPages(keys, journalPages, false), [])
  assert.deepEqual(decode({ ...blank(), journal: keys }).journal, keys)
  for (const journal of [['bartali', 'b2.1'], ['main', 'mother.1'], ['b2.1', 'b2.1'], ['b15.5'], ['unknown']]) {
    assert.equal(journalSchema.safeParse(journal).success, false)
    assert.equal(decode({ ...blank(), journal }), undefined)
  }
})

test('fitness tiers preserve old reference-only builds, half LT and finite values at and beyond level 50', () => {
  const points = [
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 2],
    [2, 10, 10, 25, 4],
    [9, 80, 80, 200, 18],
    [10, 90, 90, 225, 19],
    [11, 100, 95, 250, 20],
    [19, 180, 135, 330, 28],
    [20, 190, 140, 370, 29],
    [28, 270, 180, 450, 37],
    [29, 280, 190, 475, 38.5],
    [30, 290, 200, 500, 40],
    [40, 390, 250, 600, 40],
    [49, 480, 295, 780, 40],
    [50, 490, 300, 800, 40],
    [100, 490, 300, 800, 40],
  ]
  for (const [n, hp, resource, stamina, weight] of points) {
    assert.deepEqual(fitnessBonuses([n, n, n]), { hp, resource, stamina, weight }, 'Level ' + n)
  }
  const b = decode({ ...blank(), fitness: [30, 29, 100] })
  assert.deepEqual(calculate(b).sources.Fitness, {})
  assert.deepEqual(calculate({ ...b, fitnessOn: true }).sources.Fitness, {
    stamina: 500,
    weight: 38.5,
    hp: 490,
    resource: 300,
  })
  assert.equal(decode({ ...b, fitnessOn: 1 }), undefined)
})

test('life ranks round-trip Beginner 0 through Guru 100 while raw mastery remains editable', () => {
  for (const [level, mastery] of [
    [0, 0],
    [1, 0],
    [2, 15],
    [10, 55],
    [11, 60],
    [20, 150],
    [40, 350],
    [41, 355],
    [50, 400],
    [80, 550],
    [81, 555],
    [130, 800],
    [180, 800],
  ]) {
    assert.equal(masteryFromLevel(level), mastery)
  }
  for (let n = 0; n <= 180; n++) {
    const displayed = lifeGrade(masteryFromLevel(n), n)
    assert.equal(displayed.start + displayed.level, n)
    assert.ok(displayed.level <= displayed.max)
  }
  assert.equal(lifeGrade(810, 180), undefined)
  assert.equal(lifeGrade(310, 180).name, 'Professional')
  assert.equal(lifeGrade(800).level, 50)
  const b = blank()
  const edit = updateLifeRank(b.life, b.lifeRanks, 10, 180)
  assert.equal(b.life[10], 0)
  assert.equal(edit.life[10], 800)
  assert.equal(edit.life.length, trades.length)
  assert.equal(decode({ ...b, ...edit }).lifeRanks[10], 180)
  assert.equal(decode({ ...b, lifeRanks: edit.lifeRanks.toSpliced(1, 1, 181) }), undefined)
  assert.equal(decode({ ...b, lifeRanks: [10] }), undefined)
})

test('each class can learn every eligible rank and only its own passive effects are counted', () => {
  assert.deepEqual(Object.keys(classPassives).sort(), [...classNames].sort())
  assert.equal(classNames.length, 32)
  for (const cls of classNames) {
    const b = { ...blank(), cls, level: 62, spec: 'Succession' }
    const skills = [...commonPassives, ...classPassives[cls]]
    assert.equal(new Set(skills.map((s) => s.key)).size, skills.length, cls)
    b.passives = setRanks(b, skills, 'max')
    assert.deepEqual(decode(b).passives, b.passives)
    for (const skill of skills) {
      assert.equal(learnedRank(b, skill), skill.ranks.length)
      for (const [i, rank] of skill.ranks.entries()) {
        assert.ok(rank.level >= (skill.ranks[i - 1]?.level ?? 1))
        assert.ok(learnableRanks({ ...b, level: rank.level - 1 }, skill) <= i)
        assert.ok(learnableRanks({ ...b, level: rank.level }, skill) > i)
        assert.ok(
          Object.keys(rank.reward).every((k) => statKeys.includes(k)),
          cls + ' ' + skill.name,
        )
        assert.ok(describePassive(rank.reward).length > 0)
      }
    }
    assert.deepEqual(calculate(b).sources['Passive skills'], passiveBonuses(b))
  }
  const wizard = classPassives.Wizard.find((s) => s.name === 'Magic Power Boost')
  const witch = classPassives.Witch.find((s) => s.name === 'Magic Power Boost')
  assert.equal(wizard.key, witch.key)
  assert.deepEqual(rankBonuses(wizard, 1), { ap: 29 })
  assert.deepEqual(rankBonuses(witch, 1), { ap: 24 })
  assert.deepEqual(passiveBonuses({ ...blank(), passives: { [wizard.key]: 1 } }), {})
})

test('at level 15 a previously learned rank can be removed one step at a time and cannot be trained again', () => {
  const b = { ...blank(), spec: 'Succession', level: 62 }
  const skills = [...commonPassives, ...classPassives.Warrior]
  const infinite = commonPassives[0]
  b.passives = setRanks(b, skills, 'max')
  b.level = 15
  const passiveHP = () => calculate(b).sources['Passive skills'].hp
  assert.equal(learnableRanks(b, infinite), 0)
  assert.equal(learnedRank(b, infinite), 6)
  assert.equal(passiveHP(), 1000)
  b.passives = setRanks(b, [infinite], 5)
  assert.equal(passiveHP(), 800)
  b.passives = setRanks(b, [infinite], 6)
  assert.equal(learnedRank(b, infinite), 5)
  b.passives = setRanks(b, skills, 'max')
  assert.deepEqual(skills.map((p) => learnedRank(b, p)), [5, 5, 1, 5, 1, 5])
  assert.equal(passiveHP(), 575)
  b.passives = setRanks(b, skills, 0)
  assert.equal(b.passives, undefined)
  b.passives = setRanks(b, skills, 'max')
  assert.deepEqual(skills.map((p) => learnedRank(b, p)), [0, 0, 0, 5, 0, 0])
})

test('style edits clear Prime ranks, level edits keep learned ranks and class edits retain guild passives', () => {
  const b = { ...blank(), spec: 'Succession', level: 62 }
  const skills = [...commonPassives, ...classPassives.Warrior]
  b.passives = setRanks(b, [...guildPassives, ...skills], 'max')
  assert.deepEqual(passiveBonuses(b), {
    hp: 1100,
    dr: 40,
    attackSpeed: 10,
    monster: 15,
    accuracy: 128,
    special: 1,
    ap: 5,
    eva: 20,
    hiddenEva: 20,
  })
  const awake = { ...b, spec: 'Awakening' }
  assert.equal(passiveBonuses(awake).dr, 25)
  assert.equal(passiveBonuses({ ...awake, level: 61 }).special, 1)
  const prime = classPassives.Warrior.at(-1)
  const switched = withSpecialization(b, 'Awakening')
  assert.equal(switched.passives[prime.key], undefined)
  assert.equal(passiveBonuses(withSpecialization(switched, 'Succession')).dr, 25)
  assert.equal(applyPart(b, awake, 'addons').passives[prime.key], undefined)
  assert.equal(learnedRank(b, prime), 5)
  const down = { ...b, level: 57 }
  assert.equal(passiveBonuses(down).dr, 40)
  assert.deepEqual(skills.map((p) => learnedRank(decode(down), p)), [6, 5, 1, 20, 1, 5])
  const refreshed = { ...down, passives: setRanks(down, skills, 'max') }
  assert.deepEqual(skills.map((p) => learnedRank(refreshed, p)), [6, 2, 1, 19, 1, 2])
  assert.equal(passiveBonuses(refreshed).dr, 26)
  assert.deepEqual(setRanks(awake, skills, 'max'), b.passives)
  const guildOnly = guildRanks(b.passives)
  assert.deepEqual(setRanks(b, skills, 0), guildOnly)
  assert.deepEqual(withClass(b, 'Ranger').passives, guildOnly)
  assert.deepEqual(withClass(b, 'Warrior').passives, b.passives)
  assert.equal(setRanks(b, [...guildPassives, ...skills], 0), undefined)
  for (const passives of [
    { hp: -1 },
    { acc: 6 },
    { invalid: 1 },
    { hap: 1.5 },
    { common_skill_1702: 7 },
    { phm_skill_0591: 21 },
  ]) {
    assert.equal(passiveSchema.safeParse(passives).success, false)
    assert.equal(decode({ ...b, passives }), undefined)
  }
})

test('specialized passive effects keep their units and hidden defense remains a subset of total defense', () => {
  const effects = (cls) => {
    const b = { ...blank(), cls, level: 62, spec: 'Succession' }
    return passiveBonuses({ ...b, passives: setRanks(b, classPassives[cls], 'max') })
  }
  assert.deepEqual(effects('Shai'), { gatheringExp: 5, alchemyExp: 5 })
  assert.deepEqual(effects('Seraph'), { hp: 500, attackSpeed: 10, dr: 10, hiddenDr: 10 })
  assert.deepEqual(effects('Wizard'), { ap: 41, castSpeed: 10, crit: 4, dr: 2, eva: 10, hiddenEva: 8 })
  assert.deepEqual(effects('Agent'), { ap: 32, critDmg: 10, stamina: 100 })
  assert.equal(effects('Nova').hpRegen, 45)
  assert.equal(effects('Woosa').hpRegen, 150)
  assert.equal(effects('Maehwa').ignoreStun, 5)
  assert.equal(effects('Corsair').underwater, 20)
  assert.equal(describePassive({ eva: 20, hiddenEva: 20 }), 'Hidden Evasion +20')
})

test('guild fame has ten cumulative thresholds and grants no permanent stats for enhanced active skills', () => {
  assert.deepEqual(
    guildFame.map((f) => f.min / 1000),
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900],
  )
  const fame = (n) => calculate({ ...blank(), fame: n }).sources['Guild fame']
  assert.deepEqual(fame(99999), {})
  assert.deepEqual(fame(599999), { combatExp: 100, lifeExp: 50 })
  assert.deepEqual(fame(900000), { combatExp: 100, lifeExp: 50, drop: 20, mastery: 50, weight: 100, monster: 8 })
})

test('treasure count excludes Other, keeps legacy ordinals and preserves independent milestones', () => {
  const byId = (id) => treasureCards.find((c) => c.item.id === id)
  const start = collectionProgress([])
  assert.deepEqual([start.total, start.collected, start.percent], [13, 0, 0])
  assert.deepEqual(
    ['PvE', 'Life', 'PvP', 'Other'].map((k) => start.cards.filter((c) => c.kind === k).length),
    [6, 6, 1, 5],
  )
  const allTokens = treasureCards.flatMap((c) => [...c.tokens, ...c.additional.map((m) => m.key)])
  assert.deepEqual(allTokens.sort(), treasures.flatMap((t, i) => t.pieces.map((_, j) => i + '-' + j)).sort())
  const materials = treasureCards.flatMap((c) => c.additional.filter((m) => m.item))
  assert.equal(new Set(materials.map((m) => m.item.id)).size, 11)
  for (const m of materials) assert.equal(m.item.name, m.name.replaceAll('’', "'"), m.key)
  assert.deepEqual(byId(16019).tokens, ['3-0', '3-2', '3-1', '3-3'])
  assert.deepEqual(byId(12034).tokens, ['4-0', '4-1', '4-2', '4-4', '4-3'])
  assert.deepEqual(byId(16016).tokens, ['2-2', '2-0', '2-1'])
  assert.deepEqual(treasureQuotes, { basic: '40770,40771', variants: '' })
  assert.equal(partLabel(byId(890566), byId(890566).parts[0], 0), 'Crystal of Flavor ×1,000')
  const legacy = ['0-0', '0-1', '0-2', '9-3', '9-4']
  const marked = toggleTreasure(legacy, byId(40770))
  assert.deepEqual(legacy, ['0-0', '0-1', '0-2', '9-3', '9-4'])
  assert.deepEqual(toggleTreasure(marked, byId(40770)), legacy)
  assert.deepEqual(toggleTreasure(legacy, byId(40770), '9-1'), legacy)
  assert.deepEqual(toggleTreasure(legacy, byId(890566), '9-3'), ['0-0', '0-1', '0-2', '9-4'])
  assert.equal(collectionProgress(marked).percent, 8)
  const full = treasureCards.filter((c) => c.kind !== 'Other').reduce((keys, c) => toggleTreasure(keys, c), legacy)
  assert.equal(collectionProgress(full).collected, 13)
  assert.equal(collectionProgress(full).percent, 100)
  assert.deepEqual(decode({ ...blank(), treasures: full }, true).treasures, full)
  assert.equal(decode({ ...blank(), treasures: ['9-5'] }), undefined)
})

test('the Trina axe stages are mutually exclusive and can both be cleared', () => {
  const axe = treasureCards.find((c) => c.stages)
  const tet = toggleTreasure([], axe, '13-0')
  const pen = toggleTreasure(tet, axe, '13-1')
  assert.deepEqual(tet, ['13-0'])
  assert.deepEqual(pen, ['13-1'])
  assert.equal(collectionProgress(pen).cards.find((c) => c.stages).complete, true)
  assert.equal(collectionProgress(pen).collected, 0)
  assert.deepEqual(toggleTreasure(pen, axe, '13-1'), [])
  assert.deepEqual(toggleTreasure(pen, axe, 'invalid'), pen)
})

test('all 18 treasure cards, 56 sprites and 105 guest clicks preserve the reference order and counts', async () => {
  const { readFile } = await import('node:fs/promises')
  const reference = JSON.parse(await readFile(new URL('../docs/sources/gear-treasure-checks.json', import.meta.url)))
  const label = text => text.replaceAll('’', "'").replaceAll('×', 'x').replaceAll(/(?<=\d),(?=\d)/g, '')
  const cards = treasureCards.map(card => {
    const title = label(card.name)
    const buttons = card.stages
      ? [title + ': TET', title + ': PEN']
      : [title + ': I own the finished treasure', ...card.parts.map((p, i) => label(partLabel(card, p, i)))]
    const icons = [card.item, ...card.parts.map(part => part.item)].map(item => item.iconFile)
    return [title, card.guide ? '/guides/post/' + card.guide : null, icons, buttons]
  })
  assert.deepEqual(cards, reference.cards)
  let keys = []
  for (const [i, j, count, percent, states] of reference.actions) {
    const card = treasureCards[i]
    const key = card.stages ? card.tokens[j] : j ? card.parts[j - 1].key : undefined
    keys = toggleTreasure(keys, card, key)
    const current = collectionProgress(keys)
    const pressed = [
      ...(card.stages ? [] : [current.cards[i].complete]),
      ...(card.stages || card.parts.length ? card.tokens.map(token => keys.includes(token)) : []),
    ]
    assert.deepEqual([current.collected, current.percent, pressed.map(Number).join('')], [count, percent, states], card.name)
  }
  assert.deepEqual(decode({ ...blank(), treasures: keys }, true).treasures, keys)
})
