import { z } from 'zod'
import { shareLimit, journalSchema, clicks, type Log } from './journal.ts'
import { itemById, stageNames, startIndex } from './items.ts'
import { growth, growthKey, type GrowthSettings } from './alchemy.ts'
import { ruleKey } from './catalog.ts'
import { distribution, stepSettings, probability, defaults, type Edits } from './cost.ts'
import { combine, luckLabel, type Trial } from './luck.ts'

const id = z.string().uuid()
export const publicationForm = z.strictObject({
  userId: id,
  revision: id.nullable(),
  listed: z.boolean(),
  clips: z.boolean(),
  ids: z
    .array(id)
    .min(1)
    .max(shareLimit)
    .refine((ids) => new Set(ids).size === ids.length),
  rotate: z.boolean().optional(),
})
export type Selection = Pick<z.infer<typeof publicationForm>, 'ids' | 'clips' | 'listed'>
export type Publication = Selection & { revision: string; id: string }
const methodEdit = z.object({
  method: z.enum(['raw', 'cron', 'origin']).optional(),
  fs: z.int().min(0).max(538).optional(),
  valks: z.boolean().optional(),
  pity: z.boolean().optional(),
  clicks: z.int().min(1).max(1001).optional(),
})
const bonus = z.object({ valks: z.int().min(10).max(13), permanent: z.int().min(0).max(5) })
const growthEdits = z.object({ pity: z.record(z.string(), z.boolean()).optional() })

// Build a fresh, public-only document on the server. The public route never
// reads a user's private storage. Scope edits to the grades being displayed.
export function projectPage(selection: Selection, records: Record<string, unknown>) {
  const journal = journalSchema.safeParse(records['enhance.lab.journal'])
  if (!journal.success) return
  const prefs = bonus.safeParse(records['enhance.lab.assumptions'])
  const { valks, permanent } = prefs.success ? prefs.data : defaults
  const plans = z.record(z.string(), z.unknown()).safeParse(records['enhance.lab.edits'])
  const rates = growthEdits.safeParse(records['enhance.lab.growth'])
  const options = { ...defaults, valks, permanent }
  const entries: Log[] = [],
    edits: Edits = {},
    pity: Record<string, boolean> = {}
  const ids: string[] = [],
    trials: Trial[] = [],
    items: string[] = []
  let attempts = 0,
    levels = 0
  for (const instance of selection.ids) {
    const log = journal.data.entries.find((e) => e.id === instance)
    if (!log) continue
    ids.push(instance)
    const item = itemById(log.item)!,
      start = startIndex(item, log.start)
    const entry: Log = { id: 'item-' + ids.length, item: item.id, start: log.start, levels: {} }
    entries.push(entry)
    if (items.length < 6) items.push(item.id)
    for (const [index, name] of stageNames(item).entries()) {
      if (index <= start) continue
      const result = log.levels[name],
        i = index - 1,
        rule = item.choice?.steps[i]
      const key = item.stone ? growthKey(item.stone, i) : ruleKey(item.choice!, rule!)
      if (rule && plans.success) {
        const parsed = methodEdit.safeParse(plans.data[key])
        if (parsed.success) edits[key] = parsed.data
      }
      if (item.stone && rates.success && rates.data.pity?.[key] != null) pity[key] = rates.data.pity[key]
      if (!result) continue
      const { state, fs, successes, pities, failures, limit, clip } = result
      entry.levels[name] = {
        state,
        fs,
        successes,
        pities,
        failures,
        limit,
        ...(selection.clips && clip ? { clip } : {}),
      }
      if (clicks(result)) levels++
      attempts += clicks(result)
      if (!successes || (rule && !rule.fixed && fs == null)) continue
      const odds = rule
        ? probability(rule, fs ?? 0, stepSettings(rule, edits[key] ?? {}, options).method, limit ?? rule.pity)
        : distribution(() => growth[i].rate / 100, growth[i].pity)
      trials.push({ odds, attempts: clicks(result), times: successes })
    }
  }
  if (!entries.length) return
  const summary = { items, count: entries.length, attempts, levels, luck: luckLabel(combine(trials)) }
  const growthSettings: GrowthSettings = { pity }
  return { ids, summary, page: { entries, edits, bonuses: { valks, permanent }, growth: growthSettings } }
}
type Projection = NonNullable<ReturnType<typeof projectPage>>
export type Creator = { id: string; name: string; handle?: string }
export type PublicPage = Creator & Projection['page']
export type CommunityCard = Creator & Projection['summary']
export type Directory = { cards: CommunityCard[]; count: number }
