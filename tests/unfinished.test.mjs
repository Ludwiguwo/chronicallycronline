import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { holdRun, openRun, pendingKey, pendingSchema, restoreReason, runLimit } =
  await import('../src/companion/unfinished.ts')
const { emptyClock, startClock, pauseClock } = await import('../src/features/grind/clock.ts')
const { emptyDraft } = await import('../src/companion/loot.ts')
const { planRestore } = await import('../src/lib/backup.ts')
const date = Date.parse('2026-12-29T04:30:00Z')
const reminder = { name: 'Buff', id: '17', period: 1800, offset: 22000, repeat: true, enabled: true, itemId: 0 }
const clock = startClock({ ...emptyClock, reminders: [reminder] }, date, {
  date,
  mode: 'pve',
  region: 'EU',
  spot: 'Aphrodon Temple',
})
const draft = {
  ...emptyDraft,
  runId: clock.runId,
  spot: 'Aphrodon Temple',
  notes: 'Upper route',
  costs: 200000,
  seconds: 3600,
}
const held = holdRun(clock, 'EU', 'pve', draft, date + 452505)
test('resuming retains elapsed milliseconds, original date, pause state, goals and matching reminder offsets', () => {
  assert.equal(held.elapsed, 452505)
  assert.equal(held.draft.runId, undefined)
  assert.equal(held.draft.seconds, 0)
  const idle = { ...emptyClock, reminders: [reminder, { ...reminder, id: '2', period: 7200 }] }
  const restored = openRun(held, 'EU', idle, emptyDraft)
  assert.equal(restored.clock.startedAt, null)
  assert.equal(restored.clock.elapsed, 452505)
  assert.equal(restored.clock.context.date, date)
  assert.equal(restored.draft.runId, restored.clock.runId)
  assert.equal(restored.draft.notes, draft.notes)
  assert.deepEqual(
    restored.clock.reminders.map((r) => r.offset),
    [22000, 452505],
  )
  assert.equal(holdRun(pauseClock(clock, date + 452505), 'EU', 'pve', draft, date + 610000).elapsed, 452505)
})
test('running clocks, different activities, wrong markets and conflicting drafts cannot be overwritten', () => {
  assert.equal(holdRun(clock, 'NA', 'pve', draft, date + 1), undefined)
  assert.equal(holdRun(clock, 'EU', 'life', draft, date + 1), undefined)
  assert.equal(holdRun(clock, 'EU', 'pve', draft, date + 604800001), undefined)
  assert.equal(holdRun(emptyClock, 'EU', 'life', emptyDraft, date), undefined)
  assert.equal(openRun(held, 'NA', emptyClock, emptyDraft), undefined)
  assert.equal(openRun(held, 'EU', clock, emptyDraft), undefined)
  assert.equal(openRun(held, 'EU', emptyClock, draft), undefined)
  assert.equal(openRun(held, 'EU', emptyClock, { ...emptyDraft, seconds: 60 }), undefined)
  assert.equal(openRun(held, 'EU', emptyClock, undefined), undefined)
  assert.ok(restoreReason(pauseClock(clock, date + 1), emptyDraft))
})
test('manual durations restore as editable minutes and idle untimed loot stays untimed', () => {
  const manual = holdRun(emptyClock, 'EU', 'life', { ...emptyDraft, spot: 'Velia', seconds: 1200 }, date)
  const restored = openRun(manual, 'EU', emptyClock, emptyDraft)
  assert.equal(restored.draft.seconds, 1200)
  assert.equal(restored.clock.context, undefined)
  const untimed = holdRun(emptyClock, 'EU', 'bosses', { ...emptyDraft, silver: 500 }, date)
  assert.equal(untimed.elapsed, 0)
  assert.equal(openRun(untimed, 'EU', emptyClock, emptyDraft).draft.silver, 500)
})
test('unfinished backup records validate identity, region, count, dates and size and strip transient fields', () => {
  const key = pendingKey('EU')
  const restore = (rows) =>
    planRestore({ version: 1, exportedAt: new Date(date).toISOString(), data: { [key]: rows } }, {}, true, 'guest')
  const accepted = restore([{ ...held, rawFrame: 'private', draft: { ...held.draft, image: 'ignore' } }])
  assert.deepEqual(accepted.ready, [[key, [held]]])
  assert.equal(pendingSchema('NA').safeParse([held]).success, false)
  for (const invalid of [
    [held, held],
    [{ ...held, region: 'KR' }],
    [{ ...held, date: held.savedAt + 1 }],
    [{ ...held, elapsed: -1 }],
    [{ ...held, draft: { ...held.draft, runId: 'other' } }],
    Array.from({ length: runLimit + 1 }, (_, i) => ({ ...held, id: String(i) })),
    Array.from({ length: runLimit }, (_, i) => ({
      ...held,
      id: String(i),
      draft: {
        ...held.draft,
        loot: Array.from({ length: 80 }, () => ({
          item: '龍'.repeat(96),
          quantity: 1,
          price: 8,
          id: 0,
          channel: 'market',
          quote: { region: 'EU', asOf: date, source: '物'.repeat(120) },
        })),
      },
    })),
  ]) {
    assert.deepEqual(restore(invalid).skipped, [key])
  }
})
