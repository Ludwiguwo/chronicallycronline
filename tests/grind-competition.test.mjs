import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'tsx/esm/api'
const stop = register()
const { seasonEpoch, weekMs, round, duringGrace, placementTime } = await import('../src/features/grind/rounds.ts')
const {
  competitionValue,
  creditedValue,
  datedRows,
  standings,
  groupsForWeek,
  zone,
  seasonHistory,
  splitProfile,
  legacySilver,
} = await import('../src/features/grind/tracker/competition.ts')
const { sharedHistory, sharedTable, sharedRow, sharedBonuses, bonusSamples } =
  await import('../src/features/grind/tracker/sharedSpot.ts')
const { spotAnalytics } = await import('../src/features/grind/tracker/analytics.ts')
const { readCompetition } = await import('../src/features/grind/tracker/leagueFeed.ts')
const { bySpotId } = await import('../src/features/grind/tracker/locations.ts')
const { quoteBook } = await import('../src/features/grind/tracker/economy.ts')
const { newSession, toReport } = await import('../src/features/grind/session.ts')
stop()

const now = Date.UTC(2026, 11, 30, 13, 31)
const week = round('week', now)
const sample = (id, total, t = now, idx = 'a') => ({
  id: 'entry-' + id + '-' + idx,
  userId: id,
  author: id,
  region: 'EU',
  createdAt: t,
  liked: false,
  likes: 0,
  mine: false,
  data: {
    ...toReport({ ...newSession('EU'), spot: 'Zephyros Castle', spec: 'Awakening', className: 'Witch', seconds: 3600 }),
    key: 'public-' + id + '-' + idx,
    league: { silver: total },
  },
})

test('league resets, grace and month follow separate UTC boundaries', () => {
  assert.equal(week.start, Date.UTC(2026, 11, 24, 13))
  assert.equal(week.end, Date.UTC(2026, 11, 31, 13))
  assert.equal(round('season', now).start, seasonEpoch)
  assert.equal(round('season', now).end, Date.UTC(2027, 1, 4, 13))
  assert.equal(round('month', now).end, Date.UTC(2027, 0, 1))
  assert.equal(duringGrace(week.end - 1), false)
  assert.equal(duringGrace(week.end), true)
  assert.equal(duringGrace(week.end + 7200000 - 1), true)
  assert.equal(duringGrace(week.end + 7200000), false)
  assert.equal(placementTime(week.end + 2000, true), week.end - 1)
  const late = sample('late', 100, week.end + 2000)
  late.data.league.priorWeek = true
  assert.equal(standings([late], week, week.end + 5000).length, 1)
  assert.equal(standings([late], round('week', week.end), week.end + 5000).length, 0)
  assert.equal(standings([late], round('month', now), week.end + 5000).length, 1)
})
test('grind silver uses EU prices with Value Pack, a per-unit cap and the zone drop list', () => {
  assert.equal(creditedValue(200000000, 3, true), 507000000)
  assert.equal(creditedValue(200000001, 1, false), 0)
  assert.equal(creditedValue(-30, 4, true), 0)
  assert.equal(creditedValue(901, 100, true), 76134)
  const spot = bySpotId.get('194')
  const drops = [spot.drops[1], spot.drops[3], spot.drops[7], bySpotId.get('24').drops[0]]
  const row = {
    ...newSession('NA'),
    spot: spot.name,
    trash: 100,
    price: 1,
    character: 'secret',
    silver: 1000000000,
    costs: 100,
    loot: drops.map((d) => ({
      item: d.name,
      id: d.marketId,
      quantity: 10,
      price: 123,
      dropKey: d.key,
      channel: 'market',
    })),
  }
  const book = quoteBook('EU', [
    { id: drops[0].marketId, item: drops[0].name, price: 1, enabled: true, kind: 'manual', tax: false, updatedAt: now },
  ])
  const score = competitionValue(row, book)
  assert.equal(score.silver, 100 * 126980 + 10 * (129000 + 885000) * 0.845)
  assert.equal(score.drops.length, 3)
  assert.ok(!JSON.stringify(score).includes('secret'))
  assert.equal(competitionValue(row, quoteBook('NA', [])), undefined)
  assert.equal(competitionValue({ ...row, spot: 'Not a listed spot' }), undefined)
  assert.equal(competitionValue({ ...row, mode: 'scrolls' }), undefined)
  assert.equal(competitionValue({ ...row, spot: 'zephyros castle' }), undefined)
  assert.equal(competitionValue({ ...row, tracker: { spotId: 'custom-example' } }), undefined)
  assert.equal(competitionValue({ ...row, spot: 'Alias', tracker: { spotId: '194' } }), undefined)
  assert.equal(legacySilver(toReport(row)), 12698000)
})
test('ranked results exclude unranked, future and other activities, combine class play time and keep exact ties', () => {
  const first = sample('one', 44)
  first.data.league.drops = [{ key: '4411378a82be', value: 44, quantity: 1 }]
  const second = sample('one', 56, now - 12000, 'b')
  second.data.className = 'Striker'
  second.data.seconds = 7200
  const unranked = sample('three', 900)
  unranked.data.unranked = true
  const other = sample('boss', 1000)
  other.data.mode = 'bosses'
  const list = standings(
    [first, second, unranked, other, sample('future', 140, now + 1), sample('two', 100), sample('four', 5)],
    week,
    now,
  )
  assert.deepEqual(
    list.map((r) => r.rank),
    [1, 1, 3],
  )
  const p = list.find((r) => r.id === 'one')
  assert.equal(p.className, 'Striker')
  assert.equal(p.seconds, 10800)
  assert.equal(p.hourly, 100 / 3)
  const { days, classes, drops, spots } = splitProfile(p, week)
  assert.equal(days.length, 7)
  assert.equal(days.at(-1).silver, 100)
  assert.equal(spots[0].runs, 2)
  assert.equal(classes.length, 2)
  assert.equal(drops[0].value, 44)
})
test('league groups never exceed 50 and promotion shields, cups, inactivity and season drops apply once', () => {
  const rows = Array.from({ length: 101 }, (_, i) => sample('p' + i, 101 - i))
  const before = standings(rows, week, now)
  const { groups, next } = groupsForWeek(week.start, before, new Map())
  assert.deepEqual(
    groups.map((g) => g.length),
    [34, 34, 33],
  )
  assert.equal(new Set(groups.flat().map((p) => p.id)).size, 101)
  assert.equal(next.get('p0').tier, 1)
  assert.equal(next.get('p0').shield, true)
  assert.equal(zone(50, 50, 5, true), 0)
  assert.equal(zone(50, 50, 5, false), -1)
  const radiants = new Map(
    before.map((p) => [
      p.id,
      { tier: 6, shield: false, last: week.start - weekMs, name: p.name, className: p.className },
    ]),
  )
  const top = groupsForWeek(week.start, before, radiants)
  assert.equal(top.groups.flat().filter((p) => p.cup).length, 9)
  assert.equal(top.next.get('p0').tier, 6)
  const idle = groupsForWeek(week.end, [], top.next)
  assert.equal(idle.groups.flat().length, 101)
  const absent = groupsForWeek(week.end + weekMs, [], idle.next)
  assert.equal(absent.groups.length, 0)
  assert.equal(absent.next.get('p0').tier, 5)
  const restart = groupsForWeek(round('season', now).end, before, radiants)
  assert.equal(restart.groups[0][0].tier, 4)
  const { history, tiers } = seasonHistory(
    [sample('first', 100, seasonEpoch + 10), sample('first', 90, seasonEpoch + weekMs + 10), sample('first', 80, now)],
    now,
  )
  assert.equal(history.at(-1).start, week.start)
  assert.equal(tiers.get('first'), 2)
})
test('public samples have fifty ranked, anonymous class rows per period and contain no individual activity', () => {
  for (const period of ['week', 'month', 'season']) {
    const rows = datedRows(period)
    assert.equal(rows.length, 50)
    for (const [i, row] of rows.entries()) {
      assert.equal(row.name, row.className)
      assert.equal(row.scores.length, 0)
      assert.equal(row.rank, i + 1)
      assert.ok(row.total > 0 && row.hourly > 0)
      if (i) assert.ok(rows[i - 1].total >= row.total)
    }
  }
})
test('keyset pages are deduplicated and invalid, unranked, stale-region and looping data cannot enter a standing', async () => {
  const signal = new AbortController().signal
  const a = sample('a', 100),
    b = sample('b', 104),
    na = { ...sample('na', 1), region: 'NA' },
    unranked = sample('quiet', 50)
  unranked.data.unranked = true
  const next = { cursor: a.id, before: a.createdAt }
  const { results, omitted } = await readCompetition('EU', signal, async (path) =>
    path.includes('cursor') ? { entries: [a, b, na, null] } : { entries: [a, unranked], next },
  )
  assert.deepEqual(
    results.map((r) => r.userId),
    ['a', 'b'],
  )
  assert.equal(omitted, 2)
  await assert.rejects(
    readCompetition('EU', signal, async () => ({ entries: [a], next })),
    /verify/,
  )
})
test('a bonus opt-in copies only aggregate settings and standard buffs, leaving undisclosed reports out of negative filters', () => {
  const author = sample('member', 8900)
  const older = sample('member', 2000, now - 60_000, 'old')
  const s = newSession('EU')
  s.dropRate = 344
  s.scroll = 2
  s.agris = 3650
  s.tracker = {
    gearName: 'secret',
    amount: 400,
    agrisOn: true,
    buffs: ['private', 'tent5', 'scroll2'],
    customBuffs: [{ id: 'private', name: 'secret', rate: 23, amount: 0 }],
  }
  const bonus = sharedBonuses(s)
  assert.deepEqual(bonus, { rate: 344, amount: 400, agris: 3650, agrisOn: true, buffs: ['tent5', 'scroll2'] })
  assert.ok(!JSON.stringify(toReport(s)).includes('tent5'))
  author.data.league.bonuses = bonus
  const projected = [sharedRow(author), sharedRow(older)]
  assert.equal(projected[0].tracker.gearName, undefined)
  assert.equal(projected[0].scroll, 2)
  assert.equal(projected[1].tracker, undefined)
  const filters = { on: true, agris: 'all', include: [], exclude: [] }
  assert.deepEqual(bonusSamples(projected, filters), projected)
  for (const which of [{ agris: 'without' }, { exclude: ['kama'] }, { include: ['tent5'] }]) {
    assert.deepEqual(bonusSamples(projected, { ...filters, ...which }), [projected[0]])
    assert.deepEqual(bonusSamples(projected, { ...filters, ...which, on: false }), projected)
  }
})
test('shared spot histories isolate the player and region and only average disclosed drops over the covered runs', () => {
  const spot = bySpotId.get('194')
  const key = spot.drops[1].key
  const withItems = sample('runner', 306000)
  withItems.data.net = 900000
  withItems.data.trash = 12
  withItems.data.league.drops = [
    { key, quantity: 3, value: 120000 },
    { key, quantity: 2, value: 80000 },
    { key: spot.trash.key, quantity: 12, value: 106000 },
  ]
  const countsOnly = sample('runner', 120000, now - 30000, 'b')
  countsOnly.data.net = -7000
  countsOnly.data.trash = 7
  const records = [
    sample('other', 21000),
    countsOnly,
    withItems,
    withItems,
    { ...sample('runner', 100, now, 'c'), region: 'NA' },
    { ...sample('runner', 400, now, 'd'), data: { ...withItems.data, spot: 'Orc Camp' } },
    { ...sample('runner', 400, now, 'e'), data: { ...withItems.data, unranked: true } },
    { ...sample('runner', 400, now, 'f'), data: { ...withItems.data, mode: 'life' } },
  ]
  const { history, breakdowns } = sharedHistory(records, 'runner', 'EU', spot)
  assert.deepEqual(
    history.map((r) => r.id),
    [withItems.id, countsOnly.id],
  )
  const { columns, entries } = sharedTable(spot, history, breakdowns)
  assert.deepEqual(
    columns.map((d) => d.key),
    [spot.trash.key, key],
  )
  assert.equal(entries[0].quantities.get(spot.trash.key), 12)
  assert.equal(entries[0].quantities.get(key), 5)
  assert.equal(entries[1].quantities.get(spot.trash.key), 7)
  assert.ok(!entries[1].quantities.has(key))
  assert.deepEqual(
    entries.map((row) => row.summary.net),
    [900000, -7000],
  )
  assert.equal(breakdowns.size, 1)
  const stats = spotAnalytics(spot, history, columns, breakdowns)
  assert.deepEqual([stats.seconds, stats.trash, stats.sampleSize], [3600, 12, 1])
  assert.equal(stats.list[1].perHour, 5)
  assert.equal(stats.list[1].hourly, 200000)
  const hidden = spotAnalytics(spot, [history[1]], columns, breakdowns)
  assert.equal(hidden.seconds, 0)
  assert.equal(hidden.disposition.length, 0)
  assert.ok(history.every((row) => !row.character && !row.notes && !row.tracker && !row.loot.length && !row.price))
})
