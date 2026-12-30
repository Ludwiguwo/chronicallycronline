import { z } from 'zod'
import { choicesFor } from './catalog'
import { activities, regions, skills, type Activity, type Region, type Session } from './session'

export const customSpotsKey = 'grind.customSpots'
export const customDropLimit = 80
export const rivalsKey = 'grind.rivals'
export const postId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)
const timestamp = z
  .int()
  .min(Date.UTC(2000, 0, 1))
  .max(Date.UTC(2200, 0, 1))
const label = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[^\x00-\x1F\x7F-\x9F\u202A-\u202E\u2066-\u2069]*$/, 'Use plain text without control characters.')
const author = label(100).min(1)
export const rivalsSchema = z
  .array(z.object({ region: z.enum(regions), userId: postId, author }))
  .max(200)
  .refine((rows) => unique(rows.map((r) => r.region + '/' + r.userId)), 'This rival is already followed.')
export type Rival = z.infer<typeof rivalsSchema>[number]

function unique(keys: string[]) {
  return new Set(keys).size === keys.length
}
function normalized(text: string) {
  return text.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
}

// Public snapshots are always reconstructed with this allowlist. Library metadata and
// personal history must never be published as part of a spot definition.
export const definitionSchema = z
  .object({
    v: z.literal(1),
    mode: z.enum(Object.keys(activities) as Activity[]),
    name: label(90).min(1, 'Enter a spot name.'),
    territory: label(64),
    skill: z.enum(skills).optional(),
    ap: z.int().min(0).max(9999),
    dp: z.int().min(0).max(9999),
    vendor: label(96),
    price: z.int().min(0).max(10_000_000_000_000),
    drops: z
      .array(label(96).min(1))
      .max(customDropLimit)
      .refine((names) => unique(names.map(normalized)), 'Remove duplicate drops.'),
    description: label(480),
  })
  .superRefine((row, ctx) => {
    if ((row.mode === 'life') !== !!row.skill)
      ctx.addIssue({ code: 'custom', path: ['skill'], message: 'Select a skill only for a life skill route.' })
    if (row.mode === 'life' && (row.ap || row.dp))
      ctx.addIssue({ code: 'custom', path: ['ap'], message: 'Life skill routes do not need AP or DP.' })
  })
export type Definition = z.infer<typeof definitionSchema>
export const customSpotSchema = definitionSchema.safeExtend({
  id: postId,
  region: z.enum(regions),
  updatedAt: timestamp,
  sourceId: postId.optional(),
  publicationId: postId.optional(),
  // Tracker item identities distinguish different map pieces with the same
  // translated name. Only the displayed names are part of a public template.
  trackerColumns: z.array(postId).max(customDropLimit).refine(unique).optional(),
  offerDiscovery: z.boolean().optional(),
})
export type CustomSpot = z.infer<typeof customSpotSchema>
const nameKey = (row: Pick<CustomSpot, 'region' | 'mode' | 'name'>) =>
  [row.region, row.mode, normalized(row.name)].join('/')
export const customSpotsSchema = z
  .array(customSpotSchema)
  .max(250, 'Save up to 250 custom spots. Remove a spot to make room.')
  .refine((rows) => unique(rows.map((row) => row.id)), 'Each spot needs a distinct ID.')
  .refine((rows) => unique(rows.map(nameKey)), 'This spot name is in use. Choose a different name.')
  .refine(
    (rows) => unique(rows.flatMap((r) => (r.sourceId ? [r.sourceId] : []))),
    'This spot is already in your library.',
  )
  .refine(
    (rows) => unique(rows.flatMap((r) => (r.publicationId ? [r.publicationId] : []))),
    'Each spot can have one current publication.',
  )
  .refine(
    (rows) => new TextEncoder().encode(JSON.stringify(rows)).byteLength <= 445 * 1024,
    'Your spot library is full. Remove a spot to make room.',
  )

export function newDefinition(mode: Activity = 'pve'): Definition {
  return {
    v: 1,
    mode,
    ...(mode === 'life' ? { skill: skills[0] } : {}),
    name: '',
    territory: '',
    ap: 0,
    dp: 0,
    vendor: '',
    price: 0,
    drops: [],
    description: '',
  }
}
export function definitionFromRun(run: Session): Definition {
  const drops = new Map<string, string>()
  for (const line of run.loot) {
    if (line.channel === 'cost' || drops.has(normalized(line.item))) continue
    drops.set(normalized(line.item), line.item)
    if (drops.size === 12) break
  }
  return {
    ...newDefinition(run.mode),
    name: run.spot,
    price: run.price,
    drops: [...drops.values()],
    ...(run.mode === 'life' ? { skill: run.skill } : {}),
  }
}

const publicSpot = z.object({
  id: postId,
  region: z.enum(regions),
  author,
  playerHandle: z
    .string()
    .regex(/^[a-z0-9-]{3,30}$/)
    .optional()
    .catch(undefined),
  userId: postId,
  createdAt: timestamp,
  likes: z.int().min(0).max(1_000_000_000),
  mine: z.boolean(),
  liked: z.boolean(),
  data: definitionSchema,
})
export type SpotPost = z.infer<typeof publicSpot>
export function readSpotPost(payload: unknown) {
  return z.object({ entry: publicSpot }).parse(payload).entry
}
export function readSpotBoard(payload: unknown, region: Region) {
  const { entries } = z.object({ entries: z.array(z.unknown()).max(500) }).parse(payload)
  const seen = new Set<string>()
  const rows: SpotPost[] = []
  for (const raw of entries) {
    const checked = publicSpot.safeParse(raw)
    if (!checked.success || checked.data.region !== region || seen.has(checked.data.id)) continue
    seen.add(checked.data.id)
    rows.push(checked.data)
  }
  return { entries: rows, omitted: entries.length - rows.length }
}

export function rankSpots(posts: SpotPost[], by: 'popular' | 'recent' | 'name') {
  return [...posts].sort((a, b) => {
    const primary = by === 'popular' ? b.likes - a.likes : by === 'name' ? a.data.name.localeCompare(b.data.name) : 0
    return primary || b.createdAt - a.createdAt || a.id.localeCompare(b.id)
  })
}

export function matchesSpot(s: Definition, query: string, mode: string, territory: string, author = '') {
  if ((mode && s.mode !== mode) || (territory && s.territory !== territory)) return false
  const haystack = normalized(
    [s.name, s.territory, s.vendor, ...s.drops, s.description, activities[s.mode], s.skill, author].join(' '),
  )
  return normalized(query)
    .split(' ')
    .every((term) => haystack.includes(term))
}

/** Match by mode and name so old journals and clocks can use the library without schema changes. */
export function findCustom(spots: CustomSpot[], mode: Activity, name: string) {
  return spots.find((row) => row.mode === mode && row.name === name)
}

export function nameTaken(spots: CustomSpot[], region: Region, row: Definition, editId?: string) {
  const value = normalized(row.name)
  if (choicesFor(row.mode, row.skill ?? skills[0]).some((n) => normalized(n) === value)) return true
  return spots.some(
    (r) => r.region === region && r.mode === row.mode && r.id !== editId && normalized(r.name) === value,
  )
}
export function availableName(spots: CustomSpot[], region: Region, row: Definition) {
  if (!nameTaken(spots, region, row)) return row.name
  for (let i = 1; i <= spots.length + 2; i++) {
    const suffix = i === 1 ? ' (custom)' : ' (custom ' + i + ')'
    const base = row.name
      .slice(0, 90 - suffix.length)
      .replace(/[\uD800-\uDBFF]$/, '')
      .trimEnd()
    const name = base + suffix
    if (!nameTaken(spots, region, { ...row, name })) return name
  }
  return ''
}

export function planSpot(
  spots: CustomSpot[],
  region: Region,
  draft: Definition,
  options: {
    edit?: CustomSpot
    from?: SpotPost
    trackerColumns?: string[]
    offerDiscovery?: boolean
    templateId?: string
  } = {},
): { ok: true; spots: CustomSpot[]; item: CustomSpot } | { ok: false; error: string } {
  const { edit, from } = options
  const parsed = definitionSchema.safeParse(draft)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const row = parsed.data
  if (
    (edit && from) ||
    (from && from.region !== region) ||
    (edit && (edit.region !== region || !spots.some((s) => s.id === edit.id && s.updatedAt === edit.updatedAt)))
  )
    return { ok: false, error: 'Your library changed. Reopen this spot and try again.' }
  if (nameTaken(spots, region, row, edit?.id))
    return { ok: false, error: 'This name is in the guide or your library. Choose a distinct spot name.' }
  const item: CustomSpot = {
    ...row,
    region,
    id: edit?.id ?? crypto.randomUUID(),
    updatedAt: Date.now(),
    sourceId: from && !from.mine ? from.id : (edit?.sourceId ?? options.templateId),
    publicationId: from?.mine ? from.id : edit?.publicationId,
    trackerColumns:
      options.trackerColumns ??
      (edit && JSON.stringify(row.drops) === JSON.stringify(edit.drops) ? edit.trackerColumns : undefined),
    offerDiscovery: options.offerDiscovery ?? edit?.offerDiscovery,
  }
  const next = customSpotsSchema.safeParse([item, ...spots.filter((s) => s.id !== edit?.id)])
  if (!next.success) return { ok: false, error: next.error.issues[0].message }
  return { ok: true, spots: next.data, item: next.data[0] }
}

export type BoardKind = 'grind' | 'grind-spots'
const ownPost = z.object({
  id: postId,
  kind: z.enum(['grind', 'grind-spots']),
  region: z.enum(regions),
  created: timestamp,
})
export type OwnPost = z.infer<typeof ownPost>
/** /api/posts includes other board kinds and all regions. Deletions must stay in the selected board and region. */
export function readPosts(payload: unknown, region: Region, kind: BoardKind) {
  const { items } = z.object({ items: z.array(z.unknown()) }).parse(payload)
  const posts = new Map<string, OwnPost>()
  for (const value of items) {
    const checked = ownPost.safeParse(value)
    if (checked.success && checked.data.kind === kind && checked.data.region === region)
      posts.set(checked.data.id, checked.data)
  }
  return [...posts.values()].sort((a, b) => b.created - a.created)
}
