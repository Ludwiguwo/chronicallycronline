import { classStyles, tierSchema, type TierList } from '@/features/looks/tierModel'
import directory from './data/directory.json'
import listing from './data/tiers.json'
import { classFromId, trackerClasses } from './locations'

export const tierPath = '/grind-tracker/tier-list'
export const tierSource = 'https://garmoth.com' + tierPath
export const tierAsOf = '2026-12-30'
export type FeaturedList = {
  slug: string
  title: string
  intro: string
  about: string
  author: string
  creator: boolean
  views: string
  updated: string
  likes: number
  links: string[][]
  preview: string[]
  ranks: { heading: string; description: string; ids: string[]; color: string }[]
  notes: Record<string, string>
  video: string
  category?: TierList['category']
}
export const tierPicks = listing as FeaturedList[]
export function tierClass(key: string) {
  const [id, suffix] = key.split('_')
  const name = classFromId[Number(id)]
  const spec = suffix === 'asc' ? 'Ascension' : suffix === 'succ' ? 'Succession' : 'Awakening'
  const slot = name + ' · ' + (classStyles(name).length === 1 ? classStyles(name)[0] : spec)
  return {
    name,
    spec,
    slot,
    label: name + ' ' + spec,
    portrait: '/tracker/tiers/art/' + key + '.webp',
    icon: '/tracker/tiers/icon/' + key + '.webp',
  }
}
export function rankNotes(list: FeaturedList) {
  return list.ranks.flatMap((row) =>
    row.ids.flatMap((key) =>
      list.notes[key] ? [{ key, text: list.notes[key], label: row.heading.split(' ')[0], color: row.color }] : [],
    ),
  )
}
export function asDraft(list: FeaturedList): TierList {
  return tierSchema.parse({
    format: 1,
    title: list.title,
    category: list.category ?? 'PvE',
    mode: 'specs',
    about:
      'Based on the ' +
      tierAsOf +
      ' snapshot of ' +
      list.author +
      '’s list on Garmoth. ' +
      sourceOf(list) +
      '\n\n' +
      list.about,
    rows: list.ranks.map((r, i) => {
      const long = r.heading.length > 28
      return {
        id: 'tier-' + i,
        label: long ? r.heading.split(' - ')[0] : r.heading,
        description: (long ? r.heading.split(' - ')[1] + '. ' : '') + r.description,
        color: r.color,
        slots: r.ids.map((k) => tierClass(k).slot),
      }
    }),
    notes: Object.fromEntries(rankNotes(list).map((note) => [tierClass(note.key).slot, note.text])),
  })
}
export const directoryPath = '/tier-list'
export const collection = [...tierPicks, ...(directory.result as FeaturedList[])]
export const isFeature = (entry: FeaturedList) => tierPicks.includes(entry)
export const sourceOf = (entry: FeaturedList) =>
  (isFeature(entry) ? tierSource : 'https://garmoth.com' + directoryPath) + '/' + entry.slug
export function unlisted(entry: FeaturedList) {
  const available = [...tierPicks[0].ranks.flatMap((row) => row.ids), '35_awak']
  const slots = new Set(entry.ranks.flatMap((group) => group.ids))
  return available.filter((k) => !slots.has(k))
}

const ordered = directory.ids.map((slug) => collection.find((row) => row.slug === slug)!)
const days = [30, 90] as const
const recent = days.map((v) => new Set(directory.sorts.updated.slice(0, v === 30 ? 2 : 9)))
export const listOrders = [
  { value: 'popular', label: 'Popular' },
  { value: 'likes', label: 'Most liked' },
  { value: 'views', label: 'Most viewed' },
  { value: 'newest', label: 'Newest' },
  { value: 'updated', label: 'Recently updated' },
] as const
export const listCategory = [
  { value: '', label: 'All' },
  { value: 'pve', label: 'PvE' },
  { value: 'pvp', label: 'PvP' },
  { value: 'other', label: 'Other' },
]
export const listTime = [
  { value: '', label: 'Any time' },
  ...days.map((v) => ({ value: String(v), label: 'Last ' + v + ' days' })),
]
export function directoryResults(params: URLSearchParams) {
  const search = params.get('searchTerm')?.trim().toLowerCase() ?? ''
  const category = listCategory.find((v) => v.value === params.get('category'))?.value ?? ''
  const top = params.get('topClass')
  const topClass = top && /^\d+$/.test(top) && trackerClasses[Number(top)] ? top : ''
  const sort = listOrders.find((v) => v.value === params.get('sort'))?.value ?? 'popular'
  const updated = listTime.find((v) => v.value === params.get('updated'))?.value ?? ''
  const byTime = (i: number, window: string) => !window || recent[window === '30' ? 0 : 1].has(i)
  const byCategory = (i: number, cat: string) => !cat || (ordered[i].category ?? 'PvE').toLowerCase() === cat
  const source = directory.sorts[sort].filter((i) => {
    const pick = ordered[i]
    return (
      (!topClass || pick.ranks[0].ids.some((key) => tierClass(key).name === trackerClasses[Number(topClass)])) &&
      (!search || pick.author.toLowerCase().includes(search) || pick.title.toLowerCase().includes(search))
    )
  })
  return {
    search,
    category,
    topClass,
    sort,
    updated,
    categories: listCategory.map((opt) => ({
      ...opt,
      count: source.filter((i) => byTime(i, updated) && byCategory(i, opt.value)).length,
    })),
    periods: listTime.map((opt) => ({
      ...opt,
      count: source.filter((i) => byCategory(i, category) && byTime(i, opt.value)).length,
    })),
    results: source.filter((i) => byCategory(i, category) && byTime(i, updated)).map((i) => ordered[i]),
  }
}
