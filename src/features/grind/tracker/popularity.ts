import snapshot from './data/popularity.json'

export type WindowSize = 'week' | 'month'
type RecordRow = [number, number, number | null, number]
type Week = [string, ...(number | null)[]]
export const popularityAsOf = snapshot.asOf
export const series = snapshot.names.map((label, index) => ({
  label,
  index,
  key: 'v' + index,
  name: label.split(' (')[0],
  awak: label.endsWith('(Awak)'),
  color: snapshot.palette[index],
}))
export const trendWeeks = (snapshot.weeks as Week[]).map(([week, ...points]) => ({
  week,
  ...Object.fromEntries(points.map((point, i) => [series[i].key, point])),
}))
export function popularityRate(value: number) {
  return value.toFixed(value >= 10 ? 1 : 2) + '%'
}

function aggregate(period: WindowSize) {
  const rows = snapshot[period].rows as RecordRow[]
  const [samples, weeks, medianAP, meanAP, medianDP, meanDP] = snapshot[period].gear
  const total = rows.reduce((n, r) => n + r[1], 0)
  const ranked = rows.map(([index, count, delta, move], i) => {
    const fraction = (count * 100) / total
    const cls = series[index]
    return {
      ...cls,
      rank: i + 1,
      count,
      fraction,
      rate: popularityRate(fraction),
      delta,
      move,
      fill: cls.awak ? '#f56565' : '#4299e1',
    }
  })
  const awakening = ranked.reduce((n, r) => (r.awak ? n + r.count : n), 0)
  const splits = Array.from(new Set(ranked.map((r) => r.name)), (name) => {
    const succ = ranked.find((r) => r.name === name && !r.awak)?.count ?? 0
    const awak = ranked.find((r) => r.name === name && r.awak)?.count ?? 0
    return { name, succ, awak, total: succ + awak }
  })
    .filter((r) => r.succ && r.awak)
    .sort((a, b) => b.total - a.total)
  return {
    ranked,
    splits,
    weeks,
    samples,
    total,
    succ: total - awakening,
    awak: awakening,
    medianAP,
    meanAP,
    medianDP,
    meanDP,
  }
}
export const popularity = { week: aggregate('week'), month: aggregate('month') }
export type Popularity = typeof popularity.week
export type PopularityRow = Popularity['ranked'][number]
