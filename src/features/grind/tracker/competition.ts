import { collect, perHour, type BoardEntry, type Session, type Report } from '../session'
import { dayMs, round, placementTime, seasonEpoch, weekMs, type Round, type Cycle } from '../rounds'
import { knownSpot, routeFor, dropForKey, lookupItem, type TrackerDrop } from './locations'
import { quoteBook, type PriceBook } from './economy'
import anonymous from './data/leaderboard.json'

export const tierNames = ['Beginner', 'Apprentice', 'Skilled', 'Dawn', 'Shining', 'Twilight', 'Radiant'] as const
export const tierColors = ['#9aa0a7', '#6fbf4a', '#2b93dd', '#d9b25a', '#e5533d', '#b452d8', '#86b6e8']
export const maxUnit = 200_000_000
const maxTotal = 100_000_000_000_000
const original = quoteBook('EU', [])
const tax = { valuePack: true, tradeBonus: false, fame: 0 }
type Snapshot = NonNullable<Report['league']>
export type LeagueDrop = NonNullable<Snapshot['drops']>[number]
export function creditedValue(price: number, quantity: number, taxable: boolean) {
  if (!Number.isSafeInteger(price) || price <= 0 || price > maxUnit || !Number.isSafeInteger(quantity) || quantity <= 0)
    return 0
  const value = price * quantity
  if (!Number.isSafeInteger(value) || value > maxTotal) return 0
  return taxable ? collect(value, tax) : value
}
/** Own price overrides, extra silver and expenses are private journal data.
 * Revalue the exact listed items with EU quotes even when the journal is in another region. */
export function competitionValue(row: Session, book = original) {
  if (row.mode !== 'pve' && row.mode !== 'life') return
  const spot = routeFor(row)
  if (!spot || spot.custom || spot.name !== row.spot || book.region !== 'EU') return
  if (row.tracker?.spotId && row.tracker.spotId !== spot.id) return
  const drops: LeagueDrop[] = []
  let silver = 0
  function credit(drop: TrackerDrop, quantity: number) {
    const q = book.priceFor(drop, true)
    const value = creditedValue(q.price, quantity, q.tax)
    if (!value) return
    drops.push({ key: drop.key, quantity, value })
    silver += value
  }
  if (spot.trash && row.trash) credit(spot.trash, row.trash)
  for (const line of row.loot) {
    if (line.channel === 'cost') continue
    const exact = line.dropKey ? dropForKey(line.dropKey) : lookupItem(line.item)
    if (!exact) continue
    const drop = spot.expanded.find(
      (d) =>
        (line.dropKey ? d.key === line.dropKey : d.name === exact.name) &&
        (!line.id || !d.marketId || d.marketId === line.id),
    )
    if (drop) credit(drop, line.quantity)
  }
  if (!drops.length || silver > maxTotal) return
  return { silver, drops }
}
export function legacySilver(report: Report, book: PriceBook = original) {
  if (report.league) return report.league.silver
  const zone = knownSpot(report.mode, report.spot)
  const trash = zone?.name === report.spot ? zone.trash : undefined
  if (!trash || !report.trash) return 0
  const { price, tax } = book.priceFor(trash, true)
  return creditedValue(price, report.trash, tax)
}
export type Result = {
  id: string
  name: string
  className: string
  scores: BoardEntry[]
  total: number
  hourly: number
  seconds: number
  rank: number
  tier: number
  delta: number
  running: boolean
  archive?: boolean
  shield?: boolean
  cup?: boolean
  group?: number
  change?: number
  inactive?: boolean
}
export function datedRows(cycle: Cycle): Result[] {
  return anonymous[cycle].map((tuple, i) => {
    const [className, tier, total, hourly, delta, active] = tuple as [string, number, number, number, number, number]
    return {
      id: 'sample-' + cycle + '-' + (i + 1),
      name: className,
      className,
      tier,
      total,
      hourly,
      delta,
      rank: i + 1,
      scores: [],
      seconds: 0,
      archive: true,
      running: !!active,
    }
  })
}
type Totals = { rows: BoardEntry[]; total: bigint; seconds: number; byClass: Map<string, number> }
export function standings(
  records: BoardEntry[],
  period: Round,
  now = Date.now(),
  ranks?: Map<string, number>,
): Result[] {
  const people = new Map<string, Totals>()
  for (const e of records) {
    if (e.data.unranked || e.createdAt > now || (e.data.mode !== 'pve' && e.data.mode !== 'life')) continue
    const t = period.cycle === 'month' ? e.createdAt : placementTime(e.createdAt, e.data.league?.priorWeek)
    if (t < period.start || t >= period.end) continue
    const score = legacySilver(e.data)
    if (!score) continue
    const p = people.get(e.userId) ?? {
      rows: [] as BoardEntry[],
      total: 0n,
      seconds: 0,
      byClass: new Map<string, number>(),
    }
    p.rows.push(e)
    p.total += BigInt(score)
    p.seconds += e.data.seconds
    p.byClass.set(e.data.className, (p.byClass.get(e.data.className) ?? 0) + e.data.seconds)
    people.set(e.userId, p)
  }
  let rank = 0
  const sorted = [...people].sort(([ia, a], [ib, b]) =>
    a.total === b.total ? ia.localeCompare(ib) : a.total > b.total ? -1 : 1,
  )
  return sorted.map(([id, p], i) => {
    if (i === 0 || p.total !== sorted[i - 1][1].total) rank = i + 1
    p.rows.sort((a, b) => b.createdAt - a.createdAt)
    const className = [...p.byClass].sort((a, b) => b[1] - a[1])[0][0]
    return {
      id,
      rank,
      name: p.rows[0].author,
      className,
      scores: p.rows,
      total: Number(p.total),
      hourly: perHour(Number(p.total), p.seconds),
      seconds: p.seconds,
      tier: ranks?.get(id) ?? 0,
      delta: 0,
      running: false,
    }
  })
}

type Member = { tier: number; shield: boolean; last: number; name: string; className: string }
type Members = Map<string, Member>
/** Weekly group size and direction of changes are public. The exact cutoffs
 * aren't. These local thresholds are shown in the rules and on the rows. */
export const movesPer50 = [
  [20, 0],
  [15, 5],
  [12, 8],
  [10, 10],
  [7, 12],
  [5, 15],
  [0, 20],
]
export function zone(rank: number, total: number, tier: number, shield = false) {
  const [promote, demote] = movesPer50[tier]
  if (rank <= Math.ceil((promote * total) / 50)) return 1
  if (!shield && rank > total - Math.floor((demote * total) / 50)) return -1
  return 0
}
function groupOrder(id: string, week: number) {
  let value = Math.floor(week / weekMs)
  for (let i = 0; i < id.length; i++) value = (Math.imul(value, 31) + id.charCodeAt(i)) | 0
  return Math.sin(value * 12.9898)
}
export function groupsForWeek(week: number, players: Result[], members: Members) {
  const byTier = tierNames.map(() => [] as Result[])
  const seen = new Set<string>()
  const seasonStart = round('season', week).start === week
  const tier = (m?: Member) => Math.max(0, (m?.tier ?? 0) - (seasonStart ? 2 : 0))
  for (const player of players) {
    const m = members.get(player.id),
      t = tier(m)
    byTier[t].push({ ...player, tier: t, shield: m?.shield ?? false })
    seen.add(player.id)
  }
  const next: Members = new Map()
  for (const [id, m] of members) {
    if (seen.has(id)) continue
    const t = tier(m)
    if (week - m.last >= weekMs * 2) {
      if (t > 0) next.set(id, { ...m, tier: t - 1, shield: false })
      continue
    }
    byTier[t].push({
      id,
      name: m.name,
      className: m.className,
      scores: [],
      total: 0,
      seconds: 0,
      hourly: 0,
      rank: 0,
      tier: t,
      delta: 0,
      running: false,
      inactive: true,
      shield: m.shield,
    })
  }
  const groups: Result[][] = []
  for (const [level, entries] of byTier.entries()) {
    entries.sort((a, b) => groupOrder(a.id, week) - groupOrder(b.id, week) || a.id.localeCompare(b.id))
    const count = Math.ceil(entries.length / 50)
    for (let i = 0; i < count; i++) {
      const group = entries
        .filter((_, k) => k % count === i)
        .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id))
      for (const [k, p] of group.entries()) {
        p.group = i + 1
        p.rank = k && group[k - 1].total === p.total ? group[k - 1].rank : k + 1
        p.change = zone(p.rank, group.length, level, p.shield)
        if (!p.scores.length && p.change > 0) p.change = 0
        p.cup = level === 6 && p.rank <= 3 && p.total > 0
        next.set(p.id, {
          tier: level + p.change,
          shield: p.change > 0,
          last: p.inactive ? members.get(p.id)!.last : week,
          name: p.name,
          className: p.className,
        })
      }
      groups.push(group)
    }
  }
  return { groups, next }
}
export function seasonHistory(records: BoardEntry[], now: number) {
  const season = round('season', now),
    week = round('week', now)
  const byWeek = new Map<number, BoardEntry[]>()
  for (const r of records) {
    const start = round('week', placementTime(r.createdAt, r.data.league?.priorWeek)).start
    if (start > week.start || start < seasonEpoch) continue
    const rows = byWeek.get(start) ?? []
    rows.push(r)
    byWeek.set(start, rows)
  }
  let members: Members = new Map()
  const history: { start: number; groups: Result[][] }[] = []
  const first = Math.min(week.start, ...byWeek.keys())
  for (let start = Math.min(first, season.start); start <= week.start; start += weekMs) {
    const players = standings(byWeek.get(start) ?? [], round('week', start), now)
    const { groups, next } = groupsForWeek(start, players, members)
    if (start >= season.start - weekMs) history.push({ start, groups })
    members = next
  }
  const tiers = new Map(
    history
      .at(-1)
      ?.groups.flat()
      .map((p) => [p.id, p.tier] as const),
  )
  return { history, tiers }
}
export function classSplit(player: Result) {
  const totals = new Map<string, number>()
  for (const r of player.scores) totals.set(r.data.className, (totals.get(r.data.className) ?? 0) + r.data.seconds)
  return [...totals].sort((a, b) => b[1] - a[1])
}
export function splitProfile(player: Result, period: Round) {
  const days = Array.from({ length: Math.round((period.end - period.start) / dayMs) }, (_, i) => ({
    day: period.start + i * dayMs,
    seconds: 0,
    silver: 0,
  }))
  const spots = new Map<string, { name: string; seconds: number; silver: number; runs: number; icon?: string }>()
  const drops = new Map<string, LeagueDrop>()
  for (const r of player.scores) {
    const at = period.cycle === 'month' ? r.createdAt : placementTime(r.createdAt, r.data.league?.priorWeek)
    const day = days[Math.floor((at - period.start) / dayMs)]
    const amount = legacySilver(r.data)
    if (day) {
      day.seconds += r.data.seconds
      day.silver += amount
    }
    const name = r.data.spot,
      spot = spots.get(name) ?? { name, seconds: 0, silver: 0, runs: 0, icon: knownSpot(r.data.mode, name)?.image }
    spot.silver += amount
    spot.seconds += r.data.seconds
    spot.runs++
    spots.set(name, spot)
    for (const drop of r.data.league?.drops ?? []) {
      const current = drops.get(drop.key) ?? { key: drop.key, value: 0, quantity: 0 }
      current.value += drop.value
      current.quantity += drop.quantity
      drops.set(drop.key, current)
    }
  }
  return {
    days,
    classes: classSplit(player),
    spots: [...spots.values()].sort((a, b) => b.silver - a.silver),
    drops: [...drops.values()].sort((a, b) => b.value - a.value),
  }
}
