import { transaction } from '../transaction.mjs'
import { z } from 'zod'

// Store normalized public observations, separately from the time series.
// Each item's full ladder is replaced at once. A missing stage in a newer
// response must never inherit the old price or stock count.
export const quoteLimits = { variants: 1500, prices: 4000, orders: 500 }
const positive = z.int().positive()
const count = z.int().nonnegative()
const variant = z
  .strictObject({
    id: positive,
    name: z
      .string()
      .trim()
      .min(1)
      .max(280)
      .refine((name) => name !== 'NONAME'),
    sid: count,
    basePrice: positive,
    currentStock: count,
    totalTrades: count,
    minEnhance: count,
    maxEnhance: count,
    priceMin: positive.nullable(),
    priceMax: positive.nullable(),
    lastSoldPrice: positive.nullable(),
    lastSoldTime: positive.nullable(),
  })
  .refine((row) => row.minEnhance <= row.maxEnhance)
const order = z
  .strictObject({ price: positive, buyers: count, sellers: count })
  .refine((row) => row.buyers + row.sellers > 0)
const schemas = {
  variants: z
    .array(variant)
    .min(1)
    .max(100)
    .refine((rows) => rows.every((r, i) => !i || r.sid > rows[i - 1].sid)),
  prices: positive,
  orders: z
    .array(order)
    .max(500)
    .refine((rows) => rows.every((r, i) => !i || r.price <= rows[i - 1].price)),
}

export function quoteArchive(db, attempt) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS market_quotes(kind TEXT NOT NULL,region TEXT NOT NULL,id INTEGER NOT NULL,sid INTEGER NOT NULL,at INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(kind,region,id,sid));' +
      'CREATE INDEX IF NOT EXISTS market_quotes_recent ON market_quotes(kind,at DESC)',
  )
  const get = db.prepare('SELECT at,data FROM market_quotes WHERE kind=? AND region=? AND id=? AND sid=?')
  const upsert = db.prepare(
    'INSERT INTO market_quotes(kind,region,id,sid,at,data) VALUES(?,?,?,?,?,?) ON CONFLICT(kind,region,id,sid) DO UPDATE SET at=excluded.at,data=excluded.data WHERE excluded.at>market_quotes.at',
  )
  const prune = db.prepare(
    'DELETE FROM market_quotes WHERE rowid IN (SELECT rowid FROM market_quotes WHERE kind=? ORDER BY at DESC,rowid DESC LIMIT -1 OFFSET ?)',
  )
  const written = new WeakSet()
  return {
    readQuote(kind, region, id, sid = 0) {
      return attempt(() => {
        const row = get.get(kind, region, id, sid)
        if (!row || !Number.isSafeInteger(row.at) || row.at < 1 || row.at > 8640000000000000) return
        const decoded = schemas[kind].safeParse(JSON.parse(row.data))
        if (!decoded.success || (kind === 'variants' && decoded.data.some((entry) => entry.id !== id))) return
        return { data: decoded.data, asOf: row.at, source: 'Arsha v2 · last good', stale: true }
      })
    },
    writeQuote(kind, region, result, id, sid = 0) {
      // The process cache shares one envelope between consumers.
      if (!result || result.stale || written.has(result)) return
      written.add(result)
      attempt(() => {
        const rows =
          kind === 'orders'
            ? [[id, result.data]]
            : kind === 'prices'
              ? Object.entries(result.data)
              : Object.entries(Object.groupBy(result.data, (row) => row.id))
        if (!rows.length) return
        transaction(db, () => {
          for (const [item, data] of rows) {
            if (!schemas[kind].safeParse(data).success) continue
            upsert.run(kind, region, Number(item), sid, result.asOf, JSON.stringify(data))
          }
          prune.run(kind, quoteLimits[kind])
        })
      })
    },
  }
}

// Timings and sources are determined only by the rows actually returned.
// A batch containing a saved quote and a snapshot uses its oldest timestamp.
function envelope(rows, data) {
  if (!rows.length) return null
  const saved = rows.some((v) => v.source === 'Arsha v2' || v.source?.includes('last good'))
  const bundled = rows.some((v) => !v.source || v.source.includes('snapshot'))
  return {
    data,
    asOf: Math.min(...rows.map((v) => v.asOf)),
    source: 'Arsha v2 · ' + (saved ? (bundled ? 'last good + snapshot' : 'last good') : 'snapshot'),
  }
}
function newest(...options) {
  return options.reduce((result, next) => (next && (!result || next.asOf > result.asOf) ? next : result), null)
}

export function availableVariants(region, ids, detail, storage, previous) {
  const requested = new Set(ids)
  const split = (rows) => Object.groupBy(rows?.filter((row) => requested.has(row.id)) ?? [], (row) => row.id)
  const snapshot = split(detail?.variants),
    before = split(previous?.data)
  const chosen = []
  for (const id of requested) {
    const match = newest(
      storage?.readQuote?.('variants', region, id),
      before[id] && { ...previous, data: before[id] },
      snapshot[id] && { data: snapshot[id], asOf: detail.timestamps?.[id] ?? detail.asOf },
    )
    if (match) chosen.push(match)
  }
  return envelope(
    chosen,
    chosen.flatMap((v) => v.data).sort((a, b) => a.id - b.id || a.sid - b.sid),
  )
}

export function availablePrices(region, ids, reference, detail, storage, previous) {
  const requested = new Set(ids)
  const prices = new Map()
  const add = (id, v) => {
    if (v?.data > 0) prices.set(id, newest(prices.get(id), v))
  }
  for (const id of requested) {
    add(id, storage?.readQuote?.('prices', region, id))
    if (previous?.data[id]) add(id, { ...previous, data: previous.data[id] })
    const ladder = storage?.readQuote?.('variants', region, id)
    const base = ladder?.data.find((row) => row.sid === 0)
    if (base) add(id, { ...ladder, data: base.basePrice })
  }
  for (const row of reference?.data ?? []) {
    if (requested.has(row.id)) add(row.id, { data: row.basePrice, asOf: reference.asOf, source: reference.source })
  }
  for (const row of detail?.variants ?? []) {
    if (row.sid === 0 && requested.has(row.id))
      add(row.id, { data: row.basePrice, asOf: detail.timestamps?.[row.id] ?? detail.asOf })
  }
  return envelope([...prices.values()], Object.fromEntries([...prices].map(([id, v]) => [id, v.data])))
}
