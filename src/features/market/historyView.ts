import type { ItemResult } from './model'

const hour = 3_600_000,
  day = 24 * hour
const bucket = (at: number, unit = day) => Math.floor(at / unit) * unit
export const ranges = [7, 30, 90, 180] as const
export const metrics = [
  { value: 'price', label: 'Price' },
  { value: 'stock', label: 'Stock' },
  { value: 'sales', label: 'Units sold' },
] as const
export type Metric = (typeof metrics)[number]['value']
export type HistoryRow = {
  at: number
  price: number | null
  priceObservedAt: number | null
  stock: number | null
  stockAt: number | null
  stockDelta: number | null
  stockSince: number | null
  sales: number | null
  since: number | null
  reset: boolean
}
const emptyRow = (at: number): HistoryRow => ({
  at,
  price: null,
  priceObservedAt: null,
  stock: null,
  stockAt: null,
  stockDelta: null,
  stockSince: null,
  sales: null,
  since: null,
  reset: false,
})

/** Join the two sources only on an actual UTC date. Missing rows and zeroes
 * are distinct. Do not copy yesterday's price onto a new stock observation. */
export function dailyRows(result: ItemResult) {
  const values = new Map<number, HistoryRow>()
  for (const sample of result.history?.data ?? []) {
    const at = bucket(sample.at)
    values.set(at, {
      ...emptyRow(at),
      price: sample.price,
      priceObservedAt: sample.observedAt ?? result.history?.asOf ?? null,
    })
  }
  for (const sample of result.daily ?? []) {
    const at = bucket(sample.at)
    values.set(at, {
      ...(values.get(at) ?? emptyRow(at)),
      stock: sample.stock,
      stockAt: sample.at,
      stockDelta: sample.stockDelta ?? null,
      stockSince: sample.stockSince ?? null,
      sales: sample.sold,
      since: sample.since,
      reset: sample.reset,
    })
  }
  return [...values.values()].sort((a, b) => a.at - b.at)
}

function hourlyRows(result: ItemResult, days: HistoryRow[]) {
  const byDate = new Map(days.map((row) => [row.at, row]))
  return result.samples.map((sample, i, rows) => {
    const date = byDate.get(bucket(sample.at))
    const previous = rows[i - 1]
    const consecutive = previous && bucket(sample.at, hour) === bucket(previous.at, hour) + hour
    // Daily reset flags capture drops hidden by a replacement in the same hour.
    const reset = !!(date?.reset || (previous && sample.trades < previous.trades))
    return {
      ...emptyRow(sample.at),
      price: date?.price ?? null,
      priceObservedAt: date?.priceObservedAt ?? null,
      stockAt: sample.at,
      stock: sample.stock,
      stockDelta: consecutive ? sample.stock - previous.stock : null,
      stockSince: consecutive ? previous.at : null,
      reset,
      sales: consecutive && !reset ? sample.trades - previous.trades : null,
      since: consecutive && !reset ? previous.at : null,
    }
  })
}

/** Only actual records become chart points. Two alternating area series break
 * the price line at calendar gaps without inserting synthetic data points. */
function plot(rows: HistoryRow[], metric: Metric, step: number) {
  let alternate = false
  const observed = rows.filter((row) => row[metric] !== null)
  return observed.map((row, i) => {
    const previous = observed[i - 1]
    const gap = previous && bucket(row.at, step) !== bucket(previous.at, step) + step
    if (gap) alternate = !alternate
    const next = observed[i + 1]
    const isolated = (!previous || gap) && (!next || bucket(next.at, step) !== bucket(row.at, step) + step)
    const value = row[metric]!
    return { ...row, value, primary: alternate ? null : value, secondary: alternate ? value : null, isolated }
  })
}
function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export const averageLabel = (value: number | null) => (value === null ? '—' : decimal.format(value))

export function historyView(result: ItemResult, params: URLSearchParams) {
  const range = ranges.find((value) => String(value) === params.get('range')) ?? 180
  const metric =
    metrics.find((option) => option.value === params.get('metric'))?.value ??
    (result.history?.data.length || (!result.samples.length && !result.daily?.length) ? 'price' : 'stock')
  const hourly = metric !== 'price' && (params.get('series') === 'hourly' || (!result.daily && !!result.samples.length))
  const days = dailyRows(result)
  const counters = days.filter((row) => row.stock !== null)
  const lastStock = counters.at(-1)?.at
  const lastPrice = result.history?.data.at(-1)?.at
  // Arsha commonly ends one date before the latest stock reading. Each
  // source gets its full requested range, ending on its own latest date.
  const sourceRows = hourly ? hourlyRows(result, days) : days
  const last =
    (hourly ? result.samples.at(-1)?.at : metric === 'price' ? lastPrice : lastStock) ?? sourceRows.at(-1)?.at
  const end = last === undefined ? null : bucket(last)
  const rows = sourceRows.filter((row) => end !== null && row.at >= end - (range - 1) * day && row.at < end + day)
  const points = plot(rows, metric, hourly ? hour : day)
  const observedDays = new Set(points.map((point) => bucket(point.at))).size
  const prices = new Map((result.history?.data ?? []).map((row) => [row.at, row.price]))
  const previousWeek = lastPrice === undefined ? undefined : prices.get(lastPrice - 7 * day)
  const sales = counters.flatMap((row) =>
    lastStock !== undefined && row.at > lastStock - range * day && row.sales !== null ? [row.sales] : [],
  )
  const values = points.map((point) => point.value)
  return {
    metric,
    range,
    hourly,
    points,
    rows,
    observedDays,
    previousWeek,
    min: values.length ? Math.min(...values) : null,
    max: values.length ? Math.max(...values) : null,
    average: average(values),
    averageSold: average(sales),
    saleCount: sales.length,
  }
}
export type HistoryView = ReturnType<typeof historyView>
