import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  activeBuffs,
  buffData,
  caveStatus,
  isEligible,
  readEntries,
  tallySpawns,
  variantRate,
  variants,
} from '../src/features/boss/reports.ts'
import { bossSpawns, day, hour, minute } from '../src/features/boss/schedule.ts'

const now = Date.parse('2026-12-28T21:16:00Z')
const spawn = now - minute
const entry = (id, userId, createdAt, data) => ({
  id,
  userId,
  author: userId,
  region: 'EU',
  createdAt,
  likes: 0,
  liked: false,
  mine: false,
  data,
})
const read = (kind, entries) => readEntries(kind, { entries }, 'EU', now)

test('public reports are validated, scoped and sorted by the server creation time', () => {
  const earlier = entry('id-1', 'abc_123', now - hour, { state: 'open' })
  const latest = entry('id-2', 'other', now, { state: 'closed', unrecognized: 'ignored' })
  const rows = read('golden-pig', [
    earlier,
    latest,
    { ...earlier, id: 'other-region', region: 'NA' },
    latest,
    { ...earlier, id: 'invalid/id' },
    { ...earlier, id: 'future', createdAt: now + 5 * minute },
    { ...earlier, id: 'invalid', data: { state: 'maybe' } },
    null,
    {},
    'junk',
  ])
  assert.deepEqual(
    rows.map((row) => row.id),
    ['id-2', 'id-1'],
  )
  assert.deepEqual(rows[0].data, { state: 'closed' })
  assert.throws(() => readEntries('golden-pig', { err: 'timeout' }, 'EU', now), /Invalid board response/)
})

test('only scheduled appearances and the latest vote per user count toward odds', () => {
  const vote = (id, user, createdAt, boss, form, at = spawn) => entry(id, user, createdAt, { boss, spawn: at, form })
  const reports = read('greater-bosses', [
    vote('1', 'a', now - 200, 'Kzarka', 'normal'),
    vote('2', 'a', now - 100, 'Kzarka', 'greater'),
    vote('3', 'b', now, 'Kzarka', 'normal'),
    vote('4', 'c', now, 'Bulgasal', 'greater'),
    vote('5', 'd', now, 'Kutum', 'normal'), // Real boss, wrong scheduled instant.
    vote('6', 'e', now, 'Kzarka', 'greater', spawn - minute),
    vote('7', 'f', spawn - 100, 'Kzarka', 'greater'),
    vote('8', 'g', now, 'Kzarka', 'greater', now - day - 1),
    vote('9', 'h', now, '__proto__', 'greater'),
    vote('10', 'i', now, 'Kzarka', 'incorrect'),
  ])
  assert.equal(reports.length, 6)
  const calendar = bossSpawns('EU', spawn, now)
  const groups = tallySpawns(calendar, reports)
  assert.equal(groups.length, 2)
  const kzarka = groups.find((row) => row.boss === 'Kzarka')
  assert.deepEqual(
    kzarka.votes.map((v) => v.id),
    ['3', '2'],
  )
  assert.equal(kzarka.result, 'split')
  assert.equal(variantRate(groups, 'Kzarka').rate, null)
  assert.equal(variantRate(groups, 'Bulgasal').rate, 100)
  assert.deepEqual(variantRate(groups, 'Kutum'), { greater: 0, total: 0, rate: null })
  assert.equal(variants.Bulgasal, 'Dark Bonghwang')
  assert.equal(isEligible('toString'), false)
  const extra = vote('11', 'j', now, 'Kzarka', 'greater')
  const decided = tallySpawns(calendar, [extra, ...reports])
  assert.deepEqual(variantRate(decided, 'Kzarka'), { greater: 1, total: 1, rate: 100 })
  assert.ok(tallySpawns(calendar, []).every((row) => row.result === 'unknown'))
})

test('cave reports with no data or stale data never assert a current state', () => {
  const open = entry('op', 'a', now - day, { state: 'open' })
  assert.equal(caveStatus([], now).state, 'unknown')
  assert.equal(caveStatus([], now).estimate, null)
  const stale = caveStatus([open], now)
  assert.equal(stale.state, 'unknown')
  assert.equal(stale.stale, true)
  assert.equal(stale.latest.id, 'op')
  assert.equal(stale.estimate, null)
  assert.equal(caveStatus([open], now - 1).state, 'open')
})

test('the median needs three complete periods and repeat confirmations do not reset the clock', () => {
  const stamp = now - 20 * hour
  const rows = [
    [0, 'closed'],
    [1, 'open'],
    [3, 'closed'],
    [4, 'open'],
    [9, 'closed'],
    [10, 'open'],
    [13, 'closed'],
    [18, 'open'],
    [19, 'open'],
  ].map(([delta, state], i) => entry(String(i), 'a', stamp + delta * hour, { state }))
  const result = caveStatus(read('golden-pig', rows), now)
  assert.equal(result.state, 'open')
  assert.equal(result.samples, 3)
  assert.equal(result.median, 3 * hour)
  assert.equal(result.since, now - 2 * hour)
  assert.equal(result.estimate, now + hour)
  assert.equal(caveStatus(read('golden-pig', rows.slice(1)), now).estimate, null)
})

test('invalid durations, domain names and non-channel reports are rejected', () => {
  const valid = (data) => buffData.safeParse(data).success
  const earth = { buff: 'earth', place: 'Balenos-1', remaining: 180 }
  assert.equal(valid(earth), true)
  for (const remaining of [0, -1, 181, 1.5, '1', NaN]) assert.equal(valid({ ...earth, remaining }), false)
  assert.equal(valid({ ...earth, buff: 'bell' }), false)
  assert.equal(valid({ ...earth, place: '<script>' }), false)
  assert.equal(valid({ ...earth, place: '---' }), false)
  assert.equal(valid({ ...earth, place: '세렌디아-2' }), true)
  assert.equal(valid({ buff: 'edana', place: 'Jordine', remaining: 60 }), true)
  assert.equal(valid({ buff: 'edana', place: 'Balenos-1', remaining: 60 }), false)
  assert.equal(valid({ buff: 'edana', place: 'Jordine', remaining: 61 }), false)
})

test('updated channel timings replace older estimates, overlapping buffs stay separate', () => {
  const rows = read('server-buffs', [
    entry('a', '1', now - 10 * minute, { buff: 'earth', place: 'Balenos-1', remaining: 180 }),
    entry('b', '2', now - 5 * minute, { buff: 'earth', place: 'balenos 1', remaining: 6 }),
    entry('c', '3', now - 5 * minute, { buff: 'sun', place: 'Balenos-1', remaining: 65 }),
    entry('d', '4', now - 10 * minute, { buff: 'earth', place: 'Balenos-2', remaining: 20 }),
  ])
  assert.deepEqual(
    activeBuffs(rows, now).map((row) => row.id),
    ['b', 'd', 'c'],
  )
  assert.deepEqual(
    activeBuffs(rows, now + minute).map((row) => row.id),
    ['d', 'c'],
  )
  assert.deepEqual(activeBuffs(rows, now + hour), [])
})
