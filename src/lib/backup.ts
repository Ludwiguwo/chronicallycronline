import { z } from 'zod'
import { savedGuideDraft, playerSlug } from '@/data/guide-model.mjs'
import { worldSchema } from './world'
import { navigationLocales } from './navigation'
import { publisherLocales } from './publisher'
import { shortcutCatalog } from '@/data/tools'
import { dropPricesSchema, lifePresetsSchema, pinnedBuffsSchema } from '@/features/grind/dropModel'
import { customSpotsSchema, rivalsSchema } from '@/features/grind/community'
import { benchmarkSchema, sessionPinsSchema } from '@/features/grind/tracker/preferences'
import { regions, sessionSchema } from '@/features/grind/session'
import { gearEntries } from '@/features/gear/backup'
import { lookRecord, photosSchema } from '@/features/looks/lookModel'
import { tierRecord } from '@/features/looks/tierModel'
import { taskSchema, timerSchema, settingsSchema } from '@/features/boss/schemas'
import { accentKey, awakeKey, hexColor } from './display'
import { overlaySchema } from '@/companion/overlay'
import { dropSoundSchema, soundKey } from '@/companion/dropRules'
import { alertSchema } from '@/companion/signals'
import { activitySchema, draftKey } from '@/companion/activities'
import { draftSchema } from '@/companion/loot'
import { pendingKey, pendingSchema } from '@/companion/unfinished'
import { enhanceEntries } from '@/features/enhance/backup'
import { conditions } from '@/features/market/conditions'

const header = z.object({
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  data: z.record(z.string().max(150), z.unknown()),
})
const strings = z.array(z.string().trim().min(1).max(190)).max(4000)
const watch = z.object({
  id: z.int().positive().max(999999999),
  name: z.string().min(1).max(150),
  sid: z.int().min(0).max(99),
})
const alert = watch.extend({
  uid: z.string().min(1).max(100),
  kind: z.string().refine((v) => Object.hasOwn(conditions, v)),
  target: z.number().min(0).max(Number.MAX_SAFE_INTEGER),
  enabled: z.boolean(),
})
const originUrl = (...origins: string[]) =>
  z
    .string()
    .max(2048)
    .refine((raw) => {
      try {
        const parsed = new URL(raw)
        return !parsed.username && !parsed.password && origins.includes(parsed.origin)
      } catch {
        return false
      }
    })
const entries: Record<string, z.ZodType> = {
  [accentKey]: hexColor,
  [awakeKey]: z.boolean(),
  region: z.enum(regions),
  'header.world': z.boolean(),
  'header.widgets': worldSchema,
  recentSearches: strings,
  'publisher.locale': z.enum(publisherLocales),
  'navigation.locale': z.enum(navigationLocales),
  ...gearEntries,
  'companion.overlay': overlaySchema,
  'companion.alerts': alertSchema,
  [soundKey]: dropSoundSchema,
  'market.notifications': z.boolean(),
  'boss:weekly-view': z.enum(['names', 'icons']),
  'home.shortcuts': strings.refine(
    (items) =>
      items.length > 0 &&
      items.length <= 6 &&
      new Set(items).size === items.length &&
      items.every((path) => shortcutCatalog.some((t) => t.path === path)),
  ),
  'guides.draft': savedGuideDraft,
  'guides.bookmarks': strings,
  'coupons.claimed': strings,
  'events.saved': strings,
  'events.view': z.enum(['timeline', 'list']),
  'videos.saved': strings,
  'news.saved': z
    .array(
      z.object({
        title: z.string().max(500),
        date: z.string().max(40),
        category: z.string().max(80),
        url: originUrl('https://www.naeu.playblackdesert.com'),
        summary: z.string().max(1500).optional(),
        image: originUrl('https://s1.pearlcdn.com', 'https://static.pearlcdn.com').optional(),
      }),
    )
    .max(350),
  'market.cooking.references': z.boolean(),
  'market.favorites': z.array(watch),
  'market.viewed': z.array(watch),
  'market.tax': z.object({
    valuePack: z.boolean(),
    fame: z.number().min(0).max(5),
    bonus: z.number().min(0).max(100),
    customRate: z.number().min(0).max(100).nullable(),
  }),
  'grind.favorites': strings,
  'grind.league.priceNotice': z.boolean(),
  'grind.tierLikes': strings,
  'grind.tierIcons': z.boolean(),
  'grind.lifePresets': lifePresetsSchema,
  'grind.pinnedBuffs': pinnedBuffsSchema,
  'grind.customSpots': customSpotsSchema,
  'grind.rivals': rivalsSchema,
  'looks:closet': z.array(lookRecord),
  'looks:tiers': z.array(tierRecord),
  'looks:bookmarks': strings,
  'looks:tier-compact': z.boolean(),
  'boss:clock': z.enum(['local', 'regional', 'utc']),
  'boss:format': z.enum(['12', '24']),
  'boss:alerts': settingsSchema,
  'boss:hide-done': z.boolean(),
  ...enhanceEntries,
}
for (const region of regions) {
  entries['grind.benchmarks.' + region] = benchmarkSchema
  entries['grind.sessionBuffs.' + region] = sessionPinsSchema
  entries['grind.dropPrices.' + region] = dropPricesSchema
  entries['companion.activity.' + region] = activitySchema
  entries[pendingKey(region)] = pendingSchema(region)
  for (const mode of activitySchema.options) entries[draftKey(region, mode)] = draftSchema
  for (const trade of ['cooking', 'alchemy']) {
    entries['market.delivery.' + region + '.' + trade] = z.object({
      mastery: z.number().min(0).max(300),
      grade: z.int().min(0).max(5),
    })
    entries['market.costs.' + region + '.' + trade] = z.record(
      z.string().regex(/^[1-9]\d{0,8}$/),
      z.object({
        units: z.int().nonnegative().max(10000).optional(),
        price: z.int().nonnegative().max(1e9).optional(),
      }),
    )
  }
  entries['market.alerts.' + region] = z.array(alert).max(40)
  entries['boss:checklist:' + region] = z.array(taskSchema).max(250)
  entries['boss:timers:' + region] = z.array(timerSchema).max(50)
  entries['market.cp.' + region] = z.int().nonnegative().max(10000)
}
const bucket = z.array(sessionSchema)
const journalKeys = Array.from({ length: 4 }, (_, i) => 'grind.sessions.' + (i + 1))
const isPhotoKey = (key: string) => /^looks:photos:[a-z0-9_-]{1,100}$/i.test(key)
export type RestorePlan = {
  date: string
  ready: [string, unknown][]
  skipped: string[]
  existing: string[]
  owner: string
}
function bytes(x: unknown) {
  return new TextEncoder().encode(JSON.stringify(x)).byteLength
}
export function planRestore(
  input: unknown,
  local: Record<string, unknown>,
  replace: boolean,
  owner: string,
): RestorePlan {
  const headerResult = header.safeParse(input)
  if (!headerResult.success) throw new Error('Choose a ChronicallyCronline JSON backup.')
  const { exportedAt, data } = headerResult.data
  if (Object.keys(data).length > 1200 || bytes(data) > 12 * 1024 * 1024)
    throw new Error('The saved data exceeds the account limit.')
  const result: RestorePlan = { date: exportedAt, ready: [], skipped: [], existing: [], owner }
  const proposed = { ...local }
  function add(key: string, value: unknown) {
    result.ready.push([key, value])
    proposed[key] = value
  }
  for (const [key, value] of Object.entries(data)) {
    if (journalKeys.includes(key)) continue
    const schema = Object.hasOwn(entries, key)
      ? entries[key]
      : isPhotoKey(key)
        ? photosSchema
        : key.startsWith('guides.draft.') && playerSlug.test(key.slice(13))
          ? savedGuideDraft
          : null
    const valid = schema?.safeParse(value)
    if (!valid?.success || bytes(valid.data) > 450 * 1024) {
      result.skipped.push(key)
      continue
    }
    if (Object.hasOwn(local, key) && !replace) {
      result.existing.push(key)
      continue
    }
    add(key, valid.data)
  }
  // A journal spans up to four buckets. Restore it as one unit so a partial import
  // cannot duplicate a session or leave old sessions in higher-numbered buckets.
  if (journalKeys.some((k) => Object.hasOwn(data, k))) {
    const present = journalKeys.filter((k) => Object.hasOwn(data, k))
    const parts = journalKeys.map((k) => bucket.safeParse(Object.hasOwn(data, k) ? data[k] : []))
    const sessions = parts.flatMap((p) => (p.success ? p.data : []))
    if (
      parts.some((p) => !p.success || bytes(p.data) > 450 * 1024) ||
      new Set(sessions.map((s) => s.id)).size !== sessions.length
    )
      result.skipped.push(...present)
    else if (!replace && journalKeys.some((k) => Object.hasOwn(local, k))) result.existing.push(...present)
    else
      journalKeys.forEach((key, i) => {
        if (Object.hasOwn(data, key) || Object.hasOwn(local, key)) add(key, parts[i].data)
      })
  }
  if (Object.keys(proposed).length > 1200 || bytes(proposed) > 12 * 1024 * 1024)
    throw new Error('The combined data would exceed the account limit.')
  return result
}
