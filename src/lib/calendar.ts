import type { FeedItem } from './feeds'

export const dayMs = 86_400_000
export const startOfDay = (when: number) => Math.floor(when / dayMs) * dayMs
const dayKey = (when: number) => new Date(when).toISOString().slice(0, 10).replaceAll('-', '')
const timeKey = (when: number) =>
  new Date(when)
    .toISOString()
    .replaceAll(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z')
export const endsAt = (item: FeedItem) =>
  !item.end ? Infinity : Date.parse(item.end.length === 10 ? item.end + 'T23:59:59Z' : item.end)
export const beginsAt = (item: FeedItem) => Date.parse(item.start || item.date)
export function eventOverlap(item: FeedItem, rangeStart: number, days: number) {
  const start = beginsAt(item),
    end = endsAt(item)
  const length = days * dayMs
  if (
    !Number.isFinite(start) ||
    Number.isNaN(end) ||
    end < start ||
    end < rangeStart ||
    start >= rangeStart + length ||
    days < 1
  )
    return null
  const left = Math.max(0, (start - rangeStart) / length)
  const right = Math.min(1, (end - rangeStart + 1000) / length)
  return { left, width: Math.max(0, right - left), earlier: start < rangeStart, later: end >= rangeStart + length }
}
export const noteFor = (item: FeedItem) =>
  item.approximate
    ? 'Approximate end date'
    : item.beforeMaintenance
      ? 'Before maintenance'
      : item.end?.includes('T')
        ? item.end.slice(11, 16) + ' UTC'
        : item.end
          ? 'See announcement for time'
          : 'Check the announcement for dates'
function escapeValue(s: string) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/[\r\n]+/g, '\\n')
    .replace(/[,;]/g, '\\$&')
}
function fold(s: string) {
  let line = '',
    length = 0
  const encoder = new TextEncoder()
  for (const c of s) {
    const count = encoder.encode(c).length
    if (count + length > 75) {
      line += '\r\n '
      length = 1
    }
    line += c
    length += count
  }
  return line
}
/** Calendar reminders use all-day dates for announcements with an unspecified maintenance time. */
export function calendarFile(entries: FeedItem[], now = Date.now()) {
  const rows = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ChronicallyCronline//Black Desert Events//EN',
    'CALSCALE:GREGORIAN',
  ]
  let count = 0
  for (const item of entries) {
    if (!item.end || !Number.isFinite(endsAt(item))) continue
    const id = new URL(item.url).searchParams.get('groupContentNo')
    if (!id || !/^\d+$/.test(id)) continue
    const when = endsAt(item)
    const allDay = !item.end.includes('T') || item.beforeMaintenance || item.approximate
    rows.push('BEGIN:VEVENT', 'UID:event-' + id + '@chronicallycronline', 'DTSTAMP:' + timeKey(now))
    if (allDay) rows.push('DTSTART;VALUE=DATE:' + dayKey(when), 'DTEND;VALUE=DATE:' + dayKey(when + dayMs))
    else rows.push('DTSTART:' + timeKey(when - 30 * 60000), 'DTEND:' + timeKey(when))
    rows.push(
      'SUMMARY:' + escapeValue((item.approximate ? 'Estimated end · ' : 'Ending · ') + item.title),
      'DESCRIPTION:' + escapeValue(noteFor(item) + '\n' + item.url),
      'URL:' + item.url,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    )
    count++
  }
  rows.push('END:VCALENDAR', '')
  return { count, content: rows.map(fold).join('\r\n') }
}
