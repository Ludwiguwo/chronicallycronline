import { localDay, summarize } from '../insights'
import { toReport, type Session } from '../session'
import { filterRuns, startDate, summaryStats, type SummaryStats, type TrackerFilters } from './stats'

// Treat day keys as calendar dates. Elapsed time in the actual runs still uses seconds.
const dayMs = 86_400_000
const dayKey = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10)
const dayNumber = (key: string) => Date.parse(key) / dayMs
const monday = (day: number) => day - ((new Date(day * dayMs).getUTCDay() + 6) % 7)
export function previousPeriod(filter: TrackerFilters, now = Date.now()): TrackerFilters | undefined {
  if (!filter.on || !filter.days) return
  const custom = filter.days === 'custom'
  const start = dayNumber(custom ? filter.from : startDate(Math.max(0, Number(filter.days)), now))
  const end = dayNumber(custom ? filter.until : localDay(now))
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return
  return { ...filter, days: 'custom', from: dayKey(start - (end - start + 1)), until: dayKey(start - 1) }
}
export function filteredSummary(rows: Session[], filter: TrackerFilters, now = Date.now()) {
  const data = summaryStats(filterRuns(rows, filter, now), now)
  const prior = previousPeriod(filter, now)
  const before = prior && filterRuns(rows, prior, now)
  return {
    ...data,
    previous:
      before?.length && data.rows.length
        ? summarize(before.map((row) => ({ ...toReport(row), at: row.date })))
        : undefined,
  }
}
export function changeLabel(value: number, previous?: number) {
  if (!previous || !Number.isFinite(value) || !Number.isFinite(previous)) return ''
  const delta = ((value - previous) * 100) / Math.abs(previous)
  const rounded = Number(delta.toFixed(Math.abs(delta) < 10 ? 1 : 0))
  return (rounded > 0 ? '+' : '') + rounded + '%'
}

/** Keep zero-activity buckets visible. Weeks begin on Monday, regardless of timezone. */
export function activityBuckets(days: SummaryStats['days']) {
  if (!days.length) return []
  const first = dayNumber(days[0].day),
    last = dayNumber(days.at(-1)!.day)
  const length = last - first + 1
  const mode = length <= 90 ? 'day' : length <= 730 ? 'week' : 'month'
  function bucket(day: number) {
    if (mode === 'day') return day
    if (mode === 'week') return monday(day)
    const date = new Date(day * dayMs)
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / dayMs
  }
  function next(day: number) {
    if (mode === 'day') return day + 1
    if (mode === 'week') return day + 7
    const date = new Date(day * dayMs)
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / dayMs
  }
  let cumulative = 0,
    at = 0
  const groups = []
  for (let start = bucket(first); start <= last; start = next(start)) {
    const end = next(start)
    let seconds = 0,
      net = 0,
      count = 0,
      active = 0
    while (at < days.length && dayNumber(days[at].day) < end) {
      const source = days[at++]
      net += source.net
      seconds += source.seconds
      count += source.count
      active++
    }
    cumulative += net
    const day = dayKey(start)
    groups.push({
      day,
      date: Date.parse(day + 'T12:00'),
      net,
      cumulative,
      hours: seconds / 3600,
      hourly: seconds ? (net * 3600) / seconds : 0,
      count,
      active,
      until: dayKey(end - 1),
    })
  }
  return groups
}
export type ActivityBuckets = ReturnType<typeof activityBuckets>
