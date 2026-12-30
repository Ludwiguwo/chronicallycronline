import {
  stackPath,
  stackPolicy,
  stackPurchaseCosts,
  type StackObjective,
  type StackAccess,
  type StackPrices,
  type StackPriceId,
  type StackMove,
} from '../stack.ts'

export const MAX_BASE_STACK = 520
export const essences = { origin: 'essence', refined: 'refinedEssence', resplendent: 'resplendentEssence' } as const
export type Splittable = keyof typeof essences
export type SourceChoice = 'cheapest' | 'essences' | 'whole'
export type StackControls = {
  source?: Partial<Record<Splittable, SourceChoice>>
  limits?: StackPrices
  forceResplendent?: boolean
  dimCount?: number
  useDim?: boolean
  skip?: StackPriceId[]
}
export type StackRequest = {
  from: number
  to: number
  exact: boolean
  strategy: StackObjective
  stock: StackPrices
  access: StackAccess
  ownedOnly: boolean
}
export const defaultRequest: StackRequest = {
  from: 0,
  to: 300,
  exact: false,
  stock: {},
  access: {},
  ownedOnly: false,
  strategy: 'silver',
}
export type SilverBook = Partial<Record<string, number>>
export type BlackstarQuote = { tap: number; pri: number; pen: number; saleRate: number; permanent?: number }
export type StackSegment = {
  from: number
  to: number
  item: string
  count: number
  unit: number
  cost: number
  owned?: number
}
export type StackResult = {
  stack: number
  cost: number
  steps: StackSegment[]
  needed: Record<string, number>
  attempts: number
  sales: number
  rebuilds: number
  forced: number
  chanceToFinish: number
  restarted?: boolean
}
export function stackInputs(book: SilverBook, options: StackControls = {}) {
  const sources: Partial<Record<Splittable, string>> = {}
  const prices: StackPrices = {}
  for (const key of ['black', 'despair', 'primordial', 'faint', 'origin', 'refined', 'resplendent'] as const) {
    const value = book[key]
    if (value != null) prices[key] = value
    if (key === 'origin' || key === 'refined' || key === 'resplendent') {
      const option = options.source?.[key] ?? 'cheapest',
        id = essences[key],
        part = book[id]
      if (option === 'essences' || (option === 'cheapest' && part != null && 4 * part < (value ?? Infinity))) {
        prices[key] = part == null ? undefined : 4 * part
        sources[key] = id
      }
    }
  }
  for (const item of options.skip ?? []) delete prices[item]
  return { prices, sources }
}

type Walk = { first: number; stones: number; last: number; end: number; expected: number }
// The TET Blackstar route accumulates +0.02 percentage points per FS
// before adding the base chance. Keep that order at full precision. Rounding
// each attempt (or multiplying once) can move a multi-trillion budget by a silver.
function blackstarChances() {
  const values: number[] = []
  let bonus = 0
  for (let stack = 0; stack <= MAX_BASE_STACK + 5; stack++) {
    values.push((0.2 + bonus) / 100)
    bonus += 0.02
  }
  return values
}
const blackstarRates = blackstarChances()
const successAt = (n: number, permanent = 0) => blackstarRates[n + permanent]

// Each TET failure advances six. A PEN sale consumes the stack and starts another
// run. After 15 failures the guaranteed PEN preserves that stack. Try the
// attainable placements of a block of +1 stones before the 350 cutoff.
function highPath(
  start: number,
  target: number,
  seed: number,
  stone: number | undefined,
  black: BlackstarQuote | undefined,
  exact: boolean,
  force: boolean,
  objective: StackObjective,
  restart?: number,
  free = 0,
) {
  let best: Walk | undefined
  const tap = black?.tap ?? 0,
    net = black ? black.pen * black.saleRate - black.pri : 0
  const minStones = force ? Math.max(0, Math.min(350, target) - start) : 0
  for (let rolls = 0; rolls <= Math.ceil((target - start) / 6); rolls++) {
    const stones = Math.max(minStones, target - start - rolls * 6, 0)
    if ((!black && rolls) || (stone == null && stones > free)) continue
    const end = start + stones + rolls * 6
    if ((exact && end !== target) || end >= target + 6) continue
    const maxBefore = stones ? (force ? 0 : Math.min(rolls, Math.floor((350 - start - stones) / 6))) : 0
    for (let i = 0; i <= maxBefore; i++) {
      let total = seed,
        reach = 1,
        k = start
      for (let j = 0; j <= rolls; j++) {
        if (j === i) {
          total += Math.max(0, stones - free) * (stone ?? 0) * (restart == null ? 1 : reach)
          k += stones
        }
        if (j === rolls) break
        const p = successAt(k, black?.permanent)
        // From a prebuilt stack the first sale returns to the optimal route
        // from zero. For fresh stacks, solve the restart recurrence directly.
        if (restart == null) total = (total + tap - p * net) / (1 - p)
        else total += reach * (tap + p * (restart - net))
        reach *= 1 - p
        if ((j + 1) % 15 === 0 && j + 1 < rolls) total += (tap - net) * (restart == null ? 1 : reach)
        k += 6
      }
      const alt: Walk = { first: i, stones, last: rolls - i, end, expected: total }
      const actions = best ? rolls + stones - best.first - best.last - best.stones : 0
      if (!best || ((objective === 'actions' ? actions : 0) || total - best.expected || end - best.end || actions) < 0)
        best = alt
    }
  }
  return best
}

function segments(moves: StackMove[], sources: ReturnType<typeof stackInputs>['sources']) {
  return moves.flatMap(({ item, from, to, owned, count, cost }): StackSegment[] => {
    const alt = sources[item as Splittable]
    const units = (count - owned) * (alt ? 4 : 1)
    // A lower-stack devour takes one whole Origin. Only new purchases
    // can use the four-essence substitute, never a stone from inventory.
    if (!units) return [{ from, to, item, owned, count, cost, unit: 0 }]
    return [{ from, to, item: alt ?? item, owned, count: units + owned, unit: cost / units, cost }]
  })
}
function aggregate(rows: StackSegment[]) {
  const needed: Record<string, number> = {}
  for (const r of rows)
    if (!['taps', 'penSold', 'priBought', 'restart', 'rebuilt'].includes(r.item))
      needed[r.item] = (needed[r.item] ?? 0) + (r.count - (r.owned ?? 0))
  return needed
}
const baseResult = (stack: number, cost: number, steps: StackSegment[]): StackResult => ({
  stack,
  cost,
  steps,
  needed: aggregate(steps),
  attempts: 0,
  sales: 0,
  rebuilds: 0,
  forced: 0,
  chanceToFinish: 1,
})

export function stackRoute(
  request: StackRequest,
  options: StackControls,
  book: SilverBook,
  black?: BlackstarQuote,
): StackResult | undefined {
  const { from, to, stock, access, ownedOnly, exact, strategy } = request
  if (![from, to].every((v) => Number.isInteger(v) && v >= 0 && v <= MAX_BASE_STACK)) return
  if (from >= to) return baseResult(from, 0, [])
  const start = from < 100 ? 0 : from
  const { prices: input, sources } = stackInputs(book, options)
  const { prices, owned } = stackPolicy(input, stock, access, ownedOnly)
  // Older optimizer saves kept event items in owned stock. Once the new
  // source control is used it takes precedence, including an explicit Off.
  if (options.useDim) owned.dim = options.dimCount ?? 0
  else if (options.useDim === false) delete owned.dim
  for (const id of options.skip ?? []) delete owned[id]
  const limits = options.limits ?? {}
  const highTarget = to > 300
  const path =
    start < 300
      ? stackPath(start, Math.min(to, 300), prices, exact, owned, strategy, limits, true)
      : { stack: start, cost: 0, moves: [] }
  if (!path) return
  const steps = segments(path.moves, sources)
  const result = baseResult(path.stack, path.cost, steps)
  result.restarted = from > 0 && start === 0
  if (!highTarget) return result
  const fixed = options.forceResplendent ?? false
  const reset = start !== 0 || Object.values(owned).some((v) => v > 0)
  const fresh =
    reset && !ownedOnly
      ? stackRoute(
          { ...request, from: 0, stock: {}, access, ownedOnly: false },
          { ...options, useDim: false },
          book,
          black,
        )
      : undefined
  const offer = ownedOnly || (reset && !fresh) ? undefined : black
  const route = highPath(
    path.stack,
    to,
    path.cost,
    prices.resplendent,
    offer,
    exact,
    fixed,
    strategy,
    fresh?.cost,
    owned.resplendent,
  )
  if (!route) return
  let k = path.stack,
    reach = 1,
    forced = 0,
    rolls = 0
  const extra: StackSegment[] = []
  function run(n: number) {
    if (!n || !offer) return
    let amount = 0
    const before = k
    for (let j = 0; j < n; j++) {
      amount += reach
      reach *= 1 - successAt(k, offer.permanent)
      k += 6
      rolls++
      if (rolls % 15 === 0 && rolls < route!.first + route!.last) {
        amount += reach
        forced += reach
      }
    }
    extra.push({ from: before, to: k, item: 'taps', count: amount, unit: offer.tap, cost: amount * offer.tap })
  }
  run(route.first)
  if (route.stones) {
    const s = route.stones,
      hold = Math.min(s, owned.resplendent ?? 0)
    const n = (s - hold) * reach * (sources.resplendent ? 4 : 1)
    const item = sources.resplendent ?? 'resplendent'
    const unit = book[item] ?? 0
    if (hold)
      extra.push({
        from: k,
        to: k + hold,
        item: 'resplendent',
        count: hold * reach,
        unit: 0,
        cost: 0,
        owned: hold * reach,
      })
    if (n) extra.push({ from: k + hold, to: k + s, item, count: n, unit, cost: n * unit })
    k += s
  }
  run(route.last)
  const scale = reset ? 1 : 1 / reach
  for (const row of extra) {
    row.count *= scale
    row.cost *= scale
    if (row.owned) row.owned *= scale
  }
  const restarts = (1 - reach) * scale,
    sales = restarts + forced * scale
  const needed = aggregate([...steps, ...extra])
  if (offer && restarts) {
    if (reset && fresh) {
      for (const [id, n] of Object.entries(fresh.needed)) needed[id] = (needed[id] ?? 0) + n * restarts
    } else {
      for (const [id, n] of Object.entries(result.needed)) needed[id] += n * restarts
    }
    for (const [item, count, unit] of [
      ['penSold', sales, -offer.saleRate * offer.pen],
      ['priBought', sales, offer.pri],
      [reset ? 'restart' : 'rebuilt', restarts, reset ? fresh!.cost : path.cost],
    ] as const)
      extra.push({ item, count, unit, cost: count * unit, from: 0, to: 0 })
  }
  return {
    ...result,
    steps: [...steps, ...extra],
    stack: route.end,
    cost: route.expected,
    needed,
    rebuilds: restarts,
    attempts: extra.filter((e) => e.item === 'taps').reduce((s, e) => s + e.count, 0),
    sales,
    forced: forced * scale,
    chanceToFinish: reach,
  }
}

// One pass for the many goals required by the weekly planner. Keep stack quotes
// independent of the player's finite inventory and of the inventory-only mode.
export function stackQuoter(book: SilverBook, black?: BlackstarQuote, controls: StackControls = {}) {
  const { prices } = stackInputs(book, controls)
  const event = controls.useDim && !controls.skip?.includes('dim') ? (controls.dimCount ?? 0) : 0
  const capped = event > 0 || Object.keys(controls.limits ?? {}).length > 0
  const table = capped ? Array<number>(351).fill(Infinity) : stackPurchaseCosts(prices)
  if (capped) {
    table[0] = 0
    stackPath(0, 300, prices, false, { dim: event }, 'silver', controls.limits, true, table)
  }
  const restart: ((n: number) => number) | undefined = event
    ? stackQuoter(book, black, { ...controls, useDim: false })
    : undefined
  // At the direct-exchange boundary the enhancement estimator can use the
  // proportional price of a 110 stack. The route itself buys all 25 stones.
  for (let n = 299; n > 0; n--) table[n] = Math.min(table[n], table[n + 1])
  if (!capped && table[110] === table[100]) table[100] = (table[110] * 100) / 110
  const cache = new Map<number, number>()
  return (n: number) => {
    if (n <= 0) return 0
    if (n <= 300) return table[n]
    if (n > MAX_BASE_STACK || !Number.isFinite(table[300])) return Infinity
    if (!cache.has(n)) {
      const reset = restart?.(n)
      const offer = restart && !Number.isFinite(reset) ? undefined : black
      cache.set(
        n,
        highPath(300, n, table[300], prices.resplendent, offer, false, !!controls.forceResplendent, 'silver', reset)
          ?.expected ?? Infinity,
      )
    }
    return cache.get(n)!
  }
}

export function maximumReach(request: StackRequest, options: StackControls, book: SilverBook, black?: BlackstarQuote) {
  const next = { ...request, exact: false }
  let lo = request.from,
    hi = Math.min(MAX_BASE_STACK, request.to)
  while (hi > lo) {
    const mid = Math.ceil((hi + lo) / 2)
    if (stackRoute({ ...next, to: mid }, options, book, black)) lo = mid
    else hi = mid - 1
  }
  return lo
}
