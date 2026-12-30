/** UTC boundary verified against the public week and 8-week season clocks.
 * The observed season ends on 4 February 2027 at 13:00 UTC. */
export const dayMs = 86_400_000
export const weekMs = 7 * dayMs
export const seasonEpoch = Date.UTC(2026, 11, 10, 13)
export const submitGrace = 2 * 3600_000
export type Cycle = 'week' | 'month' | 'season'
export type Round = { start: number; end: number; cycle: Cycle }
export function round(cycle: Cycle, now: number, offset = 0): Round {
  if (cycle === 'month') {
    const at = new Date(now)
    const year = at.getUTCFullYear(),
      month = at.getUTCMonth() + offset
    return { cycle, start: Date.UTC(year, month, 1), end: Date.UTC(year, month + 1, 1) }
  }
  const duration = weekMs * (cycle === 'season' ? 8 : 1)
  const start = seasonEpoch + duration * (Math.floor((now - seasonEpoch) / duration) + offset)
  return { cycle, start, end: start + duration }
}
export const duringGrace = (now: number) => now - round('week', now).start < submitGrace
export function placementTime(posted: number, priorWeek?: boolean) {
  return priorWeek && duringGrace(posted) ? round('week', posted).start - 1 : posted
}
