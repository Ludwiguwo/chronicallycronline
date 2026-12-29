import { marketFile } from '#market-file'
import { gunzip } from 'node:zlib'
import { promisify } from 'node:util'
import { createCache } from './cache.mjs'
import { marketStorage } from './storage.mjs'
import { availablePrices, availableVariants } from './quotes.mjs'
import { createObservations } from './history.mjs'
import {
  REGIONS,
  normalizeCatalog,
  normalizePrices,
  normalizeVariants,
  normalizeOrders,
  normalizeHistory,
  normalizeHot,
  normalizeQueue,
} from './schema.mjs'

const unzip = promisify(gunzip)
const minute = 60_000
const arsha = 'https://api.arsha.io/v2/'
let gradeIndex
async function gradedCatalog(raw) {
  const rows = normalizeCatalog(raw)
  gradeIndex ??= marketFile('grades')
    .then(unzip)
    .then((data) => JSON.parse(data.toString()).grades ?? {})
    .catch(() => ({}))
  const grades = await gradeIndex
  for (const row of rows) {
    const grade = grades[row.id]
    if (Number.isInteger(grade) && grade >= 0 && grade <= 5) row.grade = grade
  }
  return rows
}
export async function fetchArsha(region, path, timeout = 5000) {
  if (!REGIONS.includes(region)) throw new Error('Unsupported region')
  const response = await fetch(arsha + region.toLowerCase() + '/' + path, {
    signal: AbortSignal.timeout(timeout),
    headers: { Accept: 'application/json' },
    redirect: 'error',
  })
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    await response.body?.cancel()
    throw new Error('Regional data is temporarily unavailable')
  }
  return response.json()
}
// Retain the original time of each order book, history window and price batch.
// Replace an item's entire variant ladder so retired stages are never revived.
export function withEquipment(detail, supplement) {
  if (!detail || detail.region !== supplement?.region || !supplement?.timestamps || !Array.isArray(supplement.variants))
    return detail
  const timestamps = {}
  const extra = supplement.variants.filter((row) => {
    const at = supplement.timestamps[row?.id]
    if (!Number.isSafeInteger(row?.id) || !Number.isSafeInteger(at) || at <= detail.asOf) return false
    timestamps[row.id] = at
    return true
  })
  if (!extra.length) return detail
  return { ...detail, timestamps, variants: [...detail.variants.filter((row) => !timestamps[row.id]), ...extra] }
}
async function equipped(region, detail) {
  try {
    const data = await marketFile(region + '-equipment')
    return withEquipment(detail, JSON.parse((await unzip(data)).toString()))
  } catch {
    return detail
  }
}

export async function readSnapshot(region, type = 'catalog') {
  if (!REGIONS.includes(region) || !['catalog', 'detail'].includes(type)) return null
  try {
    const file = await marketFile(region + (type === 'catalog' ? '' : '-detail'))
    const data = JSON.parse((await unzip(file)).toString())
    if (data.region !== region || !Number.isSafeInteger(data.asOf) || data.asOf <= 0) return null
    if (type === 'detail') return equipped(region, data)
    return { asOf: data.asOf, data: await gradedCatalog(data.items) }
  } catch {
    return null
  }
}

export function createMarketService({ request = fetchArsha, read = readSnapshot, now = Date.now, db } = {}) {
  const cache = createCache({ now }),
    storage = marketStorage(db),
    observations = createObservations(storage)
  const snapshots = new Map()
  function saved(region, type = 'catalog') {
    const key = region + type
    if (!snapshots.has(key)) snapshots.set(key, read(region, type))
    return snapshots.get(key)
  }
  async function availableCatalog(region) {
    const reference = await saved(region)
    const previous = storage?.readCatalog(region)
    return previous && previous.asOf > (reference?.asOf ?? 0) ? previous : reference
  }
  async function catalog(region) {
    const key = region + '/market'
    const [result, reference] = await Promise.all([
      cache.get(
        key,
        10 * minute,
        async () => gradedCatalog(await request(region, 'market', 9000)),
        () => availableCatalog(region),
      ),
      saved(region),
    ])
    storage?.writeCatalog(region, result)
    observations.observe(region, reference)
    observations.observe(region, result)
    return result
  }
  async function prices(region, ids) {
    const path = 'GetWorldMarketSearchList?ids=' + ids.join(',')
    const result = await cache.get(
      region + '/' + path,
      5 * minute,
      async () => normalizePrices(await request(region, path), ids),
      async (previous) => {
        const reference = cache.peek(region + '/market') ?? (await availableCatalog(region))
        const detail = await saved(region, 'detail')
        return availablePrices(region, ids, reference, detail, storage, previous)
      },
      { reconcile: true },
    )
    storage?.writeQuote?.('prices', region, result)
    return result
  }
  async function variants(region, ids) {
    const path = 'GetWorldMarketSubList?id=' + ids.join(',')
    const result = await cache.get(
      region + '/' + path,
      2 * minute,
      async () => normalizeVariants(await request(region, path), ids),
      async (previous) => availableVariants(region, ids, await saved(region, 'detail'), storage, previous),
      { reconcile: true },
    )
    storage?.writeQuote?.('variants', region, result)
    observations.track(region, result)
    return result
  }
  async function item(region, id, sid) {
    const suffix = '?id=' + id + '&sid=' + sid
    async function part(path, ttl, normalize, field) {
      return cache
        .get(
          region + '/' + path + suffix,
          ttl,
          async () => normalize(await request(region, path + suffix), id, sid),
          async () => {
            const savedDetails = await saved(region, 'detail')
            const data = savedDetails?.[field]?.[id + ':' + sid]
            const previous = field === 'orders' && storage?.readQuote?.('orders', region, id, sid)
            if (previous && (!data || previous.asOf >= savedDetails.asOf)) return previous
            return data ? { data, asOf: savedDetails.asOf } : null
          },
        )
        .catch(() => null)
    }
    const [quotes, window, orders] = await Promise.all([
      variants(region, [id]).catch(() => null),
      part('GetMarketPriceInfo', 60 * minute, normalizeHistory, 'history'),
      part('GetBiddingInfoList', 2 * minute, normalizeOrders, 'orders'),
    ])
    storage?.writeQuote?.('orders', region, orders, id, sid)
    const history = observations.priceHistory(region, id, sid, window)
    const samples = observations.samples(region, id, sid)
    const daily = observations.daily(region, id, sid)
    if (
      (!quotes || (quotes.stale && !quotes.data.some((row) => row.sid === sid))) &&
      !history &&
      !orders &&
      !daily.length
    )
      throw new Error('Item data is unavailable')
    return { quotes, history, orders, samples, daily }
  }
  async function feed(region, kind) {
    const queue = kind === 'queue'
    const path = queue ? 'GetWorldMarketWaitList' : 'GetWorldMarketHotList'
    return cache.get(
      region + '/' + path,
      queue ? minute : 10 * minute,
      async () => {
        const raw = await request(region, path)
        return queue ? normalizeQueue(raw) : normalizeHot(raw)
      },
      async () => {
        if (queue) return null
        const detail = await saved(region, 'detail')
        return detail?.hot ? { data: detail.hot, asOf: detail.asOf } : null
      },
    )
  }
  async function activity(region, hours) {
    const current = await catalog(region)
    return {
      ...observations.activity(region, current, hours),
      asOf: current.asOf,
      stale: current.stale,
      source: current.source,
    }
  }
  return { catalog, prices, item, variants, feed, activity }
}
