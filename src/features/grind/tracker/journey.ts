import type { Session } from '../session'
import { totals } from '../session'
import { type SummaryStats, paceSeconds, quantile } from './stats'
import { bindLines, dropFromLine } from './entry'
import { routeFor, type TrackerSpot, type TrackerDrop } from './locations'
import type { PriceBook } from './economy'
import exp from './data/experience.json'

export const levelFigures = new Map(
  Object.entries(exp.levels).map(([level, values]) => [
    Number(level),
    { required: values[0], cap: values[1], maximum: values[2] },
  ]),
)
function median(values: number[]) {
  return quantile(
    [...values].sort((a, b) => a - b),
    0.5,
  )
}
export function trends(data: SummaryStats) {
  const groups = data.spots.map((s) => {
    const sessions = data.rows
      .filter((row) => row.seconds >= paceSeconds && (row.tracker?.spotId ?? routeFor(row)?.id ?? row.spot) === s.key)
      .sort((a, b) => a.date - b.date)
    const series: { at: number; silver: number }[] = [],
      window: number[] = []
    for (const run of sessions) {
      window.push(totals(run).hourly)
      if (window.length > 5) window.shift()
      series.push({ at: run.date, silver: median(window) })
    }
    const first = series[0]?.silver
    return {
      id: s.key,
      title: s.label,
      series,
      change: first ? ((series.at(-1)!.silver - first) * 100) / Math.abs(first) : null,
    }
  })
  return groups.filter((group) => group.series.length >= 5).slice(0, 5)
}
export function expJourney(rows: Session[], percent = false) {
  const window: number[] = []
  return [...rows]
    .filter((row) => row.exp > 0 && (percent || levelFigures.has(row.level)))
    .sort((a, b) => a.date - b.date)
    .map((row) => {
      const pct = (row.exp * 3600) / row.seconds
      const value = percent ? pct : (pct * (levelFigures.get(row.level)?.required ?? 0)) / 100
      window.push(value)
      if (window.length > 5) window.shift()
      return { at: row.date, level: row.level, title: row.spot, value, median: median(window) }
    })
}
export function topDrops(rows: Session[], custom: TrackerSpot[], book: PriceBook) {
  const drops = new Map<
    string,
    { drop: TrackerDrop; quantity: number; price: number; total: number; fallback: boolean }
  >()
  function add(drop: TrackerDrop, quantity: number, historical: number) {
    const q = book.priceFor(drop)
    const price = q.source === 'Unpriced' ? historical : q.price
    if (price <= 0 || !quantity) return
    const key = drop.base + '|' + drop.level
    const previous = drops.get(key)
    drops.set(key, {
      drop,
      price,
      total: (previous?.total ?? 0) + price * quantity,
      quantity: quantity + (previous?.quantity ?? 0),
      fallback: !!previous?.fallback || q.source === 'Unpriced',
    })
  }
  for (const row of rows) {
    const spot = routeFor(row, custom)
    if (spot?.trash && row.trash) add(spot.trash, row.trash, row.price)
    for (const line of row.loot) if (line.channel !== 'cost') add(dropFromLine(line), line.quantity, line.price)
  }
  return [...drops.values()].sort((a, b) => b.total - a.total).slice(0, 24)
}
