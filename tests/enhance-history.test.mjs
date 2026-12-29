import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { defaultHistory, filterHistory, historyCSV, historyTargets, previousSetup } =
  await import('../src/features/enhance/history.ts')
const { getGear, stepFor } = await import('../src/features/enhance/gear.ts')
const { simulate } = await import('../src/features/enhance/simulation.ts')
const { planPricing, stagePreset, trialFor } = await import('../src/features/enhance/planning.ts')

function batch(id, rank, pity, first, random, cron = true) {
  const piece = getGear(id)
  const step = stepFor(piece, rank)
  const u = stagePreset(piece, step, undefined, pity)
  u.settings.cron = cron
  const trial = trialFor(
    u,
    planPricing({}, { primordial: 100, cron: 2, memory: 5, concentrated: 1, flawless: 10 }, {}).get,
  )
  return simulate(trial, 10, () => random).events.map((event, i) => ({
    ...event,
    gear: id,
    rank,
    id: first + i,
    batchId: first,
    at: 1_791_000_000_000 + first,
    setup: { ...u.settings, stack: event.stack },
    material: step.material,
    count: step.count,
    region: 'EU',
  }))
}
const entries = [
  ...batch('tuvala-armor-0', 2, 0, 1, 1),
  ...batch('blackstar-0', 5, 0, 2, 0),
  ...batch('boss-0', 4, 0, 3, 0.99, false),
  ...batch('sovereign-0', 5, 29, 4, 0.99),
].reverse()

test('history statistics separate random attempts from Anvil and inherently safe successes', () => {
  const summary = filterHistory(entries, defaultHistory)
  assert.equal(summary.matching.length, 5)
  assert.equal(summary.odds.random, 3)
  assert.equal(summary.odds.wins, 1)
  assert.equal(summary.totals.successes, 3)
  assert.equal(summary.totals.guaranteed, 1)
  assert.equal(summary.totals.downgrades, 1)
  assert.equal(summary.usage.cron, 3670 + 970)
  assert.equal(summary.usage.primordial, 2)
  assert.equal(summary.usage.memory, 30)
  assert.equal(summary.usage.tuvalaCopy, 2)
  assert.equal(summary.usage.concentrated, 2)
  assert.ok(Math.abs(summary.odds.meanChance - 8.568) < 1e-10)
  assert.equal(historyTargets(entries).length, 5)
})

test('filters compose across outcome, latest batch, selected target and Cron use', () => {
  const get = (filter) => filterHistory(entries, { ...defaultHistory, ...filter })
  assert.deepEqual(
    get({ latest: true }).matching.map((e) => e.id),
    [5, 4],
  )
  assert.deepEqual(
    get({ latest: true, protection: 'cron' }).matching.map((e) => e.id),
    [4],
  )
  assert.equal(get({ protection: 'none' }).matching.length, 3)
  assert.equal(get({ outcome: 'anvil' }).matching[0].id, 5)
  assert.equal(get({ outcome: 'safe' }).matching[0].id, 1)
  assert.equal(get({ outcome: 'down' }).matching[0].id, 3)
  assert.equal(get({ outcome: 'success' }).odds, undefined)
  assert.equal(get({ target: 'sovereign-0:5', outcome: 'fail' }).matching[0].id, 4)
  assert.equal(get({ latest: true, target: 'boss-0:4' }).matching.length, 0)
  assert.equal(get({ outcome: 'fail' }).totals.successes, 0)
})

test('a roll can be reviewed using its original pre-roll Agris and stack without changing the saved event', () => {
  const last = entries[0]
  const restored = previousSetup(last)
  assert.equal(restored.pity, 30)
  assert.equal(restored.settings.stack, 151)
  assert.equal(restored.settings.gear, last.gear)
  assert.equal(restored.settings.cron, true)
  restored.settings.stack = 999
  assert.equal(last.setup.stack, 151)
  assert.equal(previousSetup({ ...last, setup: undefined }), null)
  assert.equal(previousSetup({ ...last, rank: 9 }), null)
})

test('CSV preserves timestamps and batch boundaries and supports legacy rows with missing metadata', () => {
  const csv = historyCSV(entries)
  assert.ok(csv.startsWith('\uFEFF"Attempt"'))
  assert.equal(csv.split('\r\n').length, 6)
  assert.match(csv, /Rolled at \(UTC\)/)
  assert.match(csv, /"Anvil"/)
  assert.match(csv, /"Safe"/)
  assert.ok(csv.includes(new Date(entries[0].at).toISOString()))
  const old = historyCSV([{ ...entries[0], at: undefined, setup: undefined, batchId: undefined }])
  assert.doesNotMatch(old, /undefined|NaN|Invalid Date/)
})
