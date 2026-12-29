import test from 'node:test'
import assert from 'node:assert/strict'
import {
  marketReadings,
  latestMatch,
  scheduledReminder,
  scheduleReminder,
  clearMatch,
} from '../src/features/market/conditions.ts'
import { alertMessage, marketText } from '../src/features/market/messages.ts'
import { language } from '../src/lib/itemLanguages.ts'

const clock = Date.UTC(2026, 11, 29, 14, 30)
const rule = { id: 16001, name: 'Black Stone', uid: 'test-1', sid: 0, kind: 'priceBelow', target: 100, enabled: true }
const quote = { id: rule.id, sid: 0, basePrice: 90, currentStock: 12, totalTrades: 302, lastSoldTime: clock - 1200000 }
const source = (data = [quote], asOf = clock, stale = false) => ({ data, asOf, stale })
test('market readings require a fresh exact variant and retain the actual last sale attached to a match', () => {
  const read = marketReadings(source())
  for (const feed of [
    undefined,
    source([], clock),
    source([quote], clock, true),
    source([{ ...quote, sid: 1 }]),
    source([{ ...quote, id: 2 }]),
    source([{ ...quote, basePrice: -1 }]),
    { data: [quote], asOf: clock },
  ]) {
    assert.strictEqual(marketReadings(feed)(rule), rule)
  }
  const match = read(rule)
  assert.deepEqual(latestMatch(match), { value: 90, at: clock, lastSoldTime: quote.lastSoldTime })
  assert.equal(
    latestMatch(marketReadings(source([{ ...quote, lastSoldTime: clock + 1 }]))(rule)).lastSoldTime,
    undefined,
  )
  const next = marketReadings(source([{ ...quote, basePrice: 72, lastSoldTime: clock }], clock + 60_000))(match)
  assert.equal(next.lastSoldTime, clock)
  assert.equal(next.last, 72)
  assert.deepEqual(latestMatch(next), latestMatch(match))
  assert.strictEqual(read(next), next)
  const paused = { ...rule, enabled: false }
  assert.strictEqual(read(paused), paused)
})
test('queue readings ignore expired or unrelated registrations and never borrow a sale time', () => {
  const pending = { ...rule, kind: 'queue' }
  const queue = source([
    { id: rule.id, sid: 0, liveAt: clock + 5000 },
    { id: rule.id, sid: 1, liveAt: clock + 9000 },
    { id: rule.id, sid: 0, liveAt: clock },
  ])
  const read = marketReadings(source(), queue, clock)
  assert.deepEqual(latestMatch(read(pending)), { value: clock + 5000, at: clock, lastSoldTime: undefined })
  assert.strictEqual(marketReadings(source(), undefined, clock)(pending), pending)
  assert.strictEqual(marketReadings(undefined, { ...queue, stale: true }, clock)(pending), pending)
  assert.equal(latestMatch(marketReadings(undefined, queue, clock + 5000)(pending)), undefined)
})
test('a reminder repeats the reviewed observation despite later matches and can be rescheduled or withdrawn', () => {
  const matched = marketReadings(source())(rule)
  for (const minutes of [1, -1, Infinity, Number.NaN, 2000])
    assert.strictEqual(scheduleReminder(matched, minutes, clock), matched)
  assert.strictEqual(scheduleReminder(rule, 5, clock), rule)
  const set = scheduleReminder(matched, 60, clock)
  const reminder = { at: clock, value: 90, dueAt: clock + 3600000, lastSoldTime: quote.lastSoldTime }
  assert.deepEqual(scheduledReminder(set), reminder)
  const higher = marketReadings(source([{ ...quote, basePrice: 101 }], clock + 1))(set)
  const lower = marketReadings(source([{ ...quote, basePrice: 81, lastSoldTime: clock }], clock + 2))(higher)
  assert.deepEqual(scheduledReminder(lower), reminder)
  assert.equal(latestMatch(lower).value, 81)
  assert.equal(scheduleReminder(lower, 15, clock).reminder.value, 81)
  assert.equal(scheduledReminder({ ...set, enabled: false }), undefined)
  assert.equal(scheduledReminder({ ...set, reminder: { ...reminder, dueAt: 'unknown' } }), undefined)
  const cancelled = scheduleReminder(lower, 0, clock)
  assert.equal(cancelled.reminder, undefined)
  assert.equal(latestMatch(cancelled).value, 81)
  const cleared = clearMatch(lower)
  assert.equal(latestMatch(cleared), undefined)
  assert.equal(scheduledReminder(cleared), undefined)
  assert.equal(cleared.last, 81)
  assert.equal(cleared.lastSoldTime, clock)
})
test('every configured language formats an alert, local dates, optional last sale and Discord time tags', () => {
  const match = { value: 123456, at: clock, lastSoldTime: quote.lastSoldTime }
  for (const locale of Object.keys(language)) {
    const text = marketText(locale)
    assert.equal(Object.keys(text).length, 21)
    assert.ok(Object.values(text).every((v) => typeof v === 'string' && v.trim()))
    for (const kind of [
      'priceBelow',
      'priceAbove',
      'stockAbove',
      'stockBelow',
      'restock',
      'soldOut',
      'stockChange',
      'priceChange',
      'sold',
      'queue',
    ]) {
      const current = { ...rule, kind }
      const event = kind === 'queue' ? { value: clock + 1, at: clock } : match
      const { body } = alertMessage(current, event, locale)
      assert.ok(body.includes(text[kind]), locale)
      assert.equal(body.includes(text.lastSale), kind !== 'queue')
      assert.doesNotMatch(body, /undefined|NaN|\{n\}|Invalid/)
      const discord = alertMessage(current, event, locale, true)
      assert.ok(discord.body.includes('<t:' + Math.floor(clock / 1000) + ':f>'))
    }
  }
  assert.match(alertMessage(rule, match, 'de-DE').body, /123\.456 Silber/)
  assert.match(alertMessage(rule, match, 'en-US').body, /123,456 silver/)
})
