import { newSession, totals, type Session, type BoardEntry, type Region } from '../session'
import { buffMap, selectedScroll } from './rate'
import { activeBuffs, type TrackerFilters } from './stats'
import { knownSpot, type TrackerSpot } from './locations'
import type { LeagueDrop } from './competition'

/** Used only when the owner checks the separate sharing option. No custom
 * names, private effect IDs, character data, or formulas enter the payload. */
export function sharedBonuses(run: Session) {
  const { agris, dropRate: rate } = run
  return {
    rate,
    ...(run.tracker?.amount !== undefined ? { amount: run.tracker.amount } : {}),
    agris,
    agrisOn: run.tracker?.agrisOn ?? agris > 0,
    buffs: [...activeBuffs(run)].filter((id) => buffMap.has(id)),
  }
}

// A missing disclosure is unknown. Don't match it to 'without Agris' or
// 'exclude buff' as if the owner had selected neither.
export function bonusSamples(rows: Session[], filter: TrackerFilters) {
  return filter.on && (filter.agris !== 'all' || filter.include.length || filter.exclude.length)
    ? rows.filter((row) => row.tracker?.buffs !== undefined)
    : rows
}

// A report is an independent public projection. Never look up a private save
// for a matching key or populate missing prices from the visitor's account.
export function sharedRow(entry: BoardEntry): Session {
  const { mode, spot, className, spec, seconds, level, exp, expBonus, kills, trash, net } = entry.data
  const bonus = entry.data.league?.bonuses
  const buffs = bonus?.buffs.filter((k) => buffMap.has(k))
  return {
    ...newSession(entry.region, mode, entry.createdAt),
    ...(bonus && {
      agris: bonus.agris,
      dropRate: bonus.rate,
      scroll: selectedScroll(buffs),
      tracker: { buffs, amount: bonus.amount, agrisOn: bonus.agrisOn },
    }),
    id: entry.id,
    spot,
    className,
    spec,
    seconds,
    level,
    exp,
    expBonus,
    kills,
    trash,
    silver: Math.max(0, net),
    costs: Math.max(0, -net),
  }
}

export function sharedLocation(row: Pick<Session, 'spot' | 'mode'>) {
  const found = knownSpot(row.mode, row.spot)
  return found?.name === row.spot ? found : undefined
}

export type SharedBreakdowns = ReadonlyMap<string, readonly LeagueDrop[]>
export function sharedHistory(posts: BoardEntry[], user: string, region: Region, spot: TrackerSpot) {
  const history: Session[] = []
  const breakdowns = new Map<string, LeagueDrop[]>()
  const keys = new Set(spot.expanded.map((d) => d.key))
  const seen = new Set<string>()
  for (const post of posts) {
    if (
      post.userId !== user ||
      post.region !== region ||
      post.data.unranked ||
      sharedLocation(post.data)?.id !== spot.id ||
      seen.has(post.id)
    )
      continue
    seen.add(post.id)
    history.push(sharedRow(post))
    const drops = post.data.league?.drops?.filter((d) => keys.has(d.key))
    if (drops?.length) breakdowns.set(post.id, drops)
  }
  history.sort((a, b) => b.date - a.date)
  return { history, breakdowns }
}

// Public trash counts were always part of the report. An optional item
// breakdown may repeat the trash line. Count it once and sum split stacks.
export function sharedTable(spot: TrackerSpot, rows: Session[], breakdowns: SharedBreakdowns) {
  const shown = new Set<string>()
  const entries = rows.map((run) => {
    const quantities = new Map<string, number>()
    for (const d of breakdowns.get(run.id) ?? []) {
      quantities.set(d.key, (quantities.get(d.key) ?? 0) + d.quantity)
      shown.add(d.key)
    }
    if (spot.trash && run.trash) {
      quantities.set(spot.trash.key, run.trash)
      shown.add(spot.trash.key)
    }
    return { run, summary: totals(run), quantities }
  })
  return { columns: spot.expanded.filter((d) => shown.has(d.key)), entries }
}
