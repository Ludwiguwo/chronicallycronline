import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'tsx/esm/api'

const stop = register()
const { compareGroups, distribution, orderGroups } = await import('../src/features/grind/comparisons.ts')
const { historyFilters, silverBound } = await import('../src/features/grind/historyFilters.ts')
const { sessionCard, leagueCard } = await import('../src/features/grind/cards.ts')
const { cardHeight, cardWidth, paintCard } = await import('../src/features/grind/cardCanvas.ts')
const { rankEntries } = await import('../src/features/grind/leagueModel.ts')
const { newSession, toReport } = await import('../src/features/grind/session.ts')
stop()

const at = Date.UTC(2026, 11, 29, 14)
const stack = (data = {}) => ({ item: 'Black Stone', id: 16001, channel: 'market', quantity: 2, price: 1500, ...data })
const run = (fields = {}) => ({
  ...newSession('EU', 'pve', at),
  spot: 'Centaurus Herd',
  className: 'Witch',
  spec: 'Awakening',
  ...fields,
})
const sample = (net, fields = {}) => ({ ...toReport(run()), net, at, ...fields })
const filters = (q) => historyFilters(new URLSearchParams(q))
const tested = (query, session) => filters(query).matches(session)
const equal = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b)

test('silver filters accept exact compact values and reject rounding or malformed numbers', () => {
  for (const [text, expected] of [
    [' -1.31B ', -1310000000],
    ['−2.5m', -2500000],
    ['10,500', 10500],
    ['0', 0],
    ['1.0001M', 1000100],
    ['100T', 100000000000000],
    ['0.000000001B', 1],
    ['0.999k', 999],
    ['', undefined],
    ['4.00', 4],
  ])
    assert.equal(silverBound(text), expected)
  for (const text of [
    '1,23',
    '3.51',
    '0.00001K',
    '2e5',
    'Infinity',
    '100.000000000001T',
    '1e-8',
    '--45',
    '2.1M.3',
    '1.2.3',
    '−',
  ])
    assert.equal(silverBound(text), null, text)
})

test('history net filters count trade proceeds, expenses, zero, negative and inclusive limits', () => {
  const cost = run({ loot: [stack()], costs: 2000 }) // 1950 collected, 50 lost.
  assert.ok(tested({ netMin: '-50', netMax: '-50' }, cost))
  assert.ok(tested({ netMax: '0' }, cost))
  assert.ok(!tested({ netMin: '0' }, cost))
  assert.ok(tested({ netMin: '0', netMax: '0' }, run()))
  assert.ok(tested({ netMin: '1.2B', netMax: '2B' }, run({ silver: 1200000000 })))
  assert.ok(!tested({ netMin: '1.200000001B' }, run({ silver: 1200000000 })))
  assert.ok(tested({ minutesMin: '1.5', minutesMax: '1.5' }, run({ seconds: 90 })))
  assert.ok(!tested({ minutesMax: '1.5' }, run({ seconds: 91 })))
  assert.ok(!tested({ minutesMin: '1.5' }, run({ seconds: 89 })))
  assert.ok(tested({ minutesMin: '2.05', minutesMax: '2.05' }, run({ seconds: 123 })))
  assert.ok(tested({ minutesMax: '10080' }, run({ seconds: 604800 })))
  assert.ok(tested({}, cost))
})

test('item and quantity filters join on the same stacks and include named guide trash and expenses', () => {
  const s = run({
    trash: 7,
    loot: [
      stack(),
      stack({ item: 'Black   stone', quantity: 3 }),
      stack({ channel: 'keep', quantity: 8 }),
      stack({ item: 'Frenzy Draught', id: 795, channel: 'cost', quantity: 3 }),
      stack({ item: 'Vendor trophy', id: 0, channel: 'vendor', quantity: 1 }),
    ],
  })
  assert.ok(tested({ loot: 'Black Stone', quantityMin: '13', quantityMax: '13' }, s))
  assert.ok(tested({ loot: '16001', channel: 'market', quantityMin: '5', quantityMax: '5' }, s))
  assert.ok(!tested({ loot: 'black', channel: 'market', quantityMin: '6' }, s))
  assert.ok(!tested({ loot: 'black', channel: 'cost' }, s))
  assert.ok(tested({ loot: 'Draught', channel: 'cost', quantityMin: '3' }, s))
  assert.ok(tested({ loot: 'centaurus mane', channel: 'vendor', quantityMin: '7', quantityMax: '7' }, s))
  assert.ok(tested({ channel: 'vendor', quantityMin: '8' }, s))
  assert.ok(tested({ channel: 'trash', quantityMax: '7' }, s))
  assert.ok(!tested({ channel: 'trash', quantityMax: '6' }, s))
  assert.ok(tested({ loot: 'vendor loot' }, s))
  assert.ok(tested({ quantityMin: '24', quantityMax: '24' }, s))
  assert.ok(tested({ quantityMax: '0' }, run()))
  assert.ok(!tested({ loot: 'black', quantityMax: '0' }, run()))
  assert.ok(!tested({ loot: 'centaurus mane' }, run({ mode: 'life', trash: 1 })))
})

test('bad history query strings explain invalid ranges and never quietly widen the selection', () => {
  for (const params of [
    { netMin: '4', netMax: '-20' },
    { minutesMin: '5', minutesMax: '4' },
    { minutesMin: '-1' },
    { minutesMax: '10081' },
    { channel: 'invalid' },
    { quantityMax: '1.25' },
    { quantityMin: '4', quantityMax: '1' },
    { quantityMin: '9000000000' },
    { netMax: 'ORR' },
    { loot: 'x'.repeat(97) },
  ]) {
    const value = filters(params)
    assert.ok(value.error)
    assert.ok(value.count)
    assert.equal(value.matches(run()), false)
  }
  assert.equal(filters({ channel: '', netMin: ' ', minutesMax: '0' }).count, 1)
})

test('spot baselines weight matched strata by focal time and exclude unmatched activity, spec and class', () => {
  const a = sample(100)
  const b = sample(600, { seconds: 7200, className: 'Musa' })
  const rows = [
    a,
    b,
    sample(4000, { className: 'Shai' }),
    sample(2000, { className: '' }),
    sample(50, { spot: 'Forest' }),
    sample(30, { spot: 'River', seconds: 3600 }),
    sample(100, { spot: 'River', className: 'Musa', seconds: 3600 }),
    sample(20000, { spot: 'Forest', mode: 'life' }),
    sample(20000, { spot: 'Forest', spec: 'Succession' }),
    sample(70000, { spot: 'Forest', className: '' }),
  ]
  const groups = compareGroups(rows, 'spots', false)
  const focal = groups.find((g) => g.spot === 'Centaurus Herd')
  assert.equal(focal.count, 4)
  assert.equal(focal.peerCount, 3)
  assert.equal(focal.matchedCount, 2)
  assert.equal(focal.matchedSeconds, 10800)
  equal(focal.baseline, (40 + 100 * 2) / 3)
  equal(focal.matched, 700 / 3)
  equal(focal.delta, (700 - 240) / 3)
  assert.ok(groups.some((g) => g.mode === 'life' && g.delta === null))
})

test('class comparison respects the chosen specialization grouping and excludes the whole focal class', () => {
  const rows = [
    sample(60),
    sample(300, { spec: 'Succession' }),
    sample(100, { className: 'Musa' }),
    sample(9999, { spot: 'Unmatched spot' }),
    sample(4000, { className: '' }),
  ]
  const all = compareGroups(rows, 'classes', false)
  const witch = all.find((g) => g.label === 'Witch')
  assert.equal(witch.peerCount, 1)
  assert.equal(witch.matchedCount, 2)
  assert.equal(witch.matched, 180)
  assert.equal(witch.delta, 80)
  assert.equal(all.find((g) => g.className === '_').delta, null)
  const split = compareGroups(rows, 'classes', true)
  const awakening = split.find((g) => g.label === 'Witch' && g.spec === 'Awakening')
  assert.equal(awakening.matchedCount, 1)
  assert.equal(awakening.peerCount, 2)
  assert.equal(awakening.delta, -140)
  assert.ok(orderGroups(split, 'seconds', 2).every((g) => g.seconds >= 7200))
  assert.equal(orderGroups(split, 'delta').at(-1).delta, null)
})

test('session peers leave one run out, preserve duplicate public keys and keep losses', () => {
  const rows = [
    sample(-70, { key: 'same' }),
    sample(30, { key: 'same', seconds: 1800 }),
    sample(900, { spot: 'Not the same place' }),
  ]
  const groups = compareGroups(rows, 'sessions', false)
  assert.equal(groups.length, 3)
  assert.equal(groups[0].baseline, 60)
  assert.equal(groups[0].delta, -130)
  assert.equal(groups[1].delta, 130)
  assert.equal(groups[2].baseline, null)
  assert.equal(orderGroups(groups, 'hourly')[0].sample, rows[2])
  assert.equal(orderGroups(groups, 'delta')[0].sample, rows[1])
  assert.deepEqual(compareGroups([], 'sessions', false), [])
})

test('session distribution interpolates quartiles by hourly rate without time weighting', () => {
  const rows = [sample(-10), sample(0), sample(12, { seconds: 1800 }), sample(80, { seconds: 720 })]
  assert.deepEqual(distribution(rows), { low: -2.5, high: 118, median: 12, profitable: 2, loss: 1, short: 1 })
  assert.equal(distribution([sample(19)]).low, 19)
  assert.equal(distribution([]).median, null)
})

const sensitive = run({
  id: 'private-session-key',
  character: 'HiddenCharacter',
  notes: 'Never copy these notes',
  spot: 'HiddenRoute',
  loot: [
    stack({ item: 'Hidden sellable', quantity: 3, quote: { region: 'EU', source: 'HiddenSource', asOf: at } }),
    stack({ item: 'Kept only', channel: 'keep' }),
    stack({ item: 'Hidden cost', channel: 'cost', quantity: 1 }),
  ],
  trash: 2,
  price: 500,
  silver: 1000,
  costs: 175,
  ap: 375,
  dp: 488,
})
const include = { name: true, date: true, spot: true, characterClass: true, items: true }
const forbidden =
  /private-session-key|Never copy|HiddenSource|quote|16001|twitch|channel|secret-id|user-id|creator|Hidden cost source/

test('a session receipt defaults to anonymous totals, with explicit detail opt-ins and no raw session metadata', () => {
  const safe = sessionCard(sensitive)
  assert.doesNotMatch(JSON.stringify(safe), forbidden)
  assert.doesNotMatch(JSON.stringify(safe), /Hidden|Witch|Awakening|Dec|Kept only/)
  assert.equal(safe.main, '3,250')
  assert.equal(safe.details.length, 0)
  const full = sessionCard(sensitive, include)
  assert.doesNotMatch(JSON.stringify(full), forbidden)
  for (const text of [
    'HiddenCharacter',
    'HiddenRoute',
    'Witch',
    'Awakening',
    'Dec',
    'Kept only',
    'Hidden cost',
    'Hidden sellable',
  ])
    assert.ok(JSON.stringify(full).includes(text), text)
  assert.deepEqual(
    full.details.slice(0, 4).map((row) => row.calculation),
    ['2 × 500', '3 × 1,500', '2 × 1,500', '1 × 1,500'],
  )
  assert.deepEqual(
    full.details.map((row) => row.value),
    ['1,000', '2,925', 'Kept', '-1,500', '1,000', '-175'],
  )
  assert.match(sessionCard(run({ trash: 1, price: 0 })).footnote, /unpriced/)
  assert.equal(sessionCard(run({ mode: 'life', skill: 'Hunting' })).art, 'meals')
})

test('league cards include only reviewed standings, eligible period facts and explicit names', () => {
  const reports = Array.from({ length: 101 }, (_, i) => ({
    id: 'secret-id-' + i,
    userId: 'user-id',
    author: 'HiddenAuthor',
    mine: true,
    createdAt: at + i,
    region: 'EU',
    data: {
      ...toReport(sensitive),
      net: 100000000000000 - i,
      key: 'secret-id-' + i,
      creator: 'https://twitch.tv/hidden',
    },
  }))
  const score = rankEntries(reports)[0]
  const scope = { metric: 'net', period: { kind: 'season', start: at }, players: 14 }
  const safe = leagueCard(score, 'EU', scope)
  assert.doesNotMatch(JSON.stringify(safe), forbidden)
  assert.doesNotMatch(JSON.stringify(safe), /Hidden|Witch|Awakening|Dec/)
  assert.equal(safe.main, '#1 of 14')
  assert.equal(safe.stats[0].value, score.exactNet.toLocaleString('en-US'))
  assert.match(safe.title, /2026 · Q4/)
  assert.match(safe.subtitle, /Diamond/)
  const featured = leagueCard(score, 'EU', scope, include)
  assert.doesNotMatch(JSON.stringify(featured), forbidden)
  assert.equal(featured.title, 'HiddenAuthor')
  assert.deepEqual(
    featured.details.map((d) => d.value),
    ['HiddenRoute', 'Witch · Awakening'],
  )
  const filtered = leagueCard(score, 'EU', { players: 2, metric: 'seconds' })
  assert.equal(filtered.title, 'Selected standings')
  assert.match(filtered.unit, /time played/)
  assert.doesNotMatch(filtered.subtitle, /division/)
})

test('canvas rendering stays within bounds for long receipts and uses only whitelisted card fields', () => {
  const max = run({
    ...sensitive,
    spot: 'W'.repeat(90),
    loot: Array.from({ length: 80 }, (_, i) => stack({ item: 'Item ' + i + ' ' + 'W'.repeat(80) })),
  })
  const card = sessionCard(max, include)
  const lines = []
  const fake = {
    fillRect() {},
    measureText(text) {
      return { width: text.length * 23 }
    },
    fillText(text, x, y, width) {
      lines.push({ text, x, y, width })
    },
    createLinearGradient() {
      return { addColorStop() {} }
    },
    drawImage() {
      throw Error('Missing art must render a text-only fallback')
    },
  }
  paintCard(fake, card)
  assert.equal(cardWidth, 1200)
  assert.equal(cardHeight(sessionCard(max)), 650)
  assert.ok(cardHeight(card) < 5400)
  assert.ok(lines.length > 250)
  assert.equal(lines.filter((row) => row.text === '2 × 1,500').length, 80)
  assert.ok(lines.every(({ x, y, width }) => x > 0 && x < cardWidth && y > 0 && y < cardHeight(card) && width > 0))
  assert.doesNotMatch(JSON.stringify(lines), forbidden)
})
