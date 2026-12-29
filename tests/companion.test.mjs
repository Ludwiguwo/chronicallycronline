import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const {
  addLoot,
  changedLines,
  draftSchema,
  emptyDraft,
  itemKey,
  marketIndex,
  matchLoot,
  parseLoot,
  parseLootLine,
  sessionFor,
  targetCount,
} = await import('../src/companion/loot.ts')
import { spotIndex } from '../src/features/grind/catalog.ts'
import { newSession, sessionSchema, totals } from '../src/features/grind/session.ts'
import { elapsedMs, emptyClock, pauseClock, resetClock, startClock } from '../src/features/grind/clock.ts'

const region = 'EU'
const market = {
  data: [
    { id: 16001, name: 'Black Stone', basePrice: 129000 },
    { id: 16002, name: 'Memory Fragment', basePrice: 2710000 },
    { id: 721003, name: 'Caphras Stone', basePrice: 885000 },
  ],
  asOf: Date.UTC(2026, 11, 28),
  source: 'Fixture',
}
const spot = spotIndex.get('Tshira Ruins')
const match = (text) => matchLoot(parseLoot(text), marketIndex(market.data), spot, market, region)
test('English log parser understands count prefixes, suffixes, punctuation, timestamp and category tags', () => {
  for (const [text, item, quantity] of [
    ['Black Stone x45', 'Black Stone', 45],
    ['You have obtained [Caphras Stone] x5.', 'Caphras Stone', 5],
    ['[18:01:04] [Loot] You have acquired [Memory Fragment] x2.', 'Memory Fragment', 2],
    ['[Item] Received: [Mass of Pure Magic] × 1,000', 'Mass of Pure Magic', 1000],
    ['3x Ancient Spirit Dust', 'Ancient Spirit Dust', 3],
    ['[Event] Premium Outfit Box (9)', '[Event] Premium Outfit Box', 9],
    ["Garmoth's Heart", "Garmoth's Heart", 1],
  ])
    assert.deepEqual(parseLootLine(text), { item, quantity }, text)
  assert.equal(itemKey('Garmoth’s Heart'), itemKey("Garmoth's Heart"))
})
test('unusable messages, duplicate counts, malformed quantities and oversize inputs are rejected', () => {
  for (const text of [
    '',
    '...',
    'https://invalid.example',
    '[02:00:02] Player: trade',
    'Enhancement success',
    'You lost durability',
    'Black Stone x0',
    'Black Stone x1,2',
    'Black Stone x-1',
    '2 x Black Stone x3',
    'Black Stone x100000001',
    'a'.repeat(500),
  ])
    assert.equal(parseLootLine(text), null, text)
  assert.equal(parseLoot(Array(2001).fill('Black Stone').join('\n\n')).length, 2000)
})
test('rolling recognition removes overlapping lines and retains repeated drops in a new tail', () => {
  const first = parseLoot('Black Stone x2\nCaphras Stone\nMemory Fragment')
  const next = parseLoot('Caphras Stone\nMemory Fragment\nMemory Fragment\nBlack Stone x4')
  assert.deepEqual(changedLines(first, next), next.slice(2))
  assert.deepEqual(changedLines(first, first), [])
  assert.deepEqual(changedLines([], first), first)
  assert.deepEqual(changedLines(next, first), first)
})
test('screenshot example and vendor trash reach the journal with exact market fees and income', () => {
  const rows = match('Black Stone x45\nCaphras Stone x5\nMemory Fragment x2\nSwamp Leaves x1,000')
  assert.equal(
    rows.every((r) => r.known),
    true,
  )
  assert.equal(rows.at(-1).trash, true)
  const draft = addLoot({ ...emptyDraft, spot: spot.name, target: 'Caphras Stone' }, rows)
  assert.equal(draft.loot.length, 3)
  assert.equal(targetCount(draft, spot), 5)
  assert.equal(targetCount({ ...draft, target: 'Swamp Leaves' }, spot), 1000)
  assert.equal(draft.price, 8820)
  assert.equal(draft.loot[0].quote.region, 'EU')
  const session = sessionSchema.parse(sessionFor(newSession(region), draft, 3600))
  const result = totals(session)
  assert.equal(result.gross, 24470000)
  assert.equal(result.fees, 5477500)
  assert.equal(result.net, 18992500)
  assert.equal(result.hourly, result.net)
})
test('manual items, duplicate lines and ambiguous names do not assume unsupported prices', () => {
  const rows = match('Black Stone x2\nBLACK STONE x3\nUnknown Pebble')
  assert.equal(rows[0].value.quantity, 5)
  assert.equal(rows[1].known, false)
  assert.equal(rows[1].value.price, 0)
  const index = marketIndex([...market.data, { ...market.data[0], id: 77777 }])
  assert.equal(index.get('black stone'), null)
  const a = addLoot(emptyDraft, rows)
  const b = addLoot(a, rows)
  assert.equal(b.loot[0].quantity, 10)
  assert.equal(a.loot[0].quantity, 5)
  assert.equal(emptyDraft.loot.length, 0)
  assert.equal(addLoot(emptyDraft, match('Black Stone x100000000\nBlack Stone')), null)
  assert.equal(draftSchema.safeParse({ ...a, loot: Array(81).fill(rows[0].value) }).success, false)
})
test('a session can resume manual time, pause across navigation and retain reminders on reset', () => {
  const initial = { ...emptyClock, elapsed: 3600000 }
  const start = startClock(initial, 1000, { mode: 'pve', spot: spot.name, date: 1000 })
  const paused = pauseClock(start, 62000)
  assert.equal(elapsedMs(paused, 97000), 3661000)
  assert.equal(paused.context.spot, spot.name)
  assert.equal(resetClock(paused).elapsed, 0)
  assert.equal(resetClock(paused).target, 3600)
})

test('planned buffs use chosen prices, explicit charges, and tracked durations in a private receipt', async () => {
  const { supplyChoice, supplyTime, supplyCost, stopSupplies } = await import('../src/companion/supplies.ts')
  const prices = new Map([[9692, { id: 9692, basePrice: 800000 }]])
  const plan = { prices: { 9692: 500000 }, durations: { 9692: 60 }, ids: [9692], minutes: 120, inventory: {} }
  const row = supplyChoice(9692, plan, prices, 7200).row
  assert.equal(row.price, 500000)
  assert.equal(row.quantity, 2)
  assert.equal(supplyChoice(9692, undefined, prices).row.price, 800000)
  assert.equal(supplyTime(row, 8100).used, 7200)
  assert.equal(supplyTime(row, 3600).remaining, 3600)
  const stopped = stopSupplies([row], 3100)
  assert.equal(supplyTime(stopped[0], 8000).remaining, 0)
  assert.equal(supplyTime(stopped[0], 8000).used, 3100)
  assert.equal(supplyCost(stopped), 1000000)
  const draft = draftSchema.parse({
    ...emptyDraft,
    notes: 'Morning run',
    spot: 'Tshira Ruins',
    silver: 15000000,
    supplies: stopped,
  })
  const run = sessionSchema.parse(sessionFor(newSession(region), draft, 8000))
  assert.equal(totals(run).net, 14000000)
  assert.equal(run.loot[0].channel, 'cost')
  assert.match(run.notes, /Morning run\nBuffs used\nSimple Cron Meal ×2 · 51m 40s/)
  assert.equal(draftSchema.safeParse({ ...draft, supplies: [{ ...row, id: -9999 }] }).success, false)
  assert.equal(draftSchema.safeParse({ ...draft, supplies: [{ ...row, price: -3 }] }).success, false)
  assert.equal(draftSchema.safeParse({ ...draft, supplies: Array(25).fill(row) }).success, false)
})

const { changedFraction, observe, readySensor, suspendSensor } = await import('../src/companion/signals.ts')
const { goalProgress, measurement, readObjectives, resetObjective, resetObjectives, setObjectives } =
  await import('../src/companion/goals.ts')
const { blankCombat, combatStats, carryCharacter } = await import('../src/companion/combat.ts')
const still = new Uint8ClampedArray(400)
const moved = still.map((_, i) => (i < 240 ? 255 : 0))
const rule = { mode: 'craft', sensitivity: 'normal', hold: 3 }
test('screen alerts ignore tiny color changes and wait for observed motion before reporting a stop', () => {
  assert.equal(changedFraction(still, moved), 0.6)
  assert.equal(changedFraction(still, new Uint8ClampedArray(400).fill(20)), 0)
  let state = readySensor(still, 1, false)
  const events = []
  for (const [now, image] of [
    [1000, still],
    [4200, still],
    [5000, moved],
    [5500, moved],
    [8400, moved],
    [8600, moved],
    [10000, moved],
    [12000, still],
    [13000, still],
    [16500, still],
  ]) {
    const next = observe(state, rule, image, now, false)
    if (next.trigger) events.push(now)
    state = next.sensor
  }
  assert.deepEqual(events, [8600, 16500])
})
test('stream interruptions, stalls and timer pauses reset waiting time without a false warning', () => {
  let active = observe(readySensor(still, 1, true), rule, moved, 50, true).sensor
  assert.equal(active.status, 'active')
  active = observe(active, rule, moved, 250, true).sensor
  assert.equal(active.status, 'checking')
  const missed = observe(active, rule, moved, 8500, true)
  assert.equal(missed.trigger, false)
  assert.equal(missed.sensor.status, 'waiting')
  const muted = observe(suspendSensor(active), rule, moved, 3350, true)
  assert.equal(muted.trigger, false)
  assert.equal(muted.sensor.moving, false)
  const icon = { ...rule, mode: 'buff' }
  let next = observe(readySensor(still, 1, true), icon, moved, 200, true)
  next = observe(next.sensor, icon, still, 1500, true)
  assert.equal(next.sensor.status, 'active')
  assert.equal(observe(next.sensor, icon, moved, 3300, true).trigger, false)
})
test('gauge uses the active calibration, 30 seconds in play and 20 seconds after pausing', () => {
  const gauge = { ...rule, mode: 'gauge' }
  let state = readySensor(still, 0, true)
  const events = []
  for (let i = 1; i <= 61; i++) {
    const tick = observe(state, gauge, i <= 34 ? moved : still, i * 1000, i <= 34)
    if (tick.trigger) events.push(i)
    state = tick.sensor
  }
  assert.deepEqual(events, [31, 56])
})
test('legacy goals migrate without losing names, repeated targets count each objective or group', () => {
  const d = { ...emptyDraft, goal: 100, target: 'Swamp Leaves', quantity: 50, trash: 260 }
  const list = readObjectives(d)
  assert.deepEqual(
    list.map((r) => r.kind),
    ['silver', 'item'],
  )
  const metrics = { draft: d, seconds: 360, spot, net: 250 }
  assert.deepEqual(
    goalProgress(metrics).rows.map((r) => r.completed),
    [1, 1],
  )
  const individual = { ...metrics, draft: { ...d, ...setObjectives(list, 'individual') } }
  assert.deepEqual(
    goalProgress(individual).rows.map((r) => [r.completed, r.value]),
    [
      [2, 50],
      [5, 10],
    ],
  )
  const grouped = { ...metrics, draft: { ...d, ...setObjectives(list, 'group') } }
  assert.equal(goalProgress(grouped).rounds, 2)
  const reset = resetObjective(grouped, 'silver')
  assert.equal(reset.objectives[0].baseline, 250)
  const fresh = { ...grouped, draft: { ...d, ...reset } }
  assert.deepEqual(
    goalProgress(fresh).rows.map((r) => r.value),
    [0, 160],
  )
  assert.equal(fresh.draft.trash, 260)
  assert.equal(resetObjectives(fresh.draft).objectives[0].baseline, 0)
  const duplicate = [list[1], { ...list[1], id: 'other', name: 'swamp leaves' }]
  assert.equal(draftSchema.safeParse({ ...d, objectives: duplicate }).success, false)
  assert.equal(draftSchema.safeParse({ ...d, objectives: [{ ...list[0], amount: 0 }] }).success, false)
})
test('combat inputs and per-hour projections share journal units and never persist the starting percentage', () => {
  const combat = {
    ...blankCombat,
    start: 50,
    exp: 10,
    kills: 421,
    ap: 308,
    dp: 382,
    spec: 'Succession',
    agris: 6500,
    expBonus: 100,
    dropRate: 125,
    scroll: 2,
  }
  const m = { draft: { ...emptyDraft, combat, spot: spot.name }, spot, seconds: 1800, net: 0 }
  assert.equal(measurement({ kind: 'minutes' }, m), 30)
  assert.equal(measurement({ kind: 'exp' }, m), 10)
  assert.equal(measurement({ kind: 'kills' }, m), 421)
  const values = combatStats(combat, 1800)
  assert.deepEqual([values.rate, values.rateKills, values.remaining], [20, 842, 7200])
  assert.equal(combatStats(combat, 0).remaining, null)
  assert.equal(combatStats({ ...combat, exp: 50 }, 1800).remaining, 0)
  const session = sessionSchema.parse(sessionFor(newSession(region), m.draft, 1800))
  for (const [key, value] of Object.entries(combat)) if (key !== 'start') assert.equal(session[key], value, key)
  assert.equal('start' in session, false)
  assert.deepEqual(carryCharacter(combat), { ...blankCombat, ap: 308, dp: 382, spec: 'Succession' })
  assert.equal(draftSchema.safeParse({ ...m.draft, combat: { ...combat, exp: 200 } }).success, false)
})

const { defaultOverlay, overlaySchema, widgets } = await import('../src/companion/overlay.ts')
const { summarize, summaryWindow } = await import('../src/companion/summary.ts')
const { frameSchema } = await import('../src/companion/broadcast.mjs')
test('new widgets are opt-in and older custom ordering and color survive migrations', () => {
  const legacy = { order: ['loot', 'buffs', 'goals', 'earnings', 'boss'], hidden: ['earnings'], accent: 'Jade' }
  const migrated = overlaySchema.parse(legacy)
  assert.deepEqual(migrated.order.slice(0, 5), legacy.order)
  assert.deepEqual(migrated.hidden, ['earnings', 'league', 'combat', 'world', 'summary', 'chase'])
  assert.equal(migrated.accent, 'Jade')
  assert.deepEqual(overlaySchema.parse(defaultOverlay), defaultOverlay)
  assert.equal(overlaySchema.safeParse({ ...legacy, order: legacy.order.slice(1) }).success, false)
  assert.equal(overlaySchema.safeParse({ ...legacy, hidden: legacy.order }).success, false)
  assert.equal(overlaySchema.safeParse({ ...legacy, order: [...widgets, 'summary'] }).success, false)
  assert.equal(overlaySchema.safeParse({ ...legacy, since: '2026-02-31' }).success, false)
})
test('summary uses local calendar dates, excludes other regions and activities and counts current drops once', () => {
  const now = new Date('2026-03-30T01:34:12').getTime()
  const draft = { ...emptyDraft, spot: spot.name, trash: 30, price: 10000, target: 'Swamp Leaves', quantity: 100 }
  const current = sessionFor(newSession(region), draft, 60)
  const run = {
    ...newSession(region),
    spot: spot.name,
    seconds: 3600,
    date: new Date('2026-03-29T00:01').getTime(),
    trash: 20,
    price: 10000,
    loot: [
      { item: 'Obsidian', quantity: 10, price: 1000, channel: 'market', id: 10 },
      { item: 'Swamp Leaves', quantity: 2, price: 1, channel: 'cost', id: 0 },
      { item: 'Obsidian', quantity: 10, price: 1000, channel: 'keep', id: 10 },
    ],
  }
  const history = [
    run,
    { ...run, region: 'NA' },
    { ...run, mode: 'bosses' },
    { ...run, date: now + 2400 },
    { ...run, id: current.id },
  ]
  const input = { now, period: '3', since: '', history, current, draft, spots: spotIndex }
  const result = summarize(input)
  assert.deepEqual(result, {
    period: 'Last 3 days',
    runs: 2,
    net: 506498,
    seconds: 3660,
    top: [
      { name: 'Swamp Leaves', value: 500000 },
      { name: 'Obsidian', value: 6500 },
    ],
    tracked: [{ name: 'Swamp Leaves', value: 50 }],
  })
  assert.equal(summarize({ ...input, period: '1' }).net, 300000)
  assert.equal(
    summaryWindow(now, { period: 'since', since: '2026-03-29' }).from,
    new Date('2026-03-29T00:00').getTime(),
  )
  assert.equal(summaryWindow(now, { period: 'since', since: '2028-03-29' }).period, 'Today')
  const frame = {
    elapsed: 60,
    running: true,
    accent: 'Jade',
    fullSilver: false,
    summary: result,
    combat: { level: 62, current: 80, gained: 10, kills: 1000 },
  }
  assert.equal(frameSchema.safeParse(frame).success, true)
  assert.equal(frameSchema.safeParse({ ...frame, summary: { ...result, notes: 'Private notes' } }).success, false)
  assert.equal(
    frameSchema.safeParse({ ...frame, combat: { ...frame.combat, character: 'Private character' } }).success,
    false,
  )
})

test('unchanged OCR frames must match all bytes, including small digit differences', async () => {
  const { sameFrame } = await import('../src/companion/ocr.ts')
  const pixels = new Uint8ClampedArray(128)
  assert.equal(sameFrame(null, pixels), false)
  assert.equal(sameFrame(pixels, pixels.slice()), true)
  const delta = pixels.slice()
  delta[126] = 1
  assert.equal(sameFrame(pixels, delta), false)
  assert.equal(sameFrame(pixels, pixels.slice(1)), false)
})

test('plain localized and canonical loot lines merge by regional ID, with ambiguous aliases left unpriced', () => {
  for (const localName of [
    'Schwarzstein',
    '블랙스톤',
    'Черный камень',
    'ブラックストーン',
    'หินดำ',
    '黑石',
    'Black Stone',
  ]) {
    const rows = market.data.map((item, i) => (i === 0 ? { ...item, localName } : item))
    const index = marketIndex(rows)
    const items = matchLoot(parseLoot(localName + ' x3\nBlack Stone x9'), index, spot, market, region)
    assert.equal(items.length, 1, localName)
    assert.equal(items[0].value.quantity, 12)
    assert.equal(items[0].value.item, 'Black Stone')
    assert.equal(items[0].value.quote.region, region)
  }
  const clash = marketIndex(market.data.map((item) => ({ ...item, localName: 'Shared label' })))
  const [manual] = matchLoot(parseLoot('Shared label x8'), clash, spot, market, region)
  assert.equal(manual.known, false)
  assert.equal(manual.value.price, 0)
})

test('journal submissions isolate life and combat values and per-activity storage remains backwards compatible', async () => {
  const { activitySchema, draftKey, emptyLife, keepLife } = await import('../src/companion/activities.ts')
  const { blankCombat } = await import('../src/companion/combat.ts')
  const keys = activitySchema.options.flatMap((mode) => ['EU', 'NA'].map((region) => draftKey(region, mode)))
  assert.equal(new Set(keys).size, 10)
  assert.equal(draftKey('EU', 'pve'), 'companion.draft.EU')
  const life = { ...emptyLife, skill: 'Gathering', mastery: 1770, energy: 228, agris: 50, dropRate: 40 }
  const draft = draftSchema.parse({
    ...emptyDraft,
    spot: 'Lamb meat',
    life,
    combat: { ...blankCombat, kills: 950, exp: 2, agris: 7200 },
  })
  const run = sessionSchema.parse(sessionFor(newSession('EU', 'life'), draft, 3600))
  assert.equal(run.mastery, 1770)
  assert.equal(run.skill, 'Gathering')
  assert.equal(run.agris, 50)
  assert.equal(run.dropRate, 40)
  assert.equal(run.energy, 228)
  assert.equal(run.exp, 0)
  assert.equal(run.kills, 0)
  assert.deepEqual(keepLife(life), { ...emptyLife, mastery: 1770 })
  const combat = sessionSchema.parse(sessionFor(newSession('EU', 'bosses'), draft, 3600))
  assert.equal(combat.agris, 7200)
  assert.equal(combat.kills, 950)
  assert.equal(combat.mastery, 0)
  assert.equal(combat.energy, 0)
  assert.equal(draftSchema.safeParse({ ...draft, life: { ...life, skill: 'Unknown' } }).success, false)
  assert.equal(draftSchema.safeParse({ ...draft, life: { ...life, energy: -1 } }).success, false)
})

test('timer origins survive pause, resume and validation without breaking existing unset regions', () => {
  const context = { mode: 'life', spot: 'Beer', region: 'EU', date: 1000 }
  const timer = startClock(emptyClock, 1000, context)
  const paused = pauseClock(timer, 61000)
  const resumed = startClock(paused, 121000, { ...context, mode: 'scrolls', region: 'NA' })
  assert.deepEqual(resumed.context, context)
  assert.equal(resetClock(resumed).context, undefined)
})

test('directory-only matches retain a stable ID for pricing later and never attach a market source', () => {
  const bread = { id: 9214, name: 'Teff Bread', localName: 'Teffbrot' }
  const reference = marketIndex([bread])
  const [line] = matchLoot(parseLoot('Teff Bread x2\nTeffbrot x3'), reference, undefined, undefined, 'TW')
  assert.deepEqual(line, {
    value: { id: 9214, item: 'Teff Bread', channel: 'market', price: 0, quantity: 5 },
    known: true,
    trash: false,
  })
  assert.equal(matchLoot(parseLoot('Teff Bread'), reference, undefined, market, 'EU')[0].value.quote, undefined)
  const ambiguous = marketIndex([bread, { ...bread, id: 999 }])
  assert.equal(matchLoot(parseLoot('Teff Bread'), ambiguous, undefined, undefined, 'TW')[0].known, false)
})
