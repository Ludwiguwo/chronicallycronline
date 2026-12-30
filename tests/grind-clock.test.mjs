import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dueAlarms,
  alignReminder,
  timerSounds,
  elapsedMs,
  emptyClock,
  nextAlarmDelay,
  pauseClock,
  readClock,
  reminderStatus,
  resetClock,
  startClock,
} from '../src/features/grind/clock.ts'

const potion = { id: 'pot', name: 'Draught', itemId: 795, enabled: true, period: 900, repeat: true, offset: 0 }
const clock = { ...emptyClock, reminders: [potion] }
test('pause, refresh, resume and reset use wall time without drifting', () => {
  const start = startClock(clock, 1000)
  assert.notEqual(start.runId, 'new')
  assert.equal(startClock(start, 8000), start)
  assert.equal(elapsedMs(start, 500), 0)
  const restored = readClock(JSON.parse(JSON.stringify(start)))
  assert.equal(elapsedMs(restored, 120123), 119123)
  const paused = pauseClock(restored, 120123)
  assert.equal(elapsedMs(paused, 180123), 119123)
  const resumed = startClock(paused, 280000)
  assert.equal(resumed.runId, start.runId)
  assert.equal(elapsedMs(resumed, 281000), 120123)
  const reset = resetClock(resumed)
  assert.equal(reset.startedAt, null)
  assert.equal(reset.elapsed, 0)
  assert.notEqual(reset.runId, resumed.runId)
  assert.deepEqual(reset.reminders, [potion])
})
test('coalesce background cycles, fire the goal once and never repeat acknowledged reminders', () => {
  const started = startClock(clock, 1000)
  assert.deepEqual(dueAlarms(started, 899999, {}), [])
  assert.equal(dueAlarms(started, 900000, {})[0].cycle, 1)
  const due = dueAlarms(started, 3610000, {})
  assert.deepEqual(
    due.map((d) => d.cycle),
    [1, 4],
  )
  const delivered = Object.fromEntries(due.map((d) => [d.key, d.cycle]))
  assert.deepEqual(dueAlarms(started, 3611000, delivered), [])
  assert.deepEqual(
    dueAlarms(started, 4500000, delivered).map((d) => d.cycle),
    [5],
  )
  assert.deepEqual(dueAlarms({ ...started, target: 0, reminders: [{ ...potion, enabled: false }] }, 99999999, {}), [])
})
test('a new interval starts at the current elapsed time and one-shot reminders finish permanently', () => {
  const reminder = { ...potion, offset: 1000000, repeat: false }
  assert.equal(reminderStatus(reminder, 1000000).remain, 900000)
  assert.equal(reminderStatus(reminder, 1899999).remain, 1)
  assert.equal(reminderStatus(reminder, 1900000).done, true)
  assert.equal(reminderStatus(reminder, 9999999).cycle, 1)
  assert.equal(reminderStatus(potion, 1800000).remain, 900000)
  assert.equal(reminderStatus(potion, 1800000).done, false)
  assert.equal(resetClock({ ...clock, reminders: [reminder] }).reminders[0].offset, 0)
})
test('invalid saved clock state cannot create a busy loop', () => {
  for (const input of [
    null,
    {},
    { ...clock, startedAt: 'yes' },
    { ...clock, reminders: [{ ...potion, period: 0 }] },
    { ...clock, reminders: Array(25).fill(potion) },
  ]) {
    assert.deepEqual(readClock(input), emptyClock)
  }
})
test('logging a timed run uses its original start date, activity and spot after refresh', () => {
  const context = { mode: 'pve', date: Date.UTC(2026, 1, 1, 22, 55), spot: 'Orc Camp' }
  const started = startClock(clock, context.date, context)
  const resumed = startClock(
    pauseClock(readClock(JSON.parse(JSON.stringify(started))), context.date + 60000),
    context.date + 90000,
    { ...context, mode: 'life' },
  )
  assert.deepEqual(resumed.context, context)
  assert.equal(elapsedMs(resumed, context.date + 100000), 70000)
  assert.equal(resetClock(resumed).context, undefined)
})
test('a sitewide timer sleeps until a deadline and stops scheduling after one-shots', () => {
  assert.equal(nextAlarmDelay(clock, 0, {}), null)
  const started = startClock(clock, 1000)
  assert.equal(nextAlarmDelay(started, 0, {}), 60000)
  assert.equal(nextAlarmDelay(started, 899500, {}), 500)
  const delivered = Object.fromEntries(dueAlarms(started, 1750000, {}).map((a) => [a.key, a.cycle]))
  assert.equal(nextAlarmDelay(started, 1750000, delivered), 50000)
  const single = { ...started, target: 0, reminders: [{ ...potion, repeat: false }] }
  assert.equal(nextAlarmDelay(single, 1750000, delivered), null)
  assert.equal(nextAlarmDelay({ ...started, target: 0, reminders: [] }, 0, {}), null)
  assert.equal(nextAlarmDelay({ ...started, target: 1 }, 800, {}), 200)
})
test('synchronized timers skip missed alarms, carry the selected sound and preserve v1 saves', () => {
  assert.deepEqual(readClock(clock), clock)
  const elapsed=1923456
  const aligned=alignReminder({ ...potion,enabled:false,tone:18 },elapsed)
  const timer = readClock({ ...clock,volume:0,reminders:[aligned],startedAt:1 })
  assert.equal(timer.volume, 0)
  assert.equal(timer.reminders[0].tone,timerSounds.length-1)
  assert.equal(aligned.offset,1800000)
  assert.equal(reminderStatus(aligned, elapsed).remain,776544)
  assert.deepEqual(dueAlarms(timer,elapsed,{}),[])
  assert.equal(nextAlarmDelay(timer,2699750,{}),250)
  assert.deepEqual(dueAlarms(timer,2700000,{}),[{key:'pot-1800000-900',cycle:1,label:'Draught',tone:18}])
  const prior=alignReminder({...aligned,offset:130005},elapsed)
  assert.equal(prior.offset,130005+900000)
  assert.equal(alignReminder({...aligned,repeat:false},elapsed).offset,elapsed)
  assert.deepEqual(readClock({...timer,volume:101}),emptyClock)
  assert.deepEqual(readClock({...timer,reminders:[{...aligned,tone:19}]}),emptyClock)
})
