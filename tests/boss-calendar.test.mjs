import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { bossNames, calendars, day, groupSpawns, hour } from '../src/features/boss/schedule.ts'
const { bossCalendar, selectedSchedule, utcStamp } = await import('../src/features/boss/calendar.ts')

const time = (stamp) => Date.parse(stamp + 'Z')
const monday = time('2026-12-28T00:00')
const now = monday + 10 * hour
const base = { region: 'EU', zone: 'Europe/Berlin', monday, now, range: 'week', selected: bossNames }
const places = Object.fromEntries(bossNames.map((name) => [name, 'Place for ' + name]))
const unfold = (content) => content.replaceAll('\r\n ', '')
const lines = (content, property) =>
  unfold(content)
    .split('\r\n')
    .filter((line) => line.startsWith(property + ':'))
    .map((line) => line.slice(property.length + 1))

test('each regional export uses the exact regional UTC instants and shares simultaneous boss alerts', () => {
  for (const [region, { zone }] of Object.entries(calendars)) {
    const { spawns, count } = selectedSchedule({ ...base, region, zone })
    assert.equal(count, 57, region)
    assert.equal(spawns.length, 91, region)
    const result = bossCalendar(region, spawns, places, [5, 0, 5, 8, -1], now)
    assert.equal(new Set(lines(result, 'UID')).size, count)
    assert.deepEqual(
      lines(result, 'DTSTART'),
      groupSpawns(spawns).map((slot) => utcStamp(slot.at)),
    )
    for (const lead of ['PT0S', '-PT5M']) {
      assert.equal(lines(result, 'TRIGGER').filter((t) => t === lead).length, count)
    }
    assert.equal(lines(result, 'TRIGGER').length, count * 2)
    assert.equal(
      lines(result, 'ACTION').every((a) => a === 'DISPLAY'),
      true,
    )
    assert.equal(lines(result, 'DURATION').filter((v) => v === 'PT15M').length, 2)
    assert.equal(lines(result, 'DURATION').filter((v) => v === 'PT30M').length, 55)
    assert.equal(
      lines(result, 'DTSTAMP').every((stamp) => stamp === '20261228T100000Z'),
      true,
    )
    assert.doesNotMatch(result, /RRULE|TZID/)
  }
})

test('filters exclude other simultaneous bosses, repeat exports keep UIDs stable, and reminders can be omitted', () => {
  const { spawns, count } = selectedSchedule({ ...base, selected: ['Kzarka', 'Kzarka', 'not-a-boss'] })
  assert.ok(count > 0)
  assert.ok(spawns.every((spawn) => spawn.name === 'Kzarka'))
  const first = bossCalendar('EU', spawns, places, [], now)
  const next = bossCalendar('EU', spawns, places, [30], now + day)
  assert.deepEqual(lines(first, 'UID'), lines(next, 'UID'))
  assert.ok(lines(first, 'SUMMARY').every((s) => s === 'BDO EU - Kzarka'))
  assert.ok(lines(first, 'LOCATION').every((s) => s === 'Place for Kzarka'))
  assert.doesNotMatch(first, /VALARM|TRIGGER/)
  assert.equal(lines(next, 'TRIGGER').filter((s) => s === '-PT30M').length, count)
  assert.equal(selectedSchedule({ ...base, selected: [] }).count, 0)
  assert.throws(() => bossCalendar('EU\r\nX-INFO:other', spawns, places, [0], now))
})

test('calendar rows use CRLF, RFC text escaping and UTF-8 folding without splitting code points', () => {
  const special = 'Ø · 寶藏' + '星🐉'.repeat(60) + ' a\\b,c;d\nextra\r\nBEGIN:VEVENT'
  const spawns = [
    { name: 'Golden Pig King', at: now },
    { name: 'Kzarka', at: now },
  ]
  const output = bossCalendar('EU', spawns, { ...places, Kzarka: special }, [1], now)
  assert.ok(output.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'))
  assert.ok(output.endsWith('END:VCALENDAR\r\n'))
  assert.ok(output.includes('\r\n '))
  for (const line of output.split('\r\n')) {
    assert.ok(Buffer.byteLength(line) <= 75)
    assert.doesNotMatch(line, /[\r\n]/)
  }
  assert.ok(Buffer.from(output).toString('utf8') === output)
  assert.equal(lines(output, 'BEGIN').filter((line) => line === 'VEVENT').length, 1)
  assert.deepEqual(lines(output, 'LOCATION'), [
    'Place for Golden Pig King / Ø · 寶藏' + '星🐉'.repeat(60) + ' a\\\\b\\,c\\;d\\nextra\\nBEGIN:VEVENT',
  ])
})

test('week export respects EU and NA publisher changes and display-zone day boundaries', () => {
  const eu = selectedSchedule({ ...base, monday: time('2026-03-23T00:00'), selected: ['Garmoth'] })
  assert.equal(eu.end - eu.start, 167 * hour)
  const starts = lines(bossCalendar('EU', eu.spawns, places, [5], now), 'DTSTART')
  assert.ok(starts.includes('20260325T130000Z'))
  assert.ok(starts.includes('20260326T120000Z'))
  const fall = selectedSchedule({ ...base, monday: time('2026-10-19T00:00') })
  assert.equal(fall.end - fall.start, 169 * hour)
  assert.equal(fall.spawns.length, 93)
  const na = selectedSchedule({
    ...base,
    region: 'NA',
    zone: 'America/Los_Angeles',
    monday: time('2026-03-02T00:00'),
    selected: ['Garmoth'],
  })
  const pacific = lines(bossCalendar('NA', na.spawns, places, [15], now), 'DTSTART')
  assert.ok(pacific.includes('20260304T200000Z'))
  assert.ok(pacific.includes('20260305T190000Z'))
  const utc = selectedSchedule({ ...base, zone: 'UTC' })
  assert.equal(utc.start, monday)
  assert.equal(utc.end, monday + 7 * day)
  assert.equal(selectedSchedule(base).start, monday - hour)
})

test('rolling exports skip the present spawn, span local weeks, and do not duplicate events across DST', () => {
  const start = time('2026-12-28T21:15')
  const week = selectedSchedule({ ...base, range: '7', now: start })
  assert.ok(week.spawns.every((row) => row.at > start && row.at <= start + 7 * day))
  assert.equal(week.spawns.at(-1).at, start + 7 * day)
  for (const [date, diff] of [
    ['2026-03-23T10:00', -hour],
    ['2026-10-19T10:00', hour],
  ]) {
    for (const range of ['7', '28', '84']) {
      const window = selectedSchedule({ ...base, range, now: time(date) })
      assert.equal(window.end - window.start, Number(range) * day + diff)
      assert.equal(window.count, new Set(window.spawns.map((s) => s.at)).size)
    }
  }
})
