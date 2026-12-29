import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import {
  activeBuffs,
  buffData,
  buffs,
  domains,
  fieldBoard,
  fieldData,
  fieldNames,
  fieldTargets,
  ledgerData,
  newFieldSightings,
  readEntries,
  shrineBosses,
} from '../src/features/boss/reports.ts'
import { day, minute, previousSpawn } from '../src/features/boss/schedule.ts'
const { ledgerBoard } = await import('../src/features/boss/observations.ts')
const { buffLocation, estimateTax, territories } = await import('../src/features/boss/edana.ts')
const at = Date.parse('2026-12-28T21:15:00Z')
const week = Date.parse('2026-12-20T00:00:00Z')
const entry = (id, createdAt, data, userId = 'player', region = 'EU') => ({
  id,
  userId,
  author: userId,
  region,
  createdAt,
  data,
  likes: 0,
  liked: false,
  mine: userId === 'player',
})
const read = (kind, entries, now = at) => readEntries(kind, { entries }, 'EU', now)
const whale = { target: 'Blue Whale', area: 'Balenos Sea', channel: 'Balenos-1', status: 'alive', hp: 70 }

test('previous spawn rolls exactly on a scheduled instant and keeps simultaneous bosses together', () => {
  const prior = previousSpawn('EU', at - 1)
  assert.deepEqual(
    prior.items.map((row) => row.name),
    ['Golden Pig King', 'Nouver'],
  )
  const pair = previousSpawn('EU', at)
  assert.equal(pair.at, at)
  assert.deepEqual(
    pair.items.map((row) => row.name),
    ['Bulgasal', 'Kzarka'],
  )
  assert.deepEqual(previousSpawn('EU', at + minute), pair)
  assert.equal(previousSpawn('EU', Number.NaN), undefined)
  const midnight = Date.parse('2026-12-23T16:00:00Z')
  assert.deepEqual(previousSpawn('SEA', midnight), previousSpawn('TH', midnight))
  assert.equal(previousSpawn('TH', midnight).items[0].name, 'Vell')
})

test('localized hunting reports require the target, matching route, channel and coherent status', () => {
  assert.equal(fieldNames.length, 9)
  for (const [target, areas] of Object.entries(fieldTargets))
    for (const area of areas) {
      assert.equal(fieldData.safeParse({ ...whale, target, area, channel: '발레노스 1' }).success, true)
    }
  assert.equal(fieldData.safeParse({ ...whale, landmark: '북쪽 저편 - 2', hp: null }).success, true)
  for (const changes of [
    { target: 'Not a target' },
    { target: 'constructor' },
    { target: 'Black Shadow' },
    { area: 'Other Sea' },
    { channel: '<script>' },
    { status: 'gone' },
    { landmark: '<img>' },
    { landmark: 'A'.repeat(61) },
    { hp: -1 },
    { status: 'defeated', hp: 50 },
    { status: 'despawned', hp: 0 },
  ])
    assert.equal(fieldData.safeParse({ ...whale, ...changes }).success, false)
})

test('whale routes and channels are separate and only fresh sightings after a defeat can reopen a route', () => {
  const observations = [
    entry('older', at - 12 * minute, whale),
    entry('defeated', at - 9 * minute, { ...whale, status: 'defeated', hp: 0 }),
    entry('new', at - 8 * minute, whale),
    entry('newer', at - 4 * minute, { ...whale, hp: 20, channel: 'BALENOS 1' }),
    entry('other-route', at - 2 * minute, { ...whale, area: 'Mediah Sea' }),
    entry('other-channel', at - minute, { ...whale, channel: 'Balenos-2' }),
    entry('bad-region', at, whale, 'other', 'NA'),
    entry('future', at + 1, whale),
    entry('old-history', at - day, whale),
  ]
  const rows = read('field-reports', observations)
  const state = fieldBoard(rows, at)
  assert.equal(state.history.length, 6)
  assert.deepEqual(
    state.recent.map((row) => row.id),
    ['other-channel', 'other-route', 'newer'],
  )
  assert.equal(state.recent[2].first.id, 'new')
  assert.equal(state.recent[2].data.hp, 20)
  const gone = entry('gone', at, { ...whale, status: 'despawned', hp: null })
  assert.deepEqual(
    fieldBoard([gone, ...rows], at).recent.map((row) => row.id),
    ['other-channel', 'other-route'],
  )
  const latest = rows.filter((row) => row.createdAt <= at)
  assert.equal(fieldBoard(latest, at + 9 * minute - 1).recent.length, 1)
  assert.equal(fieldBoard(latest, at + 9 * minute).recent.length, 0)
})

test('a moving field boss stays on one channel and a new ten-minute interval starts another alert', () => {
  const mud = { ...whale, target: 'Giant Mudster', area: 'Glish Ruins' }
  const first = entry('first', at - 11 * minute, mud)
  const second = entry('second', at - minute, { ...mud, area: 'Southern Marsh' })
  const third = entry('third', at, { ...mud, area: 'Glish Swamp' })
  const { recent } = fieldBoard(read('field-reports', [first, second, third]), at)
  assert.equal(recent.length, 1)
  assert.equal(recent[0].first.id, 'second')
  assert.equal(recent[0].id, 'third')
})

test('Soft Moon is the DP blessing and optional shrine sources cannot be mixed across effects', () => {
  const base = { buff: 'moon', place: 'Valencia 2', remaining: 180 }
  assert.equal(buffs.moon.effect, 'DP +1')
  assert.deepEqual(shrineBosses.moon, ['Mudang Wraith (Bari)', 'Songakshi', 'Bamboo Legion Lieutenant'])
  for (const [buff, names] of Object.entries(shrineBosses))
    for (const source of names) assert.equal(buffData.safeParse({ ...base, buff, source }).success, true)
  assert.equal(buffData.safeParse({ ...base, source: 'Unknown' }).success, false)
  assert.equal(buffData.safeParse({ ...base, source: shrineBosses.sun[0] }).success, false)
  assert.equal(buffData.safeParse({ ...base, usesLeft: 0 }).success, false)
  assert.equal(buffData.safeParse({ ...base, buff: 'bell', remaining: 1, source: shrineBosses.moon[0] }).success, false)
  assert.equal(buffData.safeParse(base).success, true)
})

test('Event Horizon has a single canonical Hadum domain for ruler, buff and ledger display', () => {
  const blessing = { buff: 'edana', place: 'Hadum', remaining: 60 }
  assert.equal(buffLocation(blessing), 'Hadum · Event Horizon')
  assert.equal(buffLocation({ ...blessing, buff: 'moon' }), 'Hadum')
  for (const usesLeft of [-1, 0.5, 10, '7', null]) {
    assert.equal(buffData.safeParse({ ...blessing, usesLeft }).success, false)
  }
  for (const usesLeft of [0, 2, 9]) assert.equal(buffData.safeParse({ ...blessing, usesLeft }).success, true)
  const reports = read('server-buffs', [
    entry('older', at - minute, { ...blessing, usesLeft: 7 }),
    entry('new', at, blessing),
  ])
  const active = activeBuffs(reports, at)
  assert.equal(active.length, 1)
  assert.equal(active[0].data.usesLeft, undefined)
})

test('NA/EU taxable sale estimates use exact integer per-scroll rates and no submitted values', () => {
  assert.deepEqual(Object.keys(territories), [...domains])
  assert.deepEqual(
    domains.map((domain) => territories[domain].perScroll),
    [200000, 210000, 200000, 225000, 250000, 330000, 420000, 520000, 630000, 750000],
  )
  assert.equal(estimateTax('Jordine', 0), 3_000_000_000)
  assert.equal(estimateTax('Hadum', 10), 25_007_500_000)
  assert.equal(territories.Hadum.name, 'Event Horizon')
  for (const sales of [-1, 1.1, Number.MAX_SAFE_INTEGER, Infinity, NaN]) assert.equal(estimateTax('Aal', sales), null)
  assert.equal(estimateTax('constructor', 1), null)
})

test('tax ledger accepts only the previous contest and keeps later revisions and disputes visible', () => {
  const payout = { domain: 'Hadum', week, payout: 25_007_500_000 }
  for (const invalid of [-1, 0.1, 2 ** 53, '100', NaN])
    assert.equal(ledgerData.safeParse({ ...payout, payout: invalid }).success, false)
  const valid = [
    entry('first', at - minute, { ...payout, payout: 100 }),
    entry('corrected', at - 10, payout),
    entry('support', at - 5, payout, 'other'),
  ]
  const bad = [
    entry('ongoing', at, { ...payout, week: week + 7 * day }),
    entry('invalid', at, { ...payout, week: week - minute }),
    entry('future', at + 1, payout),
    entry('elsewhere', at, payout, 'player', 'KR'),
    entry('stale', at, { ...payout, week: week - 7 * day }),
  ]
  const rows = read('edana-ledger', [...valid, ...bad])
  const result = ledgerBoard('EU', at, rows)
  const hadum = result.castles.at(-1)
  assert.equal(hadum.payout, payout.payout)
  assert.equal(hadum.count, 2)
  assert.equal(hadum.history.length, 3)
  assert.equal(hadum.history.at(-1).superseded, true)
  assert.equal(result.castles[0].payout, null)
  const conflict = entry('other', at, { ...payout, payout: 0 }, 'another')
  const split = ledgerBoard('EU', at, [conflict, ...rows]).castles.at(-1)
  assert.equal(split.disputed, true)
  assert.equal(split.payout, null)
  assert.equal(ledgerBoard('EU', at, [conflict]).castles.at(-1).payout, 0)
  assert.equal(ledgerBoard('EU', at, [valid[0]]).castles.at(-1).payout, 100)
  const past = read('edana-ledger', valid)
  assert.equal(ledgerBoard('EU', at + 7 * day, past).castles.at(-1).payout, null)
  assert.equal(ledgerBoard('EU', at + 7 * day, past, week).castles.at(-1).payout, payout.payout)
  assert.equal(ledgerBoard('EU', at + 7 * day, past, 123).week, week + 7 * day)
})

test('field notifications skip the pre-opt-in cache, repeat sightings, unselected targets and late polls', () => {
  const started = at - minute
  const older = entry('prior', started - 1, whale)
  const updated = entry('update', at, { ...whale, hp: 3 })
  const elsewhere = entry('second', started + 1, { ...whale, area: 'Calpheon Sea' })
  const rows = read('field-reports', [older, updated, elsewhere])
  assert.deepEqual(newFieldSightings(rows, ['Blue Whale'], started, started - 10), [])
  assert.deepEqual(
    newFieldSightings(rows, ['Blue Whale'], started, at).map(({ id }) => id),
    ['second'],
  )
  assert.deepEqual(newFieldSightings(rows, ['King Griffon'], started, at), [])
  assert.deepEqual(newFieldSightings(rows, ['Blue Whale'], at, at + 1), [])
  assert.deepEqual(newFieldSightings(rows, ['Blue Whale'], started, started + 3 * minute + 1), [])
  const kill = entry('defeated', started + 1, { ...whale, status: 'defeated', hp: 0 })
  const next = read('field-reports', [older, kill, updated])
  assert.deepEqual(
    newFieldSightings(next, ['Blue Whale'], started, at).map(({ id }) => id),
    ['update'],
  )
})
