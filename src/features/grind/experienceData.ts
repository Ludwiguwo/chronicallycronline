import { spots } from './catalog'
import type { CustomSpot } from './community'
import type { Sample } from './insights'
import { countPace, monsterPace, samplePace, validObservation, type LevelInfo } from './experience'

const patch = (id: number) => 'https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=' + id
export const expSources = {
  level: patch(19899),
  monsters: patch(19924),
  gear: patch(34962),
  party: 'https://blackdesert.pearlabyss.com/Asia/en-US/Game/Wiki?_masterWikiNo=52',
}

// PC Asia, 8 and 15 October 2026. The in-game examples show individual enemies.
// No spawn weights or kills per hour are supplied or implied.
export type Monster = { name: string; base: number }
export const monsterGuides = new Map<string, { url: string; date: string; monsters: Monster[] }>([
  [
    'Aphrodon Temple',
    {
      url: expSources.level,
      date: '8 Oct 2026',
      monsters: [
        { name: 'Goldfield Keeper', base: 85_147 },
        { name: 'Goldfield Scarecrow, Harvester, Tiller or Sower', base: 88_695 },
        { name: 'Blessed Goldfield Scarecrow', base: 106_434 },
        { name: 'Rapture-Blessed Goldfield monster', base: 133_042 },
      ],
    },
  ],
  [
    'Event Horizon',
    {
      url: expSources.monsters,
      date: '15 Oct 2026',
      monsters: [
        { name: 'Despair-Consumed Mermaid or Pirate', base: 191_709 },
        { name: 'Despair-Consumed Archer, Sorceress or Successor', base: 193_706 },
        { name: 'Despair-Consumed Knight or Valkyrie', base: 195_703 },
        { name: 'Despair-Consumed Blader or Mercenary', base: 197_700 },
        { name: 'Spacetime Debris (Normal)', base: 219_667 },
        { name: 'Despairbringer or Spacetime Debris (Special)', base: 259_606 },
        { name: 'Ibedor', base: 359_454 },
      ],
    },
  ],
])

export type ExpZone = {
  name: string
  region: string
  ap?: number | null
  dp?: number | null
  party?: number
  marni?: boolean
  source?: number
  adjusted?: boolean
  custom?: boolean
}
const guideZones: ExpZone[] = spots

export function expZones(custom: CustomSpot[], sampleNames: Iterable<string>) {
  const zones = new Map(guideZones.map((z) => [z.name, z]))
  for (const z of custom) {
    if (z.mode !== 'pve' || zones.has(z.name)) continue
    zones.set(z.name, { name: z.name, region: z.territory, ap: z.ap || null, dp: z.dp || null, custom: true })
  }
  for (const name of sampleNames) if (!zones.has(name)) zones.set(name, { name, region: '' })
  return [...zones.values()]
}

export type ExpFilters = {
  search: string
  region: string
  ap: number
  dp: number
  type: string
  className: string
  view: string
}
export const defaultFilters: ExpFilters = { search: '', region: '', ap: 0, dp: 0, type: '', className: '', view: '' }
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\p{Diacritic}'’]/gu, '')
    .toLowerCase()
    .trim()
export function zoneMatches(z: ExpZone, f: ExpFilters, samples: Sample[], favorites: string[], manual: boolean) {
  if (f.region && z.region !== f.region) return false
  if (f.ap && (!z.ap || z.ap > f.ap)) return false
  if (f.dp && (!z.dp || z.dp > f.dp)) return false
  if (f.search && !normalize(z.name + ' ' + z.region).includes(normalize(f.search))) return false
  if (f.className && !samples.length) return false
  if (f.view === 'recorded' && !samples.some(validObservation)) return false
  if (f.view === 'favorites' && !favorites.includes(z.name)) return false
  if (f.view === 'guide' && !monsterGuides.has(z.name)) return false
  if (f.view === 'manual' && !manual) return false
  switch (f.type) {
    case 'marni':
      return !!z.marni
    case 'party':
      return !!z.party
    case 'solo':
      return !!z.source && !z.party
    case 'elvia':
      return z.name.startsWith('[Elvia]')
    case 'dehkia':
      return z.name.startsWith('[Dehkia')
    case 'custom':
      return !!z.custom
    default:
      return true
  }
}

export type ZoneInput = { base?: number; killsHourly?: number }
export type ExpRow = ReturnType<typeof expRow>
export function expRow(
  zone: ExpZone,
  runs: Sample[],
  input: ZoneInput,
  info: LevelInfo,
  target: number | null,
  party: number,
) {
  const guide = monsterGuides.get(zone.name)
  const readings = runs.filter(validObservation)
  const measured = samplePace(info, readings, target, input.killsHourly)
  const allCounts = countPace(runs)
  const observedSpeed = input.base ? allCounts : countPace(readings) || allCounts
  const speed = input.killsHourly || observedSpeed
  const raw = input.base ? monsterPace(info, input.base, speed, target ?? 0, party) : null
  const result = input.base ? raw : measured
  // Show the endpoints for a published set of monsters until one is selected.
  // Each endpoint assumes every kill gave that amount, never a made-up average.
  const examples =
    guide?.monsters.map((monster) => ({
      ...monster,
      rate: monsterPace(info, monster.base, input.killsHourly || allCounts, target ?? 0, party),
    })) ?? []
  const range =
    !input.base && !readings.length && examples.length
      ? { low: examples[0], high: examples[examples.length - 1] }
      : null
  return {
    zone,
    guide,
    examples,
    range,
    readings,
    input,
    measured,
    raw,
    speed,
    observedSpeed,
    percent: result?.percent ?? null,
    hourly: result?.hourly ?? null,
    perKill: result?.perKill ?? null,
    useful: result?.useful ?? null,
  }
}

export function expOrder(a: ExpRow, b: ExpRow, sort: string) {
  const name = a.zone.name.localeCompare(b.zone.name)
  if (sort === 'name') return name
  if (sort === 'ap') return (a.zone.ap ?? Infinity) - (b.zone.ap ?? Infinity) || name
  if (sort === 'speed') return b.speed - a.speed || name
  if (sort === 'useful')
    return (
      (a.useful ?? a.range?.low.rate?.useful ?? Infinity) - (b.useful ?? b.range?.low.rate?.useful ?? Infinity) || name
    )
  if (sort === 'time') return b.measured.seconds - a.measured.seconds || name
  return (
    (b.percent ?? b.range?.low.rate?.percent ?? 0) - (a.percent ?? a.range?.low.rate?.percent ?? 0) ||
    Number(!!b.guide) - Number(!!a.guide) ||
    (a.zone.ap ?? Infinity) - (b.zone.ap ?? Infinity) ||
    name
  )
}
