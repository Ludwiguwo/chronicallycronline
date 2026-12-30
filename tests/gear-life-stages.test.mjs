import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, calculate } = await gear('build')
const { lifeCatalog, lifeItemByKey, lifeItemUrl, lifeOptions, gatheringTools } = await gear('lifeBuilderItems')
const { lifeScores, emptyLifeGear } = await gear('lifeGear')
const { equipLife, lifePiece, lifeTitle, lifeMark, setRates } = await gear('lifeBuilderModel')
const { lifeDetails, lifeDeltas, lifePreviewType } = await gear('lifeBuilderPresentation')
const { railStats, formatStat } = await gear('railModel')

const source = (name) => JSON.parse(readFileSync(new URL('../docs/sources/' + name + '.json', import.meta.url)))
const checks = source('gear-life-checks')
const images = source('planner-artwork')
for (const [id, row] of Object.entries(source('item-sources'))) images['/gear/items/' + id + '.webp'] = row
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const base = { ...blankBuild('Build #3', 'life'), kind: 'life' }
const stats = (b, s = calculate(b)) =>
  railStats(b, s).flatMap((group) => [
    group.name.toUpperCase(),
    ...group.rows.flatMap((row) => [row.name, formatStat(row.value, row.unit)]),
  ])
function itemText(item, level) {
  const { main, lines } = lifeDetails(item, level)
  const sections = []
  if (main.length)
    sections.push(
      ['MAIN STATS', ...main.flatMap((r) => [r.label, r.value + (r.hidden ? '+' + r.hidden + ' hidden' : '')])].join(
        '\n',
      ),
    )
  if (lines.length) sections.push(['ITEM EFFECT', ...lines.flatMap((r) => [r.label, r.amount])].join('\n'))
  return sections
}

test('all seven Lifeskill menu orders match the displayed names, rarity and source artwork', () => {
  let count = 0
  for (const [skill, slot, expected] of checks.menus) {
    const choices = checks.ordering.map((sort) =>
      lifeOptions(slot, skill, sort).map((item) => {
        count++
        const url = images[lifeItemUrl(item)][0]
        return [item.name, url.split('/').at(-1), String(item.grade)]
      }),
    )
    assert.equal(digest(choices), expected, skill + ' ' + slot)
  }
  assert.equal(checks.menus.length, 43)
  assert.equal(count, 235 * 7)
})

test('all Lifeskill picker previews and 1,615 enhancement comparisons use the observed image and grade', () => {
  let total = 0
  for (const [key, expected] of checks.previews) {
    const item = lifeItemByKey.get(key)
    const { main, lines } = lifeDetails(item, item.max)
    const title = lifeTitle(item, item.max)
    const sprite = images[lifeItemUrl(item)][0].split('/').at(-1)
    const body = [
      ...(main.length && item.max ? [lifeMark(item, item.max)] : []),
      ...main.map((r) => r.label + r.value + (r.hidden ? '(+' + r.hidden + ')' : '')),
      ...(lines.length ? ['– Item Effect'] : []),
      ...lines.flatMap((r) => [r.label, r.amount]),
    ]
    for (const family of item.sets)
      for (const count of [2, 4, 6])
        body.push(
          '– ' + family + ' · ' + count + '-Set Effect',
          '1 / ' + count,
          'Life EXP',
          '+' + setRates[family] + '%',
        )
    const stages = item.max ? Array.from({ length: item.max + 1 }, (_, n) => lifeMark(item, n, true)) : []
    const changes = Array.from({ length: item.max }, (_, i) =>
      lifeDeltas(item, 0, i + 1).map((row) => [row.label, row.amount.replace(/\s/g, '')]),
    )
    assert.equal(digest([title, sprite, body, stages, changes]), expected, key)
    assert.doesNotMatch(lifePreviewType(item), /gear_type|_/)
    if (item.slot === 'artifact1') assert.equal(lifePreviewType(item), 'Artifact')
    if (item.slot === 'outfit_armor') assert.equal(lifePreviewType(item), 'Outfit armor')
    total += changes.length
  }
  assert.equal(checks.previews.length, 235)
  assert.equal(total, 1615)
})

test('all 1,850 item stages match the guest Stats column, build badge, main stats and effect text', () => {
  const items = new Set()
  let stages = 0
  for (const [key, skill, total, expected] of checks.stages) {
    const item = lifeItemByKey.get(key)
    assert.equal(item.max + 1, total, key)
    items.add(key)
    const observed = Array.from({ length: total }, (_, level) => {
      stages++
      const lifeGear = equipLife({ ...emptyLifeGear, skill }, skill, item.slot, item, level)
      const b = { ...base, lifeGear }
      const s = calculate(b)
      const scores = lifeScores(b, s).map((row) => String(row.mastery))
      return [stats(b, s), scores.length ? scores : ['Lifeskill'], itemText(item, level)]
    })
    assert.equal(digest(observed), expected, key)
  }
  assert.equal(stages, 1850)
  assert.deepEqual(items, new Set(lifeCatalog.map((x) => x.key)))
})

test('replacing a Lifeskill item keeps the equipped level up to the new maximum', () => {
  for (const [skill, slot] of checks.menus) {
    let g = { ...emptyLifeGear, skill }
    let prior = 0
    for (const item of lifeOptions(slot, skill)) {
      g = equipLife(g, skill, slot, item)
      assert.equal(lifePiece(g, skill, slot).level, Math.min(prior, item.max), item.name)
      g = equipLife(g, skill, slot, item, item.max)
      prior = item.max
    }
  }
})

test('all 64 Gathering tool combinations count one time adjustment and preserve each tool mastery', () => {
  const results = Array.from({ length: 64 }, (_, mask) => {
    let lifeGear = emptyLifeGear
    for (const [index, slot] of gatheringTools.entries())
      if (mask & (1 << index)) {
        lifeGear = equipLife(lifeGear, 'Gathering', slot, lifeOptions(slot, 'Gathering')[0], 0)
      }
    const b = { ...base, lifeGear }
    const time = railStats(b, calculate(b))
      .flatMap((g) => g.rows)
      .find((r) => r.name === 'Gathering Time')
    assert.equal(time.value, !mask ? 3 : mask === 4 ? 14 : 1)
    assert.equal(time.parts.filter((p) => p.name.startsWith('Manos ')).length, mask ? 1 : 0)
    return stats(b)
  })
  assert.equal(digest(results), checks.tools)
})

test('a time display never rounds the underlying effects before combining them', () => {
  const stone = lifeItemByKey.get('sturdy-alchemy-stone-of-life-4')
  const lifeGear = equipLife({ ...emptyLifeGear, skill: 'Cooking' }, 'Cooking', 'alchemy_stone', stone)
  const b = { ...base, lifeGear }
  assert.equal(calculate(b).stats.cookTime, -1.1)
  assert.ok(stats(b).includes('-1.11 sec'))
  assert.match(itemText(stone, 0).join(' '), /-1\.1 sec/)
  const clothes = lifeOptions('armor', 'Cooking')[0]
  assert.ok(stats({ ...b, lifeGear: equipLife(lifeGear, 'Cooking', 'armor', clothes, 20) }).includes('-8.1 sec'))
})

const builds = source('gear-life-builds')
const { masteryFromLevel, fortRepairReduction } = await gear('characterProgress')
const { compareSources } = await gear('comparisonSources')
const { screenshotMasteries } = await gear('screenshot')

test('a shared set and eleven equipped skills retain the public Stats and top three mastery badges after every edit', () => {
  let b = { ...base, lifeGear: emptyLifeGear }
  for (const [action, choice, stage, expected] of builds.mixed) {
    let g = b.lifeGear
    if (action === 'ranks') {
      b = { ...b, life: choice.map(masteryFromLevel), lifeRanks: choice }
      g = { ...g, skill: stage }
    } else if (action === 'select') {
      g = { ...g, skill: choice }
    } else {
      const item = lifeItemByKey.get(choice)
      assert.ok(item, choice)
      g = equipLife(g, g.skill, action, item, stage)
      assert.deepEqual(lifePiece(g, g.skill, action), { key: choice, level: stage })
    }
    b = { ...b, lifeGear: g }
    const s = calculate(b)
    const badges = lifeScores(b, s)
    const visible = badges.slice(0, 3).map((row) => String(row.mastery))
    if (badges.length > 3) visible.push('+' + (badges.length - 3))
    if (!badges.length) visible.push('Lifeskill')
    assert.equal(digest([stats(b, s), visible]), expected, [g.skill, action, choice].join(' '))
  }
  assert.equal(builds.mixed.length, 407)
  assert.equal(Object.keys(b.lifeGear.loadouts).length, 11)
})

test('all 180 ranks and each skill independently contribute to fort repairs at the observed thresholds', () => {
  const ranks = new Set()
  const fresh = blankBuild('Build #1', 'fresh')
  for (const [lifeRanks, repair, expected] of builds.characters) {
    const b = { ...fresh, lifeRanks, life: lifeRanks.map(masteryFromLevel) }
    for (const level of lifeRanks) ranks.add(level)
    assert.equal(digest(stats(b)), expected, 'ranks ' + lifeRanks)
    const row = compareSources(fresh, b).rows.find((r) => r.name === 'Fort Repair Time Reduction')
    assert.equal(row?.right ?? 0, repair)
    if (row) {
      assert.equal(row.lower, true)
      assert.equal(
        row.parts.reduce((sum, p) => sum + p.right, 0),
        repair,
      )
      for (const part of row.parts) assert.ok(images[part.item.art], part.item.name)
    }
  }
  assert.equal(builds.characters.length, 56)
  assert.equal(ranks.size, 180)
  assert.equal(fortRepairReduction(800), 0)
  assert.equal(fortRepairReduction(800, 41), 0)
  assert.equal(fortRepairReduction(800, 180), -4)
})

test('Bartering keeps its own mastery in Stats, the saved build badge and the exported screenshot', () => {
  const { rank, items, scores, mastery, allMastery, screenshotChoices } = builds.bartering
  const b = {
    ...base,
    life: base.life.toSpliced(10, 1, masteryFromLevel(rank)),
    lifeRanks: Array(10).fill(1).concat(rank),
    lifeGear: { ...emptyLifeGear, skill: 'Bartering' },
  }
  assert.deepEqual(lifeScores(b, calculate(b)), [])
  for (const [i, [slot, key, level]] of items.entries()) {
    b.lifeGear = equipLife(b.lifeGear, 'Bartering', slot, lifeItemByKey.get(key), level)
    assert.deepEqual(lifeScores(b, calculate(b)), [{ skill: 'Bartering', mastery: scores[i] }])
  }
  const s = calculate(b)
  assert.equal(s.stats.mastery, allMastery)
  const rows = screenshotMasteries(b, s)
  assert.equal(rows.length, screenshotChoices)
  assert.equal(rows[0].name, 'Bartering Mastery')
  assert.equal(rows[0].value, mastery)
  const extra = { ...b, extra: { barterExp: 15, barterMastery: 30 } }
  const first = screenshotMasteries(extra, calculate(extra))[0]
  assert.equal(first.value, mastery + 30)
  assert.equal(first.exp, 15)
})
