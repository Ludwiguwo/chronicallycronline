import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bossNames,
  bossSpawns,
  calendarFor,
  calendars,
  dateKey,
  day,
  dueAlerts,
  gameClock,
  groupSpawns,
  hour,
  minute,
  nextBosses,
  reminderSpawns,
  resetWindow,
  wallInstant,
  weekday,
} from '../src/features/boss/schedule.ts'

const t = (s) => Date.parse(s + 'Z')
const spawn = (name, time) => ({ name, at: t(time) })

test('PC schedules each cover a full rotation with paired spawns and no duplicate boss at an instant', () => {
  assert.equal(Object.keys(calendars).length, 10)
  const start = t('2026-12-28T00:00')
  for (const region in calendars) {
    const rows = bossSpawns(region, start, start + 7 * day)
    assert.equal(rows.length, 91, region)
    assert.equal(groupSpawns(rows).length, 57, region)
    assert.equal(new Set(rows.map((s) => s.at + s.name)).size, rows.length)
    assert.deepEqual([...new Set(rows.map((s) => s.name))].sort(), bossNames)
    assert.ok(rows.every((s, i) => s.at >= start && s.at < start + 7 * day && (!i || s.at >= rows[i - 1].at)))
    for (const [boss, count] of [
      ['Rawr-Rawr', 7],
      ['Vell', 2],
      ['Garmoth', 14],
      ['Quint', 2],
      ['Muraka', 2],
    ]) {
      assert.equal(rows.filter((s) => s.name === boss).length, count, region + ' ' + boss)
    }
  }
})

test('Europe nextBosses includes ties separately, then skips both at the exact boundary', () => {
  const at = t('2026-12-28T21:15')
  const rows = [
    spawn('Bulgasal', '2026-12-28T21:15'),
    spawn('Kzarka', '2026-12-28T21:15'),
    spawn('Garmoth', '2026-12-28T22:15'),
    spawn('Sangoon', '2026-12-28T23:15'),
    spawn('Karanda', '2026-12-28T23:15'),
  ]
  assert.deepEqual(nextBosses('EU', at - 1, 5), rows)
  assert.deepEqual(nextBosses('EU', at, 3), rows.slice(2))
  assert.deepEqual(nextBosses('eu', at - 1, 1), rows.slice(0, 1))
  assert.deepEqual(bossSpawns('EU', at, at + hour), rows.slice(0, 2))
  assert.deepEqual(nextBosses('EU', at, 0), [])
  assert.deepEqual(nextBosses('EU', at, NaN), [])
  assert.deepEqual(nextBosses('EU', NaN, 1), [])
  assert.equal(calendarFor('constructor'), calendars.EU)
  assert.deepEqual(nextBosses('EU', at, 181), bossSpawns('EU', at + 1, at + 14 * day + 1).slice(0, 181))
})

test('NA Pacific and EU summer/winter clocks and announced 2026 maintenance offsets', () => {
  const has = (region, time, name) => {
    const at = t(time)
    assert.ok(
      bossSpawns(region, at, at + 1).some((row) => row.name === name),
      region + ' ' + time + ' ' + name,
    )
  }
  has('NA', '2026-01-05T20:00', 'Garmoth')
  has('NA', '2026-03-05T19:00', 'Garmoth')
  has('NA', '2026-07-06T19:00', 'Garmoth')
  has('NA', '2026-10-29T20:00', 'Garmoth')
  has('EU', '2026-03-25T13:00', 'Garmoth')
  has('EU', '2026-03-26T12:00', 'Garmoth')
  has('EU', '2026-03-29T00:00', 'Kutum')
  has('EU', '2026-07-06T12:00', 'Garmoth')
  has('EU', '2026-10-28T12:00', 'Garmoth')
  has('EU', '2026-10-29T13:00', 'Garmoth')
  has('EU', '2027-07-08T12:00', 'Garmoth')
  has('NA', '2027-12-25T20:00', 'Garmoth')
})

test('regional timetable exceptions and Asia civil dates', () => {
  const start = t('2026-12-21T00:00')
  assert.deepEqual(bossSpawns('SEA', start, start + 7 * day), bossSpawns('TH', start, start + 7 * day))
  const vell = t('2026-12-23T16:00')
  assert.deepEqual(bossSpawns('TH', vell, vell + 1), [{ name: 'Vell', at: vell }])
  assert.equal(weekday(dateKey(vell, calendars.TH.zone)), 2)
  assert.equal(weekday(dateKey(vell, calendars.SEA.zone)), 3)
  for (const [region, time, name] of [
    ['SEA', '2026-12-27T12:15', 'Uturi'],
    ['MENA', '2026-12-27T17:15', 'Bulgasal'],
    ['RU', '2026-12-26T12:00', 'Rawr-Rawr'],
    ['SA', '2026-12-22T22:30', 'Rawr-Rawr'],
    ['KR', '2026-12-23T15:15', 'Vell'],
    ['TW', '2026-12-22T11:00', 'Vell'],
    ['JP', '2026-12-23T14:15', 'Vell'],
  ]) {
    const at = t(time)
    assert.ok(
      bossSpawns(region, at, at + 1).some((s) => s.name === name),
      region + ' ' + time,
    )
  }
})

test('game clock transitions, midnight, negative epochs and time formatting', () => {
  const dawn = t('2026-12-28T00:20')
  const dusk = dawn + 200 * minute
  assert.deepEqual(gameClock(dawn - 1), { night: true, next: dawn, time: '06:59' })
  assert.deepEqual(gameClock(dawn), { night: false, next: dusk, time: '07:00' })
  assert.deepEqual(gameClock(dawn + 100 * minute), { night: false, next: dusk, time: '14:30' })
  assert.deepEqual(gameClock(dusk - 1), { night: false, next: dusk, time: '21:59' })
  assert.deepEqual(gameClock(dusk), { night: true, next: dawn + 4 * hour, time: '22:00' })
  assert.equal(gameClock(dusk + 20 * minute).time, '02:30')
  assert.equal(gameClock(-1).time, '02:29')
})

test('checklist windows advance exactly at midnight on the correct server day', () => {
  const thursday = t('2026-12-31T00:00')
  for (const region of ['EU', 'NA']) {
    assert.deepEqual(resetWindow(region, thursday - 1, 'thursday'), {
      start: thursday - 7 * day,
      next: thursday,
    })
    assert.deepEqual(resetWindow(region, thursday, 'thursday'), { start: thursday, next: thursday + 7 * day })
    assert.equal(resetWindow(region, thursday, 'sunday').next, thursday + 3 * day)
    assert.equal(resetWindow(region, thursday, 'monday').next, thursday + 4 * day)
    assert.equal(resetWindow(region, t('2026-07-01T22:30'), 'daily').next, t('2026-07-02T00:00'))
  }
  for (const [region, offset] of [
    ['JP', 9],
    ['KR', 9],
    ['TH', 8],
    ['SEA', 8],
    ['TW', 8],
    ['SA', -3],
    ['MENA', 3],
    ['RU', 3],
  ]) {
    const midnight = thursday - offset * hour
    assert.equal(resetWindow(region, midnight, 'thursday').start, midnight)
    assert.equal(resetWindow(region, midnight - 1, 'daily').next, midnight)
  }
})

test('custom times follow the configured zone, merge overlaps and fire once through DST', () => {
  const zone = 'Europe/Berlin'
  assert.equal(wallInstant(t('2026-03-29T02:30'), zone), t('2026-03-29T01:30'))
  assert.equal(wallInstant(t('2026-10-25T02:30'), zone), t('2026-10-25T00:30'))
  const timer = {
    id: 'a',
    active: true,
    name: 'Guild',
    zone,
    slots: [
      { time: '02:30', days: [6] },
      { time: '03:30', days: [6] },
      { time: '13:00', days: [0] },
      { time: '25:00', days: [6] },
    ],
  }
  const start = t('2026-03-28T00:00')
  const rows = reminderSpawns(timer, start, start + 3 * day)
  assert.deepEqual(
    rows.map((x) => x.at),
    [t('2026-03-29T01:30'), t('2026-03-30T11:00')],
  )
  assert.deepEqual(reminderSpawns(timer, rows[0].at, rows[1].at), rows.slice(0, 1))
})

test('alarm windows handle delayed ticks without repeats or expired lead reminders', () => {
  const at = t('2026-12-28T21:15')
  const events = [
    { name: 'Bulgasal', at },
    { name: 'Kzarka', at },
  ]
  assert.deepEqual(dueAlerts(events, [5, 5, 0], at - 5 * minute - 1, at - 5 * minute), [
    { at, names: ['Bulgasal', 'Kzarka'], lead: 5, trigger: at - 5 * minute },
  ])
  assert.deepEqual(dueAlerts(events, [5, 0], at - 5 * minute, at - 4 * minute), [])
  assert.equal(dueAlerts(events, [1, 0], at - 2 * minute, at + 2000).length, 1)
  assert.deepEqual(dueAlerts(events, [0], at - 1, at + 2 * minute), [])
})

test('two complete calendar years preserve all rows, including the EU maintenance pair moved across Sunday midnight', () => {
  const start = Date.UTC(2026, 0, 5),
    end = Date.UTC(2028, 0, 3)
  for (const [region, calendar] of Object.entries(calendars)) {
    const rows = bossSpawns(region, wallInstant(start, calendar.zone), wallInstant(end, calendar.zone))
    assert.equal(rows.length, 104 * 91, region)
    assert.equal(new Set(rows.map((row) => row.at + row.name)).size, rows.length, region)
    assert.ok(
      rows.every((row, i) => i === 0 || row.at >= rows[i - 1].at),
      region,
    )
    assert.ok(
      groupSpawns(rows).every((g) => g.items.length <= 2),
      region,
    )
  }
  const monday = wallInstant(Date.UTC(2026, 9, 26), calendars.EU.zone)
  const previous = wallInstant(Date.UTC(2026, 9, 19), calendars.EU.zone)
  const next = wallInstant(Date.UTC(2026, 10, 2), calendars.EU.zone)
  assert.equal(bossSpawns('EU', previous, monday).length, 93)
  assert.equal(bossSpawns('EU', monday, next).length, 89)
  assert.deepEqual(
    bossSpawns('EU', monday - hour, monday).map((row) => row.name),
    ['Uturi', 'Kutum'],
  )
})
