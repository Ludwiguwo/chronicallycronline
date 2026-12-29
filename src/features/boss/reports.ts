import { z } from 'zod'
import type { Spawn } from './schedule'

const MIN = 60_000
const HOUR = 60 * MIN
export const variants = {
  Kzarka: 'Nightmarish Kzarka',
  Nouver: 'Bloodstorm Nouver',
  Karanda: 'Stormbringer Karanda',
  Kutum: 'Thundercloud Kutum',
  Bulgasal: 'Dark Bonghwang',
  'Golden Pig King': 'Dark Bonghwang',
  Sangoon: 'Dark Bonghwang',
  Uturi: 'Dark Bonghwang',
} as const
export type Eligible = keyof typeof variants
export const isEligible = (name: string): name is Eligible => Object.hasOwn(variants, name)
export const variantNames = Object.keys(variants) as Eligible[]

export const buffs = {
  earth: {
    name: 'Blessing of the Thriving Earth',
    short: 'Thriving Earth',
    effect: 'Item drop rate +20%',
    minutes: 180,
  },
  sun: { name: 'Blessing of the Warm Sun', short: 'Warm Sun', effect: 'AP +1', minutes: 180 },
  moon: { name: 'Blessing of the Soft Moon', short: 'Soft Moon', effect: 'DP +1', minutes: 180 },
  bell: { name: 'Golden Bell', short: 'Golden Bell', effect: 'Combat EXP +100%', minutes: 60 },
  edana: { name: 'Edana’s Blessing', short: 'Edana’s Blessing', effect: 'Item drop rate +100%', minutes: 60 },
} as const
export type Buff = keyof typeof buffs
export const buffNames = Object.keys(buffs) as Buff[]
export const shrineBosses: Partial<Record<Buff, string[]>> = {
  moon: ['Mudang Wraith (Bari)', 'Songakshi', 'Bamboo Legion Lieutenant'],
  sun: ['Golden Pig King', 'Apex Changui', 'Oduksini'],
  earth: ['Gumiho', 'Duoksini', 'Sangoon', 'Imoogi'],
}

// Field bosses and hunting targets have channel-specific appearances.
// Routes are named after areas in the Pearl Abyss Field Bosses and Hunting guides.
export const fieldTargets = {
  'Blue Whale': ['Calpheon Sea', 'Balenos Sea', 'Mediah Sea'],
  'Fugitive Khalk': ['Longleaf Tree Forest', 'Tungrad Forest / Hasrah Cliff'],
  'King Griffon': ['Ash Forest'],
  'Dastard Bheg': ['Balenos Forest'],
  'Red Nose': ['Agris Steppe'],
  'Dim Tree Spirit': ['Forest of Seclusion'],
  'Giant Mudster': ['Glish Ruins', 'Southern Marsh', 'Glish Swamp'],
  Katzvariak: ['Tshira Ruins'],
  'Black Shadow': ['Marni Farm Ruins', 'Calpheon', 'Serendia', 'Balenos'],
}
export type FieldTarget = keyof typeof fieldTargets
export const fieldNames = Object.keys(fieldTargets) as FieldTarget[]
export const isHunt = (target: FieldTarget) =>
  target === 'Blue Whale' || target === 'Fugitive Khalk' || target === 'King Griffon'

export const domains = [
  'Jordine',
  'Rusalka',
  'Enslar',
  'Cartian',
  'Caphras',
  'Agris',
  'Markthanan',
  'Elion',
  'Aal',
  'Hadum',
] as const
export type Domain = (typeof domains)[number]

const id = z.string().regex(/^[\w-]{1,128}$/)
const timestamp = z.number().int().positive().max(8_640_000_000_000_000)
const common = z.object({
  id,
  userId: id,
  author: z.string().trim().min(1).max(100),
  createdAt: timestamp,
  region: z.string(),
  mine: z.boolean(),
  likes: z.number().int().nonnegative(),
  liked: z.boolean(),
})
const greaterData = z.object({
  boss: z.enum(variantNames),
  spawn: timestamp,
  form: z.enum(['greater', 'normal']),
})
const caveData = z.object({ state: z.enum(['open', 'closed']) })
const location = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[\p{L}\p{M}\p{N} ()'’._-]+$/u)
  .regex(/[\p{L}]/u)
export const buffData = z
  .object({
    buff: z.enum(buffNames),
    place: location,
    remaining: z.number().int().positive(),
    source: z.string().max(50).optional(),
    usesLeft: z.number().int().min(0).max(9).optional(),
  })
  .refine(
    (data) =>
      data.remaining <= buffs[data.buff].minutes &&
      (data.source === undefined || !!shrineBosses[data.buff]?.includes(data.source)) &&
      (data.usesLeft === undefined || data.buff === 'edana') &&
      (data.buff !== 'edana' || domains.some((domain) => domain === data.place)),
  )
// The calendar join also checks the exact boss name, scheduled instant and
// reporting deadline. Never trust a client-supplied timestamp as the reading time.
const observation = z
  .object({
    channel: location,
    status: z.enum(['alive', 'defeated', 'despawned']),
    hp: z.number().int().min(0).max(100).nullable(),
  })
  .refine(({ status, hp }) =>
    status === 'alive' ? hp === null || hp > 0 : status === 'defeated' ? hp === 0 : hp === null,
  )
export const healthData = observation.safeExtend({
  boss: z.string().min(1).max(40),
  spawn: timestamp,
})
export const fieldData = observation
  .safeExtend({
    target: z.enum(fieldNames),
    area: z.string().max(50),
    landmark: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .regex(/^[\p{L}\p{N}\p{M} ()'’.,_-]+$/u)
      .optional(),
  })
  .refine(({ target, area }) => fieldTargets[target].includes(area))
export const ledgerData = z.object({
  domain: z.enum(domains),
  week: timestamp,
  payout: z.number().int().nonnegative(),
})
export const rulerData = z.object({
  domain: z.enum(domains),
  week: timestamp,
  family: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^[\p{L}\p{M}\p{N}_]+$/u)
    .regex(/[\p{L}\p{N}]/u),
})
export type VariantData = z.infer<typeof greaterData>
export type CaveData = z.infer<typeof caveData>
export type BuffData = z.infer<typeof buffData>
export type HealthData = z.infer<typeof healthData>
export type RulerData = z.infer<typeof rulerData>
export type FieldData = z.infer<typeof fieldData>
export type LedgerData = z.infer<typeof ledgerData>
export type Report<T> = z.infer<typeof common> & { data: T }
export type Sightings = Report<VariantData>[]
export type CaveReports = Report<CaveData>[]
export type BuffReports = Report<BuffData>[]
export type Feeds = {
  'greater-bosses': Sightings
  'golden-pig': CaveReports
  'server-buffs': BuffReports
  'boss-health': Report<HealthData>[]
  'edana-rulers': Report<RulerData>[]
  'edana-ledger': Report<LedgerData>[]
  'field-reports': Report<FieldData>[]
}
export type Board = keyof Feeds

const schemas = {
  'greater-bosses': common
    .extend({ data: greaterData })
    .refine((e) => e.createdAt >= e.data.spawn && e.createdAt - e.data.spawn <= 24 * HOUR),
  'golden-pig': common.extend({ data: caveData }),
  'server-buffs': common.extend({ data: buffData }),
  'boss-health': common
    .extend({ data: healthData })
    .refine((e) => e.createdAt >= e.data.spawn && e.createdAt < e.data.spawn + 30 * MIN),
  'edana-rulers': common.extend({ data: rulerData }),
  'edana-ledger': common.extend({ data: ledgerData }),
  'field-reports': common.extend({ data: fieldData }),
}

// Board content is public user input, even if it came from this installation.
// Server creation time is authoritative for sightings and remaining durations.
export function readEntries<K extends Board>(kind: K, input: unknown, region: string, now: number): Feeds[K] {
  if (!input || typeof input !== 'object' || !('entries' in input) || !Array.isArray(input.entries)) {
    throw new Error('Invalid board response')
  }
  const ids = new Set<string>()
  const rows = []
  for (const raw of input.entries) {
    const parsed = schemas[kind].safeParse(raw)
    if (!parsed.success) continue
    const row = parsed.data
    if (row.region !== region || ids.has(row.id) || row.createdAt > now + minuteTolerance) continue
    ids.add(row.id)
    rows.push(row)
  }
  return rows.sort((a, b) => b.createdAt - a.createdAt) as Feeds[K]
}
const minuteTolerance = 2 * MIN

export type SightingGroup = {
  boss: Eligible
  spawn: number
  votes: Sightings
  greater: number
  normal: number
  result: 'greater' | 'normal' | 'split' | 'unknown'
}

// Only actual local calendar slots can contribute to rates. A player's newest
// report supersedes their older reports for the same boss and instant.
export function tallySpawns(events: Spawn[], entries: Sightings): SightingGroup[] {
  const groups = new Map<string, SightingGroup>()
  for (const row of events)
    if (isEligible(row.name)) {
      groups.set(row.name + row.at, {
        boss: row.name,
        spawn: row.at,
        votes: [],
        greater: 0,
        normal: 0,
        result: 'unknown',
      })
    }
  const seen = new Set<string>()
  for (const row of entries) {
    const key = row.data.boss + row.data.spawn
    const group = groups.get(key)
    const userKey = key + '/' + row.userId
    if (!group || seen.has(userKey)) continue
    seen.add(userKey)
    group.votes.push(row)
    group[row.data.form]++
  }
  for (const group of groups.values()) {
    if (group.votes.length)
      group.result = group.greater === group.normal ? 'split' : group.greater > group.normal ? 'greater' : 'normal'
  }
  return [...groups.values()].sort((a, b) => b.spawn - a.spawn)
}

export function variantRate(groups: SightingGroup[], boss: Eligible) {
  const decided = groups.filter((g) => g.boss === boss && (g.result === 'normal' || g.result === 'greater'))
  const greater = decided.filter((g) => g.result === 'greater').length
  return { greater, total: decided.length, rate: decided.length ? (100 * greater) / decided.length : null }
}

export const caveFreshness = 24 * HOUR

/** Adjacent confirmations are one period. The first period in the sample
 * has no known start and cannot contribute a complete duration. */
export function caveStatus(entries: CaveReports, now: number) {
  const latest = entries[0] ?? null
  const changes: CaveReports = []
  for (const row of entries.slice().reverse()) {
    if (changes.at(-1)?.data.state !== row.data.state) changes.push(row)
  }
  const current = changes.at(-1)
  const stale = latest && now - latest.createdAt >= caveFreshness
  const durations: number[] = []
  if (current)
    for (let i = 1; i < changes.length - 1; i++) {
      const change = changes[i],
        next = changes[i + 1]
      if (change.data.state !== current.data.state) continue
      const duration = next.createdAt - change.createdAt
      if (duration > 0) durations.push(duration)
    }
  durations.sort((a, b) => a - b)
  const n = durations.length
  const median = n >= 3 ? (durations[Math.floor(n / 2)] + durations[Math.floor((n - 1) / 2)]) / 2 : null
  return {
    latest,
    state: latest && !stale ? latest.data.state : 'unknown',
    stale: !!stale,
    since: current?.createdAt ?? null,
    samples: n,
    median,
    estimate: current && median && !stale ? current.createdAt + median : null,
  } as const
}

export function placeKey(place: string) {
  return place
    .trim()
    .toLowerCase()
    .replace(/[\s._-]+/g, '')
}

export function activeBuffs(reports: BuffReports, now: number) {
  // A new reading of remaining time replaces the previous reading on that
  // channel, even if it shortens the timer. Distinct blessings can coexist.
  const seen = new Set<string>()
  return reports
    .flatMap((report) => {
      const { buff, place, remaining } = report.data
      const key = buff + '/' + placeKey(place)
      if (seen.has(key)) return []
      seen.add(key)
      const end = report.createdAt + remaining * MIN
      return end > now ? [{ ...report, end }] : []
    })
    .sort((a, b) => a.end - b.end)
}

export const fieldFreshness = 10 * MIN
export type FieldReport = Feeds['field-reports'][number]

export function fieldKey({ target, channel, area }: FieldData) {
  // Hunting routes may coexist. A fleeing field boss changing area stays
  // the same encounter on its channel.
  return [target, placeKey(channel), isHunt(target) ? area : ''].join('/')
}

export function fieldBoard(entries: FieldReport[], now: number) {
  const history = entries.filter((row) => row.createdAt <= now && now - row.createdAt < 24 * HOUR)
  const current = new Map<string, FieldReport & { first: FieldReport }>()
  for (let i = history.length - 1; i >= 0; i--) {
    const row = history[i]
    const key = fieldKey(row.data)
    if (row.data.status !== 'alive') {
      current.delete(key)
      continue
    }
    const last = current.get(key)
    const first = last && row.createdAt - last.createdAt < fieldFreshness ? last.first : row
    current.set(key, { ...row, first })
  }
  const recent = [...current.values()]
    .filter((row) => now - row.createdAt < fieldFreshness)
    .sort((a, b) => b.createdAt - a.createdAt)
  return { recent, history }
}

export function newFieldSightings(entries: FieldReport[], selected: FieldTarget[], since: number, checked: number) {
  return fieldBoard(entries, checked).recent.filter(
    ({ data, first }) =>
      first.createdAt > since && checked - first.createdAt < 3 * MIN && selected.includes(data.target),
  )
}
