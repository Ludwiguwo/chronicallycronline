import { quoteArchive } from './quotes.mjs'
import { hourlyLimit, seriesLimit, validReading, validSeries } from './daily.mjs'

// Public, regional observations only. No account IDs, IPs, search terms or cookies.
export function marketStorage(db) {
  if (!db) return
  db.exec(
    'CREATE TABLE IF NOT EXISTS market_catalogs(region TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL);' +
      'CREATE TABLE IF NOT EXISTS market_pearls(region TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL);' +
      'CREATE TABLE IF NOT EXISTS market_variants(variant TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL);' +
      'CREATE INDEX IF NOT EXISTS market_recent ON market_variants(at DESC)',
  )
  const latest = db.prepare('SELECT at,data FROM market_catalogs WHERE region=?')
  const baseline = db.prepare('SELECT data FROM market_pearls WHERE region=?')
  const variant = db.prepare('SELECT data FROM market_variants WHERE variant=?')
  const forget = db.prepare('DELETE FROM market_variants WHERE variant=?')
  const recent = db.prepare('SELECT variant FROM market_variants ORDER BY at DESC LIMIT ?')
  const saveCatalog = db.prepare(
    'INSERT INTO market_catalogs VALUES(?,?,?) ON CONFLICT(region) DO UPDATE SET at=excluded.at,data=excluded.data WHERE excluded.at>market_catalogs.at',
  )
  const savePearl = db.prepare(
    'INSERT INTO market_pearls VALUES(?,?,?) ON CONFLICT(region) DO UPDATE SET at=excluded.at,data=excluded.data WHERE excluded.at>market_pearls.at',
  )
  const saveVariant = db.prepare(
    'INSERT INTO market_variants VALUES(?,?,?) ON CONFLICT(variant) DO UPDATE SET at=excluded.at,data=excluded.data WHERE excluded.at>market_variants.at',
  )
  const recorded = new Map()
  // The cache is optional. A full disk must not break live price quotes.
  let warned = false
  function attempt(fn) {
    try {
      return fn()
    } catch (e) {
      if (!warned) console.warn('Market cache unavailable. Using in-memory data.', e.code ?? '')
      warned = true
    }
  }
  // Keep the existing stores usable if an installation cannot add the new table.
  const dailyStore = attempt(() => {
    db.exec(
      'CREATE TABLE IF NOT EXISTS market_daily_history(kind TEXT NOT NULL, variant TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(kind, variant));' +
        'CREATE INDEX IF NOT EXISTS market_daily_recent ON market_daily_history(kind, at DESC)',
    )
    const recentDaily = db.prepare('SELECT variant FROM market_daily_history WHERE kind=? ORDER BY at DESC LIMIT ?')
    // The two writes can fail independently. Recover daily closes even when
    // their matching hourly entry was never saved, and retain legacy entries.
    const recentObservations = db.prepare(`SELECT variant FROM (
      SELECT variant,at FROM market_variants
      UNION ALL SELECT variant,at FROM market_daily_history WHERE kind='counters'
    ) GROUP BY variant ORDER BY max(at) DESC LIMIT ?`)
    const daily = db.prepare('SELECT at,data FROM market_daily_history WHERE kind=? AND variant=?')
    const saveDaily = db.prepare(
      'INSERT INTO market_daily_history(kind,variant,at,data) VALUES(?,?,?,?) ON CONFLICT(kind,variant) DO UPDATE SET at=excluded.at,data=excluded.data WHERE excluded.at>market_daily_history.at',
    )
    const forgetDaily = db.prepare('DELETE FROM market_daily_history WHERE kind=? AND variant=?')
    return {
      recentSeries: (kind) =>
        attempt(() =>
          recentDaily
            .all(kind, seriesLimit)
            .map((row) => row.variant)
            .reverse(),
        ) ?? [],
      recentObservations: () =>
        attempt(() =>
          recentObservations
            .all(seriesLimit)
            .map((row) => row.variant)
            .reverse(),
        ),
      readSeries: (kind, key) =>
        attempt(() => {
          const row = daily.get(kind, key)
          if (!row) return
          const data = JSON.parse(row.data)
          if (validSeries(kind, row.at, data)) return { asOf: row.at, data }
        }),
      writeSeries: (kind, key, at, data) => attempt(() => saveDaily.run(kind, key, at, JSON.stringify(data))),
      forgetSeries: (kind, key) => attempt(() => forgetDaily.run(kind, key)),
    }
  })
  return {
    readCatalog: (region) =>
      attempt(() => {
        const row = latest.get(region)
        if (!row) return
        recorded.set(region, row.at)
        return { data: JSON.parse(row.data), asOf: row.at, source: 'Arsha v2 · last good', stale: true }
      }),
    writeCatalog(region, quote) {
      if (!quote || quote.stale || (recorded.get(region) ?? 0) >= quote.asOf) return
      attempt(() => {
        saveCatalog.run(region, quote.asOf, JSON.stringify(quote.data))
        recorded.set(region, quote.asOf)
      })
    },
    readPearls: (region) =>
      attempt(() => {
        const row = baseline.get(region)
        if (!row) return
        const { firstAt, initial, pearl, samples } = JSON.parse(row.data)
        return {
          firstAt,
          initial: new Set(initial),
          pearl: new Map(pearl),
          samples: samples.map((s) => ({ at: s.at, totals: Float64Array.from(s.totals) })),
        }
      }),
    writePearls: (region, history) =>
      attempt(() => {
        const { firstAt, initial, pearl, samples } = history
        savePearl.run(
          region,
          samples.at(-1).at,
          JSON.stringify({
            firstAt,
            initial: [...initial],
            pearl: [...pearl],
            samples: samples.map((s) => ({ at: s.at, totals: Array.from(s.totals) })),
          }),
        )
      }),
    recentVariants: () =>
      attempt(() =>
        recent
          .all(seriesLimit)
          .map((row) => row.variant)
          .reverse(),
      ) ?? [],
    readVariant: (key) =>
      attempt(() => {
        const rows = JSON.parse(variant.get(key)?.data ?? '[]')
        if (
          Array.isArray(rows) &&
          rows.length <= hourlyLimit &&
          rows.every((row, i) => validReading(row) && (!i || row.at > rows[i - 1].at))
        )
          return rows
      }) ?? [],
    writeVariant: (key, samples) => attempt(() => saveVariant.run(key, samples.at(-1).at, JSON.stringify(samples))),
    forgetVariant: (key) => attempt(() => forget.run(key)),
    ...dailyStore,
    ...attempt(() => quoteArchive(db, attempt)),
  }
}
