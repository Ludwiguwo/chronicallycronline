import { crystalPlan } from './crafting'
import { crystals, lantern } from './exchangeData'
import { keyFor, type Listing, type Variant } from './model'

const outputs = new Map(lantern.map((row) => [keyFor(row), row.yield]))
type FuelLot = { item: Variant; count: number; minutes: number }
type FuelPlan = {
  buy: FuelLot[]
  batches: number
  minutes: number
  total: number
  materials: number
  exchange: ReturnType<typeof crystalPlan>
}

/** Each eligible accessory is one Heating batch and always needs ten crystals.
 * Within each of the six possible yields only the cheapest prefix of stock
 * can be optimal. Search batch counts across yields, then price the crystals
 * for the whole order, including any surplus from indivisible exchanges. */
export function lanternPlan(
  quotes: readonly Variant[],
  target: number,
  byId: ReadonlyMap<number, Listing>,
  ownCrystals: boolean,
): FuelPlan | null {
  if (!Number.isInteger(target) || target < 1 || target > 10000) return null
  const types = new Map<number, Variant[]>()
  const seen = new Set<string>()
  for (const item of quotes) {
    const key = keyFor(item),
      minutes = outputs.get(key)
    if (
      !minutes ||
      seen.has(key) ||
      item.currentStock < 1 ||
      !Number.isSafeInteger(item.currentStock) ||
      item.basePrice < 1 ||
      !Number.isSafeInteger(item.basePrice)
    )
      continue
    seen.add(key)
    const group = types.get(minutes) ?? []
    group.push(item)
    types.set(minutes, group)
  }
  const groups = Array.from(types, ([minutes, rows]) => {
    rows.sort((a, b) => a.basePrice - b.basePrice || a.id - b.id)
    const cap = Math.ceil(target / minutes)
    const costs = [0]
    for (const row of rows) {
      const count = Math.min(cap + 1 - costs.length, row.currentStock)
      for (let i = 0; i < count; i++) costs.push(costs[costs.length - 1] + row.basePrice)
      if (costs.length > cap) break
    }
    return { minutes, rows, costs, capacity: 0, perMinute: Infinity }
  }).sort((a, b) => b.minutes - a.minutes)
  // Lower bounds let the planner discard costlier branches before pricing a basket.
  for (let i = groups.length - 1; i >= 0; i--) {
    const group = groups[i],
      rest = groups[i + 1]
    group.capacity = (group.costs.length - 1) * group.minutes + (rest?.capacity ?? 0)
    group.perMinute = Math.min(group.costs[1] / group.minutes, rest?.perMinute ?? Infinity)
  }
  let maxBatches = Infinity,
    perCrystal = 0
  if (!ownCrystals) {
    let available = 0
    perCrystal = Infinity
    for (const row of crystals) {
      const item = byId.get(row.id)
      if (!item || !item.currentStock) continue
      available += item.currentStock * row.yield
      perCrystal = Math.min(perCrystal, item.basePrice / row.yield)
    }
    maxBatches = Math.floor(available / 10)
  }
  const prices = new Map<number, ReturnType<typeof crystalPlan>>()
  const current = new Array<number>(groups.length).fill(0)
  let best = Infinity,
    counts: number[] = []
  function visit(index: number, remaining: number, spent: number, batches: number) {
    if (spent >= best || batches > maxBatches) return
    if (remaining <= 0) {
      if (!ownCrystals && !prices.has(batches)) prices.set(batches, crystalPlan(byId, 10 * batches))
      const total = spent + (ownCrystals ? 0 : (prices.get(batches)?.total ?? Infinity))
      if (total < best && Number.isSafeInteger(total)) {
        best = total
        counts = current.slice(0, index)
      }
      return
    }
    const group = groups[index]
    if (!group || group.capacity < remaining) return
    const needed = Math.ceil(remaining / group.minutes)
    if (batches + needed > maxBatches) return
    const bound = Math.floor(group.perMinute * remaining) + Math.floor(perCrystal * 10 * (batches + needed))
    if (spent + bound >= best) return
    const high = Math.min(group.costs.length - 1, needed, maxBatches - batches)
    const low = Math.max(0, Math.ceil((remaining - (groups[index + 1]?.capacity ?? 0)) / group.minutes))
    for (let n = high; n >= low; n--) {
      current[index] = n
      visit(index + 1, remaining - n * group.minutes, spent + group.costs[n], batches + n)
    }
  }
  visit(0, target, 0, 0)
  if (!counts.length) return null
  const buy: FuelLot[] = []
  let minutes = 0,
    batches = 0,
    materials = 0
  counts.forEach((amount, index) => {
    const group = groups[index]
    minutes += group.minutes * amount
    batches += amount
    materials += group.costs[amount]
    for (const item of group.rows) {
      if (!amount) break
      const count = Math.min(item.currentStock, amount)
      buy.push({ item, count, minutes: group.minutes * count })
      amount -= count
    }
  })
  return { buy, batches, minutes, materials, total: best, exchange: prices.get(batches) ?? null }
}
