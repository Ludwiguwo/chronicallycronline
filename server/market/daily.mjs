// UTC dates are shared across regions. Keep the actual reading times for
// sales comparisons and the separate retrieval times for Arsha's prices.
const day = 86_400_000
export const historyDays = 180
export const hourlyLimit = 360
export const seriesLimit = 500
const utcDay = (at) => Math.floor(at / day)
const validTime = (n) => Number.isSafeInteger(n) && n > 0 && n <= 8_640_000_000_000_000
const validCount = (n) => Number.isSafeInteger(n) && n >= 0
export const validReading = (row) => validTime(row?.at) && validCount(row.stock) && validCount(row.trades)

/** Skip unusable SQLite entries as a unit. Dropping only the damaged record
 * could hide a reset and make the surrounding readings look comparable. */
export function validSeries(kind, asOf, data) {
  const prices = kind === 'prices'
  if (!validTime(asOf) || !Array.isArray(data) || !data.length) return false
  if (!prices && data.at(-1)?.at !== asOf) return false
  const earliest = utcDay(data.at(-1)?.at) - historyDays + (prices ? 1 : 0)
  return data.every((row, i) => {
    if (!validTime(row?.at) || row.at > asOf || utcDay(row.at) < earliest) return false
    if (i && utcDay(data[i - 1].at) >= utcDay(row.at)) return false
    if (!prices) return validReading(row) && typeof row.reset === 'boolean'
    return (
      validCount(row.price) &&
      row.price > 0 &&
      validTime(row.observedAt) &&
      row.at <= row.observedAt &&
      row.observedAt <= asOf
    )
  })
}

/** Each history window is a set of dated prices, independent of the current
 * sublist quote. Newer observations can correct an earlier report for a day. */
export function mergePrices(previous, window) {
  if (!window || window.stale || !validTime(window.asOf) || previous?.asOf >= window.asOf) return previous
  const days = new Map((previous?.data ?? []).map((row) => [utcDay(row.at), row]))
  let received = false
  for (const { at, price } of window.data) {
    if (!validTime(at) || at > window.asOf || !validCount(price) || !price) continue
    const date = utcDay(at)
    const prior = days.get(date)
    if (prior?.observedAt === window.asOf && prior.at > at) continue
    days.set(date, { at, price, observedAt: window.asOf })
    received = true
  }
  if (!received) return previous
  const rows = [...days.values()].sort((a, b) => a.at - b.at)
  const cutoff = utcDay(rows.at(-1).at) - historyDays
  const data = rows.filter((row) => utcDay(row.at) > cutoff)
  // An old, non-overlapping upstream window does not refresh the archive.
  if (!data.some((row) => row.observedAt === window.asOf)) return previous
  return { asOf: window.asOf, data }
}

/** Save a single closing observation per observed date plus one extra date
 * for the oldest visible delta. A reset is sticky for the entire UTC day,
 * even when a later reading in the same hour recovers above yesterday. */
export function recordDaily(rows, reading) {
  const prior = rows.at(-1)
  const { at, stock, trades } = reading
  if (!validReading(reading) || prior?.at >= at) return false
  const date = utcDay(at)
  const sameDay = prior && date === utcDay(prior.at)
  const reset = !!(prior && (trades < prior.trades || (sameDay && prior.reset)))
  if (sameDay) rows.pop()
  rows.push({ at, stock, trades, reset })
  while (utcDay(rows[0].at) < date - historyDays) rows.shift()
  return true
}

export function dailyComparisons(rows) {
  if (!rows.length) return []
  const cutoff = utcDay(rows.at(-1).at) - historyDays
  return rows.flatMap((row, i) => {
    const date = utcDay(row.at)
    if (date <= cutoff) return []
    const prior = rows[i - 1]
    // Stock is an absolute reading and can still be compared after a trade reset.
    const adjacent = prior && date === utcDay(prior.at) + 1
    const comparable = adjacent && !row.reset && row.trades >= prior.trades
    return [
      {
        ...row,
        stockDelta: adjacent ? row.stock - prior.stock : null,
        stockSince: adjacent ? prior.at : null,
        sold: comparable ? row.trades - prior.trades : null,
        since: comparable ? prior.at : null,
      },
    ]
  })
}
