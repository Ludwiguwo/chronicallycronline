import type { Step } from '@/features/enhance/gear'
import { materials, quote } from '@/features/enhance/prices'
import { chanceAt } from '@/features/enhance/simulation'
import { stackExchanges, stackItems, stackPurchaseCosts, type StackPrices } from '@/features/enhance/stack'
import { enhancementStage } from './enhancing'
import { marketId, pieceByKey, type Gear, type Piece } from './equipment'
import { lookupPiece, type QuoteBook } from './pricing'
import { itemName } from './railSources'

export type Cost = {
  label: string
  icon?: number
  value?: number
  detail?: string
  kind?: 'exchange' | 'upgrade'
  stacks?: number[]
  listed?: number
  reference?: boolean
}
type Exchange = { base: Piece; count: number; start: number; viaKharazad?: 9 | 10 }
type Path = Exchange & { steps: Step[] }

// The guest planner uses one regional PEN Blackstar benchmark per hand,
// including for classes whose own weapon has a different quote. The three
// base models cover all market weapons (including both Kunai and Shuriken).
// Keep this estimate separate from the price of an equipped Blackstar.
const exchangeWeapons = new Map<string, ReadonlyMap<number, string>>()
function blackstarListings(base: Piece) {
  if (!base.key.startsWith('bs-') || base.level !== 5) return
  const cached = exchangeWeapons.get(base.key)
  if (cached) return cached
  const gear = pieceByKey.get(base.key)
  const listings = new Map<number, string>()
  if (gear)
    for (const cls of Object.keys(gear.models ?? {})) {
      const id = marketId(gear, cls)
      if (id && !listings.has(id)) listings.set(id, cls)
    }
  exchangeWeapons.set(base.key, listings)
  return listings
}

export function exchangeIds(base: Piece, cls: string) {
  const listings = blackstarListings(base)
  if (listings) return listings.keys()
  const gear = pieceByKey.get(base.key)
  const id = gear && marketId(gear, cls)
  return id ? [id] : []
}

export function exchangeQuote(base: Piece, cls: string, book: QuoteBook) {
  const listings = blackstarListings(base)
  let best = lookupPiece(base, cls, book)
  let selected = cls
  if (listings)
    for (const [id, model] of listings) {
      const price = book.variants[id + ':' + best.level]
      if (price !== undefined && (best.price === undefined || price < best.price)) {
        best = lookupPiece(base, model, book)
        selected = model
      }
    }
  return { ...best, name: itemName(base, selected), benchmark: !!listings }
}

const edanaBases: Partial<Record<Gear['type'], string>> = {
  helmet: 'labreska',
  chest: 'fallen',
  gloves: 'dahn',
  shoes: 'ator',
}

// The Silver panel values these exchanges at the matching market stage.
// At NOV Kharazad, compare the direct PEN Deboreka exchange with continuing
// to enhance from the TET exchange. Cheap Cron Stones can change the winner.
function exchanges(g: Gear, level: number): Exchange[] {
  if (g.family === 'Sovereign') return [{ base: { key: 'bs-' + g.type, level: 5 }, count: 2, start: 0 }]
  if (g.family === 'Edana') {
    const key = edanaBases[g.type]
    return key ? [{ base: { key, level: 4 }, count: 1, start: 0 }] : []
  }
  const key = 'deb-' + g.type
  if (g.family === 'Ekleta') {
    // NOV Kharazad exchanges for Base Ekleta. DEC exchanges directly for
    // TET, skipping four taps. Both can start from either Deboreka grade.
    const paths: Exchange[] = [
      { base: { key, level: 5 }, count: 1, start: 0 },
      { base: { key, level: 4 }, count: 1, start: 0, viaKharazad: 9 },
    ]
    if (level >= 4) {
      for (const grade of [5, 4]) paths.push({ base: { key, level: grade }, count: 1, start: 4, viaKharazad: 10 })
    }
    return paths
  }
  if (g.family !== 'Kharazad' || level < 5) return []
  const paths = [{ base: { key, level: 4 }, count: 1, start: 5 }]
  if (level >= 9) paths.unshift({ base: { key, level: 5 }, count: 1, start: 9 })
  return paths
}

// Published Edana stack examples and the gear planner use different values
// at high grades. Keep these observed planning rates local to Silver.
const edanaRates = [5.3, 2.95, 1.65, 1.1, 0.595, 0.238, 0.19, 0.156, 0.0705, 0.04585]
export function planningStep(g: Gear, level: number, step: Step) {
  return g.family === 'Edana' ? { ...step, base: edanaRates[level] } : step
}
export function enhancementPaths(g: Gear | undefined, p: Piece, cls: string): Path[] {
  if (!g || p.price !== undefined || marketId(g, cls)) return []
  const gear = g.family === 'Sovereign' ? pieceByKey.get('sov-' + g.type) : g
  return exchanges(g, p.level).flatMap((path) => {
    const steps: Step[] = []
    if (path.viaKharazad) {
      const base = pieceByKey.get('kh-' + g.type)
      for (let level = path.base.level === 5 ? 9 : 5; level < path.viaKharazad; level++) {
        const stage = enhancementStage(base, { key: base!.key, level })
        if (!stage) return []
        steps.push(stage.step)
      }
    }
    for (let level = path.start; level < p.level; level++) {
      const stage = enhancementStage(gear, { ...p, level })
      // An unprotected downgrade would need a separate recovery path.
      if (!stage || (stage.step.drop && !stage.step.cron)) return []
      steps.push(planningStep(g, level, stage.step))
    }
    return [{ steps, ...path }]
  })
}

// The observed Silver estimates use the exchange grades and ten-stack
// intervals above them. In particular 45 is a real Black Stone exchange.
// The Gear Planner valuation samples the original 20+ exchanges only.
const minExchange = 20
const exchangeGrades = new Set(stackExchanges.filter((r) => r.stack >= minExchange).map(({ stack }) => stack))
const lastExchange = Math.max(...exchangeGrades)
const interval = 10
type StackQuote = { stack: number; cost: number }
const noStack = [{ stack: 0, cost: 0 }]

function startingStacks(book: QuoteBook) {
  const prices: StackPrices = {}
  for (const key of stackItems) {
    // The guest Silver calculator ignores Dim Origin, even with an explicit
    // free quote. The separate stack planner still accepts it and owned stock.
    if (key === 'dim') continue
    const { value } = quote(key, book.manual ?? {}, book.prices)
    if (value !== undefined) prices[key] = value
  }
  const costs = stackPurchaseCosts(prices, minExchange)
  const options: StackQuote[] = []
  const samples: StackQuote[] = []
  let lowest = Infinity
  for (let stack = costs.length - 1; stack >= 0; stack--) {
    const cost = costs[stack]
    // Keep only attainable stacks that improve on the cost of a higher one.
    if (cost < lowest) {
      options.push({ stack, cost })
      lowest = cost
    }
    // An Origin can overshoot a sampled target. Charge the least expensive
    // way to reach at least that target, but score the target's own chance.
    if (
      Number.isFinite(lowest) &&
      (!stack || exchangeGrades.has(stack) || (stack > lastExchange && stack % interval === 0))
    ) {
      samples.push({ stack, cost: lowest })
    }
  }
  return { options, samples }
}

// Inferred from repeated material price changes in the guest planner.
// Refine each of the two cheapest samples independently. Stacks between
// distant winners are not all candidates. See gear-stack-checks.json.
function nearbyStacks(
  { samples, options }: ReturnType<typeof startingStacks>,
  evaluate: (quote: StackQuote) => number,
) {
  let first = 0,
    second = 0,
    best = Infinity,
    next = Infinity
  for (const sample of samples) {
    const value = evaluate(sample)
    if (value < best) {
      second = first
      next = best
      first = sample.stack
      best = value
    } else if (value < next) {
      second = sample.stack
      next = value
    }
  }
  return options.filter(({ stack }) => Math.abs(stack - first) <= interval || Math.abs(stack - second) <= interval)
}

export type PriceStep = Pick<
  Step,
  'base' | 'fixed' | 'softcapRate' | 'pity' | 'failGain' | 'cron' | 'material' | 'count' | 'durability'
>
export type Estimate = { value: number; missing: string[]; excluded?: string; stack: number; protected: boolean }

// Count only paid taps. The Ancient Anvil tap is free in the guest Silver
// estimate. Raw attempts stay at the original stack. Protected attempts can
// gain stacks after a failure. A pity value of zero means no guaranteed tap.
function paidAttempts(step: PriceStep, stack: number, protect: boolean) {
  const p = chanceAt(step, stack) / 100
  if (p === 1) return 1
  if (!protect || !step.failGain || step.fixed) return step.pity ? (1 - (1 - p) ** step.pity) / p : 1 / p
  let reach = 1,
    attempts = 0
  for (let n = 0; (!step.pity || n < step.pity) && reach > 1e-14; n++) {
    attempts += reach
    reach *= 1 - chanceAt(step, stack + n * step.failGain) / 100
  }
  return attempts
}

export function upgradeLine(results: Estimate[], listed?: number): Cost {
  const crons = results.filter((result) => result.protected).length
  const raw = results.length - crons
  const method = raw && crons ? 'Raw ×' + raw + ' / Cron ×' + crons : raw ? 'Raw' : 'Cron'
  const omitted = new Set(results.flatMap((result) => (result.excluded ? [result.excluded] : [])))
  const detail = method + (omitted.size ? ' · Excludes ' + [...omitted].join(', ') : '')
  return {
    kind: 'upgrade',
    label: 'Avg. enhance cost',
    value: Math.round(results.reduce((sum, result) => sum + result.value, 0)),
    detail,
    stacks: results.map((result) => result.stack),
    listed,
  }
}

// Local to one quote book. Matching weapons or accessory pairs reuse the
// same stack search. No computed costs persist across regions or overrides.
export function enhancementEstimator(book: QuoteBook) {
  const unit = (key: string) => quote(key, book.manual ?? {}, book.prices)
  const cron = unit('cron'),
    memory = unit('memory')
  let stacks: ReturnType<typeof startingStacks> | undefined
  const calculated = new Map<string, Estimate>()
  // Ordinary market items price the previous grade again on each raw
  // failure. Exchanges and non-destructive lines only add the tap cost.
  function estimateStep(step: PriceStep, replaceOnFailure?: number): Estimate {
    const key = JSON.stringify([step, replaceOnFailure])
    const previous = calculated.get(key)
    if (previous) return previous
    const omit =
      (step.material === 'edana' && book.manual?.piece === undefined && book.manual?.edana === undefined) ||
      (step.material === 'dawnStone' && book.manual?.dawnStone === undefined) ||
      (step.material === 'chaotic' &&
        ['chaotic', 'flawless', 'pure'].every((key) => book.manual?.[key] === undefined)) ||
      (step.material === 'flawless' && book.manual?.flawless === undefined && book.manual?.pure === undefined)
    const material = omit || !step.count ? { value: 0, missing: [] } : unit(step.material)
    const repair = step.durability && step.base < 100
    const missing = [...material.missing, ...(repair ? memory.missing : [])]
    const estimate: Estimate = {
      value: Infinity,
      missing,
      excluded: omit ? materials[step.material]?.name : undefined,
      stack: 0,
      protected: false,
    }
    const methods = step.cron ? (replaceOnFailure === undefined ? [true] : [false, true]) : [false]
    for (const protect of methods) {
      const perTap = step.count * (material.value ?? 0) + (protect ? step.cron * (cron.value ?? 0) : 0)
      const perFailure = step.durability * (memory.value ?? 0) + (protect ? 0 : (replaceOnFailure ?? 0))
      const evaluate = ({ stack, cost }: StackQuote) => {
        const attempts = paidAttempts(step, stack, protect)
        return cost + attempts * perTap + Math.max(0, attempts - 1) * perFailure
      }
      const options = step.fixed ? noStack : nearbyStacks((stacks ??= startingStacks(book)), evaluate)
      for (const option of options) {
        if (option.cost + perTap >= estimate.value) continue
        const value = evaluate(option)
        if (value < estimate.value) {
          estimate.value = value
          estimate.stack = option.stack
          estimate.protected = protect
        }
      }
    }
    calculated.set(key, estimate)
    return estimate
  }

  function estimatePath(path: Path, cls: string): Cost[] {
    const { price, name, benchmark } = exchangeQuote(path.base, cls, book)
    const detailBase =
      (path.count > 1 ? path.count + ' × ' : '') +
      (path.base.level === 5 ? 'PEN ' : 'TET ') +
      name +
      (benchmark && price !== undefined ? ' · Lowest regional quote' : '') +
      (path.viaKharazad === 10 ? ' · DEC Kharazad → TET Ekleta' : '')
    const lines: Cost[] = [
      {
        kind: 'exchange',
        label: 'Base item cost',
        value: price === undefined ? undefined : path.count * price,
        detail: detailBase,
      },
    ]
    if (!path.steps.length) return lines
    const results = path.steps.map((step) => estimateStep(step))
    const missing = new Set(results.flatMap((result) => result.missing))
    lines.push(upgradeLine(results))
    for (const key of missing) lines.push({ label: materials[key]?.name ?? key })
    return lines
  }
  return Object.assign(estimatePath, { step: estimateStep })
}
