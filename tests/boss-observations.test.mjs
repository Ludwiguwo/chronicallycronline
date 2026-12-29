import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { hour, minute, day } from '../src/features/boss/schedule.ts'
import { readEntries, healthData, rulerData } from '../src/features/boss/reports.ts'
const { healthBoard, edanaWeek, rulerBoard } = await import('../src/features/boss/observations.ts')

const time = (stamp) => Date.parse(stamp + 'Z')
const spawn = time('2026-12-28T21:15')
const reading = { boss: 'Kzarka', spawn, channel: 'Balenos-1', status: 'alive', hp: 41 }
const observation = (id, createdAt, data, userId = 'family', region = 'EU') => ({
  id,
  createdAt,
  data,
  userId,
  region,
  author: userId,
  mine: userId === 'family',
  likes: 0,
  liked: false,
})
const read = (kind, now, entries) => readEntries(kind, { entries }, 'EU', now)
const healthAt = (now, rows) => healthBoard('EU', now, read('boss-health', now, rows))

test('HP reports validate localized channels, status and HP as a single observation', () => {
  const valid = (overrides) => healthData.safeParse({ ...reading, ...overrides }).success
  for (const hp of [1, 100, null]) assert.equal(valid({ hp }), true)
  for (const hp of [-1, 0, 0.1, 1.5, 101, '42', Infinity, NaN, undefined]) assert.equal(valid({ hp }), false)
  assert.equal(valid({ status: 'defeated', hp: 0 }), true)
  assert.equal(valid({ status: 'defeated', hp: null }), false)
  assert.equal(valid({ status: 'defeated' }), false)
  assert.equal(valid({ status: 'despawned', hp: null }), true)
  assert.equal(valid({ status: 'despawned', hp: 0 }), false)
  assert.equal(valid({ status: 'maybe' }), false)
  for (const channel of ['', ' ', 'K', 'At<1>', '----', '345', 'A'.repeat(41)]) {
    assert.equal(valid({ channel }), false, channel)
  }
  for (const channel of ['세렌디아-2', 'Olvia (Novice) 1', 'Медия-1']) assert.equal(valid({ channel }), true)
})

test('the scheduled window is inclusive at spawn, exclusive at the deadline, and independent for paired bosses', () => {
  const ends = spawn + 30 * minute
  const rows = [
    observation('early', spawn - 1, reading),
    observation('start', spawn, reading),
    observation('other-boss', spawn, { ...reading, boss: 'Kutum' }),
    observation('other-slot', spawn, { ...reading, spawn: spawn - 100 }),
    observation('wrong-region', spawn, reading, 'other', 'NA'),
    observation('fake', spawn, { ...reading, boss: 'irrelevant' }),
    observation('last', ends - 1, { ...reading, status: 'despawned', hp: null }),
    observation('late', ends, reading),
  ]
  assert.deepEqual(healthAt(spawn - 1, rows).current, [])
  const { current } = healthAt(spawn, rows)
  assert.deepEqual(
    current.map((row) => row.name),
    ['Bulgasal', 'Kzarka'],
  )
  assert.equal(current[0].recent, null)
  assert.equal(current[1].recent.id, 'start')
  assert.equal(healthAt(ends - 1, rows).current[1].recent.id, 'last')
  assert.deepEqual(healthAt(ends, rows).current, [])
  assert.deepEqual(
    healthAt(ends, rows).history.map((row) => row.id),
    ['last', 'start'],
  )
  assert.deepEqual(
    healthAt(spawn + day + 1, rows).history.map((row) => row.id),
    ['last'],
  )
  assert.deepEqual(healthAt(ends + day, rows).history, [])
})

test('newest server receipt wins for exactly 90 seconds, and deleting it reveals the previous receipt', () => {
  const first = observation('one', spawn, reading)
  const second = observation('two', spawn + 5_000, { ...reading, hp: 17, channel: 'Mediah-2' })
  const kill = observation('three', spawn + 10_000, { ...reading, status: 'defeated', hp: 0 }, 'other')
  const rows = [first, kill, second]
  const at = (delta, reports = rows) => healthAt(spawn + delta, reports).current[1]
  assert.equal(at(4_999).recent.id, 'one')
  assert.equal(at(5_000).recent.data.channel, 'Mediah-2')
  assert.equal(at(10_000).recent.data.status, 'defeated')
  assert.equal(at(20_000, [first, second]).recent.data.hp, 17)
  assert.equal(at(99_999).recent.id, 'three')
  assert.equal(at(100_000).recent, null)
  assert.equal(at(100_000).reports[0].data.hp, 0)
  assert.equal(at(100_000).reports.length, 3)
})

test('Quint and Muraka close at 15 minutes while overlapping Asia windows stay separate', () => {
  const pair = time('2026-12-29T21:15')
  const close = pair + 15 * minute
  const rows = [close - 1, close].map((at, i) => observation('q' + i, at, { ...reading, spawn: pair, boss: 'Quint' }))
  assert.deepEqual(
    healthAt(close - 1, rows).current.map((row) => row.name),
    ['Quint', 'Muraka'],
  )
  assert.deepEqual(healthAt(close, rows).current, [])
  assert.deepEqual(
    healthAt(close, rows).history.map((row) => row.id),
    ['q0'],
  )
  const start = time('2026-12-28T15:15')
  for (const region of ['TH', 'SEA']) {
    const active = (minutes) => healthBoard(region, start + minutes * minute, []).current.map((s) => s.name)
    assert.deepEqual(active(14), ['Garmoth'])
    assert.deepEqual(active(15), ['Garmoth', 'Uturi', 'Offin'])
    assert.deepEqual(active(30), ['Uturi', 'Offin'])
    assert.deepEqual(active(45), [])
  }
})

const sunday = time('2026-12-27T00:00')
const data = { domain: 'Jordine', family: 'First_Family', week: sunday }
const now = sunday + day
const rulers = (at, rows) => rulerBoard('EU', at, read('edana-rulers', at, rows)).castles

test('Sunday contest dates use regional civil dates through DST and new-year boundaries', () => {
  for (const [region, offset] of [
    ['NA', -8],
    ['EU', 1],
    ['SEA', 8],
    ['TH', 7],
  ]) {
    const rollover = sunday - offset * hour
    assert.equal(edanaWeek(region, rollover - 1), sunday - 7 * day)
    assert.equal(edanaWeek(region, rollover), sunday)
    assert.equal(edanaWeek(region, rollover + 7 * day), sunday + 7 * day)
  }
  assert.equal(edanaWeek('EU', time('2026-10-24T21:59')), time('2026-10-18T00:00'))
  assert.equal(edanaWeek('EU', time('2026-10-24T22:00')), time('2026-10-25T00:00'))
  assert.equal(edanaWeek('EU', time('2026-10-31T22:00')), time('2026-10-25T00:00'))
  assert.equal(edanaWeek('EU', time('2026-10-31T23:00')), time('2026-11-01T00:00'))
})

test('only current and preceding contests can be reported, and historical records never fill gaps', () => {
  for (const family of ['', '_', 'A'.repeat(33), '家族<script>', 'foo\nbar', '🌙']) {
    assert.equal(rulerData.safeParse({ ...data, family }).success, false, family)
  }
  for (const family of ['The_Family', '依依', '가문', 'Семья7']) {
    assert.equal(rulerData.safeParse({ ...data, family }).success, true, family)
  }
  const rows = [
    observation('new', now, data),
    observation('before', now, { ...data, family: 'Earlier', week: sunday - 7 * day }),
    observation('future', now, { ...data, week: sunday + 7 * day }),
    observation('bad', now, { ...data, week: sunday + minute }),
    observation('invalid-domain', now, { ...data, domain: 'Balenos' }),
    observation('too-old', now, { ...data, week: sunday - 14 * day }),
    observation('future-receipt', now + 1, { ...data, family: 'Future' }),
    observation('other-region', now, data, 'a', 'NA'),
  ]
  const all = rulers(now, rows)
  assert.equal(all.length, 10)
  assert.equal(all[0].current.family, 'First_Family')
  assert.equal(all[0].previous.family, 'Earlier')
  assert.deepEqual(
    all[0].history.map((row) => row.id),
    ['new', 'before'],
  )
  assert.ok(all.slice(1).every((row) => !row.current.count && !row.previous.count))
  const later = rulers(now + 7 * day, rows.slice(0, 2))[0]
  assert.equal(later.current.family, null)
  assert.equal(later.previous.family, 'First_Family')
  assert.equal(later.history.length, 2)
  const history = rulers(now + 14 * day, rows.slice(0, 2))[0]
  assert.equal(history.current.count + history.previous.count, 0)
  assert.equal(history.history.length, 2)
  assert.deepEqual(
    history.contests.map((contest) => [contest.week, contest.result.family]),
    [
      [sunday, 'First_Family'],
      [sunday - 7 * day, 'Earlier'],
    ],
  )
})

test('one result per account, domain and Sunday counts, with explicit ambiguity and reversible updates', () => {
  const original = observation('a', now - 60, data)
  const updated = observation('b', now - 50, { ...data, family: 'Second' })
  const other = observation('c', now - 40, { ...data, family: 'SECOND' }, 'observer')
  const disputed = observation('d', now - 30, { ...data, family: 'Third' }, 'another')
  const castle = observation('e', now - 20, { ...data, family: 'Separate', domain: 'Rusalka' })
  const rows = [original, updated, other, castle]
  const [first, second] = rulers(now, rows)
  assert.equal(first.current.family, 'SECOND')
  assert.equal(first.current.count, 2)
  assert.equal(first.current.disputed, false)
  assert.equal(first.history.at(-1).superseded, true)
  assert.equal(second.current.family, 'Separate')
  const conflict = rulers(now, [...rows, disputed])[0].current
  assert.equal(conflict.disputed, true)
  assert.equal(conflict.family, null)
  assert.equal(conflict.count, 3)
  assert.equal(rulers(now, [original, other])[0].current.disputed, true)
  assert.equal(rulers(now, [original])[0].current.family, 'First_Family')
})
