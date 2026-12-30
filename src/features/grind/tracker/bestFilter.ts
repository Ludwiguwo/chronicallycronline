import type { BestZone, BestRow } from './best'
import { bestItems, categories, marniKeys, marniRanks } from './best'
import { icons, searchText } from './locations'

export const specials: Record<string, string> = {
  'marni-realm': "Marni's Realm",
  ring: "Rich Merchant's Ring",
  exp: 'Combat EXP',
  compass: "Lafi Bedmountain's Upgraded Compass",
  group: 'Group',
  elvia: 'Elvia',
  potion_hp: "Infinite HP Potion (Ornette's Spirit Essence)",
  skill: 'Skill EXP',
  potion_mp: "Infinite MP Potion (Odore's Spirit Essence)",
  'no-scroll': 'No Item Collection Increase',
  treasure_map: "Archaeologist's Map",
  'tower-spot': 'Tower Spot',
  lantern: "Dehkia's Lantern",
}
const mobs = { human: 'Human', kama: 'Kamasylvia', demi: 'Demi-Human', normal: 'Normal', edania: 'Edania' }
const effects = {
  knockdown: 'Knockdown',
  stun: 'Stun',
  stiff: 'Stiffness',
  knockback: 'Knockback',
  float: 'Floating',
  bound: 'Bound',
  grab: 'Grab',
  freeze: 'Freeze',
}
type Kind = keyof BestZone['tags']
export type FilterOption = { kind: Kind; id: string; name: string; image?: string }
function options(kind: Kind, names: Record<string, string>, prefix = '', ext = '.png'): FilterOption[] {
  return Object.entries(names).map(([id, name]) => ({ kind, id, name, image: icons[prefix + id + ext] }))
}
export const groups: Record<Kind, FilterOption[]> = {
  Specials: options('Specials', specials),
  MobTypes: options('MobTypes', mobs, 'mob-types/'),
  CcEffects: options('CcEffects', effects, 'cc-effects/', '.webp'),
  Categories: categories.map((name, i) => ({ kind: 'Categories', id: String((i + 1) % 6), name })),
  Marni: marniRanks.map((name, i) => ({ kind: 'Marni', id: marniKeys[i], name })),
  Items: bestItems.map(({ id, item }) => ({ kind: 'Items', id, name: item.name, image: item.image })),
}
export const groupKeys = Object.keys(groups) as Kind[]
export type FilterTerm = { kind: Kind; param: string; neg: boolean; choices: FilterOption[] }
export type BestFilter = { terms: FilterTerm[]; ap: number; dp: number; query: string; active: boolean }
const readNumber = (s: string | null, max: number) => (s && /^\d+$/.test(s) ? Math.min(max, Number(s)) : 0)
export function readFilters(params: URLSearchParams): BestFilter {
  const terms: FilterTerm[] = []
  for (const key of groupKeys) {
    for (const neg of [false, true]) {
      const param = (neg ? 'ex' : 'inc') + key
      const values = new Set(params.get(param)?.split(','))
      const choices = groups[key].filter((c) => values.has(c.id))
      if (choices.length) terms.push({ kind: key, param, neg, choices })
    }
  }
  const query = (params.get('searchTerm') || '').slice(0, 110)
  const ap = readNumber(params.get('maxAp'), 2600),
    dp = readNumber(params.get('maxDp'), 870)
  return { terms, query, ap, dp, active: !!(terms.length || ap || dp || query) }
}
export function optionState(filter: BestFilter, opt: FilterOption) {
  const term = filter.terms.find((t) => t.kind === opt.kind && t.choices.includes(opt))
  return term ? (term.neg ? 'excluded' : 'included') : ''
}
export function cycle(params: URLSearchParams, option: FilterOption, remove = false) {
  const next = new URLSearchParams(params)
  const { id, kind } = option
  const inc = 'inc' + kind,
    ex = 'ex' + kind
  const add = new Set(params.get(inc)?.split(',').filter(Boolean))
  const skip = new Set(params.get(ex)?.split(',').filter(Boolean))
  const included = add.delete(id),
    excluded = skip.delete(id)
  if (!remove && !excluded) {
    if (included && kind !== 'Items') skip.add(id)
    else if (!included) add.add(id)
  }
  for (const [key, values] of [
    [inc, add],
    [ex, skip],
  ] as const) {
    if (values.size) next.set(key, [...values].join(','))
    else next.delete(key)
  }
  return next
}
export function clearBest(params: URLSearchParams) {
  const next = new URLSearchParams(params)
  for (const name of ['searchTerm', 'maxAp', 'maxDp', ...groupKeys.flatMap((k) => ['inc' + k, 'ex' + k])])
    next.delete(name)
  return next
}
// The public tracker applies the first populated icon filter, with
// inclusions ahead of exclusions. Category, Marni and item tests stack.
const iconOrder = ['incMobTypes', 'incSpecials', 'incCcEffects', 'exMobTypes', 'exSpecials', 'exCcEffects']
export function filterBest(list: BestRow[], filter: BestFilter) {
  const icon = iconOrder.map((name) => filter.terms.find((term) => term.param === name)).find(Boolean)
  const terms = filter.terms.filter((t) => !iconOrder.includes(t.param) || t === icon)
  const key = searchText(filter.query)
  return list.filter(({ zone }) => {
    if (key && !searchText(zone.spot.name).includes(key)) return false
    if ((filter.ap && zone.spot.ap > filter.ap + 50) || (filter.dp && zone.spot.dr > filter.dp + 50)) return false
    return terms.every((t) => t.neg !== t.choices.some((opt) => zone.tags[t.kind].includes(opt.id)))
  })
}
export const sortKeys = [
  'name',
  'category',
  'marniRealm',
  'cap',
  'trash',
  'totalMinutes',
  'silverPerHour',
  'tier',
] as const
export type SortKey = (typeof sortKeys)[number]
export function sortOptions(params: URLSearchParams) {
  const key = sortKeys.find((k) => k === params.get('sortBy')) ?? 'silverPerHour'
  const asc = params.get('sortType') === 'asc'
  return { key, asc }
}
export function sortBest(list: BestRow[], key: SortKey, asc: boolean) {
  function value(r: BestRow) {
    switch (key) {
      case 'name':
        return r.zone.spot.name
      case 'category':
        return categories.indexOf(r.zone.category)
      case 'marniRealm':
        return marniRanks.indexOf(r.zone.marni)
      case 'cap':
        return r.zone.spot.ap
      case 'totalMinutes':
        return r.hours
      case 'trash':
        return r.trash
      case 'tier':
        return r.delta
      case 'silverPerHour':
        return r.total
    }
  }
  return [...list].sort((a, b) => {
    const left = value(a),
      right = value(b)
    const diff = typeof left === 'string' ? left.localeCompare(String(right), 'en') : left - Number(right)
    return (asc ? diff : -diff) || b.total - a.total
  })
}
