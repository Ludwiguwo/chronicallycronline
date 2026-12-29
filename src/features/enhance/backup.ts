import { z } from 'zod'
import { equipmentById } from './equipment'
import { materials, MAX_PRICE } from './prices'
import { MAX_ATTEMPTS, MAX_STACK, HISTORY_LIMIT } from './simulation'
import { origins, stackItems } from './stack'
import { pieces, grades } from './caphras'
import { regions } from '@/features/grind/session'
import { planSchema, settingsSchema } from './planning'
import { inventorySchema } from './inventory'

const count = (max = Number.MAX_SAFE_INTEGER) => z.int().nonnegative().max(max)
const key = z.string().regex(/^[A-Za-z0-9:_-]{1,100}$/)
const material = key.refine((s) => Object.hasOwn(materials, s))
const rank = z.int().min(-14).max(10)
const gearId = key.refine((id) => equipmentById.has(id))
function knownStage(value: { gear: string; rank: number }) {
  return !!equipmentById.get(value.gear)?.steps.some((s) => s.target === value.rank)
}
const settings = z
  .object({
    gear: gearId,
    rank,
    stack: count(MAX_STACK),
    cron: z.boolean(),
    artisan: z.boolean(),
    limit: count(MAX_ATTEMPTS).min(1),
    failGain: count(50).optional(),
    durability: count(200).optional(),
    cronCount: count(99999).optional(),
  })
  .refine(knownStage)
const entry = z
  .object({
    id: count(),
    gear: gearId,
    rank,
    region: z.enum(regions),
    material,
    count: count(99999),
    stack: count(MAX_STACK),
    pity: count(),
    chance: z.number().min(0).max(100),
    guaranteed: z.boolean(),
    cron: count(99999),
    success: z.boolean(),
    drop: z.boolean(),
    stackAfter: count(MAX_STACK),
    pityAfter: count(),
    durability: count(200),
    fragments: count(200),
    copies: count(200),
    cost: z.number().nonnegative().max(1e21),
    partial: z.boolean(),
    at: count(8_640_000_000_000_000).optional(),
    batchId: count().optional(),
    setup: settingsSchema.optional(),
  })
  .refine(knownStage)
const totals = z.object({
  attempts: count(),
  successes: count(),
  guaranteed: count(),
  downgrades: count(),
  durability: count(),
  fragments: count(),
  copies: count().default(0),
  crons: count(),
  cost: z.number().nonnegative().max(1e25),
  partial: z.boolean(),
})
const bracket = z.object({ from: count(10000), to: count(10000) })
export const enhanceEntries: Record<string, z.ZodType> = {
  'enhance.brackets.mode': z.enum(['ap', 'dp', 'dr']),
  'enhance.brackets.ap': bracket,
  'enhance.brackets.dp': bracket,
  'enhance.presets': z.array(z.object({ id: key, name: z.string().min(1).max(160), settings })).max(1500),
  'enhance.tooltipCrons': z.record(key, count(99999)),
  'enhance.cron': z
    .object({ id: gearId, rank, owned: count(99999999), attempts: count(1000).min(1) })
    .refine((v) => knownStage({ gear: v.id, rank: v.rank })),
  'enhance.outfit': z.object({ cost: count(99999999999), count: count(99999).min(1) }),
  'enhance.optimizer': z.object({
    from: count(350),
    to: count(350),
    exact: z.boolean(),
    stock: z.record(material, count(99999)),
    strategy: z.enum(['silver', 'actions']).optional(),
    ownedOnly: z.boolean().optional(),
    access: z
      .record(
        key.refine((s) => stackItems.some((item) => item === s)),
        z.enum(['buy', 'owned', 'skip']),
      )
      .optional(),
  }),
  'enhance.hunger': z.object({
    id: key.refine((id) => origins.some((o) => o.id === id)),
    start: count(350),
    count: count(999).min(1),
  }),
  'enhance.caphras': z.object({
    piece: count().refine((id) => pieces.some((p) => p.id === id)),
    grade: z.enum(grades),
    from: count(20),
    to: count(20),
    progress: count(9999999),
    owned: count(9999999),
    dust: count(9999999),
    blackStones: count(9999999),
    quantity: count(9999999),
  }),
}
for (const skill of ['gathering', 'fishing', 'cooking', 'alchemy', 'processing', 'hunting', 'sailing', 'training'])
  enhanceEntries['enhance.mastery.' + skill] = bracket
for (const region of regions) {
  enhanceEntries['enhance.plan.' + region] = planSchema
  enhanceEntries['enhance.inventory.' + region] = inventorySchema
  enhanceEntries['enhance.prices.' + region] = z.record(material, count(MAX_PRICE))
  enhanceEntries['enhance.session.' + region] = z.object({
    settings,
    pity: z.record(key, count()),
    entries: z.array(entry.refine((row) => row.region === region)).max(HISTORY_LIMIT),
    totals,
  })
}
