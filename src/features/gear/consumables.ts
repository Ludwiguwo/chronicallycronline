import { buffCatalog } from './buffCatalog'
import { add, entries, type Stat, type Stats } from './stats'
export type PriceMap = Record<string, number>
export interface Buff {
  id: number
  name: string
  group: string
  minutes: number
  stats: Stats
  fixed?: number
  doublePriceOf?: number
  euReference?: number
  section?: string
  rarity?: number
  detail?: string
  tooltipOnly?: boolean
  variant?: string
}
export const buffLabel = (b: Buff) => (b.variant ? b.name + ' · ' + b.variant : b.name)
export const buffs: Buff[] = buffCatalog
export const buffById = new Map(buffs.map((b) => [b.id, b]))
export const buffGroups = [...new Set(buffs.map((b) => b.group))]
// Families keep the filter and recommendation budget compact. A replacement
// group is narrower: two different regular foods can both be selected.
export const buffCategory = (item: Buff) => item.group.split(' · ', 1)[0]
export const buffFamilies = [...new Set(buffs.map(buffCategory))]
const conflicts = new Map<string, Set<string>>()
function linkGroups(first: string, second: string) {
  for (const [a, b] of [
    [first, second],
    [second, first],
  ]) {
    if (!conflicts.has(a)) conflicts.set(a, new Set())
    conflicts.get(a)!.add(b)
  }
}
for (const group of buffGroups) {
  if (group.startsWith('Meal · ')) linkGroups('Meal', group)
  if (group.startsWith('Elixir · ')) linkGroups('Draught', group)
  if (group.startsWith('Church · ')) linkGroups('Church', group)
}
// Based on the visible replacement hints in the guest planner. EXP-Reaper
// can coexist with both EXP and Reaper. Don't infer conflicts from names.
for (const [mix, parts] of Object.entries({
  'Manhunt-Rage': ['Human Hunt', 'Fury'],
  'Swiftness-Wind-Spell': ['Swiftness', 'Wind', 'Spells'],
  'Time-Training': ['Time', 'Training'],
  Armor: ['Defense', 'Will'],
}))
  for (const part of parts) linkGroups('Elixir · ' + mix, 'Elixir · ' + part)
export const foodPresets = [
  { name: 'Monster damage', ids: [9692, 795, 734, -1, -5] },
  { name: 'Survival', ids: [9692, 792, 748, -1, -6] },
  { name: 'PvP', ids: [9693, 793, 734, -1, -5, -6] },
  { name: 'Life skills', ids: [9691, 791, 735, -3, -14] },
  { name: 'Combat EXP', ids: [9692, 792, -4, -7, -11, -13] },
]
export type SessionPlan = {
  ids: number[]
  minutes: number
  prices: PriceMap
  durations: PriceMap
  inventory: PriceMap
}
export function buffConflicts(previous: Buff, next: Buff) {
  return previous.group === next.group || !!conflicts.get(previous.group)?.has(next.group)
}
export function compatibleBuffs(ids: number[]) {
  const occupied = new Set<string>()
  for (const id of ids) {
    const item = buffById.get(id)
    if (!item || occupied.has(item.group)) return false
    for (const conflict of conflicts.get(item.group) ?? []) if (occupied.has(conflict)) return false
    occupied.add(item.group)
  }
  return true
}
export function selectBuff(ids: number[], id: number) {
  const b = buffById.get(id)
  if (!b) return ids
  if (ids.includes(id)) return ids.filter((n) => n !== id)
  return [
    ...ids.filter((n) => {
      const prior = buffById.get(n)
      return !prior || !buffConflicts(prior, b)
    }),
    id,
  ]
}
export const foodStacking =
  'For regular food, each stat uses its highest numerical value. The cost includes every selected item.'
// Food overlaps are resolved per effect, even when two different items
// grant equal amounts. Feast, elixir and scroll effects are additive.
// Keep the original item so the Stats tooltip can cite the winning food.
export function buffContributions(ids: number[]) {
  const sources: { item: Buff; stats: Stats }[] = []
  const food = new Map<Stat, Stats>()
  for (const id of ids) {
    const item = buffById.get(id)
    if (!item || item.tooltipOnly) continue
    if (item.section !== 'Food') {
      sources.push({ item, stats: item.stats })
      continue
    }
    const stats: Stats = {}
    function contribute(key: Stat, value: number) {
      const current = food.get(key)
      // Includes signed timers. The public planner keeps -0.3 over -0.5.
      if (current) {
        if (current[key]! >= value) return
        delete current[key]
      }
      stats[key] = value
      food.set(key, stats)
    }
    for (const [key, value] of entries(item.stats)) {
      if (key === 'speedLevel') {
        contribute('attackLevel', value)
        contribute('castLevel', value)
      } else contribute(key, value)
    }
    sources.push({ item, stats })
  }
  return sources
}
export const buffEffects = (ids: number[]) => add(...buffContributions(ids).map((row) => row.stats))
// Seven 60/300-minute event draughts use twice a listed draught's
// regional price. Reference-only items never become market requests.
export const buffMarketId = (id: number) => (id > 0 ? id : (buffById.get(id)?.doublePriceOf ?? 0))
// Fixed costs and overrides are available before regional quotes arrive.
// Avoid presenting them as the subtotal of a still-loading mixed preset.
export function pendingBuffPrices(rows: { item: Buff; price?: number }[], loading: boolean) {
  return loading && rows.some(({ item, price }) => price === undefined && buffMarketId(item.id) > 0)
}
const euReferences = Object.fromEntries(
  buffs.flatMap((item) => (item.euReference ? [[item.id, item.euReference]] : [])),
)
export function regionalBuffPrices(prices: PriceMap, region?: string): PriceMap {
  return region === 'EU' ? { ...euReferences, ...prices } : prices
}
export function buffQuote(item: Buff, quotes: PriceMap, manual: PriceMap) {
  const override = manual[item.id]
  if (override !== undefined) return { price: override, source: 'Build override' }
  if (item.fixed !== undefined) return { price: item.fixed, source: 'Fixed price' }
  const price = quotes[buffMarketId(item.id) || item.id]
  if (price === undefined) return { price: undefined, source: 'Unpriced' }
  if (item.doublePriceOf) return { price: price * 2, source: '2 × ' + buffById.get(item.doublePriceOf)!.name }
  return { price, source: item.euReference ? 'EU reference · December 2026' : 'Market' }
}
const ancientFurniture = new Set([24841, 24213, 24214, 24634])
export function buffUses(item: Buff) {
  if (item.section !== 'Furniture' || item.name.startsWith('Blessing of Mystic Beasts')) return 1
  if (ancientFurniture.has(item.id)) return 20
  return item.id > 0 || item.euReference ? 10 : 1
}
// Match the hourly planning convention without turning the Ginseng
// estimate into ten purchases or changing the actual effect timer.
export function buffHourly(item: Buff, price: number | undefined, duration: number) {
  if (!duration) return 0
  if (price === undefined) return undefined
  const doses = duration === 5.5 ? 11 : 60 / duration
  return (price * doses) / (item.id === 820152 ? 10 : buffUses(item))
}
export function buffValuationNote(item: Buff) {
  const uses = buffUses(item)
  if (uses > 1) return uses + ' uses per furnishing'
  if (item.id === 820152) return 'The hourly estimate uses 10% of the item price over 90 days.'
  if (item.minutes === 5.5) return '11 doses in the first hour'
  return ''
}
export function shopping(plan: SessionPlan, prices: PriceMap, region?: string) {
  const quotes = regionalBuffPrices(prices, region)
  const rows = plan.ids.map((id) => {
    const item = buffById.get(id)!
    const { price, source } = buffQuote(item, quotes, plan.prices)
    const duration = plan.durations[id] ?? item.minutes
    // An instant item is one purchase, with no recurring hourly expense.
    // A user-specified repeat interval can still schedule it like a timed buff.
    const applications = duration ? Math.ceil(plan.minutes / duration) : 1
    const count = Math.ceil(applications / buffUses(item))
    const inventory = plan.inventory[id] ?? 0
    const need = Math.max(0, count - inventory)
    return {
      item,
      price,
      source,
      duration,
      applications,
      count,
      inventory,
      need,
      total: price === undefined ? undefined : price * count,
      buy: !need ? 0 : price === undefined ? undefined : price * need,
      hourly: buffHourly(item, price, duration),
    }
  })
  const total = rows.reduce((n, r) => n + (r.total ?? 0), 0)
  const buy = rows.reduce((n, r) => n + (r.buy ?? 0), 0)
  const hourly = rows.reduce((n, r) => n + (r.hourly ?? 0), 0)
  return { rows, total, buy, hourly, missing: rows.filter((r) => r.total === undefined).length }
}
export function doseTimes(minutes: number, duration: number) {
  if (!duration) return [0]
  return Array.from({ length: Math.ceil(minutes / duration) }, (_, i) => duration * i)
}
export function durationLabel(minutes: number) {
  if (!minutes) return '0s'
  const seconds = Math.round(minutes * 60)
  if (seconds % 60) return (seconds >= 60 ? Math.floor(seconds / 60) + 'm ' : '') + (seconds % 60) + 's'
  return minutes > 0 && minutes % 1440 === 0
    ? minutes / 1440 + 'd'
    : minutes > 0 && minutes % 60 === 0
      ? minutes / 60 + 'h'
      : minutes + 'm'
}
export function elapsedLabel(minutes: number) {
  const seconds = Math.round(minutes * 60)
  return (
    Math.floor(seconds / 3600) +
    'h ' +
    String(Math.floor(seconds / 60) % 60).padStart(2, '0') +
    'm' +
    (seconds % 60 ? ' ' + (seconds % 60) + 's' : '')
  )
}
