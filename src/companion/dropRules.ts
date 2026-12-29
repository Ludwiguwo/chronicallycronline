import { z } from 'zod'
import type { Loot } from '../features/grind/session'
import { itemKey } from './goals'

export const sounds = { coin: 'Coin', gong: 'Gong', spark: 'Spark', signal: 'Signal' }
export const limitRules = 12
export const limitNames = 32
export const soundKey = 'companion.dropSounds'
const sound = z.union([z.enum(['coin', 'gong', 'spark', 'signal']), z.string().regex(/^clip-[0-9a-f-]{36}$/)])
const drop = z.object({
  id: z.int().min(0).max(999999999),
  item: z
    .string()
    .trim()
    .min(1)
    .max(96)
    .refine((v) => !!itemKey(v)),
})
export type Selection = z.infer<typeof drop>
export const sameItem = (a: Selection, b: Selection) =>
  a.id && b.id ? a.id === b.id : itemKey(a.item) === itemKey(b.item)
const itemList = z
  .array(drop)
  .max(limitNames)
  .refine((rows) => rows.every((r, i) => rows.findIndex((o) => sameItem(r, o)) === i))
export const ruleSchema = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
    enabled: z.boolean(),
    sound,
    kind: z.enum(['items', 'value', 'any']),
    minimum: z.int().min(1).max(1e14),
    stack: z.boolean(),
    include: itemList,
    exclude: itemList,
  })
  .refine(
    (r) =>
      r.kind !== 'items' || (r.include.length > 0 && r.include.some((i) => !r.exclude.some((e) => sameItem(e, i)))),
  )
const quietFlash = { enabled: false, sound: 'spark' }
export const dropSoundSchema = z.object({
  flash: z.object({ enabled: z.boolean(), sound }).default(quietFlash),
  enabled: z.boolean(),
  volume: z.int().min(0).max(100),
  live: z.boolean(),
  rules: z
    .array(ruleSchema)
    .max(limitRules)
    .refine((r) => new Set(r.map((i) => i.id)).size === r.length),
})
export type SoundRule = z.infer<typeof ruleSchema>
export type DropOptions = z.infer<typeof dropSoundSchema>
export const quietDrops: DropOptions = { enabled: false, volume: 55, live: true, rules: [], flash: quietFlash }
export function makeRule(): SoundRule {
  return {
    id: crypto.randomUUID(),
    enabled: true,
    kind: 'value',
    minimum: 10000000,
    stack: false,
    sound: 'coin',
    include: [],
    exclude: [],
  }
}
export function matchesDrop(rule: SoundRule, entry: Loot) {
  if (!rule.enabled || !entry.quantity || entry.channel === 'cost' || !entry.item.trim()) return false
  if (rule.exclude.some((v) => sameItem(v, entry))) return false
  if (rule.kind === 'any') return true
  if (rule.kind === 'items') return rule.include.some((v) => sameItem(v, entry))
  return entry.price * (rule.stack ? entry.quantity : 1) >= rule.minimum
}
// A batch can include overlapping rules. The player sets priority with the order.
// Exclusions belong to one rule. Later rules can still explicitly include an item.
export function cueFor(options: DropOptions, entries: Loot[]) {
  if (!options.enabled) return
  for (const rule of options.rules) {
    const item = entries.find((entry) => matchesDrop(rule, entry))
    if (item) return { rule, item }
  }
}
