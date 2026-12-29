import { summarize, type Sample } from './insights'
import { perHour } from './session'

export type InsightView = 'spots' | 'classes' | 'sessions'
export type InsightOrder = 'hourly' | 'median' | 'seconds' | 'trashHourly' | 'delta' | 'latest' | 'net'

type Pool = { net: bigint; seconds: number; count: number }
function add(pool: Pool | undefined, sample: Sample) {
  return {
    net: (pool?.net ?? 0n) + BigInt(sample.net),
    seconds: (pool?.seconds ?? 0) + sample.seconds,
    count: (pool?.count ?? 0) + 1,
  }
}
const unknown = 'Unspecified'
function describe(row: Sample, view: InsightView, split: boolean) {
  if (view === 'classes')
    return {
      label: row.className || unknown,
      detail: split ? row.spec : '',
      spot: '',
      mode: '',
      className: row.className || '_',
      spec: split ? row.spec || '_' : '',
    }
  return { label: row.spot, detail: '', spot: row.spot, mode: row.mode, className: '', spec: '' }
}
function stratum(row: Sample, view: InsightView) {
  if (view === 'classes') return JSON.stringify([row.mode, row.spot])
  if (view === 'spots') return JSON.stringify([row.mode, row.className, row.spec])
  return JSON.stringify([row.mode, row.spot, row.className, row.spec])
}

/** A comparison uses only other groups in the same stratum, never the selected
 * group itself. Weight peer rates by time actually spent in each matched stratum.
 * Unnamed classes are retained in totals but never used as matched evidence. */
export function compareGroups(samples: Sample[], view: InsightView, split: boolean) {
  const pool = new Map<string, Pool>()
  const groups = new Map<string, { rows: Sample[]; parts: Map<string, Pool> }>()
  samples.forEach((row, i) => {
    const key =
      view === 'sessions'
        ? String(i)
        : view === 'spots'
          ? JSON.stringify([row.mode, row.spot])
          : JSON.stringify([row.className, split ? row.spec : ''])
    const group = groups.get(key) ?? { rows: [], parts: new Map<string, Pool>() }
    group.rows.push(row)
    if (row.className) {
      const stratumKey = stratum(row, view)
      pool.set(stratumKey, add(pool.get(stratumKey), row))
      group.parts.set(stratumKey, add(group.parts.get(stratumKey), row))
    }
    groups.set(key, group)
  })
  return Array.from(groups, ([key, { rows, parts }]) => {
    let matchedSeconds = 0,
      matchedCount = 0,
      peerCount = 0,
      peerTime = 0,
      expected = 0
    let matchedNet = 0n
    for (const [id, part] of parts) {
      const total = pool.get(id)!
      const seconds = total.seconds - part.seconds
      if (!seconds) continue
      peerCount += total.count - part.count
      peerTime += seconds
      matchedSeconds += part.seconds
      matchedCount += part.count
      matchedNet += part.net
      expected += Number(total.net - part.net) * (part.seconds / seconds)
    }
    const matched = matchedSeconds ? perHour(Number(matchedNet), matchedSeconds) : null
    const baseline = matchedSeconds ? perHour(expected, matchedSeconds) : null
    const delta = matched !== null && baseline !== null ? matched - baseline : null
    return {
      key,
      ...describe(rows[0], view, split),
      sample: rows[0],
      samples: rows,
      ...summarize(rows),
      matchedCount,
      matchedSeconds,
      peerCount,
      peerTime,
      matched,
      baseline,
      delta,
    }
  })
}
export type InsightRow = ReturnType<typeof compareGroups>[number]

export function orderGroups(groups: InsightRow[], order: InsightOrder, minHours = 0) {
  return groups
    .filter((g) => g.seconds >= minHours * 3600)
    .sort((a, b) => {
      const left = a[order] ?? -Infinity,
        right = b[order] ?? -Infinity
      return (
        (left === right ? 0 : right - left) ||
        b.seconds - a.seconds ||
        b.latest - a.latest ||
        a.label.localeCompare(b.label)
      )
    })
}

export function distribution(samples: Sample[]) {
  const rates = samples.map((s) => perHour(s.net, s.seconds)).sort((a, b) => a - b)
  function quantile(p: number) {
    if (!rates.length) return null
    const pos = (rates.length - 1) * p,
      lower = Math.floor(pos)
    return rates[lower] + ((rates[lower + 1] ?? rates[lower]) - rates[lower]) * (pos - lower)
  }
  return {
    low: quantile(0.25),
    high: quantile(0.75),
    median: quantile(0.5),
    profitable: samples.filter((s) => s.net > 0).length,
    loss: samples.filter((s) => s.net < 0).length,
    short: samples.filter((s) => s.seconds < 900).length,
  }
}
