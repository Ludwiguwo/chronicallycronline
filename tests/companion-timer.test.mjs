import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { startClock, emptyClock, pauseClock, resetClock } = await import('../src/features/grind/clock.ts')
const { totals, sessionSchema } = await import('../src/features/grind/session.ts')
const { emptyDraft, draftSchema } = await import('../src/companion/loot.ts')
const { blankCombat } = await import('../src/companion/combat.ts')
const { clearedDraft, detachedDraft, hasProgress, timerLink, timedSession, sameDraft, sameRun } =
  await import('../src/companion/timed.ts')
const date = Date.parse('2026-12-27T09:30:00Z')
const running = startClock(emptyClock, date, { region: 'EU', mode: 'pve', spot: 'Tshira Ruins', date })
const paused = pauseClock(running, date + 3612999)
const runId = running.runId
const draft = draftSchema.parse({
  ...emptyDraft,
  runId,
  spot: 'Tshira Ruins',
  character: 'Evening',
  seconds: 360,
  trash: 1000,
  price: 8820,
  combat: { ...blankCombat, kills: 1970, ap: 305, exp: 1.75, excluded: 0.1, start: 12.5 },
  notes: 'Route 1',
  goal: 20000000,
  supplies: [{ id: 9692, minutes: 120, quantity: 1, price: 450000, start: 30 }],
})

test('timer import uses measured time, combat progress, costs and the original start date', () => {
  assert.equal(timerLink(paused, 'EU', 'pve', draft), 'current')
  assert.equal(timedSession(running, 'EU', 'pve', draft), undefined)
  const s = sessionSchema.parse(timedSession(paused, 'EU', 'pve', draft))
  assert.equal(s.seconds, 3612)
  assert.equal(s.date, date)
  assert.equal(s.kills, 1970)
  assert.equal(s.exp, 1.75)
  assert.equal(s.loot[0].channel, 'cost')
  assert.equal(totals(s).net, 8370000)
  assert.match(s.notes, /Route 1\nBuffs used\nSimple Cron Meal ×1 · 59m 42s/)
  assert.equal('runId' in s, false)
  assert.equal('excluded' in s, false)
})
test('unrelated drafts stay separate and compatible older runs require opt-in', () => {
  for (const [region, mode] of [
    ['NA', 'pve'],
    ['EU', 'dungeon'],
  ]) {
    assert.equal(timerLink(paused, region, mode, draft), 'none')
    assert.equal(timedSession(paused, region, mode, draft), undefined)
  }
  assert.equal(timerLink(paused, 'EU', 'pve', emptyDraft), 'none')
  const other = { ...draft, spot: 'Another place' }
  assert.equal(timerLink(paused, 'EU', 'pve', other), 'mismatch')
  assert.equal(timedSession(paused, 'EU', 'pve', other), undefined)
  const detached = detachedDraft(draft, 3612)
  assert.equal(detached.supplies[0].used, 3582)
  assert.equal(detached.trash, 1000)
  assert.equal(detached.seconds, 0)
  assert.equal(timerLink(paused, 'EU', 'pve', detached), 'available')
})
test('after saving, a draft retains character, place and goals, not session values', () => {
  const next = clearedDraft(draft)
  assert.equal(next.character, 'Evening')
  assert.equal(next.combat.ap, 305)
  assert.equal(next.spot, 'Tshira Ruins')
  assert.equal(next.goal, 20000000)
  assert.equal(next.runId, undefined)
  assert.equal(next.seconds, 0)
  assert.equal(hasProgress(next), false)
  assert.equal(draftSchema.safeParse(next).success, true)
})
test('settings may change in a second window but progress or a new clock invalidates review', () => {
  assert.equal(sameRun(paused, { ...paused, target: 7200, notify: true }), true)
  assert.equal(sameRun(paused, resetClock(paused)), false)
  assert.equal(sameRun(paused, { ...paused, elapsed: paused.elapsed + 1 }), false)
  assert.equal(sameRun(paused, running), false)
  assert.equal(sameRun(paused, { ...paused, context: { ...paused.context, region: 'NA' } }), false)
  assert.equal(sameDraft(draft, structuredClone(draft)), true)
  assert.equal(sameDraft(draft, { ...draft, trash: 1001 }), false)
})
