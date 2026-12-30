import { availableName, newDefinition, planSpot, type CustomSpot, type Definition, type SpotPost } from '../community'
import type { Region } from '../session'
import { customRoute, dropByKey, lookupItem, searchText, spotGroups, unknownDrop, type TrackerDrop } from './locations'
import raw from './data/discover.json'
import order from './data/discoveryOrder.json'
import choices from './data/choices.json'

export const lifeCategories = spotGroups.life.map((g) => g.label)
export const categoryName = (value: string) => value.slice(0, 1).toUpperCase() + value.slice(1).toLowerCase()
export const sorts = ['Popular', 'Downloads', 'Hours', 'Newest', 'Name'] as const
export type Sort = (typeof sorts)[number]
export type Template = {
  key: string
  category: string
  name: string
  author: string
  items: TrackerDrop[]
  hours: number
  downloads: number
  active: string
  index: number
  post?: SpotPost
}
type Source = [name: string, author: string, active: string, hours: string, downloads: string, keys: string[]]
const itemsByKey = (keys: string[]) => keys.map((key) => dropByKey.get(key)!).filter(Boolean)
export const suggested = Object.fromEntries(
  Object.entries(choices.rank).map(([category, keys]) => [category, itemsByKey(keys)]),
)
export const templates: Template[] = Object.entries(raw as unknown as Record<string, Source[]>)
  .flatMap(([category, rows]) =>
    rows.map(([name, author, active, hours, downloads, keys]) => ({
      name,
      author,
      active,
      category,
      items: itemsByKey(keys),
      hours: +hours,
      downloads: +downloads,
    })),
  )
  .map((row, index) => ({ ...row, index, key: order.ids[index] }))
export function boardTemplates(posts: SpotPost[]): Template[] {
  return posts
    .filter((p) => p.data.mode === 'life')
    .map((post) => {
      const d = post.data
      const label = d.territory.toUpperCase()
      return {
        key: post.id,
        category: lifeCategories.includes(label) ? label : d.skill === 'Hunting' ? 'HUNTING SPOTS' : 'OTHER',
        name: d.name,
        author: post.author,
        post,
        items: d.drops.map((name, i) => lookupItem(name) ?? unknownDrop(name, 'custom_' + i)),
        active: '',
        downloads: 0,
        hours: 0,
        index: -1,
      }
    })
}
export function displayTemplates(list: Template[], search: string, keys: string[], category: string, sort: Sort) {
  const words = search.trim().split(/\s+/).map(searchText).filter(Boolean)
  const counts = new Map<string, number>()
  const result = []
  const ranks = order[sort]
  for (const row of list) {
    if (keys.some((k) => !row.items.some((item) => item.key === k))) continue
    if (words.length) {
      const text = searchText([row.name, row.author, ...row.items.map((d) => d.name)].join(' '))
      if (words.some((w) => !text.includes(w))) continue
    }
    counts.set(row.category, (counts.get(row.category) ?? 0) + 1)
    counts.set('', (counts.get('') ?? 0) + 1)
    if (!category || row.category === category) result.push(row)
  }
  result.sort((a, b) => {
    if (!a.post && !b.post) return (ranks[a.index] || 1e6) - (ranks[b.index] || 1e6)
    if (sort === 'Name') return a.name.localeCompare(b.name)
    if (sort === 'Hours' || sort === 'Downloads') {
      const x = sort === 'Hours' ? 'hours' : 'downloads'
      return b[x] - a[x]
    }
    if (sort === 'Popular' && a.post && b.post && a.post.likes !== b.post.likes) return b.post.likes - a.post.likes
    return (b.post?.createdAt ?? 0) - (a.post?.createdAt ?? 0)
  })
  return { counts, result }
}
/** Some distinct drops have the same item name, e.g. compass parts. Give
 * each a unique plain label for older versions of the journal. */
export function dropNames(items: TrackerDrop[]) {
  const used = new Set<string>()
  return items.map(({ name }) => {
    let n = 1,
      label = name
    while (used.has(label.normalize('NFKC').toLowerCase())) label = name.slice(0, 88) + ' (' + ++n + ')'
    used.add(label.normalize('NFKC').toLowerCase())
    return label
  })
}
export function makeLifeSpot(name: string, category: string, items: TrackerDrop[], base?: Definition): Definition {
  const skill = category === 'WHALING' || category === 'HUNTING SPOTS' ? 'Hunting' : 'Gathering'
  return {
    ...(base ?? newDefinition('life')),
    name,
    skill: category === base?.territory ? base.skill : skill,
    territory: category,
    drops: dropNames(items),
  }
}
export function importTemplate(library: CustomSpot[], region: Region, row: Template) {
  const base = row.post?.data ?? makeLifeSpot(row.name, row.category, row.items)
  const draft = { ...base, name: availableName(library, region, base) }
  return planSpot(library, region, draft, {
    from: row.post,
    templateId: row.post ? undefined : row.key,
    trackerColumns: row.items.map((d) => d.key),
  })
}
export function editableItems(spot: CustomSpot) {
  const def = customRoute(spot)
  return def.drops.filter((d) => def.trash?.key !== d.key || spot.drops.includes(d.name))
}
