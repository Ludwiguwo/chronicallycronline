import { normalizedItem, type PriceTerm, type PriceFormula } from './dropModel'
import { dropIcons } from './dropIcons'
import type { Loot, Region } from './session'

export type Item = { id: number; name: string; basePrice: number }
export type Quote = { asOf: number; source: string }
export type Catalog = Quote & { data: Item[]; stale?: boolean }
export const baseItems: Item[] = [
  { id: 721003, name: 'Caphras Stone', basePrice: 0 },
  { id: 16001, name: 'Black Stone', basePrice: 0 },
  { id: 768160, name: 'Sealed Black Magic Crystal', basePrice: 0 },
  { id: 44195, name: 'Memory Fragment', basePrice: 0 },
  { id: 40228, name: 'Scroll Written in Ancient Language', basePrice: 0 },
  { id: 4999, name: 'Black Gem Fragment', basePrice: 0 },
  { id: 4998, name: 'Sharp Black Crystal Shard', basePrice: 0 },
  { id: 5000, name: 'Black Gem', basePrice: 0 },
  { id: 5960, name: 'Trace of Nature', basePrice: 0 },
  { id: 4605, name: 'Log', basePrice: 0 },
  { id: 4006, name: 'Rough Stone', basePrice: 0 },
  { id: 795, name: 'Frenzy Draught', basePrice: 0 },
  { id: 9692, name: 'Simple Cron Meal', basePrice: 0 },
  { id: 9691, name: 'Seafood Cron Meal', basePrice: 0 },
]
export function validPrice(n: number) {
  return Number.isSafeInteger(n) && n > 0 && n <= 10_000_000_000_000
}
export function validQuote(data: Quote) {
  return (
    typeof data?.source === 'string' &&
    data.source.trim().length > 0 &&
    !/[\x00-\x1f\x7f]/.test(data.source) &&
    data.source.length <= 120 &&
    Number.isSafeInteger(data.asOf) &&
    data.asOf >= Date.UTC(2000, 0, 1) &&
    data.asOf <= Date.UTC(2200, 0, 1)
  )
}
export function catalogItem(item: Item) {
  return (
    typeof item?.name === 'string' &&
    item.name.trim().length > 0 &&
    !/[\x00-\x1f\x7f]/.test(item.name) &&
    item.name.length <= 96 &&
    Number.isInteger(item.id) &&
    item.id > 0 &&
    item.id < 1e9 &&
    validPrice(item.basePrice)
  )
}
export type NamedDrop = Pick<Loot, 'item' | 'id'>

type DropItem = Pick<Item, 'id' | 'name'> & { basePrice?: number }
export function indexCatalog(catalog?: Catalog, reference: Pick<Item, 'id' | 'name'>[] = []) {
  const names = new Map<string, DropItem>()
  const byId = new Map<number, DropItem>()
  for (const [name, id] of Object.entries(dropIcons)) byId.set(id, { name, id })
  for (const item of baseItems) byId.set(item.id, item)
  // Strip any extra fields. A reference can establish identity only.
  if (!catalog) for (const { id, name } of reference) byId.set(id, { id, name })
  for (const item of catalog?.data ?? []) byId.set(item.id, item)
  const items = Array.from(byId.values())
  const duplicateNames = new Set<string>()
  for (const item of items) {
    const key = normalizedItem(item.name)
    if (names.has(key)) duplicateNames.add(key)
    else names.set(key, item)
  }
  // An exact ID is required for items with a shared display name.
  for (const key of duplicateNames) names.delete(key)
  const quote = catalog ? { asOf: catalog.asOf, source: catalog.source } : undefined
  function match({ id, item }: NamedDrop) {
    return id ? byId.get(id) : names.get(normalizedItem(item))
  }
  function term({ id, item }: NamedDrop, units = 1): PriceTerm {
    const found = match({ id, item })
    return {
      item: found?.name ?? item,
      id: found?.id ?? id,
      units,
      price: found?.basePrice ?? 0,
      ...(found?.basePrice && quote ? { quote } : {}),
    }
  }
  function marketLine(drop: NamedDrop, region: Region): Loot {
    const { units: quantity, quote, ...rest } = term(drop)
    return { ...rest, channel: 'market', quantity, ...(quote ? { quote: { ...quote, region } } : {}) }
  }
  return { items, names, duplicateNames, byId, match, term, marketLine, quote, stale: catalog?.stale === true }
}

export type PriceCatalog = ReturnType<typeof indexCatalog>

export function isCustomQuote(source?: string) {
  return source === 'Custom price' || source === 'Custom recipe'
}

/** A second click should increment only a matching stack. A different price
 * snapshot or treatment must not silently replace an older saved unit value. */
export function addToLoot(loot: Loot[], line: Loot) {
  const same = loot.findIndex(
    (l) =>
      l.id === line.id &&
      normalizedItem(l.item) === normalizedItem(line.item) &&
      l.channel === line.channel &&
      !!l.pass === !!line.pass &&
      l.price === line.price &&
      l.quote?.source === line.quote?.source &&
      l.quote?.region === line.quote?.region &&
      l.quote?.asOf === line.quote?.asOf,
  )
  if (same !== -1) return loot.map((l, i) => (i === same ? { ...l, quantity: l.quantity + line.quantity } : l))
  if (loot.length >= 80) return null
  return [...loot, line]
}

export function asCost(line: Loot, market: PriceCatalog, region: Region): Loot {
  if (!isCustomQuote(line.quote?.source)) return { ...line, channel: 'cost', pass: undefined }
  const { price, quote } = market.marketLine(line, region)
  return { ...line, price, quote, channel: 'cost', pass: undefined }
}

export type RecipeGuide = {
  item: string
  units: number
  output: string
  method: string
  citation: number
  date: string
  extra?: [string, number][]
  fees?: number
  note?: string
  outputUnits?: number
}
const flame = (kind: string, units = 100): RecipeGuide => ({
  item: 'Embers of ' + kind,
  output: 'Flame of ' + kind,
  units,
  method: 'Heating',
  citation: 160,
  date: '9 Sep 2026',
})

/** Conversion quantities from the dated Pearl Abyss PC NA/EU guides. There are
 * no fixed prices. Users supply any missing unit values before saving a rule. */
export const recipeGuides: RecipeGuide[] = [
  flame('Despair'),
  flame('Frost'),
  flame('Hongik', 500),
  flame('Resonance'),
  {
    item: 'Limbo Star',
    units: 100,
    output: 'Deboreka Ring',
    method: 'Manufacture',
    citation: 348,
    date: '28 Nov 2025',
  },
  {
    item: 'Crystallized Despair',
    units: 1,
    output: 'Embers of Hongik',
    outputUnits: 2,
    method: 'Hyunyong exchange',
    citation: 160,
    date: '9 Sep 2026',
  },
]

export type Purification = 'gem' | 'crystal' | 'npc'
/** Pearl Abyss, Artifacts & Lightstones, 1 Oct 2026. A bonus lightstone is
 * possible during alchemy but its probability is not part of this estimate. */
export function lightstoneGuides(choice: Purification): RecipeGuide[] {
  return [
    ['Fire', 'Flame', 'Clear Liquid'],
    ['Earth', 'Earth', 'Pure Powder'],
    ['Wind', 'Rifts', 'Clear Liquid'],
    ['Flora', 'Time', 'Pure Powder'],
  ].map(([element, powder, reagent]) => ({
    item: 'Imperfect Lightstone of ' + element,
    output: 'Purified Lightstone of ' + element,
    units: 1,
    method: choice === 'npc' ? 'Dalishain exchange' : 'Guru 1 alchemy',
    citation: 250,
    date: '1 Oct 2026',
    fees: choice === 'npc' ? 20_000_000 : 0,
    extra:
      choice === 'npc'
        ? []
        : [
            [choice === 'gem' ? 'Black Gem Fragment' : 'Magical Lightstone Crystal', 10],
            ['Black Stone', 10],
            ['Powder of ' + powder, 50],
            [reagent + ' Reagent', 50],
          ],
    note:
      choice === 'npc'
        ? 'Includes the 20,000,000 silver purification fee.'
        : 'Assumes one successful purification and excludes any bonus lightstone.',
  }))
}

export function componentTemplate(guide: RecipeGuide, catalog: PriceCatalog) {
  const named = (item: string) => ({ item, id: 0 })
  const target = catalog.term(named(guide.item))
  const formula: PriceFormula = {
    method: 'component',
    quantity: guide.units,
    fees: guide.fees ?? 0,
    terms: [
      catalog.term(named(guide.output), guide.outputUnits),
      ...(guide.extra ?? []).map(([name, units]) => catalog.term(named(name), units)),
    ],
  }
  return { item: target.item, id: target.id, formula }
}

export function pendingPrices(loot: Loot[], market: PriceCatalog, apply: (l: Loot) => Loot) {
  const local = new Map<Loot, Loot>()
  const pending = new Map<Loot, number>()
  for (const line of loot) {
    if (line.price || line.channel === 'keep') continue
    const id = line.id || market.match(line)?.id || 0
    const updated = apply({ ...line, id })
    if (updated.price) local.set(line, updated)
    else if (id && (line.channel === 'market' || line.channel === 'cost')) pending.set(line, id)
  }
  const ids = [...new Set(pending.values())]
  const count = local.size + pending.size
  function fill(region: Region, data?: Quote & { prices: Record<string, number> }) {
    let changed = 0
    const rows = loot.map((line) => {
      const custom = local.get(line)
      if (custom) {
        changed++
        return custom
      }
      const id = pending.get(line)
      if (!id || !data || !validQuote(data) || !validPrice(data.prices?.[id])) return line
      changed++
      return { ...line, id, price: data.prices[id], quote: { region, source: data.source, asOf: data.asOf } }
    })
    return { rows, changed }
  }
  return { count, ids, fill, custom: local.size }
}
