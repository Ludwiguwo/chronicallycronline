import { summarize, type Stats } from './insights'
import type { BoardEntry } from './session'

export type PeriodKind = 'season' | 'weekly'
export type LeagueRange = { start: number; end: number; label: string }
const day = 86400_000
const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
export function rangeLabel(range: LeagueRange) {
  return date.format(range.start) + ' – ' + date.format(range.end - 1) + ' UTC'
}

/** Calendar periods are based on the server's UTC publication time. End is exclusive. */
export function leagueRange(kind: PeriodKind, now = Date.now(), offset = 0): LeagueRange {
  const at = new Date(now)
  const year = at.getUTCFullYear()
  const month = at.getUTCMonth()
  if (kind === 'weekly') {
    const start = Date.UTC(year, month, at.getUTCDate()) + (offset * 7 - ((at.getUTCDay() + 6) % 7)) * day
    return { start, end: start + 7 * day, label: 'Week of ' + date.format(start) }
  }
  const q = Math.floor(month / 3) + offset
  const start = Date.UTC(year, q * 3, 1)
  const first = new Date(start)
  return {
    start,
    end: Date.UTC(year, q * 3 + 3, 1),
    label: first.getUTCFullYear() + ' · Q' + (Math.floor(first.getUTCMonth() / 3) + 1),
  }
}
export function periodChoices(entries: BoardEntry[], kind: PeriodKind, now: number) {
  const current = leagueRange(kind, now)
  const previous = leagueRange(kind, now, -1)
  const choices = new Map<number, LeagueRange>([
    [current.start, current],
    [previous.start, previous],
  ])
  for (const row of entries) {
    if (row.data.unranked || row.createdAt > now) continue
    const period = leagueRange(kind, row.createdAt)
    if (!choices.has(period.start)) choices.set(period.start, period)
  }
  return [...choices.values()].sort((a, b) => b.start - a.start)
}

export function inPeriod(entries: BoardEntry[], period: LeagueRange) {
  return entries.filter((row) => !row.data.unranked && row.createdAt >= period.start && row.createdAt < period.end)
}

/** ChronicallyCronline's own achievement thresholds. These confer no in-game benefits. */
export const divisions = [
  { name: 'Bronze', minimum: 0 },
  { name: 'Silver', minimum: 1_000_000_000 },
  { name: 'Gold', minimum: 5_000_000_000 },
  { name: 'Platinum', minimum: 20_000_000_000 },
  { name: 'Diamond', minimum: 50_000_000_000 },
] as const
export function divisionAt(net: number) {
  const index = Math.max(
    0,
    divisions.findLastIndex((d) => net >= d.minimum),
  )
  const current = divisions[index]
  const next = divisions[index + 1]
  return {
    name: current.name,
    next: next?.name ?? null,
    gap: next ? next.minimum - net : 0,
    progress: next ? (Math.max(0, net) - current.minimum) / (next.minimum - current.minimum) : 1,
  }
}

export type LeagueMetric = 'net' | 'hourly' | 'seconds'
export type Score = Stats & {
  userId: string
  author: string
  mine: boolean
  rank: number
  reports: BoardEntry[]
  creator?: string
  exactNet: bigint
}

function compare(a: Score, b: Score, order: LeagueMetric) {
  if (order === 'seconds') return b.seconds - a.seconds
  // Compare integer sums or fractions directly. Close hourly results can display identically after rounding.
  const diff =
    order === 'net' ? b.exactNet - a.exactNet : b.exactNet * BigInt(a.seconds) - a.exactNet * BigInt(b.seconds)
  return diff === 0n ? 0 : diff > 0n ? 1 : -1
}

/** Competition ranking. Equal results have equal rank and never hide a strictly higher rival. */
export function rankEntries(entries: BoardEntry[], order: LeagueMetric = 'net') {
  const byPlayer = new Map<string, BoardEntry[]>()
  for (const row of entries) {
    if (row.data.unranked) continue
    const group = byPlayer.get(row.userId)
    if (group) group.push(row)
    else byPlayer.set(row.userId, [row])
  }
  const scores = Array.from(byPlayer, ([userId, reports]): Score => {
    reports.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
    const latest = reports[0]
    const stats = summarize(reports.map((e) => ({ ...e.data, at: e.createdAt })))
    const exactNet = reports.reduce((sum, r) => sum + BigInt(r.data.net), 0n)
    return {
      userId,
      reports,
      author: latest.author,
      mine: latest.mine,
      creator: latest.data.creator,
      rank: 0,
      ...stats,
      exactNet,
      net: Number(exactNet),
      hourly: (Number(exactNet) * 3600) / stats.seconds,
    }
  })
  scores.sort((a, b) => compare(a, b, order) || a.userId.localeCompare(b.userId))
  scores.forEach((s, i) => {
    s.rank = i && !compare(s, scores[i - 1], order) ? scores[i - 1].rank : i + 1
  })
  return scores
}

export function standingFor(scores: Score[], userId: string) {
  const player = scores.find((s) => s.userId === userId)
  if (!player) return null
  // On a tied rank, pick a stable representative of the group just above the player.
  const higher = scores.findLast((s) => s.rank < player.rank)
  const target = higher && scores.find((s) => s.rank === higher.rank)
  return {
    rank: player.rank,
    division: divisionAt(player.net).name,
    net: player.net,
    players: scores.length,
    rival: target
      ? {
          rank: target.rank,
          userId: target.userId,
          author: target.author,
          net: target.net,
          gap: Number(target.exactNet - player.exactNet),
        }
      : null,
  }
}
export function seasonStanding(entries: BoardEntry[], userId: string, now = Date.now()) {
  return standingFor(rankEntries(inPeriod(entries, leagueRange('season', now))), userId)
}

export function weeklyBreakdown(entries: BoardEntry[], endWeek: number, userId?: string, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    const range = leagueRange('weekly', endWeek, -i)
    const reports = inPeriod(entries, range)
    const scores = rankEntries(reports)
    const stats = summarize(reports.map((e) => ({ ...e.data, at: e.createdAt })))
    return {
      range,
      players: scores.length,
      top: scores[0],
      tied: scores[1]?.rank === 1,
      me: scores.find((s) => s.userId === userId),
      ...stats,
    }
  })
}
