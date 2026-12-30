import type { TrackerSpot, TrackerDrop } from './locations'
import type { Session } from '../session'
import { perHour } from '../session'
import { historyDrops } from './entry'
import { number } from './stats'
import type { SharedBreakdowns } from './sharedSpot'

export function spotAnalytics(spot: TrackerSpot, rows: Session[], columns: TrackerDrop[], shared?: SharedBreakdowns) {
  // Use only reports with an explicit breakdown in the drop-rate denominator.
  if (shared) rows = rows.filter((r) => shared.has(r.id))
  const seconds = rows.reduce((n, r) => n + r.seconds, 0)
  const trash = rows.reduce((n, r) => n + r.trash, 0)
  const items = new Map(
    columns.map((drop) => [
      drop.key,
      { drop, quantity: 0, value: 0, perHour: 0, hourly: 0, percent: 0, interval: 0, perTrash: 0 },
    ]),
  )
  for (const row of rows) {
    if (shared) {
      for (const line of shared.get(row.id) ?? []) {
        const result = items.get(line.key)
        if (!result) continue
        result.quantity += line.quantity
        result.value += line.value
      }
      continue
    }
    for (const [key, line] of historyDrops(spot, row)) {
      const result = items.get(key)
      if (!result) continue
      result.quantity += line.quantity
      result.value += line.value
    }
  }
  const list = [...items.values()]
  const positive = list.reduce((sum, t) => sum + Math.max(0, t.value), 0)
  for (const line of list) {
    line.perHour = perHour(line.quantity, seconds)
    line.hourly = perHour(line.value, seconds)
    line.percent = positive ? (line.value * 100) / positive : 0
    line.interval = line.quantity ? seconds / line.quantity : 0
    line.perTrash = line.quantity ? trash / line.quantity : 0
  }
  const disposition = list.filter((row) => row.quantity).sort((a, b) => b.value - a.value)
  const times = list.filter((row) => row.quantity).sort((a, b) => b.quantity - a.quantity)
  const rare = trash ? list.filter((row) => row.quantity && row.perTrash >= 1000) : []
  return { list, disposition, times, rare, seconds, trash, sampleSize: rows.length }
}
export function timeBetween(seconds: number) {
  const s = Math.floor(seconds)
  if (s < 60) return s + 's'
  if (s < 3600) return Math.floor(s / 60) + 'm & ' + (s % 60) + 's'
  return number(Math.floor(s / 3600)) + 'h & ' + Math.floor((s % 3600) / 60) + 'm'
}
export function averageDrop(value: number) {
  if (!value) return '—'
  if (value >= 10) return number(value)
  return value.toPrecision(2)
}
