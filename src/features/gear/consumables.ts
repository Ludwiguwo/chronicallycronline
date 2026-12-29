import { buffCatalog } from './buffCatalog'
import { add, type Stats } from './stats'
export type PriceMap = Record<string, number>
export interface Buff {
  id: number
  name: string
  group: string
  minutes: number
  stats: Stats
  fixed?: number
  section?: string
  rarity?: number
  detail?: string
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
  for (const [a,b] of [[first,second],[second,first]]) {
    if (!conflicts.has(a)) conflicts.set(a,new Set())
    conflicts.get(a)!.add(b)
  }
}
for (const group of buffGroups) {
  if (group.startsWith('Meal · ')) linkGroups('Meal',group)
  if (group.startsWith('Elixir · ')) linkGroups('Draught',group)
  if (group.startsWith('Church · ')) linkGroups('Church',group)
}
// Based on the visible replacement hints in the guest planner. EXP-Reaper
// can coexist with both EXP and Reaper. Don't infer conflicts from names.
for (const [mix,parts] of Object.entries({
  'Manhunt-Rage': ['Human Hunt','Fury'],
  'Swiftness-Wind-Spell': ['Swiftness','Wind','Spells'],
  'Time-Training': ['Time','Training'],
  Armor: ['Defense','Will'],
})) for (const part of parts) linkGroups('Elixir · '+mix,'Elixir · '+part)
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
export const buffEffects = (ids: number[]) => add(...ids.map((id) => buffById.get(id)?.stats))
export function shopping(plan: SessionPlan, quotes: PriceMap) {
  const rows = plan.ids.map((id) => {
    const item = buffById.get(id)!
    const price = plan.prices[id] ?? item.fixed ?? quotes[id]
    const duration = plan.durations[id] ?? item.minutes
    // An instant item is one purchase, with no recurring hourly expense.
    // A user-specified repeat interval can still schedule it like a timed buff.
    const count = duration ? Math.ceil(plan.minutes / duration) : 1
    const inventory = plan.inventory[id] ?? 0
    const need = Math.max(0, count - inventory)
    return {
      item,
      price,
      duration,
      count,
      inventory,
      need,
      total: price === undefined ? undefined : price * count,
      buy: !need ? 0 : price === undefined ? undefined : price * need,
      hourly: !duration ? 0 : price === undefined ? undefined : (price * 60) / duration,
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
