/** Arsha v2 can return a record, a list, or a list of lists for the same
 * resource. Normalize only the documented records. Never treat errors or
 * missing quotes as a successful zero-price response. */
export const REGIONS = ['EU', 'NA', 'SEA', 'MENA', 'SA', 'KR', 'JP', 'TW', 'RU', 'TH']
const nat = (n) => Number.isSafeInteger(n) && n >= 0
const positive = (n) => nat(n) && n > 0
const item = (v) =>
  v && positive(v.id) && typeof v.name === 'string' && v.name.trim() && v.name.length <= 280 && v.name !== 'NONAME'
const quoted = (v) => item(v) && positive(v.basePrice) && nat(v.currentStock) && nat(v.totalTrades)
const oneOrMany = (v) => (Array.isArray(v) ? v.flat(1) : [v])
const assert = (ok) => {
  if (!ok) throw new Error('Invalid market response')
}
function quote(v) {
  return {
    id: v.id,
    name: v.name,
    basePrice: v.basePrice,
    currentStock: v.currentStock,
    totalTrades: v.totalTrades,
  }
}
export function marketGrades(raw, ids) {
  assert(ids instanceof Set && ids.size > 0 && Array.isArray(raw))
  const grades = {}
  for (const entry of raw)
    if (ids.has(entry?.id)) {
      assert(nat(entry.grade) && entry.grade <= 5)
      grades[entry.id] = entry.grade
    }
  assert(Object.keys(grades).length === ids.size)
  return grades
}
export function normalizeCatalog(raw) {
  assert(Array.isArray(raw) && raw.length >= 1000)
  const seen = new Set(),
    rows = []
  for (const v of raw) {
    if (!quoted(v) || !positive(v.mainCategory) || !nat(v.subCategory) || seen.has(v.id)) continue
    seen.add(v.id)
    rows.push({ ...quote(v), mainCategory: v.mainCategory, subCategory: v.subCategory })
  }
  assert(rows.length >= raw.length * 0.9 && new Set(rows.map((v) => v.mainCategory)).size >= 10)
  return rows
}
export function normalizePrices(raw, ids) {
  const values = oneOrMany(raw),
    wanted = new Set(ids)
  assert(
    values.length > 0 &&
      values.every((v) => v && wanted.has(v.id) && nat(v.basePrice) && (v.name === 'NONAME' || item(v))),
  )
  return Object.fromEntries(values.filter((v) => positive(v.basePrice) && item(v)).map((v) => [v.id, v.basePrice]))
}
export function normalizeVariants(raw, ids) {
  const wanted = new Set(ids),
    rows = oneOrMany(raw)
  assert(rows.length && rows.every((v) => v && wanted.has(v.id) && nat(v.sid) && nat(v.basePrice)))
  const result = []
  for (const v of rows) {
    if (v.name === 'NONAME' || v.basePrice === 0) continue
    assert(quoted(v) && nat(v.minEnhance) && nat(v.maxEnhance) && v.minEnhance <= v.maxEnhance)
    result.push({
      ...quote(v),
      sid: v.sid,
      minEnhance: v.minEnhance,
      maxEnhance: v.maxEnhance,
      priceMin: positive(v.priceMin) ? v.priceMin : null,
      priceMax: positive(v.priceMax) ? v.priceMax : null,
      lastSoldPrice: positive(v.lastSoldPrice) ? v.lastSoldPrice : null,
      lastSoldTime: positive(v.lastSoldTime) ? v.lastSoldTime * 1000 : null,
    })
  }
  return result.sort((a, b) => a.id - b.id || a.sid - b.sid)
}
export function normalizeOrders(raw, id, sid) {
  assert(raw?.id === id && raw.sid === sid && Array.isArray(raw.orders) && raw.orders.length <= 500)
  return raw.orders
    .map((v) => {
      assert(positive(v?.price) && nat(v.buyers) && nat(v.sellers))
      return { price: v.price, buyers: v.buyers, sellers: v.sellers }
    })
    .filter((v) => v.buyers || v.sellers)
    .sort((a, b) => b.price - a.price)
}
export function normalizeHistory(raw, id, sid) {
  assert(
    raw?.id === id && raw.sid === sid && raw.history && typeof raw.history === 'object' && !Array.isArray(raw.history),
  )
  const rows = Object.entries(raw.history)
  assert(rows.length <= 1000 && rows.every(([at, price]) => /^\d{13}$/.test(at) && nat(price)))
  return rows
    .filter(([, price]) => price > 0)
    .map(([at, price]) => ({ at: Number(at), price }))
    .sort((a, b) => a.at - b.at)
}
export function normalizeHot(raw) {
  assert(Array.isArray(raw))
  const rows = raw.filter(
    (v) => quoted(v) && nat(v.sid) && [1, 2].includes(v.priceChangeDirection) && nat(v.priceChangeValue),
  )
  assert(!raw.length || rows.length)
  return rows.map((v) => ({
    ...quote(v),
    sid: v.sid,
    change: v.priceChangeValue * (v.priceChangeDirection === 2 ? 1 : -1),
  }))
}
export function normalizeQueue(raw) {
  assert(Array.isArray(raw))
  const rows = raw.filter((v) => item(v) && nat(v.sid) && positive(v.price) && positive(v.liveAt))
  assert(!raw.length || rows.length)
  return rows
    .map(({ name, id, sid, price, liveAt }) => ({ name, id, sid, price, liveAt: liveAt * 1000 }))
    .sort((a, b) => a.liveAt - b.liveAt)
}
export function parseIds(value, max = 100) {
  if (typeof value !== 'string' || !value || value.length > max * 10) return null
  const parts = value.split(',')
  if (parts.length > max || parts.some((v) => !/^[1-9]\d{0,8}$/.test(v))) return null
  return [...new Set(parts.map(Number))].sort((a, b) => a - b)
}
