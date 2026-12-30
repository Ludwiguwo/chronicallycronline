import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import 'tsx/esm'

const {
  classPassives,
  commonPassives,
  guildPassives,
  passiveEffects,
  describePassive,
  rankBonuses,
  setRanks,
  learnedRank,
} = await import('../src/features/gear/characterPassives.ts')
const { guildFame, plannerClassOrder, preferredSpec } = await import('../src/features/gear/character.ts')
const guest = JSON.parse(readFileSync(new URL('../docs/sources/gear-passive-ranks.json', import.meta.url)))
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const tip = (stats) =>
  passiveEffects(stats)
    .map(({ label, value, suffix }) => label + ':' + value + suffix)
    .join('\n') || 'None'

test('all rank tooltips match the public level, art, unit, value and stat order for 32 classes', () => {
  let total = 0
  for (const cls of plannerClassOrder) {
    const rows = [...commonPassives, ...classPassives[cls]].map(({ name, key, ranks }) => [
      name,
      key,
      ranks.map(({ level, reward }) => 'Lv. Required:' + level + '\n' + tip(reward)),
    ])
    const [count, hash] = guest.classes[cls]
    assert.equal(
      rows.reduce((sum, r) => sum + r[2].length, 0),
      count,
    )
    assert.equal(digest(rows), hash, cls)
    total += count
  }
  assert.equal(total, 1183)
})

test('learning one rank at a time gives 920 cumulative tooltips and stops at the last rank', () => {
  let total = 0
  for (const cls of plannerClassOrder) {
    const b = { cls, spec: preferredSpec(cls), level: 75 }
    const skills = cls === 'Warrior' ? [...commonPassives, ...classPassives[cls]] : classPassives[cls]
    const rows = skills.map((skill) => {
      const values = []
      for (let i = 0; i <= skill.ranks.length; i++) {
        const count = learnedRank(b, skill)
        assert.equal(count, i)
        values.push(tip(rankBonuses(skill, count)))
        b.passives = setRanks(b, [skill], count + 1)
      }
      assert.equal(learnedRank(b, skill), skill.ranks.length)
      return [skill.name, values]
    })
    const [, , count, hash] = guest.classes[cls]
    assert.equal(
      rows.reduce((sum, r) => sum + r[1].length, 0),
      count,
    )
    assert.equal(digest(rows), hash, cls)
    total += count
  }
  assert.equal(total, 920)
})

test('all 25 guild ranks and ten cumulative fame thresholds use the observed gains', () => {
  const results = guildPassives.flatMap((p) =>
    p.ranks.map((_, i) => [p.key, i + 1, describePassive(rankBonuses(p, i + 1), ': ')]),
  )
  assert.deepEqual(results, guest.guild)
  for (const [i, entry] of guildFame.entries()) {
    const [label, count] = guest.fame[i]
    const [amount, name, gain] = label.split('\n')
    assert.equal(amount, entry.min / 1000 + 'K')
    assert.equal(name, entry.name.replaceAll('’', "'"))
    assert.equal(count, guildFame.filter((row) => row.min <= entry.min).length)
    assert.equal(describePassive(entry.stats) || 'None', gain)
  }
})
