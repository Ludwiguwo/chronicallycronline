import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'tsx/esm/api'
import { clockMessage, outsideClockLimit } from '../src/lib/clockSkew.ts'

test('the three-minute clock allowance includes both endpoints and rejects the next millisecond', () => {
  for (const sign of [-1, 1]) {
    assert.equal(outsideClockLimit(sign * 180000), false)
    assert.equal(outsideClockLimit(sign * 180001), true)
    assert.match(clockMessage(sign * 180001), /over 3 minutes/)
    assert.match(clockMessage(sign * 300000), sign === 1 ? /5 minutes ahead/ : /5 minutes behind/)
  }
})

const unregister = register()
const { creatorChannel, newSession, readBoard, reportSnapshot, sessionSchema, toReport } =
  await import('../src/features/grind/session.ts')
const {
  divisionAt,
  inPeriod,
  leagueRange,
  periodChoices,
  rangeLabel,
  rankEntries,
  seasonStanding,
  standingFor,
  weeklyBreakdown,
} = await import('../src/features/grind/leagueModel.ts')
const {
  availableName,
  customSpotsSchema,
  definitionFromRun,
  definitionSchema,
  findCustom,
  matchesSpot,
  nameTaken,
  newDefinition,
  planSpot,
  rankSpots,
  readPosts,
  readSpotBoard,
  readSpotPost,
  rivalsSchema,
} = await import('../src/features/grind/community.ts')
const { createDraft, spotDefaults } = await import('../src/features/grind/journalDraft.ts')
const { publishPost, likePost, withdrawPost, withdrawReports } = await import('../src/features/grind/boards.ts')
const { startClock, readClock, emptyClock } = await import('../src/features/grind/clock.ts')
unregister()

const at = Date.UTC(2026, 11, 29, 12, 30)
const monday = Date.UTC(2026, 11, 28)
const season = Date.UTC(2026, 9, 1)
const session = (patch = {}) => ({
  ...newSession('EU', 'pve', at),
  spot: 'My northern rotation',
  id: 'private',
  className: 'Witch',
  ...patch,
})
const entry = (userId, net, patch = {}) => ({
  id: 'report-' + userId,
  author: 'Family ' + userId,
  userId,
  region: 'EU',
  mine: userId === 'me',
  createdAt: at,
  likes: 0,
  liked: false,
  data: { ...toReport(session()), key: 'public-' + userId, net },
  ...patch,
})
const definition = (patch = {}) => ({
  ...newDefinition(),
  name: 'North camp · upper rotation',
  territory: 'Calpheon',
  vendor: 'Vendor stack',
  price: 1800,
  description: 'Walk the upper path first.',
  drops: ['Caphras Stone', 'Sharp Black Crystal Shard'],
  ap: 301,
  dp: 360,
  ...patch,
})
const listing = (patch = {}) => ({ ...entry('someone', 10), data: definition(), id: 'spot-1', ...patch })

test('league seasons and Monday weeks are half-open UTC intervals, including cross-year and leap-day boundaries', () => {
  const q = leagueRange('season', at)
  assert.equal(q.start, season)
  assert.equal(q.end, Date.UTC(2027, 0, 1))
  assert.equal(leagueRange('season', q.end, -1).start, season)
  assert.equal(leagueRange('season', Date.UTC(2028, 1, 29)).end, Date.UTC(2028, 3, 1))
  assert.equal(leagueRange('season', Date.UTC(2027, 0, 1)).label, '2027 · Q1')
  const week = leagueRange('weekly', at)
  assert.equal(week.start, monday)
  assert.equal(week.end, Date.UTC(2027, 0, 4))
  assert.equal(leagueRange('weekly', Date.UTC(2027, 0, 3, 23, 59, 59, 999)).start, monday)
  assert.equal(leagueRange('weekly', week.end).start, week.end)
  assert.equal(leagueRange('weekly', Date.UTC(2026, 2, 29, 23, 59), 1).start, Date.UTC(2026, 2, 30))
  assert.match(rangeLabel(week), /2026.*2027 UTC/)
  const reports = [week.start - 1, week.start, week.end - 1, week.end].map((createdAt, index) =>
    entry('p' + index, 10, { createdAt }),
  )
  assert.deepEqual(
    inPeriod(reports, week).map((e) => e.userId),
    ['p1', 'p2'],
  )
  const choices = periodChoices(
    [entry('a', 1, { createdAt: Date.UTC(2025, 9, 24) }), entry('b', 1, { createdAt: q.end })],
    'season',
    at,
  )
  assert.deepEqual(
    choices.map((c) => c.start),
    [season, Date.UTC(2026, 6, 1), Date.UTC(2025, 9, 1)],
  )
})

test('regional ranks use total reported net, competition ties and the nearest strictly higher rival', () => {
  const rows = [entry('A', 300), entry('C', 210), entry('D', 90), entry('B', 210), entry('me', 90), entry('loss', -30)]
  const ranks = rankEntries(rows)
  assert.deepEqual(
    ranks.map((r) => [r.userId, r.rank]),
    [
      ['A', 1],
      ['B', 2],
      ['C', 2],
      ['D', 4],
      ['me', 4],
      ['loss', 6],
    ],
  )
  assert.deepEqual(standingFor(ranks, 'me'), {
    rank: 4,
    division: 'Bronze',
    players: 6,
    net: 90,
    rival: { userId: 'B', author: 'Family B', rank: 2, net: 210, gap: 120 },
  })
  assert.equal(standingFor(ranks, 'A').rival, null)
  assert.equal(standingFor(ranks, 'absent'), null)
  assert.equal(standingFor(ranks, 'loss').rival.gap, 120)
  assert.equal(seasonStanding([], 'me', at), null)
  assert.deepEqual(
    seasonStanding(
      [
        ...rows,
        entry('leader', 999, { createdAt: season - 1 }),
        entry('me', 1000, { createdAt: Date.UTC(2027, 0, 1) }),
      ],
      'me',
      at,
    ),
    standingFor(ranks, 'me'),
  )
  assert.deepEqual(
    rows.map((r) => r.userId),
    ['A', 'C', 'D', 'B', 'me', 'loss'],
  )
})
test('weighted hourly rankings and ties are based on aggregate totals and exact fractions', () => {
  const timed = (uid, net, seconds) => {
    const row = entry(uid, net)
    row.data.seconds = seconds
    return row
  }
  const entries = [timed('one', 60, 3600), timed('one', 60, 7200), timed('two', 20, 1800), timed('three', 1, 5)]
  const rates = rankEntries(entries, 'hourly')
  assert.deepEqual(
    rates.map((r) => [r.userId, r.hourly, r.rank]),
    [
      ['three', 720, 1],
      ['one', 40, 2],
      ['two', 40, 2],
    ],
  )
  assert.equal(rates[1].count, 2)
  assert.equal(rates[1].seconds, 10800)
  assert.equal(rankEntries(entries, 'seconds')[0].userId, 'one')
  // Totals represented by a double would be equal. Rank and gap still use exact integers.
  const large = Array.from({ length: 100 }, () => [entry('me', 10 ** 14), entry('next', 10 ** 14)]).flat()
  large.push(entry('next', 1))
  const rank = standingFor(rankEntries(large), 'me')
  assert.equal(rank.rank, 2)
  assert.equal(rank.rival.gap, 1)
})
test('divisions include losses and exact thresholds, and stop after the highest achievement', () => {
  assert.equal(divisionAt(-25).progress, 0)
  assert.equal(divisionAt(-25).gap, 1_000_000_025)
  for (const [net, name] of [
    [999_999_999, 'Bronze'],
    [1e9, 'Silver'],
    [5e9, 'Gold'],
    [20e9, 'Platinum'],
    [50e9, 'Diamond'],
  ]) {
    assert.equal(divisionAt(net).name, name)
  }
  assert.equal(divisionAt(3e9).progress, 0.5)
  assert.deepEqual(divisionAt(1e14), { name: 'Diamond', next: null, gap: 0, progress: 1 })
})
test('weekly summaries keep empty weeks, label tied leaders and never infer a missing personal score', () => {
  const rows = [
    entry('me', 50),
    entry('rival', 50),
    entry('me', 3, { createdAt: monday - 1 }),
    entry('rival', 100, { createdAt: monday - 1 }),
  ]
  const weeks = weeklyBreakdown(rows, at, 'me')
  assert.equal(weeks.length, 6)
  assert.equal(weeks[0].tied, true)
  assert.equal(weeks[0].me.rank, 1)
  assert.equal(weeks[0].net, 100)
  assert.equal(weeks[1].me.rank, 2)
  assert.equal(weeks[1].top.userId, 'rival')
  assert.equal(weeks[2].players, 0)
  assert.equal(weeks[2].me, undefined)
  assert.equal(weeklyBreakdown(rows, at)[0].me, undefined)
})
test('validated HTTPS links permit only direct creator channels', () => {
  const id = 'a12b'.repeat(8)
  const yt = 'UC' + 'a'.repeat(22)
  for (const [url, platform, canonical] of [
    ['https://twitch.tv/Player_01/', 'Twitch', 'https://www.twitch.tv/player_01'],
    ['https://www.youtube.com/@My-Channel', 'YouTube', 'https://www.youtube.com/@My-Channel'],
    ['https://youtube.com/@한국채널', 'YouTube', 'https://www.youtube.com/@한국채널'],
    ['https://youtube.com/channel/' + yt, 'YouTube', 'https://www.youtube.com/channel/' + yt],
    ['https://chzzk.naver.com/' + id, 'CHZZK', 'https://chzzk.naver.com/' + id],
  ])
    assert.deepEqual(creatorChannel(url), { platform, url: canonical })
  for (const value of [
    'http://twitch.tv/name',
    'https://twitch.tv/name#fragment',
    'https://twitch.tv/name?x=1',
    'https://twitch.tv/name/videos',
    'https://twitch.tv/redirect',
    'https://twitch.tv/login',
    'https://twitch.tv/name/../../other',
    'https://twitch.tv/%2Fredirect',
    'https://twitch.tv:443/user',
    'https://twitch.tv.evil.test/player',
    'https://twitch.tv@evil.test/user',
    'https://user@twitch.tv/username',
    'https://twitch.tv/name\nhttps://evil.test',
    'https://youtube.com/redirect?q=test',
    'https://youtube.com/watch?v=test',
    'https://youtube.com/channel/UCabc',
    'https://www.youtube.com/@../foo',
    'https://youtube.com/@..',
    'javascript:alert(1)',
    '//youtube.com/@channel',
    'https://evil.naver.com/' + id,
    'https://chzzk.naver.com/short',
    'https://chzzk.naver.com/live/' + id,
  ])
    assert.equal(creatorChannel(value), null, value)
})
test('publication replaces private IDs, omits personal fields and rejects unpriced or invalid channel input', () => {
  const s = session({ character: 'Secret name', notes: 'Secret note', silver: 12345, ap: 180, dp: 215 })
  const publicData = reportSnapshot(s, 'share-1', 'https://twitch.tv/MyChannel')
  assert.equal(publicData.key, 'share-1')
  assert.equal(publicData.creator, 'https://www.twitch.tv/mychannel')
  assert.equal(Object.hasOwn(reportSnapshot(s, 'share-1'), 'creator'), false)
  for (const key of ['character', 'notes', 'date', 'ap', 'dp', 'loot', 'id', 'tax'])
    assert.equal(Object.hasOwn(publicData, key), false)
  assert.throws(() => reportSnapshot(s, s.id))
  assert.throws(() => reportSnapshot(s, 'public', 'https://untrusted.test/external'))
  assert.throws(() => reportSnapshot({ ...s, trash: 10, price: 0 }, 'public'))
  assert.equal(sessionSchema.safeParse({ ...s, creator: publicData.creator }).data.creator, undefined)
  assert.equal(s.id, 'private')
})
test('bad optional links never render and a newer unlinked snapshot clears the ranking link', () => {
  const report = entry('me', 123)
  const withLink = { ...report, data: { ...report.data, creator: 'https://twitch.tv/Me_123' } }
  const bad = {
    ...report,
    id: 'b',
    createdAt: at + 10,
    data: { ...report.data, key: 'second', creator: 'https://untrusted.test' },
  }
  const rows = readBoard({ entries: [withLink, bad] }, 'EU', ['Witch'])
  assert.equal(rows.entries.length, 2)
  assert.equal(rows.entries[0].data.creator, undefined)
  assert.equal(rows.entries[1].data.creator, 'https://www.twitch.tv/me_123')
  assert.equal(rankEntries(rows.entries)[0].creator, undefined)
  assert.equal(rankEntries([rows.entries[1]])[0].creator, 'https://www.twitch.tv/me_123')
})
test('private rival lists are regional, bounded and contain only identifiers and names', () => {
  const someone = { region: 'EU', author: 'Someone', userId: 'same' }
  assert.equal(rivalsSchema.safeParse([someone, someone]).success, false)
  assert.deepEqual(
    rivalsSchema.parse([
      { ...someone, creator: 'private' },
      { ...someone, region: 'NA' },
    ]),
    [someone, { ...someone, region: 'NA' }],
  )
  assert.equal(rivalsSchema.safeParse([{ ...someone, userId: 'a/b' }]).success, false)
  assert.equal(
    rivalsSchema.safeParse(Array.from({ length: 201 }, (_, i) => ({ ...someone, userId: String(i) }))).success,
    false,
  )
})

test('spot definitions carry no journal, private library, creator or contact metadata', () => {
  const holder = {
    ...definition(),
    id: 'secret',
    sourceId: 'import-id',
    publicationId: 'public',
    region: 'EU',
    updatedAt: at,
    character: 'secret',
    notes: 'secret',
    loot: [{}],
    author: 'secret',
  }
  assert.deepEqual(definitionSchema.parse(holder), definition())
  for (const patch of [
    { mode: 'custom' },
    { mode: 'life' },
    { skill: 'Fishing' },
    { mode: 'life', skill: 'Hunting', ap: 350 },
    { name: '  ' },
    { name: 'counter\u202etext' },
    { description: 'x'.repeat(481) },
    { territory: 'bad\nterritory' },
    { ap: -1 },
    { dp: 1.2 },
    { price: 1e14 },
    { price: 1.3 },
    { drops: ['one', ' ONE '] },
    { drops: [''] },
    { drops: Array(13).fill('one') },
  ]) {
    assert.equal(definitionSchema.safeParse(definition(patch)).success, false, JSON.stringify(patch))
  }
})
test('creating a spot from a private run copies no personal or performance data and no supply costs', () => {
  const loot = ['Log', 'log', 'Pearl'].map((item) => ({ item, price: 200, quantity: 4, id: 321, channel: 'market' }))
  const source = session({
    mode: 'life',
    skill: 'Hunting',
    ap: 350,
    dp: 425,
    price: 6500,
    trash: 1234,
    costs: 1200,
    notes: 'Private notes',
    character: 'MyPrivateChar',
    loot: [...loot, { ...loot[0], item: 'Buff', channel: 'cost' }],
  })
  const result = definitionFromRun(source)
  assert.deepEqual(result, {
    ...newDefinition('life'),
    name: source.spot,
    skill: 'Hunting',
    price: 6500,
    drops: ['Log', 'Pearl'],
  })
  assert.ok(definitionSchema.safeParse(result).success)
  const long = definitionFromRun(
    session({ loot: Array.from({ length: 25 }, (_, i) => ({ ...loot[0], item: 'Item ' + i })) }),
  )
  assert.equal(long.drops.length, 12)
})
test('a direct spot link validates the server envelope and keeps regional ownership on a recovered publication', () => {
  const post = listing({ mine: true, region: 'NA' })
  assert.deepEqual(readSpotPost({ entry: post }), post)
  assert.throws(() => readSpotPost({ entry: { ...post, data: { ...post.data, price: -1 } } }))
  assert.equal(planSpot([], 'EU', post.data, { from: post }).ok, false)
  const restored = planSpot([], 'NA', post.data, { from: post })
  assert.equal(restored.item.publicationId, post.id)
  assert.equal(restored.item.sourceId, undefined)
  assert.deepEqual(definitionSchema.parse(restored.item), post.data)
  assert.equal(planSpot(restored.spots, 'NA', { ...post.data, name: 'Other name' }, { from: post }).ok, false)
})
test('public discovery validates board ownership fields, filters by region and orders genuine likes deterministically', () => {
  const first = listing({ likes: 2, createdAt: at - 100 })
  const second = listing({ id: 's2', likes: 1, data: definition({ name: 'A loop', territory: 'Valencia' }) })
  const third = listing({ id: 's3', likes: 2, createdAt: at - 50 })
  const invalid = [
    null,
    listing({ region: 'KR', id: 'other' }),
    listing({ mine: 'yes', id: 'bad' }),
    listing({ likes: -1, id: 'invalid' }),
    listing({ id: 'invalid?id' }),
    first,
  ]
  const board = readSpotBoard({ entries: [second, first, third, ...invalid] }, 'EU')
  assert.equal(board.entries.length, 3)
  assert.equal(board.omitted, invalid.length)
  assert.deepEqual(
    rankSpots(board.entries, 'popular').map((p) => p.id),
    ['s3', 'spot-1', 's2'],
  )
  assert.deepEqual(
    rankSpots(board.entries, 'recent').map((p) => p.id),
    ['s2', 's3', 'spot-1'],
  )
  assert.equal(rankSpots(board.entries, 'name')[0].id, 's2')
  assert.equal(matchesSpot(first.data, 'calpheon Sharp Player', 'pve', '', 'Player one'), true)
  assert.equal(matchesSpot(first.data, 'Calpheon', '', 'Valencia'), false)
  assert.equal(matchesSpot(first.data, '', 'life', ''), false)
  assert.throws(() => readSpotBoard({ entries: Array(501).fill(first) }, 'EU'))
})
test('imports are independent, keep unique library IDs and reject collisions including official names', () => {
  const post = listing()
  const plan = planSpot([], 'EU', post.data, { from: post })
  assert.equal(plan.ok, true)
  assert.equal(plan.item.sourceId, post.id)
  assert.notEqual(plan.item.id, post.id)
  assert.notEqual(plan.item.drops, post.data.drops)
  assert.equal(planSpot(plan.spots, 'EU', definition({ name: 'Another name' }), { from: post }).ok, false)
  assert.equal(planSpot([], 'NA', definition(), { from: post }).ok, false)
  assert.equal(planSpot(plan.spots, 'EU', definition({ name: ' NORTH  camp · upper rotation ' })).ok, false)
  assert.equal(planSpot(plan.spots, 'NA', definition()).ok, true)
  const builtIn = definition({ name: 'CENTAUrus herd' })
  assert.equal(nameTaken([], 'EU', builtIn), true)
  const unique = availableName([], 'EU', builtIn)
  assert.notEqual(unique, builtIn.name)
  const made = planSpot([], 'EU', { ...builtIn, name: unique })
  assert.equal(made.ok, true)
  assert.equal(availableName(made.spots, 'EU', builtIn), builtIn.name + ' (custom 2)')
  const edit = planSpot(plan.spots, 'EU', definition({ price: 1 }), { edit: plan.item })
  assert.equal(edit.ok, true)
  assert.equal(edit.item.id, plan.item.id)
  assert.equal(edit.item.sourceId, post.id)
  assert.equal(plan.item.price, 1800)
  assert.equal(post.data.price, 1800)
  assert.equal(planSpot([], 'EU', definition(), { edit: plan.item }).ok, false)
  assert.equal(findCustom(edit.spots, 'life', edit.item.name), undefined)
  assert.equal(findCustom(edit.spots, 'pve', edit.item.name).price, 1)
})
test('custom library backup validator enforces identity and UTF-8 byte budget', () => {
  const row = planSpot([], 'EU', definition()).item
  const another = { ...row, name: 'A new name' }
  assert.equal(customSpotsSchema.safeParse([row, another]).success, false)
  assert.equal(customSpotsSchema.safeParse([row, { ...row, id: 'different' }]).success, false)
  const huge = Array.from({ length: 240 }, (_, i) => ({
    ...row,
    id: 'r' + i,
    name: 'Loop ' + i,
    description: '森'.repeat(480),
    drops: ['子'.repeat(90), '鳥'.repeat(90)],
  }))
  assert.ok(Buffer.byteLength(JSON.stringify(huge)) > 445 * 1024)
  assert.equal(customSpotsSchema.safeParse(huge).success, false)
})
test('a saved life route survives the existing clock format and prefills only safe defaults', () => {
  const def = {
    ...newDefinition('life'),
    name: 'Rotating coast',
    skill: 'Fishing',
    price: 9500,
    vendor: 'Fish',
    drops: ['Rough Stone'],
  }
  const library = planSpot([], 'EU', def).spots
  const context = { spot: def.name, mode: 'life', date: at }
  const clock = readClock(JSON.parse(JSON.stringify(startClock(emptyClock, at, context))))
  const draft = createDraft({ ...clock.context, seconds: 61 }, 'EU', [], library)
  assert.equal(draft.skill, 'Fishing')
  assert.equal(draft.spot, def.name)
  assert.equal(draft.price, 9500)
  assert.equal(draft.seconds, 61)
  assert.equal(draft.trash, 0)
  assert.equal(draft.silver, 0)
  assert.equal(draft.notes, '')
  assert.deepEqual(draft.loot, [])
  assert.equal(sessionSchema.safeParse(draft).success, true)
  const prior = { ...draft, price: 10200, trash: 4, notes: 'Private comment' }
  const otherSkill = { ...prior, skill: 'Gathering', price: 500 }
  assert.equal(createDraft(clock.context, 'EU', [otherSkill, prior], library).price, 10200)
  assert.equal(createDraft(clock.context, 'NA', [], library).price, 0)
  assert.equal(createDraft({ session: prior }, 'EU', [], library), prior)
  assert.equal(spotDefaults(session(), 'Centaurus Herd', [], library).price, 21900)
  assert.equal(spotDefaults(session(), def.name, [], library).price, 0)
})
test('private gear is never inferred from community AP or DP suggestions', () => {
  const row = planSpot([], 'EU', definition()).item
  const draft = createDraft({ mode: row.mode, spot: row.name }, 'EU', [], [row])
  assert.equal(draft.ap, 0)
  assert.equal(draft.dp, 0)
  assert.equal(draft.price, row.price)
  assert.equal(draft.trash, 0)
})
test('account inventory isolates regions and kinds without the public board cap', () => {
  const item = { id: 'one', kind: 'grind', region: 'EU', created: at }
  const many = Array.from({ length: 525 }, (_, i) => ({ ...item, id: 'r-' + i, created: at - i }))
  const items = [
    ...many,
    ...many,
    { ...item, region: 'NA' },
    { ...item, kind: 'grind-spots' },
    { ...item, kind: 'guides' },
    { ...item, id: 'bad/id' },
    null,
  ]
  assert.equal(readPosts({ items }, 'EU', 'grind').length, 525)
  assert.equal(readPosts({ items }, 'EU', 'grind-spots').length, 1)
  assert.equal(readPosts({ items }, 'NA', 'grind').length, 1)
  assert.throws(() => readPosts({}, 'EU', 'grind'))
})

test('publish, like and withdraw use only the selected board and validate response IDs', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    calls.push([path, init.method, init.body ? JSON.parse(init.body) : undefined])
    return Response.json({ id: 'published-id' })
  })
  const spot = definition()
  const privateSpot = planSpot([], 'EU', spot).item
  assert.equal(await publishPost('grind-spots', 'EU', privateSpot), 'published-id')
  await likePost('grind-spots', 'published-id')
  await withdrawPost('grind-spots', 'published-id')
  await assert.rejects(withdrawPost('grind', 'bad/?'))
  assert.deepEqual(calls, [
    ['/api/board/grind-spots', 'POST', { region: 'EU', data: spot }],
    ['/api/board/grind-spots/published-id/like', 'POST', {}],
    ['/api/board/grind-spots/published-id', 'DELETE', undefined],
  ])
})
test('network boundary rejects private sessions and malformed publication receipts, stripping unrelated fields', async (t) => {
  const published = []
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    published.push({ path, body: JSON.parse(init.body) })
    return Response.json({ id: 'invalid/id' })
  })
  const s = session({ notes: 'Private', silver: 300, character: 'Secret name' })
  await assert.rejects(publishPost('grind', 'EU', s, 'reviewer'))
  assert.equal(published.length, 0)
  const data = reportSnapshot(s, 'public-key', 'https://youtube.com/@Player')
  const before = Date.now()
  await assert.rejects(
    publishPost('grind', 'EU', { ...data, notes: s.notes, id: s.id, character: s.character }, 'reviewer'),
  )
  const submittedAt = published[0].body.submittedAt
  assert.ok(submittedAt >= before && submittedAt <= Date.now())
  assert.deepEqual(published, [
    { path: '/api/board/grind', body: { region: 'EU', data, submittedAt, userId: 'reviewer' } },
  ])
})
test('leaving a league counts already withdrawn posts, stops on failures and preserves retryable reports', async (t) => {
  const paths = []
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    assert.equal(init.method, 'DELETE')
    paths.push(path)
    if (path.endsWith('gone')) return Response.json({ message: 'Not found' }, { status: 404 })
    if (path.endsWith('failed')) return Response.json({ message: 'Sign in again.' }, { status: 401 })
    return Response.json({ deleted: true })
  })
  const counts = []
  const result = await withdrawReports(['one', 'gone', 'one', 'failed', 'untouched'], (n) => counts.push(n))
  assert.deepEqual(result.removed, ['one', 'gone'])
  assert.deepEqual(counts, [1, 2])
  assert.equal(result.error, 'Sign in again.')
  assert.deepEqual(paths, ['/api/board/grind/one', '/api/board/grind/gone', '/api/board/grind/failed'])
})

test('unranked reports remain readable without changing a weekly total, season standing, top creator or peer target', () => {
  const ordinary = entry('me', 15)
  const second = entry('friend', 22)
  const excluded = entry('me', 90000, { id: 'unranked', createdAt: at + 10 })
  excluded.data.key = 'public-different'
  excluded.data.unranked = true
  excluded.data.creator = 'https://www.twitch.tv/unrelated'
  const entries = readBoard({ entries: [ordinary, second, excluded] }, 'EU', ['Witch']).entries
  assert.equal(entries.length, 3)
  assert.equal(entries[0].data.unranked, true)
  const ranks = rankEntries(entries)
  assert.equal(ranks[1].creator, undefined)
  assert.equal(ranks[1].net, 15)
  assert.equal(ranks[1].count, 1)
  assert.equal(weeklyBreakdown(entries, at, 'me', 1)[0].net, 37)
  assert.equal(seasonStanding(entries, 'me', at).rival.gap, 7)
  assert.deepEqual(rankEntries([excluded]), [])
  assert.deepEqual(inPeriod([excluded], leagueRange('season', at)), [])
})
