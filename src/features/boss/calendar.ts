import {
  alarmMinutes,
  bossSpawns,
  calendarFor,
  calendars,
  day,
  groupSpawns,
  minute,
  utcOffset,
  wallInstant,
  type Boss,
  type Spawn,
} from './schedule'
import { spawnDuration } from './observations'

export type ExportRange = 'week' | '7' | '28' | '84'

export function selectedSchedule({
  region,
  zone,
  monday,
  now,
  range,
  selected,
}: {
  region: string
  zone: string
  monday: number
  now: number
  range: ExportRange
  selected: string[]
}) {
  const fullWeek = range === 'week'
  const start = fullWeek ? wallInstant(monday, zone) : now + 1
  // Project the same civil time into the future. Seven local days can span
  // 167 or 169 hours. The schedule still determines each real spawn instant.
  const end = fullWeek
    ? wallInstant(monday + 7 * day, zone)
    : wallInstant(now + utcOffset(zone, now) + Number(range) * day, zone) + 1
  const names = new Set(selected)
  const spawns = bossSpawns(region, start, end).filter((row) => names.has(row.name))
  return { start, end, spawns, count: groupSpawns(spawns).length }
}

export const utcStamp = (at: number) =>
  new Date(at)
    .toISOString()
    .replaceAll(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')

function text(value: string) {
  return value.replace(/[\\,;]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n')
}

const encoder = new TextEncoder()
// RFC 5545 §3.1 counts UTF-8 octets, including each continuation space.
function fold(line: string) {
  if (encoder.encode(line).length <= 75) return line
  let bytes = 0
  let result = ''
  for (const point of line) {
    const size = point.charCodeAt(0) < 128 ? 1 : encoder.encode(point).length
    if (bytes + size > 75) {
      result += '\r\n '
      bytes = 1
    }
    result += point
    bytes += size
  }
  return result
}

export function bossCalendar(
  region: string,
  spawns: Spawn[],
  locations: Record<Boss, string>,
  leads: number[],
  now: number,
) {
  if (!Object.hasOwn(calendars, region)) throw new Error('Unsupported calendar region')
  const alarms = alarmMinutes.filter((n) => leads.includes(n))
  const stamp = utcStamp(now)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ChronicallyCronline//Boss Timer//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:BDO PC ' + region + ' world bosses',
  ]
  for (const { at, items } of groupSpawns(spawns)) {
    const names = [...new Set(items.map((item) => item.name))]
    const key = [...names].sort().join('_').toLowerCase().replaceAll(' ', '-')
    const summary = 'BDO ' + region + ' - ' + names.join(' & ')
    const duration = Math.max(...names.map(spawnDuration)) / minute
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + region + '-' + at + '-' + key + '@chronicallycronline',
      'DTSTAMP:' + stamp,
      'DTSTART:' + utcStamp(at),
      'DURATION:PT' + duration + 'M',
      'TRANSP:TRANSPARENT',
      'SUMMARY:' + text(summary),
      'LOCATION:' + text([...new Set(names.map((name) => locations[name]))].join(' / ')),
      'DESCRIPTION:' + text('Scheduled PC spawn. Check maintenance and event changes at ' + calendarFor(region).source),
    )
    for (const lead of alarms) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'TRIGGER:' + (lead === 0 ? 'PT0S' : '-PT' + lead + 'M'),
        'DESCRIPTION:' + text(summary + (lead === 0 ? ' spawns now' : ' in ' + lead + ' min')),
        'END:VALARM',
      )
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR', '')
  return lines.map(fold).join('\r\n')
}
