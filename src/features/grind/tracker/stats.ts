import { groupStats, localDailyStats, localDay, summarize, type Sample } from '../insights'
import { toReport, type Session } from '../session'
import { knownSpot } from './locations'

export const number = (n: number, precision = 0) => n.toLocaleString('en-US', { maximumFractionDigits: precision })
export function abbreviated(n: number, precision = 1, fixed = false) {
  const scale = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ] as const
  const unit = scale.find(([v]) => Math.abs(n) >= v)
  if (!unit) return number(n, precision)
  const value = (n / unit[0]).toFixed(precision)
  return (fixed ? value + ' ' : String(Number(value))) + unit[1]
}
export function share(part: number, whole: number) {
  if (!whole) return '—'
  const value = (part * 100) / whole
  return value.toFixed(Math.abs(value) < 10 ? 1 : 0) + '%'
}
export function runTime(seconds: number) {
  const hours = Math.floor(seconds / 3600),
    mins = Math.floor(seconds / 60) % 60
  const rest = seconds % 60
  return (
    (hours ? hours + 'h ' + String(mins).padStart(2, '0') + 'm' : mins ? mins + 'm' : '') +
    (rest ? (hours || mins ? ' ' : '') + rest + 's' : seconds ? '' : '0m')
  )
}
export const specShort = (spec: string) => ({ Succession: 'Succ', Awakening: 'Awak', Ascension: 'Asc' })[spec] || spec
export function ago(at: number, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  const [size, label] = (
    [
      [31536000, 'year'],
      [2592000, 'month'],
      [86400, 'day'],
      [3600, 'hour'],
      [60, 'minute'],
    ] as const
  ).find(([size]) => seconds >= size) ?? [1, 'second']
  const count = Math.floor(seconds / size)
  return count < 10 && size === 1 ? 'Just now' : count + ' ' + label + (count === 1 ? '' : 's') + ' ago'
}

export type TrackerFilters = {
  days: number | 'custom'
  from: string
  until: string
  classes: string[]
  spec: string
  agris: 'all' | 'with' | 'without'
  agrisMin?: number
  agrisMax?: number
  note: string
  include: string[]
  exclude: string[]
  on: boolean
}
export function allRuns(): TrackerFilters {
  return {
    days: 0,
    from: '2021-01-01',
    until: '2030-01-01',
    classes: [],
    spec: '',
    agris: 'all',
    note: '',
    include: [],
    exclude: [],
    on: true,
  }
}
export function hasFilters(filter: TrackerFilters) {
  return !!(
    filter.days ||
    filter.classes.length ||
    filter.spec ||
    filter.agris !== 'all' ||
    filter.note ||
    filter.include.length ||
    filter.exclude.length
  )
}
export function startDate(period: number, now = Date.now()) {
  const d = new Date(now)
  d.setDate(d.getDate() - period)
  return localDay(+d)
}
export function filterRuns(rows: Session[], filter: TrackerFilters, now = Date.now()) {
  if (!filter.on || !hasFilters(filter)) return rows
  const from =
    filter.days === 'custom'
      ? filter.from
      : filter.days === -1
        ? localDay(now)
        : filter.days
          ? startDate(filter.days, now)
          : ''
  const until = filter.days === 'custom' ? filter.until : ''
  const note = filter.note.trim().toLocaleLowerCase()
  return rows.filter((s) => {
    if (filter.classes.length && !filter.classes.includes(s.className)) return false
    if (filter.spec && filter.spec !== s.spec) return false
    if (filter.agris !== 'all' && (filter.agris === 'with') !== (s.tracker?.agrisOn ?? s.agris > 0)) return false
    if (filter.agris === 'with' && (s.agris < (filter.agrisMin ?? 0) || s.agris > (filter.agrisMax ?? Infinity)))
      return false
    if (note && !s.notes.toLocaleLowerCase().includes(note)) return false
    if (from || until) {
      const day = localDay(s.date)
      if ((from && day < from) || (until && day > until)) return false
    }
    const selected = activeBuffs(s)
    return filter.include.every((id) => selected.has(id)) && !filter.exclude.some((id) => selected.has(id))
  })
}
export function activeBuffs(s: Session) {
  const selected = new Set(s.tracker?.buffs)
  if (s.scroll) selected.add('scroll' + s.scroll)
  return selected
}
export function quantile(sorted: number[], fraction: number) {
  if (!sorted.length) return 0
  const idx = Math.max(0, Math.min(1, fraction)) * (sorted.length - 1)
  const i = Math.floor(idx)
  return sorted[i] + (idx - i) * (sorted[Math.ceil(idx)] - sorted[i])
}

/** Hours are local, durations are elapsed seconds. Split each session at the next
 * clock hour, including partial hours on the two sides of a DST transition. */
export function weekdayHours(rows: Session[]) {
  const buckets = Array.from({ length: 7 }, () => Array<number>(24).fill(0))
  for (const s of rows) {
    const end = s.date + s.seconds * 1000
    let at = s.date
    while (at < end) {
      const date = new Date(at)
      const next = Math.min(
        end,
        at + (3600 - date.getMinutes() * 60 - date.getSeconds()) * 1000 - date.getMilliseconds(),
      )
      buckets[(date.getDay() + 6) % 7][date.getHours()] += (next - at) / 3600000
      at = next
    }
  }
  return buckets
}
// Short stops still count for income and playtime. For pace comparisons prefer
// sessions of at least ten minutes, falling back only when a spot has none.
export const paceSeconds = 600
function distribution(samples: Sample[]) {
  const long = samples.filter((s) => s.seconds >= paceSeconds)
  const rates = (long.length ? long : samples).map((s) => (s.net * 3600) / s.seconds).sort((a, b) => a - b)
  return {
    paceCount: long.length,
    p10: quantile(rates, 0.1),
    q1: quantile(rates, 0.25),
    median: quantile(rates, 0.5),
    q3: quantile(rates, 0.75),
    p90: quantile(rates, 0.9),
    min: rates[0] ?? 0,
    max: rates.at(-1) ?? 0,
  }
}
export function summaryStats(rows: Session[], now = Date.now()) {
  const samples = rows.map((s) => ({ ...toReport(s), at: s.date }))
  const byKey = new Map(rows.map((s) => [s.id, s]))
  const total = summarize(samples)
  const daily = localDailyStats(samples, now)
  const groups = new Map<string, Sample[]>()
  for (const sample of samples) {
    const key = byKey.get(sample.key)?.tracker?.spotId
    const name = key || knownSpot(sample.mode, sample.spot)?.id || sample.spot
    const group = groups.get(name)
    if (group) group.push(sample)
    else groups.set(name, [sample])
  }
  const spots = [...groups]
    .map(([key, list]) => ({
      key,
      label: list[0].spot,
      first: byKey.get(list[0].key)!,
      ...summarize(list),
      bestSession: Math.max(...list.map((s) => s.net)),
      ...distribution(list),
    }))
    .sort((a, b) => b.net - a.net)
  const classes = groupStats(
    samples.filter((s) => s.className),
    (s) => s.className + '|' + s.spec,
  )
    .map((row) => {
      const [className, spec] = row.label.split('|')
      return { ...row, className, spec, label: (className || 'No character') + (spec ? ' ' + specShort(spec) : '') }
    })
    .sort((a, b) => b.seconds - a.seconds)
  let cumulative = 0
  const days = daily.groups.map((day) => ({
    ...day,
    day: day.label,
    date: Date.parse(day.label + 'T12:00'),
    cumulative: (cumulative += day.net),
  }))
  const medianOfSpots = quantile(
    spots.map((s) => s.median).sort((a, b) => a - b),
    0.5,
  )
  return { total, daily, days, spots, classes, samples, rows, byKey, medianOfSpots }
}
export type SummaryStats = ReturnType<typeof summaryStats>
