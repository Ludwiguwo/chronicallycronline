import { comparisonBands, softcapRank } from '@/features/gear/comparisonZones'
import { favoriteKey, knownSpot, searchText } from './locations'

// The ten high-calamity entries have a detail page but no journal template.
const sanctuary = new Map(
  [
    'Golden Pig King',
    'Odoksini',
    'Apex Changui',
    'Bari',
    'Songakshi',
    'Bamboo Legion Lieutenant',
    'Sangoon',
    'Gumiho',
    'Duoksini',
    'Imoogi',
  ].map((name, i) => [name + ' C8/C9/C10', String(173 + i)]),
)

export const capSpots = comparisonBands.map((b) => {
  const spot = knownSpot('pve', b.label)
  const id = spot?.id ?? sanctuary.get(b.label)!
  return {
    ...b,
    id,
    spot,
    star: spot ? favoriteKey(spot) : 'cap:' + id,
    region: b.region === 'Morning Light' ? 'Land of the Morning light' : b.region,
  }
})

export const capOrders = ['Region', 'Softcap', 'Name'] as const
export type CapSort = (typeof capOrders)[number]
export function capGroups(search: string, sort: CapSort, descending: boolean, favorites: readonly string[]) {
  const filter = searchText(search)
  const sign = descending ? -1 : 1
  let matches = capSpots.filter((z) => searchText(z.label).includes(filter))
  if (sort === 'Name') matches.sort((a, b) => a.label.localeCompare(b.label, 'en') * sign)
  if (sort === 'Softcap')
    matches.sort((a, b) => (a.cap - b.cap) * sign || softcapRank.get(a.name)! - softcapRank.get(b.name)!)
  // Regions have their own order, including Ulukita and the Land of the Morning Light.
  if (sort === 'Region' && descending) {
    const regions = [...new Set(capSpots.map((z) => z.region))].reverse()
    regions.splice(1, 2, 'Land of the Morning light', 'Ulukita')
    matches.sort((a, b) => regions.indexOf(a.region) - regions.indexOf(b.region) || b.cap - a.cap)
  }
  const groups = new Map<string, typeof capSpots>()
  const pinned = sort === 'Softcap' ? [] : favorites
  const starred = matches.filter((z) => pinned.includes(z.star))
  if (starred.length) groups.set('Favorites', starred)
  for (const z of matches) {
    if (pinned.includes(z.star)) continue
    const key = sort === 'Region' ? z.region : ''
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(z)
  }
  return [...groups]
}
