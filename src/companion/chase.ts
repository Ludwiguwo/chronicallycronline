import { inPeriod, leagueRange, rankEntries, standingFor, type Score } from '../features/grind/leagueModel'
import type { BoardEntry } from '../features/grind/session'
import type { OverlaySettings } from './overlay'

export type RankPeriod = OverlaySettings['rankPeriod']
export const rankPeriods = { season: 'Season', weekly: 'Week', monthly: 'Month' }
export function rankRange(period: RankPeriod, now: number) {
  if (period !== 'monthly') return leagueRange(period, now)
  const date = new Date(now)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  return { start: Date.UTC(year, month, 1), end: Date.UTC(year, month + 1, 1), label: 'Month' }
}
export function rankBoard(entries: BoardEntry[], period: RankPeriod, now: number) {
  const range = rankRange(period, now)
  return rankEntries(inPeriod(entries, range).filter((r) => r.createdAt <= now))
}

// Preserve exact comparisons until preparing the display. Adding one silver
// matters at ties. A draft can move the projection down as well as up.
export function chaseFor(scores: Score[], userId: string, net: number, rivals?: Set<string>) {
  const board = rivals ? scores.filter((s) => s.userId === userId || rivals.has(s.userId)) : scores
  const player = board.find((s) => s.userId === userId)
  if (!player || board.length < 2 || !Number.isFinite(net)) return null
  const credit = BigInt(Math.trunc(net))
  const live = player.exactNet + credit
  const others = board.filter((s) => s.userId !== userId)
  const rank = 1 + others.filter((s) => s.exactNet > player.exactNet).length
  const projected = 1 + others.filter((s) => s.exactNet > live).length
  const closest = others.findLast((s) => s.exactNet >= live)
  const target = closest && others.find((s) => s.exactNet === closest.exactNet)
  const goal = target ? Number(target.exactNet - player.exactNet + 1n) : null
  return {
    projected,
    rank,
    players: board.length,
    board: rivals ? ('rivals' as const) : ('region' as const),
    progress: goal === null ? 1 : goal <= 0 ? 0 : Math.min(1, Math.max(0, Number(credit) / goal)),
    target: target ? { author: target.author, gap: Number(target.exactNet - live + 1n) } : null,
  }
}
export type Chase = NonNullable<ReturnType<typeof chaseFor>>
export type Standing = NonNullable<ReturnType<typeof standingFor>>
// Leave the rival's identity, list of followed players, draft income and
// published report contents out of the public relay.
export function chaseFrame(value: Chase, period: RankPeriod) {
  const { projected, rank, players, board, target } = value
  return { projected, rank, players, board, period, ...(target ? { gap: target.gap } : {}) }
}
