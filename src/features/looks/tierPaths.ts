import { categories, rankingZone, type TierList } from './tierModel'

export const grindRankings = '/grind-tracker/tier-list'

export function tierScope(params: URLSearchParams) {
  const requested = params.get('category')
  const category = categories.find((c) => c.toLowerCase() === requested?.toLowerCase())
  const spot = !category || category === 'PvE' ? rankingZone(params.get('spot')) : ''
  return { category: category ?? (spot ? 'PvE' : ''), spot } as const
}

export function tierPath(
  page: '/tier-list' | '/tier-list/create' | '/tier-list/mine',
  category: TierList['category'] | '',
  spot = '',
) {
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  if (category === 'PvE' && rankingZone(spot)) params.set('spot', spot)
  return page + (params.size ? '?' + params : '')
}

export function grindPath(spot = '', mine = false) {
  const params = new URLSearchParams()
  if (mine) params.set('view', 'mine')
  if (rankingZone(spot)) params.set('spot', spot)
  return grindRankings + (params.size ? '?' + params : '')
}

// A public post and a private editor can both be opened from the tracker.
// Rebuild navigation from known fields so raw tracker parameters never travel.
export function grindReturnPath(value: unknown) {
  if (typeof value !== 'string' || value.split('?')[0] !== grindRankings) return
  const params = new URLSearchParams(value.slice(grindRankings.length))
  return grindPath(rankingZone(params.get('spot')), params.get('view') === 'mine')
}

export function tierReturnPath(value: unknown) {
  const grind = grindReturnPath(value)
  if (grind) return grind
  const root = '/tier-list'
  if (typeof value !== 'string') return root
  if (/^\/tier-list\/(favorites|author\/[\w-]{1,100})$/.test(value)) return value
  if (value.split('?')[0] !== root) return root
  const { category, spot } = tierScope(new URLSearchParams(value.slice(root.length)))
  return tierPath(root, category, spot)
}
