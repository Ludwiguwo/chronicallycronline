import { normalizedItem, ruleValue, type PriceRule } from '../dropModel'
import type { PriceCatalog } from '../dropCatalog'
import type { Loot, Region, Session } from '../session'
import { dropByKey, dropForKey, lookupItem, trashPrice, type TrackerDrop, type TrackerSpot } from './locations'
import observedValues from './data/values.json'
import priceData from './data/rates.json'
import publishedFormulas from './data/formulas.json'

export const observedAt = Date.UTC(2026, 11, 30, 12, 15)
export const sessionValues = observedValues as Record<string, number>
export type Rate = [id: number, price: number, tax: boolean, grade: number]
export const rates = priceData as unknown as Record<string, Rate>
export type FormulaToken = string | [key: string, displayedPrice: string]
export const formulas = publishedFormulas as unknown as Record<string, [displayed: string, formula: FormulaToken[]]>
const observedComponents = new Map<string, number>()
const magnitude: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }
export function unitValue(raw: string) {
  const match = raw
    .trim()
    .replace(/[, ]/g, '')
    .match(/^(-?\d+(?:\.\d+)?)([kmbt]?)$/i)
  return match ? Number(match[1]) * (magnitude[match[2].toUpperCase()] || 1) : NaN
}
for (const [, tokens] of Object.values(formulas))
  for (const token of tokens) {
    if (typeof token !== 'string') observedComponents.set(token[0], unitValue(token[1]))
  }
export function concisePrice(n: number): string {
  if (n < 0) return '-' + concisePrice(-n)
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(Math.round(n))
}

/** The seventy-two published expressions contain only arithmetic and these
 * reductions. Tokens are data. A missing input propagates to the result. */
export function priceExpression(tokens: FormulaToken[], lookup: (key: string) => number | undefined) {
  let index = 0
  function atom(): number {
    const term = tokens[index++]
    if (term === undefined) return NaN
    if (typeof term !== 'string') return lookup(term[0]) ?? NaN
    if (term === '−') return -atom()
    if (!term.endsWith('(')) return unitValue(term)
    const args = [sum()]
    while (tokens[index] === ',') {
      index++
      args.push(sum())
    }
    if (tokens[index++] !== ')') return NaN
    switch (term) {
      case '(':
        return args.length === 1 ? args[0] : NaN
      case 'max(':
        return Math.max(...args)
      case 'min(':
        return Math.min(...args)
      case 'avg(':
        return args.reduce((a, b) => a + b) / args.length
      case 'round(':
        return Math.round(args[0])
      case 'floor(':
        return Math.floor(args[0])
      default:
        return NaN
    }
  }
  function product() {
    let result = atom()
    while (tokens[index] === '×' || tokens[index] === '÷') {
      const op = tokens[index++],
        operand = atom()
      result = op === '×' ? result * operand : result / operand
    }
    return result
  }
  function sum() {
    let result = product()
    while (tokens[index] === '+' || tokens[index] === '−') {
      const op = tokens[index++],
        operand = product()
      result = op === '+' ? result + operand : result - operand
    }
    return result
  }
  const result = sum()
  return index === tokens.length && Number.isFinite(result) && Math.abs(result) <= 1e13 ? Math.floor(result) : undefined
}

export type UnitQuote = {
  price: number
  tax: boolean
  source: string
  asOf?: number
  marketId: number
  rule?: PriceRule
  approximate?: boolean
}
export type VariantPrices = Map<string, { price: number; asOf: number; source: string }>
const byId = new Map(Object.entries(rates).map(([key, [id]]) => [id, key]))
export function trackerItem(id: number) {
  return dropByKey.get(byId.get(id) ?? '')
}
export function baseKey(drop: TrackerDrop) {
  return drop.key.split('_')[0]
}
export function quoteBook(region: Region, rules: PriceRule[], market?: PriceCatalog, variants?: VariantPrices) {
  const manualById = new Map(rules.filter((row) => row.enabled && row.id).map((rule) => [rule.id, rule]))
  const manualByName = new Map(rules.filter((row) => row.enabled).map((rule) => [normalizedItem(rule.item), rule]))
  const cache = new Map<string, UnitQuote>()
  function priceFor(drop: TrackerDrop, baseOnly = false, parents = new Set<string>()): UnitQuote {
    const key = baseKey(drop)
    const mapKey = drop.key + (baseOnly ? '/base' : '')
    if (!parents.size && cache.has(mapKey)) return cache.get(mapKey)!
    const ref = rates[key]
    const exact = sessionValues[key]
    const reference = Number.isFinite(exact) ? exact : ref?.[1]
    const expense = reference < 0
    const trade = drop.level ? undefined : market?.match({ id: drop.marketId, item: drop.base })
    const marketId = drop.level ? 0 : drop.marketId || trade?.id || 0
    const formula = formulas[key]
    const vendor = trashPrice(drop)
    const guess = manualById.get(marketId) ?? manualByName.get(normalizedItem(drop.name))
    const rule = !baseOnly && guess && (!guess.id || !marketId || guess.id === marketId) ? guess : undefined
    const variant = drop.level ? variants?.get(drop.marketId + ':' + drop.level) : undefined
    const marketPrice = variant?.price ?? trade?.basePrice
    const marketTime = variant?.asOf ?? market?.quote?.asOf
    const marketSource = variant?.source ?? market?.quote?.source
    const snapshot = region === 'EU' || (!marketId && !drop.level && !formula && (!ref || !ref[2]))
    const newer = marketPrice !== undefined && (!snapshot || (marketTime ?? 0) > observedAt)
    const defaultTax = !expense && (ref?.[2] ?? (vendor === undefined && !!(marketId || drop.level)))
    const tax = rule?.tax ?? defaultTax
    function result(price: number, source: string, asOf?: number, approximate = false) {
      const value = { price, tax: price < 0 ? false : tax, source, marketId, rule, asOf, approximate }
      if (!parents.size) cache.set(mapKey, value)
      return value
    }
    if (rule && !rule.taxOnly)
      return result(
        (expense ? -1 : 1) * ruleValue(rule),
        rule.kind === 'manual' ? 'Custom price' : 'Custom recipe',
        rule.updatedAt,
      )
    if (drop.name === 'Silver') return result(1, 'Silver')
    const gold = drop.name.match(/^Gold Bar ([\d,]+)G$/)
    if (gold) return result(Number(gold[1].replaceAll(',', '')) * 100000, 'Gold bar exchange')
    if (vendor && (reference === undefined || vendor === reference)) return result(vendor, 'NPC vendor')
    if (formula && !parents.has(key)) {
      const seen = new Set([...parents, key])
      let changed = false,
        approximate = false,
        latest = 0
      const calc = priceExpression(formula[1], (code) => {
        const ingredient = dropByKey.get(code)
        if (!ingredient) return undefined
        const part = priceFor(ingredient, baseOnly, seen)
        changed ||= !!part.rule || (!!part.asOf && part.asOf > observedAt)
        approximate ||= !!part.approximate
        latest = Math.max(latest, part.asOf ?? 0)
        // Some consumption recipes subtract the item's own positive market
        // quote. The sign of a recorded session cost belongs to the result.
        return part.source === 'Unpriced' ? undefined : code === key ? Math.abs(part.price) : part.price
      })
      if (
        calc !== undefined &&
        (changed || region !== 'EU' || (reference === undefined && concisePrice(calc) === formula[0]))
      )
        return result(calc, 'Drop formula', latest || undefined, approximate)
      if (region === 'EU' && !changed && Number.isFinite(unitValue(formula[0])))
        return result(reference ?? unitValue(formula[0]), 'Drop formula', observedAt, exact === undefined)
    }
    if (exact === 0 && region === 'EU') return result(0, 'Tracker value', observedAt)
    if (marketPrice && newer)
      return result(expense ? -marketPrice : marketPrice, marketSource || 'Central Market', marketTime)
    if (exact !== undefined && snapshot && !parents.has(key))
      return result(exact, marketId || drop.level ? 'EU tracker price' : 'Tracker value', observedAt)
    if (ref && snapshot && !parents.has(key))
      return result(ref[1], ref[2] ? 'EU tracker price' : 'Tracker value', observedAt, true)
    const component = observedComponents.get(key)
    if (region === 'EU' && component !== undefined && Number.isFinite(component))
      return result(component, 'EU formula input', observedAt, true)
    if (marketPrice) return result(marketPrice, marketSource || 'Central Market', marketTime)
    if (vendor) return result(vendor, 'NPC vendor')
    return result(0, 'Unpriced')
  }
  function loot(drop: TrackerDrop, quantity: number, baseOnly = false): Loot {
    const q = priceFor(drop, baseOnly)
    return {
      dropKey: drop.key,
      item: drop.name,
      id: q.marketId,
      quantity,
      price: Math.abs(q.price),
      channel: q.price < 0 ? 'cost' : q.tax ? 'market' : 'vendor',
      ...(!q.price && sessionValues[baseKey(drop)] === 0 ? { knownZero: true } : {}),
      ...(q.asOf ? { quote: { source: q.source.slice(0, 120), region, asOf: q.asOf } } : {}),
    }
  }
  function current(s: Session, spot: TrackerSpot): Session {
    if (s.region !== region) return s
    const trash = spot.trash && priceFor(spot.trash)
    const canChangeTrash = trash && trash.price > 0
    const lines = s.loot.map((l) => {
      if (l.channel === 'keep') return l
      const drop = l.dropKey ? dropForKey(l.dropKey) : lookupItem(l.item)
      if (!drop || (l.id && drop.marketId && l.id !== drop.marketId)) return l
      const value = priceFor(drop)
      if (value.source === 'Unpriced' || (!value.price && l.price > 0)) return l
      const line = loot(drop, l.quantity)
      return { ...line, pass: l.pass, channel: l.channel === 'cost' ? ('cost' as const) : line.channel }
    })
    return {
      ...s,
      price: canChangeTrash ? trash.price : s.price,
      tracker: canChangeTrash ? { ...s.tracker, trashTax: trash.tax } : s.tracker,
      loot: lines,
    }
  }
  return { priceFor, loot, current, region }
}
export type PriceBook = ReturnType<typeof quoteBook>
