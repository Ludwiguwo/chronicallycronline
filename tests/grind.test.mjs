import test from 'node:test'
import assert from 'node:assert/strict'
import {
  collect,
  defaultTax,
  exportCSV,
  importCSV,
  itemProceeds,
  newSession,
  payoutPercent,
  perHour,
  planJournal,
  readBoard,
  sessionSchema,
  toReport,
  totals,
} from '../src/features/grind/session.ts'
import {
  classStats,
  groupStats,
  killCap,
  localDailyStats,
  localDay,
  measuredRates,
  rateFromKills,
  startOfDays,
  summarize,
  timeLabel,
  timeToLevel,
} from '../src/features/grind/insights.ts'
import { choicesFor, source, spots } from '../src/features/grind/catalog.ts'

const when = Date.UTC(2026, 11, 28, 16, 15, 23, 24)
const run = (overrides = {}) => ({
  ...newSession('EU', 'pve', when),
  spot: 'Blood Wolf Settlement',
  id: 'run-01',
  className: 'Guardian',
  ...overrides,
})
const line = (channel, quantity = 3, price = 100) => ({ channel, quantity, price, id: 16001, item: 'Black Stone' })
const sample = (overrides = {}) => ({ ...toReport(run()), at: when, ...overrides })

test('Pearl Abyss net market rates and independent bonuses', () => {
  assert.equal(payoutPercent(defaultTax), 65)
  assert.equal(collect(10_000, defaultTax), 6500)
  assert.equal(payoutPercent({ ...defaultTax, valuePack: true }), 84.5)
  assert.equal(collect(10_000, { ...defaultTax, valuePack: true }), 8450)
  assert.equal(payoutPercent({ valuePack: true, tradeBonus: true, fame: 1.5 }), 88.725)
  assert.equal(collect(1_000_000, { valuePack: true, tradeBonus: true, fame: 1.5 }), 887250)
  assert.equal(collect(1, defaultTax), 0)
  assert.equal(collect(101, defaultTax), 65)
})
test('stack collection stays exact, including the upper silver bound', () => {
  for (const fame of [0, 0.01, 0.5, 1.25, 1.5, 4.99, 5]) {
    for (const valuePack of [true, false])
      for (const tradeBonus of [true, false]) {
        const rate = 65n * BigInt(10000 + Math.round(100 * fame) + (valuePack ? 3000 : 0) + (tradeBonus ? 500 : 0))
        for (const silver of [1, 9999, 999999, 1000000, 1234567, 99999999999999, 100000000000000]) {
          assert.equal(collect(silver, { valuePack, fame, tradeBonus }), Number((BigInt(silver) * rate) / 1000000n))
        }
      }
  }
})
test('vendor, market, kept items, flat expenses and per-item costs are distinct', () => {
  const s = run({
    seconds: 1800,
    trash: 100,
    price: 7764,
    silver: 200,
    costs: 50,
    loot: [line('market'), line('vendor'), line('keep'), line('cost', 2, 30)],
  })
  assert.deepEqual(totals(s), {
    gross: 777200,
    market: 300,
    vendor: 300,
    costs: 110,
    fees: 105,
    kept: 300,
    trashSilver: 776400,
    net: 776985,
    unpriced: 0,
    hourly: 1553970,
    trashHourly: 200,
  })
  assert.equal(itemProceeds(line('keep'), defaultTax), 0)
  assert.equal(itemProceeds(line('cost'), defaultTax), -300)
  assert.equal(itemProceeds(line('vendor'), defaultTax), 300)
  assert.equal(itemProceeds(line('market'), defaultTax), 195)
  assert.equal(totals(run({ costs: 25, seconds: 900 })).hourly, -100)
  assert.equal(perHour(95, 0), 0)
})
test('missing prices are visible, and recorded loot is never multiplied by buffs', () => {
  const s = run({
    trash: 10,
    agris: 43000,
    dropRate: 350,
    scroll: 2,
    loot: [line('keep', 2, 0), line('market', 1, 0), line('vendor', 2, 0), line('cost', 1, 0)],
  })
  assert.equal(totals(s).unpriced, 4)
  assert.equal(totals({ ...s, price: 20 }).net, 200)
})
test('malformed session and extreme trade values are rejected before saving', () => {
  assert.equal(sessionSchema.safeParse(run()).success, true)
  for (const patch of [
    { spot: ' ' },
    { seconds: 0 },
    { seconds: 7 * 86400 + 1 },
    { date: NaN },
    { silver: -1 },
    { trash: 0.1 },
    { price: Infinity },
    { exp: 101 },
    { level: 76 },
    { region: 'private' },
    { costs: 1e16 },
    { mode: ' ' },
    { scroll: 3 },
    { notes: '\0' },
    { loot: [line('unknown')] },
    { loot: [line('market', 0)] },
    { loot: [line('market', 100, 1e13)] },
    { loot: Array(81).fill(line('market')) },
    { tax: { ...defaultTax, fame: 0.123 } },
    { trash: 1e8, price: 1e13 },
  ])
    assert.equal(sessionSchema.safeParse(run(patch)).success, false, JSON.stringify(patch))
})
test('full CSV round trip preserves quotes, multiline notes, Unicode, price stamp and private fields', () => {
  const s = run({
    spot: 'Tshira, "west" — 篝火',
    notes: 'First line\r\nNext, "quoted"\n',
    exp: 0.00001,
    character: 'Névé',
    level: 64,
    mastery: 1510,
    skill: 'Hunting',
    mode: 'life',
    energy: 510,
    tax: { valuePack: true, fame: 1.5, tradeBonus: true },
    loot: [
      { ...line('market'), quote: { source: 'Arsha v2 · snapshot', asOf: when, region: 'EU' } },
      line('cost', 15, 10),
    ],
  })
  const csv = exportCSV([s])
  const result = importCSV(csv, 'NA', [], ['Guardian'])
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.sessions, [s])
  assert.equal(result.duplicates, 0)
})
test('formula-like cells are neutralized for spreadsheets without changing the saved values', () => {
  for (const text of [
    '=SUM(A1:A5)',
    '-9+10',
    '+1',
    '@evil',
    "'=literal",
    "''text",
    '   @evil',
    '\tformula',
    '\ntext',
  ]) {
    const s = run({ notes: text })
    const csv = exportCSV([s])
    assert.ok(csv.includes('"\'' + text + '"'), text)
    assert.deepEqual(importCSV(csv, 'EU', []).sessions, [s])
  }
})
test('CSV import merges without overwriting existing IDs and ignores computed totals', () => {
  const a = run(),
    b = run({ id: 'run-02', silver: 4000 })
  const data = exportCSV([a, b, b]).replaceAll('"4000","4000"', '"0","999999"')
  const result = importCSV(data, 'EU', [run({ notes: 'different' })])
  assert.equal(result.duplicates, 2)
  assert.equal(result.sessions.length, 1)
  assert.equal(totals(result.sessions[0]).net, 4000)
})
test('CSV preview accepts minimal records and skips malformed records with per-row errors', () => {
  const input =
    'date,spot,minutes,price,trash,className\r\n' +
    '2026-03-29,Velia,1.5,55,10,Guardian\r\n' +
    '2026-02-29,Impossible,5,45,2,Guardian\r\n' +
    '2026-02-14,Undersized,0,45,2,Guardian\r\n' +
    '2026-02-14,Unknown class,10,45,2,Missing\r\n' +
    '2026-02-14,Truncated,5\r\n' +
    '2026-02-14,Negative,5,-2,10,Guardian'
  const result = importCSV(input, 'SEA', [], ['Guardian'])
  assert.equal(result.sessions.length, 1)
  assert.equal(result.errors.length, 5)
  const s = result.sessions[0]
  assert.equal(s.seconds, 90)
  assert.equal(s.region, 'SEA')
  assert.equal(localDay(s.date), '2026-03-29')
  assert.equal(totals(s).net, 550)
  assert.throws(() => importCSV('bad,header\na,b', 'EU', []), /date/)
  assert.throws(() => importCSV('date,spot,seconds\n2026-01-01,"never closed,5', 'EU', []), /closing quote/)
  assert.throws(() => importCSV('date,spot,seconds,spot\n2026-01-01,test,5,abc', 'EU', []), /duplicate/)
  assert.equal(importCSV('date,spot,seconds,loot\n2026-01-01,test,5,invalid', 'EU', []).errors.length, 1)
})
test('public report contains metric fields only and validates region, class and repeated posts', () => {
  const s = run({
    notes: 'private!',
    character: 'PrivateRanger',
    ap: 390,
    loot: [line('market')],
    costs: 12,
    silver: 200,
  })
  const data = toReport(s)
  for (const field of ['character', 'notes', 'ap', 'date', 'loot', 'tax', 'costs', 'id'])
    assert.equal(Object.hasOwn(data, field), false, field)
  assert.equal(data.net, 383)
  const good = {
    data,
    region: 'EU',
    id: 'post',
    author: 'Family',
    userId: 'user',
    createdAt: when,
    liked: false,
    likes: 1,
    mine: false,
  }
  const entries = [
    good,
    { ...good, id: 'newer', createdAt: when + 1 },
    { ...good, userId: 'u2', id: 'their-post' },
    { ...good, region: 'NA' },
    { ...good, data: { ...data, seconds: 0 } },
    { ...good, data: { ...data, className: 'Unknown' } },
    { ...good, data: null },
    { ...good, id: 'bad?id' },
    { ...good, data: { ...data, net: 1e18 } },
    { ...good, data: { ...data, v: 2 } },
    null,
  ]
  assert.deepEqual(
    readBoard({ entries }, 'EU', ['Guardian']).entries.map((e) => e.id),
    ['newer', 'their-post'],
  )
  assert.equal(readBoard({ entries }, 'EU', ['Guardian']).omitted, entries.length - 2)
  assert.throws(() => readBoard({ bad: true }, 'EU', []))
})
test('hourly means use total duration while the median and peak use per-run rates', () => {
  const list = [sample({ net: 120, seconds: 1800, trash: 22 }), sample({ net: 180, seconds: 5400, trash: 44 })]
  const s = summarize(list)
  assert.equal(s.hourly, 150)
  assert.equal(s.median, 180)
  assert.equal(s.best, 240)
  assert.equal(s.lowest, 120)
  assert.equal(s.trashHourly, 33)
  assert.equal(summarize([]).hourly, 0)
  assert.equal(summarize([sample({ net: -10 })]).best, -10)
  assert.equal(groupStats(list, (s) => s.spot).length, 1)
})
test('class comparisons exclude unnamed reports and require two eligible groups', () => {
  const list = ['Guardian', 'Musa', 'Dosa', 'Sage', 'Kunoichi', 'Witch', ''].map((className, i) =>
    sample({
      className,
      net: [100, 95, 85, 70, 55, 20, 9999][i],
      spec: 'Awakening',
    }),
  )
  const ranked = classStats(list, true, 'hourly', 1)
  assert.deepEqual(
    ranked.map((s) => s.tier),
    ['S', 'S', 'A', 'B', 'C', 'D'],
  )
  assert.equal(ranked[0].share, 1 / 6)
  assert.equal(ranked[0].spec, 'Awakening')
  assert.equal(classStats([list[0]], false, 'hourly', 1)[0].tier, null)
  assert.equal(
    classStats(list, false, 'hourly', 5).every((s) => s.tier === null),
    true,
  )
  assert.equal(
    classStats([sample({ net: -10 }), sample({ className: 'Dosa', net: -50 })], false, 'hourly', 0).every(
      (s) => s.tier === null,
    ),
    true,
  )
})
test('calendar streaks survive local midnight and the spring daylight saving transition', () => {
  const noon = (day) => new Date(2026, 2, day, 12).getTime()
  const result = localDailyStats(
    [26, 28, 29, 30, 30].map((day) => sample({ at: noon(day) })),
    noon(31),
  )
  assert.equal(result.longest, 3)
  assert.equal(result.current, 3)
  assert.equal(result.groups.length, 4)
  assert.equal(localDailyStats([sample({ at: noon(28) })], noon(31)).current, 0)
  assert.equal(localDay(startOfDays(3, noon(30))), '2026-03-28')
  assert.equal(timeLabel(3723, true), '01:02:03')
  assert.equal(timeLabel(42), '42s')
})
test('EXP limits match the October 2026 level brackets and are applied after bonuses', () => {
  for (const [level, cap] of [
    [0, 0],
    [1, 20],
    [5, 20],
    [6, 18],
    [49, 3.5],
    [50, 2],
    [55, 2],
    [56, 0.2],
    [61, 0.2],
    [62, 0.02],
    [64, 0.02],
    [65, 0.01],
    [74, 0.01],
    [75, 0],
  ])
    assert.equal(killCap(level), cap)
  const capped = rateFromKills(62, 1_000_000, 150, 500, 100)
  assert.deepEqual(capped, { perKill: 200, hourly: 100000, percent: 10, capped: true })
  assert.equal(rateFromKills(60, 1_000_000, 100, 100, 0).capped, false)
  assert.equal(rateFromKills(75, 1_000_000, 150, 5, 0), null)
  assert.equal(rateFromKills(61, 0, 20, 1000, 0), null)
  assert.equal(timeToLevel(62, 75, 5), 18000)
  assert.equal(timeToLevel(75, 0, 5), 0)
  assert.equal(timeToLevel(62, 100, 0), 0)
  assert.equal(timeToLevel(62, 10, 0), null)
  assert.equal(timeToLevel(62, -5, 20), null)
})
test('measured EXP pace filters by level and adjusts each sample from its own boost', () => {
  const samples = [
    sample({ exp: 1, expBonus: 100, seconds: 1800 }),
    sample({ exp: 1, expBonus: 0, seconds: 5400 }),
    sample({ exp: 50, mode: 'life' }),
    sample({ exp: 20, level: 61 }),
    sample({ exp: 0 }),
  ]
  assert.equal(measuredRates(samples, 62, null)[0].percent, 1)
  assert.equal(measuredRates(samples, 62, 0)[0].percent, 0.75)
  assert.equal(measuredRates(samples, 62, 100)[0].percent, 1.5)
  assert.equal(measuredRates(samples, 75, null).length, 0)
})
test('each guide entry is unique, traceable and never supplies fake earnings', () => {
  assert.equal(new Set(spots.map((s) => s.name)).size, spots.length)
  assert.ok(spots.length >= 100)
  assert.ok(spots.filter((s) => s.trash).length >= 38)
  for (const s of spots) {
    assert.ok(source(s.source).date, s.name)
    assert.ok(source(s.source).url.startsWith('https://www.naeu.playblackdesert.com/'))
    if (s.trash) assert.ok(source(s.trash.source).date && s.trash.price > 0)
    if (s.cap) assert.ok(source(s.capRef).date && s.cap > 0)
    assert.equal('hourly' in s, false)
  }
  assert.equal(spots.find((s) => s.name === 'Centaurus Herd').trash.price, 21900)
  assert.equal(spots.find((s) => s.name === 'Aresion Temple').trash.price, 182049)
  assert.ok(choicesFor('life', 'Hunting').includes('Lake Kaia'))
})

test('a one-use trade pass affects one market line and never stacks with a ring', () => {
  const a = { ...line('market', 100, 100), pass: true }
  const b = line('market', 100, 100)
  const c = { ...line('vendor', 100, 100), pass: true }
  assert.equal(itemProceeds(a, defaultTax), 6825)
  assert.equal(itemProceeds(a, { ...defaultTax, tradeBonus: true }), 6825)
  assert.equal(totals(run({ loot: [a, b, c] })).net, 23325)
  assert.equal(totals(run({ loot: [a, b, c], tax: { ...defaultTax, tradeBonus: true } })).net, 23650)
  assert.equal(totals(run({ loot: [a, b, c] })).fees, 6675)
})

test('CSV preserves a generated very small decimal and neutralizes a leading dash in an ID', () => {
  const s = run({ id: '-legacy', exp: 1e-8, loot: [{ ...line('market'), pass: true }] })
  const result = importCSV(exportCSV([s]), 'EU', [])
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.sessions, [s])
})

test('companion imports validate the whole batch and preserve existing storage on failure', () => {
  const existing = run({ notes: 'Keep me' })
  const before = [[existing], [], [], []]
  const accepted = planJournal(before, [run({ id: 'new', notes: 'New record' }), run({ notes: 'Edited' })])
  assert.equal(accepted.ok, true)
  assert.equal(accepted.parts.flat().length, 2)
  assert.equal(accepted.parts[0][0].notes, 'Edited')
  assert.equal(accepted.parts[1][0].id, 'new')
  const failed = planJournal(before, [run({ id: 'new' }), run({ id: 'invalid', seconds: 0 })])
  assert.equal(failed.ok, false)
  assert.match(failed.error, /seconds/)
  const removed = planJournal(before, [], 'run-01')
  assert.equal(removed.ok, true)
  assert.equal(removed.parts.flat().length, 0)
  assert.deepEqual(before, [[existing], [], [], []])
  assert.equal(before[0][0].notes, 'Keep me')
})
test('UTF-8 byte budget protects every account record on bulk import', () => {
  const before = [[]]
  const large = Array.from({ length: 80 }, (_, i) => run({ id: String(i), notes: '森'.repeat(2000) }))
  assert.equal(planJournal(before, large).ok, false)
  assert.deepEqual(before, [[]])
  const distributed = planJournal([[], [], [], []], large)
  assert.equal(distributed.ok, true)
  assert.equal(distributed.parts.flat().length, 80)
  assert.ok(distributed.parts.every((rows) => Buffer.byteLength(JSON.stringify(rows)) <= 445 * 1024))
})
