import { localTerms } from '../../lib/text.mjs'

export type Quote = {
  id: number
  name: string
  localName?: string
  basePrice: number
  currentStock: number
  totalTrades: number
}
export type Listing = Quote & { mainCategory: number; subCategory: number; grade?: number }
export const gradeNames = ['White', 'Green', 'Blue', 'Yellow', 'Red', 'Purple']
export type Variant = Quote & {
  sid: number
  minEnhance: number
  maxEnhance: number
  priceMin: number | null
  priceMax: number | null
  lastSoldPrice: number | null
  lastSoldTime: number | null
}
export type WatchItem = Pick<Quote, 'id' | 'name'> & { sid: number }
export type Source<T> = { data: T; source: string; asOf: number; stale: boolean }
export type Order = { price: number; buyers: number; sellers: number }
export type PricePoint = { at: number; price: number; observedAt?: number }
export type Observation = { at: number; stock: number; trades: number }
export type DailyObservation = Observation & {
  stockDelta: number | null
  stockSince: number | null
  sold: number | null
  since: number | null
  reset: boolean
}
export type ItemResult = {
  quotes: Source<Variant[]> | null
  history: Source<PricePoint[]> | null
  orders: Source<Order[]> | null
  samples: Observation[]
  daily?: DailyObservation[]
}
export type Movement = Quote & { sid: number; change: number }
export type Registration = WatchItem & { price: number; liveAt: number }
export type Activity = Omit<Source<never>, 'data'> & {
  newIds: number[]
  trades: Record<number, number>
  firstAt: number | null
  since: number | null
}

export const categories: Record<number, string> = {
  1: 'Main weapons',
  5: 'Sub-weapons',
  10: 'Awakening weapons',
  15: 'Armor',
  20: 'Accessories',
  25: 'Materials',
  30: 'Enhancement',
  35: 'Consumables',
  40: 'Life tools',
  45: 'Alchemy stones',
  50: 'Magic crystals',
  55: 'Pearl items',
  60: 'Dyes',
  65: 'Mounts',
  70: 'Ships',
  75: 'Wagons',
  80: 'Furniture',
  85: 'Lightstones & artifacts',
}
const subcategories: Record<number, string[]> = {
  15: ['Helmets', 'Chest armor', 'Gloves', 'Shoes', 'Life clothes', 'Crafted costumes'],
  20: ['Rings', 'Necklaces', 'Earrings', 'Belts'],
  25: [
    'Minerals',
    'Plants & timber',
    'Seeds & hyphae',
    'Fruit',
    'Vegetables',
    'Grain',
    'Fish & seafood',
    'Meat & byproducts',
    'Hides',
    'Blood',
    'Miscellaneous',
  ],
  30: ['Enhancement materials', 'Reform stones & cups', 'Reforge stones'],
  35: [
    'Offensive elixirs',
    'Defensive elixirs',
    'Utility elixirs',
    'Food',
    'Recovery food',
    'Potions',
    'Siege supplies',
    'Relics & parts',
    'Other',
  ],
  40: [
    'Axes',
    'Fluid collectors',
    'Butcher knives',
    'Pickaxes',
    'Hoes',
    'Tanning knives',
    'Fishing',
    'Hunting',
    'Cooking & alchemy',
    'Other tools',
  ],
  45: ['Destruction', 'Protection', 'Life', 'Spirit stones'],
  50: ['Offense', 'Defense', 'Utility', 'Other'],
  55: [
    'Outfit sets I',
    'Outfit sets II',
    'Outfit pieces I',
    'Outfit pieces II',
    'Outfit boxes',
    'Functional',
    'Mounts',
    'Pets',
  ],
  60: ['Basic', 'Olvia', 'Velia', 'Heidel', 'Keplan', 'Calpheon', 'Mediah', 'Valencia'],
  65: [
    'Registrations',
    'Feed',
    'Champrons',
    'Barding',
    'Saddles',
    'Stirrups',
    'Horseshoes',
    '',
    'Elephant stirrups',
    'Elephant armor',
    'Elephant masks',
    'Elephant saddles',
    'Training materials',
  ],
  70: ['Licenses', 'Cargo', 'Prows', 'Decorations', 'Totems', 'Figureheads', 'Plating', 'Cannons', 'Sails'],
  75: ['Registrations', 'Wheels', 'Covers', 'Flags', 'Badges', 'Lamps'],
  80: [
    'Beds',
    'Tables & drawers',
    'Wardrobes',
    'Chairs',
    'Chandeliers',
    'Carpets',
    'Curtains',
    'Trophies & statues',
    'Decorations',
  ],
  85: ['Fire', 'Earth', 'Wind', 'Flora', 'Other lightstones', 'Artifacts'],
}
export function subcategory(item: Listing) {
  if ([1, 5, 10].includes(item.mainCategory)) return item.name.replace(/^(?:Blackstar|Elsh|Kutum|Hughol's) /, '')
  return subcategories[item.mainCategory]?.[item.subCategory - 1] || 'Group ' + item.subCategory
}
export function levels(items: Listing[], category: number) {
  const subs = new Map<number, string>()
  for (const item of items)
    if (item.mainCategory === category && (!subs.has(item.subCategory) || item.name.startsWith('Blackstar ')))
      subs.set(item.subCategory, subcategory(item))
  return [...subs].sort(([a], [b]) => a - b).map(([v, label]) => ({ value: String(v), label }))
}
export function keyFor(item: { id: number; sid?: number }) {
  return item.id + ':' + (item.sid ?? 0)
}
export function itemPath(id: number, sid = 0) {
  return '/market/item/' + id + '/' + sid
}
export const registrationPath = (id: number, sid: number) => '/market/in-registration-queue?item=' + id + '&sid=' + sid
export function enhance(sid: number, main?: number, name?: string) {
  if (sid === 0) return 'Base'
  const grade = ['', 'PRI', 'DUO', 'TRI', 'TET', 'PEN', 'HEX', 'SEP', 'OCT', 'NOV', 'DEC']
  if (sid > 15 && grade[sid - 15]) return grade[sid - 15]
  if ((main === 20 || /(?:Fallen God|Labreska|Dahn's Gloves|Ator's Shoes|Godr-Ayed)/.test(name ?? '')) && grade[sid])
    return grade[sid]
  return '+' + sid
}
export function variantName(v: Variant, main?: number) {
  return v.minEnhance !== v.maxEnhance ? '+' + v.minEnhance + ' – +' + v.maxEnhance : enhance(v.sid, main, v.name)
}
export function matches(item: Pick<Quote, 'name' | 'id' | 'localName'>, query: string) {
  if (!query) return true
  const name = localTerms(item.name + ' ' + (item.localName ?? '')).replace(/['’]/g, '')
  return localTerms(query)
    .trim()
    .replace(/['’]/g, '')
    .split(/\s+/)
    .every((word) => name.includes(word) || String(item.id) === word.replace(/^#/, ''))
}
export const timestamp = (at: number) =>
  new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const dateTime = (at: number) =>
  new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
export function changePct(now: number, previous: number) {
  return previous > 0 ? ((now - previous) / previous) * 100 : null
}
export function percent(n: number | null) {
  return n === null || !Number.isFinite(n) ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'
}
export function tone(n: number | null) {
  return n === null || n === 0 ? 'muted' : n > 0 ? 'mk-up' : 'mk-down'
}
export const pearlGroups: Record<string, number[]> = {
  Sets: [1, 2, 5],
  Pieces: [3, 4],
  Functional: [6],
  Mounts: [7],
  Pets: [8],
}
export function pearlClass(item: Listing) {
  if (item.subCategory > 4) return ''
  return item.name.match(/^\[([^\]]+)\]/)?.[1] ?? ''
}
export function isWatch(value: unknown): value is WatchItem {
  const item = value as WatchItem
  return (
    !!item &&
    Number.isSafeInteger(item.id) &&
    item.id > 0 &&
    Number.isInteger(item.sid) &&
    item.sid >= 0 &&
    item.sid < 100 &&
    typeof item.name === 'string' &&
    item.name.length > 0 &&
    item.name.length < 281
  )
}

/** These are counts reported at price levels. A quote is not a guaranteed fill. */
export function orderSummary(rows: Order[]) {
  let buyers = 0,
    sellers = 0,
    largest = 0
  let bid: number | null = null,
    ask: number | null = null
  for (const row of rows) {
    buyers += row.buyers
    sellers += row.sellers
    largest = Math.max(largest, row.buyers, row.sellers)
    if (row.buyers && (bid === null || row.price > bid)) bid = row.price
    if (row.sellers && (ask === null || row.price < ask)) ask = row.price
  }
  return { buyers, sellers, bid, ask, largest, spread: bid !== null && ask !== null ? ask - bid : null }
}
