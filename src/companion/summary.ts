import type { Session } from '../features/grind/session'
import { itemProceeds, totals } from '../features/grind/session'
import type { Spot } from '../features/grind/catalog'
import type { Draft } from './loot'
import type { OverlaySettings } from './overlay'
import { itemKey, readObjectives } from './goals'

export function localDay(now: number) {
  const date = new Date(now)
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function summaryWindow(now: number, settings: Pick<OverlaySettings, 'period' | 'since'>) {
  const { period, since } = settings
  if (period === 'since' && since && since <= localDay(now))
    return { from: new Date(since + 'T00:00:00').getTime(), period: 'Since ' + since }
  const days = period === 'since' ? 1 : Number(period)
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - days + 1)
  return { from: start.getTime(), period: days === 1 ? 'Today' : 'Last ' + days + ' days' }
}
export type SummaryRow = { name: string; value: number }
export type Rollup = {
  period: string
  runs: number
  net: number
  seconds: number
  top: SummaryRow[]
  tracked: SummaryRow[]
}
export type JournalView = { now: number; history: Session[]; current: Session; draft: Draft; spots: Map<string, Spot> }
export function summarize({
  now,
  period,
  since,
  history,
  current,
  draft,
  spots,
}: JournalView & Pick<OverlaySettings, 'period' | 'since'>): Rollup {
  const window = summaryWindow(now, { period, since })
  const tracked = new Map<string, SummaryRow>()
  for (const target of readObjectives(draft)) {
    if (target.kind === 'item') tracked.set(itemKey(target.name), { name: target.name, value: 0 })
    if (tracked.size >= 3) break
  }
  const receipts = new Map<string, SummaryRow>()
  function add(name: string, quantity: number, earnings: number) {
    const key = itemKey(name)
    const target = tracked.get(key)
    if (target) target.value += quantity
    if (earnings <= 0 || !key) return
    const entry = receipts.get(key)
    if (entry) entry.value += earnings
    else receipts.set(key, { name, value: earnings })
  }
  let runs = 0,
    net = 0,
    seconds = 0
  function count(s: Session) {
    runs++
    net += totals(s).net
    seconds += s.seconds
    const junk = spots.get(s.spot)?.trash?.name || 'Junk loot'
    add(junk, s.trash, s.trash * s.price)
    for (const l of s.loot) if (l.channel !== 'cost') add(l.item, l.quantity, itemProceeds(l, s.tax))
  }
  for (const s of history) {
    if (
      s.region === current.region &&
      s.mode === current.mode &&
      s.date >= window.from &&
      s.date <= now &&
      s.id !== current.id
    )
      count(s)
  }
  if (current.seconds || current.trash || current.loot.length || current.silver || current.costs) count(current)
  const top = Array.from(receipts.values())
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, 3)
  return { period: window.period, net, runs, seconds, top, tracked: Array.from(tracked.values()) }
}
