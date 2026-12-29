import { bossSpawns, calendarFor, dateKey, day, minute, weekday, type Boss, type Spawn } from './schedule'
import { domains, type Domain, type Feeds } from './reports'

export const healthFreshness = 90_000
export const spawnDuration = (name: Boss) => (name === 'Quint' || name === 'Muraka' ? 15 : 30) * minute

type HealthReport = Feeds['boss-health'][number]
export type HealthWindow = Spawn & {
  end: number
  reports: HealthReport[]
  recent: HealthReport | null
}

// readEntries returns server timestamps in descending order. Join observations
// against the regional schedule before they can appear anywhere, even in history.
export function healthBoard(region: string, now: number, entries: Feeds['boss-health']) {
  const scheduled = bossSpawns(region, now - day - 30 * minute, now + 1)
  const windows = new Map<string, HealthWindow>()
  for (const spawn of scheduled) {
    windows.set(spawn.name + '/' + spawn.at, {
      ...spawn,
      end: spawn.at + spawnDuration(spawn.name),
      reports: [],
      recent: null,
    })
  }
  const history: HealthReport[] = []
  for (const report of entries) {
    if (report.region !== region || report.createdAt > now || report.createdAt < now - day) continue
    const slot = windows.get(report.data.boss + '/' + report.data.spawn)
    if (!slot || report.createdAt < slot.at || report.createdAt >= slot.end) continue
    if (!slot.reports.length && now < slot.end && now - report.createdAt < healthFreshness) {
      slot.recent = report
    }
    slot.reports.push(report)
    history.push(report)
  }
  return { current: [...windows.values()].filter((slot) => slot.end > now), history }
}

// A week key is a Sunday civil date, stored as UTC midnight for comparisons.
// This labels the reported contest, without guessing a server's handover hour.
export function edanaWeek(region: string, at: number) {
  const today = dateKey(at, calendarFor(region).zone)
  return today - ((weekday(today) + 1) % 7) * day
}

type RulerReport = Feeds['edana-rulers'][number]
export type Reign = {
  family: string | null
  count: number
  latest: number
  disputed: boolean
}

function reign(rows: RulerReport[]): Reign {
  const families = new Set(rows.map(({ data }) => data.family.normalize('NFC').toLowerCase()))
  return {
    family: families.size === 1 ? rows[0].data.family : null,
    count: rows.length,
    latest: rows[0]?.createdAt ?? 0,
    disputed: families.size > 1,
  }
}

type ContestReport = RulerReport | Feeds['edana-ledger'][number]
function contestRows<T extends ContestReport>(region: string, now: number, entries: T[], allowCurrent: boolean) {
  const byDomain = new Map<Domain, (T & { superseded: boolean })[]>()
  const seen = new Set<string>()
  for (const row of entries) {
    if (row.region !== region || row.createdAt > now) continue
    const reported = edanaWeek(region, row.createdAt)
    if (row.data.week !== reported - 7 * day && !(allowCurrent && row.data.week === reported)) continue
    const { domain } = row.data
    const key = [domain, row.data.week, row.userId].join('/')
    const list = byDomain.get(domain) ?? []
    list.push({ ...row, superseded: seen.has(key) })
    byDomain.set(domain, list)
    seen.add(key)
  }
  return byDomain
}

export function rulerBoard(region: string, now: number, entries: Feeds['edana-rulers']) {
  const week = edanaWeek(region, now)
  const previous = week - 7 * day
  const byDomain = contestRows(region, now, entries, true)
  const castles = domains.map((domain) => {
    const history = byDomain.get(domain) ?? []
    const groups = new Map<number, RulerReport[]>()
    for (const row of history) {
      if (row.superseded) continue
      const reports = groups.get(row.data.week) ?? []
      reports.push(row)
      groups.set(row.data.week, reports)
    }
    const contests = [...groups].map(([week, rows]) => ({ week, result: reign(rows) })).sort((a, b) => b.week - a.week)
    const resultFor = (at: number) => contests.find((contest) => contest.week === at)?.result ?? reign([])
    return {
      domain,
      current: resultFor(week),
      previous: resultFor(previous),
      contests,
      history,
    }
  })
  return { week, previous, castles }
}

// The World Map exposes the previous term's amount. Never accept a current
// balance as public, and never estimate missing reports from the tax formula.
export function ledgerBoard(region: string, now: number, entries: Feeds['edana-ledger'], selected?: number) {
  const previous = edanaWeek(region, now) - 7 * day
  const byDomain = contestRows(region, now, entries, false)
  const weeks = [
    ...new Set([previous, ...[...byDomain.values()].flatMap((rows) => rows.map((row) => row.data.week))]),
  ].sort((a, b) => b - a)
  const week = selected && weeks.includes(selected) ? selected : previous
  const castles = domains.map((domain) => {
    const history = (byDomain.get(domain) ?? []).filter((row) => row.data.week === week)
    const reports = history.filter((row) => !row.superseded)
    const amounts = new Set(reports.map((row) => row.data.payout))
    return {
      domain,
      history,
      count: reports.length,
      payout: amounts.size === 1 ? reports[0].data.payout : null,
      disputed: amounts.size > 1,
    }
  })
  return { week, weeks, previous, castles }
}
