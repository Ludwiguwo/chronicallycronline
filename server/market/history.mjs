import { dailyComparisons, hourlyLimit, mergePrices, recordDaily, seriesLimit } from './daily.mjs'

const hour = 3_600_000,
  day = 24 * hour
/** These samples only advance on an observed successful catalog refresh.
 * Store compact counters for Pearl activity instead of retaining whole catalogs. */
export function createObservations(storage) {
  const markets = new Map()
  const trackedKeys = storage?.recentObservations?.() ?? storage?.recentVariants() ?? []
  const watched = new Map(trackedKeys.map((key) => [key, null]))
  const prices = new Map((storage?.recentSeries?.('prices') ?? []).map((key) => [key, null]))
  function readSamples(key) {
    if (watched.get(key) === null) {
      const samples = storage.readVariant(key)
      const daily = storage.readSeries?.('counters', key)?.data ?? []
      // Existing installations can reconstruct closes from their real hourly
      // readings. Later daily observations supersede any older hourly entry.
      for (const row of samples) recordDaily(daily, row)
      watched.set(key, { samples, daily })
    }
    return watched.get(key) ?? { samples: [], daily: [] }
  }
  function retain(map, kind, key, value) {
    map.delete(key)
    map.set(key, value)
    if (map.size > seriesLimit) {
      const oldest = map.keys().next().value
      map.delete(oldest)
      storage?.forgetSeries?.(kind, oldest)
      if (kind === 'counters') storage?.forgetVariant(oldest)
    }
  }
  function priceHistory(region, id, sid, window) {
    const key = region + ':' + id + ':' + sid
    if (prices.get(key) === null) prices.set(key, storage.readSeries('prices', key))
    const previous = prices.get(key)
    const series = mergePrices(previous, window)
    if (series !== previous) {
      retain(prices, 'prices', key, series)
      storage?.writeSeries?.('prices', key, series.asOf, series.data)
    }
    // A snapshot is an explicit fallback, never an observation. Prefer an
    // equally recent live archive because it can cover several prior windows.
    if (window?.stale && window.data.length && (!series || window.asOf > series.asOf)) return window
    if (!series) return window ? { ...window, data: [] } : null
    const fresh = window && !window.stale && window.asOf === series.asOf && window.data.length > 0
    return { ...series, source: fresh ? window.source : 'Arsha v2 · last good', stale: !fresh }
  }
  function observe(region, snapshot) {
    if (!snapshot) return
    let history = markets.get(region)
    if (!history) {
      history = storage?.readPearls(region) ?? {
        firstAt: snapshot.asOf,
        initial: new Set(snapshot.data.map((v) => v.id)),
        pearl: new Map(),
        samples: [],
      }
      markets.set(region, history)
    }
    const last = history.samples.at(-1)
    if (last && snapshot.asOf - last.at < hour) return
    const pearls = snapshot.data.filter((v) => v.mainCategory === 55)
    for (const v of pearls) if (!history.pearl.has(v.id)) history.pearl.set(v.id, history.pearl.size)
    const totals = new Float64Array(history.pearl.size).fill(-1)
    for (const v of pearls) totals[history.pearl.get(v.id)] = v.totalTrades
    history.samples.push({ at: snapshot.asOf, totals })
    // Keep hourly coverage for 24 hours, then one observation per six hours.
    history.samples = history.samples.filter((v, i, samples) => {
      const age = snapshot.asOf - v.at
      return (
        age <= day ||
        (age <= 15 * day && (!i || Math.floor(v.at / (6 * hour)) !== Math.floor(samples[i - 1].at / (6 * hour))))
      )
    })
    storage?.writePearls(region, history)
  }
  function activity(region, current, hours) {
    const history = markets.get(region)
    if (!history) return { since: null, trades: {}, newIds: [], firstAt: null }
    const target = current.asOf - hours * hour
    const baseline = history.samples.find((v) => v.at >= target && v.at < current.asOf)
    const trades = {},
      newIds = []
    for (const v of current.data) {
      if (!history.initial.has(v.id)) newIds.push(v.id)
      if (!baseline || v.mainCategory !== 55) continue
      const previous = baseline.totals[history.pearl.get(v.id)]
      if (previous >= 0 && v.totalTrades >= previous) trades[v.id] = v.totalTrades - previous
    }
    return { since: baseline?.at ?? null, trades, newIds, firstAt: history.firstAt }
  }
  function track(region, result) {
    if (result.stale) return
    for (const v of result.data) {
      const key = region + ':' + v.id + ':' + v.sid
      const entry = readSamples(key)
      const { samples, daily } = entry
      const reading = { at: result.asOf, stock: v.currentStock, trades: v.totalTrades }
      if (!recordDaily(daily, reading)) continue
      if (samples.length && Math.floor(result.asOf / hour) === Math.floor(samples.at(-1).at / hour)) samples.pop()
      samples.push(reading)
      if (samples.length > hourlyLimit) samples.shift()
      retain(watched, 'counters', key, entry)
      storage?.writeVariant(key, samples)
      storage?.writeSeries?.('counters', key, reading.at, daily)
    }
  }
  return {
    observe,
    activity,
    track,
    priceHistory,
    samples: (region, id, sid) => readSamples(region + ':' + id + ':' + sid).samples.slice(),
    daily: (region, id, sid) => dailyComparisons(readSamples(region + ':' + id + ':' + sid).daily),
  }
}
