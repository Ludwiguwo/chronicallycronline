import { materials, materialIcon } from '../prices.ts'
import { benchItems, type Item } from './items.ts'
import { choices, choiceIcon, stackNames, type Choice } from './catalog.ts'
import { polishing } from './polishing.ts'
import { growth, stoneId, stoneName, types } from './alchemy.ts'
import { sample } from './examples.ts'
import type { SilverBook } from './stackCost.ts'

export const manualMarkets = ['ASIA', 'cEU', 'cNA', 'cASIA'] as const
export const pricingModes = ['region', 'example', ...manualMarkets] as const
export type PricingMode = (typeof pricingModes)[number]
export const stackKeys = [...stackNames, 'pri', 'pen', 'memory', 'flawless', 'valksCry']
export const stoneKeys = ['ether', 'oquilla', 'sharp']
export type Resource = {
  name: string
  icon?: number
  item?: number
  grade?: number
  fixed?: number
  recipe?: Record<string, number>
  basis?: string
  sampleKey?: string
}
export const resources: Record<string, Resource> = {}
for (const [id, m] of Object.entries(materials))
  resources[id] = {
    name: m.name,
    icon: materialIcon(m),
    item: m.item,
    recipe: m.recipe,
    fixed: m.vendor ?? m.reference,
    basis: m.vendor != null ? 'Vendor' : m.reference != null ? 'Reference' : undefined,
  }
Object.assign(resources, {
  essence: { name: 'Essence of Devouring', item: 65323 },
  refinedEssence: { name: 'Refined Essence of Devouring', item: 767338 },
  resplendentEssence: { name: 'Resplendent Essence of Devouring', item: 767347 },
  originCrystal2: { name: 'Desperate Crystal of Origin', icon: 761801, fixed: 1e7, basis: 'Vendor' },
  originCrystal3: { name: 'Distorted Crystal of Origin', item: 761802 },
  originCrystal4: { name: 'Silent Crystal of Origin', item: 761803 },
  ether: { name: 'Faint Essence of Aether', fixed: 1e7, basis: 'Reference' },
  oquilla: { name: 'Oquilla Piece of the Old Moon', fixed: 5e7, basis: 'Vendor' },
  evergreenShard: { name: 'Evergreen Shard', item: 821469 },
  tidal: { name: 'Tidal Black Stone', fixed: 3e6, basis: 'Reference' },
  coral: { name: 'Sunset Coral Essence', fixed: 0, basis: 'Unvalued' },
  sunset: { name: 'Sunset Tidal Black Stone', recipe: { tidal: 100, coral: 1 } },
  pri: { name: 'PRI Blackstar Longsword', item: 715001, grade: 16 },
  pen: { name: 'PEN Blackstar Longsword', item: 715001, grade: 20 },
  stacks: { name: 'Failstack acquisition' },
  taps: { name: 'TET Blackstar attempts', icon: 715001 },
  penSold: { name: 'PEN sale after tax', icon: 715001 },
  priBought: { name: 'Replacement PRI', icon: 715001 },
  restart: { name: 'Rebuild from zero' },
  rebuilt: { name: 'Replace lost stacks' },
} satisfies Record<string, Resource>)
resources.pure.fixed = 76250
resources.pure.basis = 'Reference'
resources.dawnStone.fixed = 3e7
resources.dawnStone.basis = 'Reference'

export { choiceIcon } from './catalog.ts'
for (const c of choices) {
  const blackstar = c.family === 'sovereign'
  const item = blackstar ? [715001, 731101, 735001][c.index] : c.market || undefined
  const unvalued = !item && c.example === 0
  resources[c.base] = {
    name: c.label + ' · base',
    icon: choiceIcon(c),
    item,
    grade: blackstar ? 20 : undefined,
    basis: blackstar ? 'PEN Blackstar basis' : unvalued ? 'Unvalued' : undefined,
    fixed: unvalued ? 0 : undefined,
  }
}
// Progression and its recommendation are shared by slot. Purchasing a base
// item and sacrificing a duplicate must still use that item's own quote.
const specific = new Map<Item, Choice>()
for (const item of benchItems) {
  const c = item.choice
  if (!c || item.legacy || c.family === 'carrack') continue
  const sovereign = c.family === 'sovereign'
  const counterpart = sovereign
    ? benchItems.find((i) => i.name === item.name.replace(/^Sovereign /, 'Blackstar ') && i.subtype === item.subtype)
    : undefined
  const market = sovereign ? counterpart?.market : item.market
  if (!market || market === resources[c.base]?.item) continue
  const base = 'equipment-' + market + (sovereign ? '-pen' : '')
  resources[base] = {
    name: sovereign ? 'PEN ' + counterpart!.name + ' · basis' : item.name + ' · base',
    icon: counterpart?.icon ?? item.icon,
    item: market,
    grade: sovereign ? 20 : undefined,
    sampleKey: c.base,
  }
  specific.set(item, { ...c, base })
}
export function equipmentChoice(c: Choice, item?: Item) {
  return item?.choice === c ? (specific.get(item) ?? c) : c
}
for (const t of types) {
  for (const [item, name] of polishing[t]) resources['polish' + item] = { name, item }
  growth.forEach((g, i) => {
    const item = stoneId(t, i)
    resources['stone' + item] = { name: g.name + ' · ' + stoneName(t), item }
  })
}
export const resourceName = (id: string) => resources[id]?.name ?? id
export const resourceIcon = (id: string) => resources[id]?.icon ?? resources[id]?.item ?? 0
export function keysFor(c: Choice) {
  return [
    c.base,
    ...new Set(
      c.steps
        .flatMap((r) => [r.material, ...(r.repairs ? ['memory'] : []), ...(r.crons ? ['cron'] : [])])
        .filter(Boolean),
    ),
    ...(c.family === 'slumbering' ? ['originCrystal2', 'originCrystal3', 'originCrystal4'] : []),
    ...(c.steps.every((r) => r.fixed) ? [] : stackKeys),
  ]
}
export function expandKeys(keys: string[]) {
  const set = new Set<string>()
  const add = (id: string) => {
    if (set.has(id) || !Object.hasOwn(resources, id)) return
    set.add(id)
    Object.keys(resources[id].recipe ?? {}).forEach(add)
  }
  keys.forEach(add)
  return [...set]
}
export type Listing = { price: number; stock?: number; sid?: number; min?: number; max?: number }
export type Listings = Record<string, Listing>
export type PriceSource = { value?: number; source: string; missing: string[]; listed?: Listing }
export function compileBook(
  keys: string[],
  mode: PricingMode,
  prices: Listings,
  manual: SilverBook,
  taxes: Record<string, boolean>,
) {
  const book: SilverBook = {},
    sources: Record<string, PriceSource> = {}
  function add(id: string): PriceSource {
    if (sources[id]) return sources[id]
    const res = resources[id]
    const listed = mode === 'region' && res.item ? prices[res.item + ':' + (res.grade ?? 0)] : undefined
    const input = manual[id]
    let source = 'Unpriced',
      amount: number | undefined
    const missing: string[] = []
    if (input != null) {
      amount = input
      source = 'Manual'
    } else if (res.recipe) {
      source = 'Recipe'
      const ingredients = Object.entries(res.recipe).map(([k, n]) => [add(k), n] as const)
      for (const [r] of ingredients) missing.push(...r.missing)
      if (!missing.length) amount = ingredients.reduce((s, [r, n]) => s + r.value! * n, 0)
    } else if (mode === 'example' && sample[res.sampleKey ?? id] != null) {
      amount = sample[res.sampleKey ?? id]
      source = res.sampleKey ? 'EU family example' : 'EU example'
    } else if (listed) {
      amount = listed.price
      source = res.basis ?? 'Market'
    } else if (res.fixed != null) {
      amount = res.fixed
      source = res.basis ?? 'Fixed'
    }
    if (amount == null && !missing.length) missing.push(id)
    const value = amount != null && taxes[id] ? Math.round(amount * 0.845) : amount
    book[id] = value
    if (res.item) {
      const stock = mode === 'example' ? sample['stock' + res.item] : listed?.stock
      if (stock != null) book['stock' + res.item] = stock
    }
    return (sources[id] = { value, source, missing, listed })
  }
  keys.forEach(add)
  return { book, sources }
}
