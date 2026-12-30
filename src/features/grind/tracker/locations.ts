import type { Activity, Session } from '../session'
import { spotIndex } from '../catalog'
import { normalizedItem } from '../dropModel'
import type { CustomSpot } from '../community'
import { classes } from '@/lib/classes'
import routes from './data/routes.json'
import items from './data/items.json'
import art from './data/icons.json'

export const trackerRoot = '/grind-tracker'
export const modeLabels = {
  pve: 'Grinding',
  life: 'Lifeskill',
  scrolls: 'Scrolls',
  dungeon: 'Dungeon',
  bosses: 'Bosses',
} as const
export const modes = Object.keys(modeLabels) as Activity[]
export const modePath = (mode: Activity) => trackerRoot + '/user/' + (mode === 'pve' ? '' : mode + '/') + 'summary'
export const spotPath = (id: string) => trackerRoot + '/user/spot/' + encodeURIComponent(id)
export const classOrder = [
  12, 4, 8, 16, 24, 0, 31, 28, 20, 21, 26, 25, 27, 19, 23, 11, 29, 17, 5, 1, 9, 2, 10, 7, 30, 15, 6, 33, 34, 3, 32, 35,
]
export const classFromId = Object.fromEntries(Object.entries(classes).map(([name, id]) => [id, name])) as Record<
  number,
  string
>
export const trackerClasses = classOrder.map((id) => classFromId[id]).filter(Boolean)
export function emblem(name: string) {
  return Object.hasOwn(classes, name) ? '/gear/classes/' + classes[name] + '.svg' : ''
}
export const icons: Record<string, string> = art
export type TrackerDrop = {
  key: string
  name: string
  base: string
  image: string
  grade: number
  level: number
  marketId: number
}
export type TrackerSpot = {
  id: string
  mode: Activity
  name: string
  ap: number
  dr: number
  icon: string
  image: string
  species: string
  flags: string[]
  drops: TrackerDrop[]
  expanded: TrackerDrop[]
  group: string
  skill?: Session['skill']
  custom?: CustomSpot
  trash?: TrackerDrop
}
export type TrackerGroup = { label: string; image: string; glyph: string; spots: TrackerSpot[] }
export const levelLabels = ['', 'I', 'II', 'III', 'IV', 'V']
export const dropByKey = new Map<string, TrackerDrop>()
export const dropByName = new Map<string, TrackerDrop>()
export const dropByMarketId = new Map<string, TrackerDrop>()
for (const [key, record] of Object.entries(items)) {
  const [base, image, grade, level, marketId] = record as [string, string, number, number, number]
  const name = level ? '+' + level + ' ' + base : base
  const drop = { key, name, base, grade, image, level, marketId }
  dropByKey.set(key, drop)
  dropByName.set(normalizedItem(name), drop)
  if (marketId) dropByMarketId.set(marketId + ':' + level, drop)
}
export function lookupItem(name: string) {
  return dropByName.get(normalizedItem(name))
}
export function dropForKey(key: string) {
  const found = dropByKey.get(key)
  if (found) return found
  const base = dropByKey.get(key.split('_')[0])
  return base ? { ...base, key } : undefined
}
export function unknownDrop(name: string, key: string, marketId = 0): TrackerDrop {
  return { name, base: name, key, marketId, image: '', grade: 1, level: 0 }
}
export const seasonDrops = routes.season.map((key) => dropByKey.get(key)!)
export const bySpotId = new Map<string, TrackerSpot>()
const byName = new Map<string, TrackerSpot[]>()
export function searchText(value: string) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{Mark}|[^\p{L}\p{N}]+/gu, '')
}
export function matchesSpot(s: TrackerSpot, query: string) {
  const hay = searchText(s.name + ' ' + s.group)
  return query
    .trim()
    .split(/\s+/)
    .every((token) => hay.includes(searchText(token)))
}
type SpotTuple = [Activity, string, number, number, string, string, string, string[], string[], string[]]
const officialTrash = new Map(
  [...spotIndex.values()].flatMap((s) => (s.trash ? [[normalizedItem(s.trash.name), s.trash.price] as const] : [])),
)
export const trashPrice = (drop: TrackerDrop) => officialTrash.get(normalizedItem(drop.name))
const locations = routes.spots as unknown as Record<string, SpotTuple>
for (const [id, [mode, name, ap, dr, icon, image, species, flags, base, extra]] of Object.entries(locations)) {
  const drops = base.map((key) => dropForKey(key)!)
  const expanded = extra.length ? extra.map((key) => dropForKey(key)!) : drops
  const spot: TrackerSpot = { id, mode, name, ap, dr, icon, image, species, flags, drops, expanded, group: '' }
  if (mode === 'pve') spot.trash = drops[0]
  bySpotId.set(id, spot)
  const key = mode + '/' + searchText(name)
  byName.set(key, [...(byName.get(key) ?? []), spot])
}
type GroupTuple = [string, string, string, string[]]
export const spotGroups = Object.fromEntries(
  modes.map((mode) => [
    mode,
    (routes.groups[mode] as GroupTuple[]).map(([label, image, glyph, ids]) => {
      const spots = ids.map((id) => bySpotId.get(id)!)
      for (const spot of spots) {
        spot.group = label
        if (mode === 'life' && spot.mode === 'life')
          spot.skill = label === 'HUNTING SPOTS' || label === 'WHALING' ? 'Hunting' : 'Gathering'
      }
      return { label, image, glyph, spots }
    }),
  ]),
) as Record<Activity, TrackerGroup[]>
export const spotOrder = Object.fromEntries(
  modes.map((mode) => [mode, routes.order[mode].map((id) => bySpotId.get(id)!)]),
) as Record<Activity, TrackerSpot[]>
export const knownSpot = (mode: Activity, name: string) => byName.get(mode + '/' + searchText(name))?.[0]
export function isAmbiguous(s: TrackerSpot) {
  return (byName.get(s.mode + '/' + searchText(s.name))?.length ?? 0) > 1
}
export function customRoute(spot: CustomSpot): TrackerSpot {
  const seen = new Set<string>()
  const drops = spot.drops.map((name, i) => {
    const key = spot.trackerColumns?.[i]
    const drop = key && dropForKey(key)
    const selected = drop || (lookupItem(name) ?? unknownDrop(name, 'custom_' + i))
    if (seen.has(selected.key)) return { ...selected, key: 'custom_' + i }
    seen.add(selected.key)
    return selected
  })
  const trash = spot.vendor ? (lookupItem(spot.vendor) ?? unknownDrop(spot.vendor, 'vendor')) : undefined
  if (trash && !drops.some((d) => d.key === trash.key)) drops.unshift(trash)
  const image = drops[0]?.image || '/crest.svg'
  return {
    id: 'custom-' + spot.id,
    mode: spot.mode,
    name: spot.name,
    ap: spot.ap,
    dr: spot.dp,
    icon: image,
    image,
    species: '',
    flags: [],
    drops,
    expanded: drops,
    group: spot.territory.toUpperCase(),
    skill: spot.skill,
    custom: spot,
    trash,
  }
}
export function routeFor(run: Session, custom: TrackerSpot[] = []) {
  const id = run.tracker?.spotId
  if (id) {
    const ref = bySpotId.get(id) ?? custom.find((s) => s.id === id)
    if (ref?.mode === run.mode) return ref
  }
  return custom.find((s) => s.mode === run.mode && s.name === run.spot) ?? knownSpot(run.mode, run.spot)
}
export function belongsTo(run: Session, spot: TrackerSpot) {
  if (run.mode !== spot.mode) return false
  if (run.tracker?.spotId) return run.tracker.spotId === spot.id
  if (spot.custom) return run.spot === spot.name
  return knownSpot(spot.mode, run.spot)?.id === spot.id
}
export function favoriteKey(spot: TrackerSpot) {
  return spot.mode === 'pve' && !spot.custom ? spot.name : 'spot:' + spot.id
}
export function runMode(path: string, custom: TrackerSpot[] = []): Activity {
  const id = path.match(/\/user\/spot\/([\w-]+)/)?.[1]
  if (id) return bySpotId.get(id)?.mode ?? custom.find((s) => s.id === id)?.mode ?? 'pve'
  return modes.find((m) => path.startsWith(trackerRoot + '/user/' + m + '/')) ?? 'pve'
}
export function recentSpots(rows: Session[], custom: TrackerSpot[]) {
  const results = new Map<string, TrackerSpot>()
  for (const row of rows) {
    const spot = routeFor(row, custom)
    if (spot && !results.has(spot.id)) results.set(spot.id, spot)
    if (results.size === 10) break
  }
  return [...results.values()]
}
