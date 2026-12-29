import type { Report } from './session'

export type Sample = Report & { at: number }
export type Stats = ReturnType<typeof summarize>
export function summarize(list: Sample[]) {
  let seconds = 0,
    net = 0,
    trash = 0,
    kills = 0
  let latest = 0
  const rates: number[] = []
  for (const sample of list) {
    seconds += sample.seconds
    net += sample.net
    trash += sample.trash
    kills += sample.kills
    latest = Math.max(latest, sample.at)
    rates.push((sample.net * 3600) / sample.seconds)
  }
  rates.sort((a, b) => a - b)
  const mid = Math.floor(rates.length / 2)
  const median = !list.length ? 0 : rates.length % 2 ? rates[mid] : (rates[mid - 1] + rates[mid]) / 2
  const scale = seconds > 0 ? 3600 / seconds : 0
  return {
    count: list.length,
    seconds,
    net,
    trash,
    kills,
    latest,
    median,
    hourly: net * scale,
    trashHourly: trash * scale,
    killsHourly: kills * scale,
    best: rates.at(-1) ?? 0,
    lowest: rates[0] ?? 0,
  }
}

export function groupStats(list: Sample[], key: (sample: Sample) => string) {
  const groups = new Map<string, Sample[]>()
  for (const sample of list) {
    const value = key(sample)
    const group = groups.get(value)
    if (group) group.push(sample)
    else groups.set(value, [sample])
  }
  return Array.from(groups, ([label, rows]) => ({ label, ...summarize(rows) }))
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}
export function localDay(timestamp: number) {
  const d = new Date(timestamp)
  if (!Number.isFinite(d.getTime())) return ''
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}
export function localDateTime(timestamp: number) {
  const d = new Date(timestamp)
  if (!Number.isFinite(d.getTime())) return ''
  return localDay(timestamp) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}
export function startOfDays(days: number, timestamp = Date.now()) {
  const day = new Date(timestamp)
  day.setHours(0, 0, 0, 0)
  day.setDate(day.getDate() - days + 1)
  return day.getTime()
}
export function localDailyStats(list: Sample[], now = Date.now()) {
  const groups = groupStats(list, (s) => localDay(s.at)).sort((a, b) => a.label.localeCompare(b.label))
  let current = 0,
    longest = 0,
    prior = 0
  for (const g of groups) {
    // ISO calendar-day numbers avoid 23- and 25-hour local days at DST boundaries.
    const day = Date.parse(g.label) / 86400000
    current = day === prior + 1 ? current + 1 : 1
    longest = Math.max(longest, current)
    prior = day
  }
  const today = Date.parse(localDay(now)) / 86400000
  if (today - prior > 1 || prior > today) current = 0
  return { groups, current, longest }
}
export function timeLabel(seconds: number, showSeconds = false) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—'
  const n = showSeconds ? Math.round(seconds) : Math.ceil(seconds)
  const h = Math.floor(n / 3600),
    m = Math.floor(n / 60) % 60,
    s = n % 60
  if (showSeconds) return [pad(h), pad(m), pad(s)].join(':')
  if (n < 60) return n + 's'
  const pieces = [h ? h + 'h' : '', m ? m + 'm' : '', s && !h ? s + 's' : '']
  return pieces.filter(Boolean).join(' ')
}

export const tiers = ['S', 'A', 'B', 'C', 'D'] as const
export type Tier = (typeof tiers)[number]
export type TierMetric = 'hourly' | 'median' | 'trashHourly'
export function classStats(list: Sample[], bySpec: boolean, metric: TierMetric, minHours: number) {
  const groups = groupStats(
    list.filter((s) => s.className),
    (s) => s.className + (bySpec && s.spec ? ' · ' + s.spec : ''),
  )
  const total = groups.reduce((a, g) => a + g.seconds, 0)
  const ranked = groups.filter((g) => g.seconds >= minHours * 3600)
  const values = ranked.map((g) => g[metric])
  const best = Math.max(...values)
  return groups.map((g) => {
    const fraction = best > 0 ? g[metric] / best : 0
    const eligible = g.seconds >= minHours * 3600 && ranked.length >= 2 && best > 0
    const tier: Tier | null = !eligible
      ? null
      : fraction >= 0.95
        ? 'S'
        : fraction >= 0.85
          ? 'A'
          : fraction >= 0.7
            ? 'B'
            : fraction >= 0.55
              ? 'C'
              : 'D'
    const [character, spec] = g.label.split(' · ')
    return { ...g, character, spec, tier, share: total ? g.seconds / total : 0 }
  })
}

/** NA/EU PC, Oct 8 2026. Approximate maximum percent of a level from one monster, after buffs. */
export const killCaps = [
  [5, 20],
  [10, 18],
  [15, 16],
  [20, 14],
  [25, 12],
  [30, 10],
  [35, 8],
  [40, 6],
  [47, 5],
  [49, 3.5],
  [55, 2],
  [61, 0.2],
  [64, 0.02],
  [74, 0.01],
] as const
export function killCap(level: number) {
  if (!Number.isInteger(level) || level < 1) return 0
  return killCaps.find(([upper]) => level <= upper)?.[1] ?? 0
}
export function timeToLevel(level: number, progress: number, pace: number) {
  if (level === 75 || progress === 100) return 0
  if (
    !killCap(level) ||
    !Number.isFinite(progress) ||
    progress < 0 ||
    progress > 100 ||
    !Number.isFinite(pace) ||
    pace <= 0
  )
    return null
  return Math.ceil(((100 - progress) / pace) * 3600 - 1e-8)
}
export function rateFromKills(level: number, needed: number, base: number, kills: number, bonus: number) {
  const cap = killCap(level)
  if (!cap || !Number.isFinite(needed + base + kills + bonus) || needed <= 0 || base <= 0 || kills <= 0 || bonus < 0)
    return null
  const raw = base * (1 + bonus / 100)
  const perKill = Math.min(raw, (needed * cap) / 100)
  const hourly = perKill * kills
  return { perKill, hourly, percent: (hourly / needed) * 100, capped: perKill < raw }
}
export function measuredRates(list: Sample[], level: number, bonus: number | null) {
  if (!killCap(level)) return []
  const groups = new Map<string, { spot: string; seconds: number; exp: number; kills: number; count: number }>()
  for (const sample of list) {
    if (sample.level !== level || sample.exp <= 0 || sample.mode !== 'pve') continue
    const row = groups.get(sample.spot) ?? { spot: sample.spot, seconds: 0, exp: 0, kills: 0, count: 0 }
    row.seconds += sample.seconds
    row.kills += sample.kills
    const adjusted =
      bonus == null || bonus === sample.expBonus ? sample.exp : sample.exp * ((100 + bonus) / (100 + sample.expBonus))
    row.exp += adjusted
    row.count++
    groups.set(sample.spot, row)
  }
  return [...groups.values()]
    .map((g) => ({ ...g, percent: (g.exp * 3600) / g.seconds, killsHourly: (g.kills * 3600) / g.seconds }))
    .sort((a, b) => b.percent - a.percent)
}
