import test from 'node:test'
import assert from 'node:assert/strict'
import { itemById, stageNames, searchItems, startingGrades, benchItems } from '../src/features/enhance/lab/items.ts'
import { sample } from '../src/features/enhance/lab/examples.ts'
import { makeContext, distribution } from '../src/features/enhance/lab/cost.ts'
import { ledger, summarize } from '../src/features/enhance/lab/ledger.ts'
import { ruleKey } from '../src/features/enhance/lab/catalog.ts'
import { luckLabel, combine } from '../src/features/enhance/lab/luck.ts'
import {
  tap,
  transition,
  newResult,
  journalSchema,
  freshLog,
  changeLevel,
  parseClip,
  scoped,
  periods,
} from '../src/features/enhance/lab/journal.ts'

const ctx = makeContext(sample),
  sov = itemById('sovereign-longsword')
const oct = tap(tap({ ...newResult, fs: 320 }, 75, false), 75, true)
const entry = changeLevel(freshLog(sov, 'SEP'), 'OCT', oct)
const valid = (e) => journalSchema.safeParse({ version: 1, entries: [e] }).success

test('current and removed items have distinct, validated instances and known starting grades', () => {
  assert.equal(benchItems.length, 536)
  assert.equal(searchItems('', true).length, 78)
  assert.equal(searchItems('s', false).length, 0)
  assert.equal(searchItems('sovereign', false).length, 24)
  assert.equal(searchItems('Abyssal Crux', false).length, 0)
  assert.equal(searchItems('Evergreen Orb', false).length, 0)
  for (const item of benchItems) {
    const stages = startingGrades(item)
    const log = freshLog(item, stages[0])
    assert.equal(valid(log), true, item.id)
    assert.equal(ledger({ ...log, start: stages.at(-1) }, ctx).rows.length, 0)
    assert.notEqual(freshLog(item, log.start).id, log.id)
    assert.ok(stageNames(item).length >= 2)
  }
  assert.equal(journalSchema.safeParse({ version: 1, entries: [entry, entry] }).success, false)
  assert.equal(valid({ ...entry, start: 'unknown' }), false)
})
test('real OCT at +320 uses the actual stack, independent of planned pricing', () => {
  assert.equal(valid(entry), true)
  const { rows, totals } = ledger(entry, ctx)
  assert.deepEqual(
    rows.map((r) => r.grade),
    ['OCT', 'NOV', 'DEC'],
  )
  assert.equal(rows[0].odds.chance.toFixed(7), '0.0354750')
  assert.equal(Math.round(rows[0].stackCost), 32491436472)
  assert.equal(totals.attempts, 2)
  assert.equal(totals.spent, 13640000000)
  assert.equal(Math.round(totals.expected), 172743218366)
  assert.equal(Math.round(totals.saved), 159103218366)
  assert.equal(luckLabel(totals.luck), 'Top 7%')
  assert.deepEqual([totals.luck.low, totals.luck.high], [5, 48])
  const edited = ledger(entry, { ...ctx, edits: { [ruleKey(sov.choice, rows[0].plan.rule)]: { fs: 350, pity: true } } })
  assert.deepEqual(edited.totals, totals)
  assert.equal(edited.rows[0].plan.fs, 350)
  assert.equal(ledger({ ...entry, start: 'OCT' }, ctx).totals.levels, 0)
  assert.equal(ledger({ ...entry, archived: Date.now() }, ctx).totals.spent, totals.spent)
})
test('pity guarantees, repeated visits, unfinished expenses and missing stacks', () => {
  const growing = freshLog(itemById('stone-destruction'), 'Polished')
  const second = tap(tap(newResult, 2, false), 2, false)
  assert.equal(tap(second, 2, false), second)
  const ended = tap(second, 2, true)
  assert.equal(ended.state, 'pity')
  assert.equal(tap(ended, 2, true), ended)
  const log = changeLevel(growing, 'Sturdy', ended)
  const stone = ledger(log, ctx)
  assert.equal(stone.totals.luck.attempts, 3)
  assert.equal(stone.totals.pities, 1)
  assert.equal(stone.rows[0].stackCost, undefined)
  assert.equal(valid(changeLevel(growing, 'Sturdy', { ...ended, fs: 100 })), false)
  const repeat = { ...ended, state: 'repeat', successes: 2, failures: 3 }
  assert.equal(valid(changeLevel(growing, 'Sturdy', repeat)), true)
  assert.equal(valid(changeLevel(growing, 'Sturdy', { ...repeat, pities: 2 })), false)
  const incomplete = ledger(changeLevel(growing, 'Sturdy', second), ctx)
  assert.equal(incomplete.totals.spent, 0)
  assert.ok(incomplete.rows[0].spent.total > 0)
  assert.equal(incomplete.rows[0].best.attempts, 3)
  const missing = ledger(changeLevel(entry, 'OCT', { ...oct, fs: undefined }), ctx)
  assert.ok(missing.totals.spent > 0)
  assert.equal(missing.totals.luck, undefined)
  const guaranteed = transition({ ...newResult, fs: 360 }, 165, 'pity')
  const nov = ledger(changeLevel(entry, 'NOV', guaranteed), ctx).rows[1]
  assert.equal(nov.attempts, 166)
  assert.equal(nov.spent.items.cron, 165 * nov.plan.rule.crons)
  assert.equal(nov.stackCost, 0)
  assert.equal(summarize([...missing.rows, ...stone.rows]).luck.attempts, 3)
  assert.equal(scoped([entry, log], []).length, 2)
  assert.deepEqual(scoped([entry, log], [entry.id]), [entry])
})
test('dated pity limits do not change current recommendations', () => {
  const item = benchItems.find((i) => i.choice?.family === 'slumbering')
  const r = transition({ ...newResult, limit: 15, fs: 190 }, 15, 'pity')
  const log = changeLevel(freshLog(item, 'PRI'), 'DUO', r)
  assert.ok(valid(log))
  const row = ledger(log, ctx).rows[0]
  assert.deepEqual([row.attempts, row.pity, row.limit], [16, 15, 10])
  assert.equal(valid(changeLevel(log, 'DUO', { ...r, limit: 16 })), false)
  const legacy = searchItems('', true)[0]
  assert.deepEqual(
    periods(legacy.choice.steps[0]).map((p) => p.limit),
    [7, 10, 20],
  )
})
test('convolution includes ties and the full probability of the last click', () => {
  const odds = distribution(() => 0.5, 1)
  const trial = { odds, attempts: 3, times: 2 }
  const luck = combine([trial])
  assert.deepEqual(
    luck.bins.map((b) => b.p),
    [0.25, 0.5, 0.25],
  )
  assert.equal(luck.top, 0.75)
  assert.equal(luck.bottom, 0.75)
  assert.equal(luck.mass, 0.5)
  assert.equal(luck.typical, 1)
  assert.equal(combine([{ odds, attempts: 2, times: 1 }]).bottom, 0.5)
  const large = combine([{ odds: distribution(() => 0.002, 1000), attempts: 240000, times: 500 }])
  assert.equal(large.approximate, true)
  assert.ok(large.bins.length <= 96)
})
test('video URLs are reduced to public IDs and reject ambiguous providers', () => {
  assert.equal(parseClip('https://www.youtube.com/watch?v=abcde12345_&t=3').url, 'https://youtu.be/abcde12345_')
  assert.equal(parseClip('https://www.twitch.tv/user/clip/SomeClip').url, 'https://clips.twitch.tv/SomeClip')
  for (const v of [
    'javascript:42',
    'https://youtube.com.example.org/watch?v=12345678910',
    'https://user@youtu.be/12345678910',
    'https://clips.twitch.tv/embed?clip=a',
    'http://youtu.be/12345678910',
  ])
    assert.equal(parseClip(v), undefined)
})
