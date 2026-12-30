// Pearl Abyss Adventurer’s Guides 444, 48 and NA/EU updates 9763, 9822, 9973.
export const origins = [
  {
    id: 'origin',
    name: 'Origin of Dark Hunger',
    item: 65319,
    thresholds: [
      100, 102, 106, 109, 112, 116, 120, 125, 130, 136, 142, 149, 157, 166, 176, 188, 197, 207, 218, 236, 255, 270, 292,
      297, 298, 299,
    ],
  },
  {
    id: 'faint',
    name: 'Faint Origin of Dark Hunger',
    item: 767102,
    thresholds: [100, 105, 110, 118, 125, 135, 147, 164, 180, 206, 229, 268, 299],
  },
  { id: 'dim', name: 'Dim Origin of Dark Hunger', item: 0, thresholds: [100, 105, 117, 137, 168, 210] },
  {
    id: 'refined',
    name: 'Refined Origin of Hunger',
    item: 767337,
    thresholds: [
      100, 102, 106, 109, 112, 116, 120, 125, 130, 136, 142, 149, 157, 166, 176, 188, 197, 207, 218, 236, 255, 270, 291,
      292, 293, 294, 295, 296, 297, 298, 299,
    ],
  },
  { id: 'resplendent', name: 'Resplendent Origin of Dark Hunger', item: 767346, thresholds: [300] },
] as const
export type OriginId = (typeof origins)[number]['id']
export type StackPriceId = OriginId | 'black' | 'despair' | 'primordial'
export type StackPrices = Partial<Record<StackPriceId, number>>
export type StackObjective = 'silver' | 'actions'
export type ItemAccess = 'buy' | 'owned' | 'skip'
export type StackAccess = Partial<Record<StackPriceId, ItemAccess>>
export const stackItems: StackPriceId[] = ['black', 'despair', 'primordial', ...origins.map((o) => o.id)]

/** Availability is applied before the search. An excluded item is unavailable
 * even if its saved stock or price is nonzero. No inventory is actually spent. */
export function stackPolicy(quotes: StackPrices, stock: StackPrices, access: StackAccess = {}, ownedOnly = false) {
  const prices: StackPrices = {},
    owned: StackPrices = {}
  for (const id of stackItems) {
    if (access[id] === 'skip') continue
    const available = stock[id]
    if (available != null && Number.isFinite(available) && available > 0) owned[id] = Math.floor(available)
    if (ownedOnly || access[id] === 'owned') continue
    const price = quotes[id]
    if (price != null && Number.isFinite(price) && price >= 0) prices[id] = price
  }
  return { prices, owned }
}

export function originGain(id: OriginId, stack: number): number {
  if (!Number.isInteger(stack)) return 0
  if (id === 'resplendent') return stack >= 300 && stack < 350 ? 1 : 0
  if (stack < 100 || stack >= 300) return 0
  if (id === 'refined') return Math.min(300 - stack, 2 * originGain('origin', stack))
  const bands = origins.find((o) => o.id === id)!.thresholds
  return bands.length - bands.findLastIndex((min) => min <= stack)
}

export function devour(id: OriginId, start: number, quantity: number) {
  const moves: { from: number; gain: number; to: number }[] = []
  let stack = start
  while (moves.length < Math.floor(quantity)) {
    const gain = originGain(id, stack)
    if (!gain) break
    moves.push({ from: stack, gain, to: stack + gain })
    stack += gain
  }
  return { moves, stack, gain: stack - start, unused: Math.max(0, quantity - moves.length) }
}

export type StackMove = {
  from: number
  to: number
  item: StackPriceId
  count: number
  owned: number
  cost: number
}

export type StackPath = { moves: StackMove[]; cost: number; stack: number }

export const stackExchanges: { item: StackPriceId; stack: number; count: number }[] = [
  ...[12, 21, 33, 53, 84, 136, 230, 406].map((count, i) => ({ item: 'black' as const, stack: 10 + i * 5, count })),
  ...[4, 8, 15, 25, 35, 50].map((count, i) => ({ item: 'despair' as const, stack: 50 + i * 10, count })),
  ...[25, 35, 45, 60, 75, 90, 105, 125, 145, 170].map((count, i) => ({
    item: 'primordial' as const,
    stack: 110 + i * 10,
    count,
  })),
]

/** Price every attainable starting stack in one forward pass. As in
 * stackPath(0, n, prices, true), overshoots, stock and unquoted steps
 * are excluded. The replacement calculator compares all 351 goals. */
export function stackPurchaseCosts(prices: StackPrices, minExchange = 0) {
  const cost = Array<number>(351).fill(Infinity)
  cost[0] = 0
  for (const { item, stack, count } of stackExchanges) {
    if (stack < minExchange) continue
    const price = prices[item]
    if (price != null && price >= 0) cost[stack] = Math.min(cost[stack], price * count)
  }
  for (let from = 100; from < 350; from++) {
    if (!Number.isFinite(cost[from])) continue
    for (const { id } of origins) {
      const price = prices[id]
      if (price == null || !(price >= 0)) continue
      const to = from + originGain(id, from)
      if (to > from) cost[to] = Math.min(cost[to], cost[from] + price)
    }
  }
  return cost
}

type Candidate = {
  last?: StackMove
  previous?: Candidate
  length: number
  cost: number
  stack: number
  usage: number
}

/** Minimize silver, then overshoot, then actions. The alternative objective
 * minimizes actions, then silver, then overshoot. All edges increase stacks.
 * Keep a distinct best path for each remaining free inventory combination. Each
 * Origin consumes one unit, represented by a base-256 digit. The four lower-tier
 * digits can be discarded once the path crosses the 300 gate. */
export function stackPath(
  start: number,
  goal: number,
  prices: StackPrices,
  exact = false,
  owned: StackPrices = {},
  objective: StackObjective = 'silver',
  limits: StackPrices = {},
  fewerTies = false,
  quotes?: number[],
): StackPath | undefined {
  if (!Number.isInteger(start) || !Number.isInteger(goal) || start < 0 || goal > 350 || start > goal) return undefined
  // A stock greater than every possible continuation need no longer be
  // distinguished. This keeps large inventories just as cheap as empty ones.
  const budgeted = origins.flatMap(({ id }, index) => {
    const cap = Math.max(0, Math.floor(owned[id] ?? 0))
    const allowance = limits[id] ?? Infinity
    if (!cap && !Number.isFinite(allowance)) return []
    const maxUses = new Uint16Array(351)
    for (let n = goal - 1; n >= 100; n--) {
      for (const rule of origins) {
        const gain = originGain(rule.id, n)
        if (gain) maxUses[n] = Math.max(maxUses[n], maxUses[n + gain] + Number(id === rule.id))
      }
    }
    return [{ cap, allowance, maxUses, unit: 256 ** index }]
  })
  const paths = new Map<number, Map<number, Candidate>>()
  paths.set(start, new Map([[0, { stack: start, cost: 0, length: 0, usage: 0 }]]))
  function better(cost: number, length: number, stack: number, other: Candidate) {
    const byCost = cost - other.cost,
      byLength = length - other.length,
      byLevel = stack - other.stack
    if (fewerTies && objective === 'silver') return (byCost || byLength || byLevel) < 0
    return (objective === 'actions' ? byLength || byCost || byLevel : byCost || byLevel || byLength) < 0
  }
  function advance(path: Candidate, item: StackPriceId, count: number, to: number, unit = 0) {
    if (to <= path.stack || (exact && to > goal)) return
    const price = prices[item]
    const used = unit ? Math.floor(path.usage / unit) % 256 : 0
    const limit = limits[item]
    if (limit != null && used + count > limit) return
    const free = Math.max(0, Math.min(count, (owned[item] ?? 0) - used))
    if (free < count && (price == null || !Number.isFinite(price) || price < 0)) return
    const amount = free === count ? 0 : (count - free) * (price ?? 0)
    const cost = path.cost + amount
    // A single traversal supplies all lower price targets for the weekly planner.
    if (quotes && cost < quotes[to]) quotes[to] = cost
    // Capped purchases consume per-stack allowance even after free inventory runs out.
    let usage = path.usage + unit * (limit == null ? free : count)
    for (const stock of budgeted) {
      const consumed = Math.floor(usage / stock.unit) % 256
      // Collapse identical continuations once neither stock nor the per-path
      // allowance can distinguish them. Partly used free items still matter.
      const need = stock.maxUses[to]
      if ((!stock.cap || stock.cap - consumed >= need) && stock.allowance - consumed >= need)
        usage -= consumed * stock.unit
    }
    const candidates = paths.get(to) ?? new Map<number, Candidate>()
    const prior = candidates.get(usage)
    if (prior && !better(cost, path.length + 1, to, prior)) return
    candidates.set(usage, {
      stack: to,
      usage,
      cost,
      length: path.length + 1,
      previous: path,
      last: { from: path.stack, to, item, count, cost: amount, owned: free },
    })
    paths.set(to, candidates)
  }
  for (let n = start; n < goal; n++) {
    const pathsHere = paths.get(n)
    if (!pathsHere) continue
    for (const path of pathsHere.values()) {
      if (n === 0) {
        for (const exchange of stackExchanges) advance(path, exchange.item, exchange.count, exchange.stack)
      } else {
        origins.forEach(({ id }, index) => {
          const gain = originGain(id, n)
          if (gain) advance(path, id, 1, n + gain, 256 ** index)
        })
      }
    }
    paths.delete(n)
  }
  let best: Candidate | undefined
  for (const [n, candidates] of paths) {
    if (n < goal) continue
    for (const path of candidates.values()) {
      if (!best || better(path.cost, path.length, n, best)) best = path
    }
  }
  if (!best) return undefined
  const moves: StackMove[] = []
  for (let path: Candidate | undefined = best; path?.last; path = path.previous) moves.push(path.last)
  return { moves: moves.reverse(), stack: best.stack, cost: best.cost }
}
