import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { measure, emptyMeter, snapshot, observationSchema, calibrate, matchIcon, gaugeText, uptimeText } =
  await import('../src/companion/uptime.ts')
const { observe, readySensor } = await import('../src/companion/signals.ts')
const { draftSchema, emptyDraft, sessionFor } = await import('../src/companion/loot.ts')
const { hasProgress, clearedDraft } = await import('../src/companion/timed.ts')
const { newSession, totals } = await import('../src/features/grind/session.ts')
const solid = (n) => new Uint8ClampedArray(Array.from({ length: 100 }, () => [n, n, n, 255]).flat())
const frame = solid(180)
test('a calibrated gauge distinguishes lit levels, Off and uncertain images without false alerts when changing levels', () => {
  const first = { one: frame }
  assert.equal(calibrate(first, 'two', frame), undefined)
  const both = calibrate(first, 'two', solid(110))
  const full = calibrate(both, 'off', solid(0))
  assert.equal(matchIcon(full, solid(175), 'normal'), 'one')
  assert.equal(matchIcon(full, solid(100), 'normal'), 'two')
  assert.equal(matchIcon(full, solid(5), 'normal'), 'off')
  assert.equal(matchIcon(full, solid(255), 'normal'), 'unknown')
  assert.equal(matchIcon(full, new Uint8ClampedArray(), 'normal'), 'unknown')
  assert.equal(matchIcon({ one: frame, two: frame }, frame, 'normal'), 'unknown')
  let sensor = readySensor(frame, 0, true)
  const rule = { mode: 'gauge', sensitivity: 'normal', hold: 5 }
  let fired = 0
  for (let time = 1000; time <= 35000; time += 1000) {
    const f = solid(110),
      state = matchIcon(full, f, 'normal')
    const read = observe(sensor, rule, f, time, true, state === 'two' || state === 'one')
    sensor = read.sensor
    if (read.trigger) fired++
  }
  assert.equal(fired, 0)
  for (let time = 36000; time <= 70000; time += 1000) {
    const read = observe(sensor, rule, solid(0), time, true, false)
    sensor = read.sensor
    if (read.trigger) fired++
  }
  assert.equal(fired, 1)
})
test('observations exclude boundaries between levels, gaps, pauses and other runs', () => {
  let m = emptyMeter('a')
  for (const [now, state, active = true] of [
    [0, 'one'],
    [2000, 'one'],
    [2500, 'two'],
    [4500, 'two'],
    [5500, 'off'],
    [7500, 'off'],
    [8000, 'off', false],
    [22000, 'one'],
    [23000, 'one'],
    [70000, 'one'],
    [71000, 'one'],
    [72500, 'unknown'],
  ]) {
    m = measure(m, 'a', state, now, active)
  }
  const r = snapshot(m, 'gauge', 'Gauge')
  assert.deepEqual(r, { id: m.id, kind: 'gauge', name: 'Gauge', watched: 11, active: 6, one: 4, two: 2, off: 2 })
  assert.equal(gaugeText(r), 'Lv. 1 00:04 · Lv. 2 00:02 · Off 00:02 · Unmatched 00:03')
  assert.equal(uptimeText(r), '00:06 of 00:11 watched · 55%')
  assert.equal(observationSchema.safeParse(r).success, true)
  assert.equal(observationSchema.safeParse({ ...r, active: 10 }).success, false)
  assert.equal(observationSchema.safeParse({ ...r, pixels: [0] }).success, false)
  const next = measure(m, 'b', 'one', 73000, true)
  assert.notEqual(next.id, m.id)
  assert.equal(next.watched, 0)
})
test('a reviewed reading alone has no cost, confirmed purchases deduct once and private notes retain the estimate', () => {
  let m = emptyMeter('a')
  for (const now of [0, 1000, 2000, 3000, 4000]) m = measure(m, 'a', 'buff', now, true)
  const sample = snapshot(m, 'buff', 'Meal')
  const draft = draftSchema.parse({ ...emptyDraft, observations: [sample], spot: 'Tshira Ruins' })
  assert.ok(hasProgress(draft))
  assert.equal(draftSchema.safeParse({ ...draft, observations: [sample, sample] }).success, false)
  const base = newSession('EU', 'pve', Date.now())
  const run = sessionFor(base, draft, 120)
  assert.equal(totals(run).costs, 0)
  assert.match(run.notes, /Estimated icon uptime\nMeal · 00:04 of 00:04 watched · 100%/)
  const purchase = { id: 9692, minutes: 120, start: 0, quantity: 1, used: 4, price: 150000, observation: sample.id }
  const withCost = draftSchema.parse({ ...draft, supplies: [purchase] })
  const charged = sessionFor(base, withCost, 120)
  assert.equal(totals(charged).costs, 150000)
  assert.ok(charged.notes.includes('Simple Cron Meal ×1 · 0m 4s'))
  assert.equal(hasProgress(clearedDraft(withCost)), false)
  assert.doesNotMatch(JSON.stringify(charged), /pixels|meter|observation|sampledAt/)
})
