/** A small, bounded, per-process cache. It never advances the quote time
 * when serving a stale entry, and concurrent misses share an upstream call. */
export function createCache({ now = Date.now, capacity = 350, cooldown = 30_000 } = {}) {
  const values = new Map(),
    pending = new Map()
  function remember(key, record) {
    values.delete(key)
    values.set(key, record)
    if (values.size > capacity) values.delete(values.keys().next().value)
  }
  async function get(key, ttl, load, fallback, { reconcile = false } = {}) {
    const cached = values.get(key)
    if (cached && cached.until > now()) {
      if (!cached.result) throw new Error('Regional data is temporarily unavailable')
      remember(key, cached)
      return cached.result
    }
    if (pending.has(key)) return pending.get(key)
    if (pending.size >= 32) throw new Error('Market is busy')
    const request = (async () => {
      try {
        const data = await load()
        const result = { data, asOf: now(), source: 'Arsha v2', stale: false }
        remember(key, { result, until: result.asOf + ttl })
        return result
      } catch (error) {
        let result = cached?.result
        if (result && !result.stale) result = { ...result, source: 'Arsha v2 · last good', stale: true }
        // A subset or overlapping batch can contain newer observations than
        // the cached response for this exact list of requested IDs.
        if (fallback && (!result || reconcile)) {
          const saved = await fallback(result).catch(() => null)
          if (saved) result = { source: 'Arsha v2 · snapshot', ...saved, stale: true }
        }
        remember(key, { result, until: now() + cooldown })
        if (result) return result
        throw error
      }
    })()
    pending.set(key, request)
    try {
      return await request
    } finally {
      pending.delete(key)
    }
  }
  return { get, peek: (key) => values.get(key)?.result }
}
