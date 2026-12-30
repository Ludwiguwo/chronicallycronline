import { streamPreferences } from '@/companion/workshop'
import { journalSchema, journalKey } from './lab/journal'
import { z } from 'zod'
import { equipmentById } from './equipment'
import { materials, MAX_PRICE } from './prices'
import { MAX_ATTEMPTS, MAX_STACK, HISTORY_LIMIT } from './simulation'
import { origins, stackItems } from './stack'
import { pricingModes, manualMarkets, resources } from './lab/resources'
import { types } from './lab/alchemy'
import { byChoice } from './lab/catalog'
import { itemById } from './lab/items'
import { polishing } from './lab/polishing'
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
  [journalKey]: journalSchema,
  'enhance.lab.community': z.boolean(),
  'enhance.lab.stream': streamPreferences,
  'enhance.lab.mode': z.enum(pricingModes),
  'enhance.lab.assumptions': z.object({
    valks: z.int().min(10).max(13),
    permanent: count(5),
    free: z.boolean(),
    costume: z.boolean(),
    yield: count(99999).min(1),
    outfit: count(99999999999),
  }),
  'enhance.lab.sources': z.object({
    source: z
      .partialRecord(z.enum(['origin', 'refined', 'resplendent']), z.enum(['cheapest', 'essences', 'whole']))
      .optional(),
    limits: z.partialRecord(z.enum(['faint', 'origin', 'refined']), count(200)).optional(),
    forceResplendent: z.boolean().optional(),
    dimCount: count(200).optional(),
    useDim: z.boolean().optional(),
    skip: z.array(z.enum(stackItems)).max(stackItems.length).optional(),
  }),
  'enhance.lab.edits': z.record(
    z
      .string()
      .regex(/^[a-z0-9-]+:(?:[A-Z]+|[+]\d{1,2})$/)
      .max(75),
    z.object({
      fs: count(538).optional(),
      method: z.enum(['raw', 'cron', 'origin']).optional(),
      valks: z.boolean().optional(),
      clicks: count(1001).min(1).optional(),
      pity: z.boolean().optional(),
    }),
  ),
  'enhance.lab.growth': z.object({
    pity: z.record(z.string().regex(/^(?:destruction|protection|life):[0-4]$/), z.boolean()).optional(),
    materials: z
      .partialRecord(z.enum(types), z.int().positive())
      .refine((o) => Object.entries(o).every(([k, n]) => polishing[k].some((p) => p[0] === n)))
      .optional(),
  }),
  'enhance.optimizer': z.object({
    from: count(520),
    to: count(520),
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
for (const group of ['edana', 'stillness', 'resonance', 'awakening'])
  enhanceEntries['enhance.lab.week.' + group] = count(99999)
for (const mode of [...regions, ...manualMarkets, 'example']) {
  const resource = key.refine((s) => Object.hasOwn(resources, s))
  enhanceEntries['enhance.lab.prices.' + mode] = z.record(resource, count(MAX_PRICE))
  enhanceEntries['enhance.lab.tax.' + mode] = z.record(resource, z.boolean())
}
for (const region of regions) {
  enhanceEntries['enhance.lab.ranges.' + region] = z
    .array(
      z
        .object({
          id: key,
          choice: key,
          from: count(18),
          to: count(18),
          item: key.optional(),
          selected: z.boolean(),
          copies: count(99).min(1).optional(),
        })
        .refine(
          (r) =>
            r.from < r.to &&
            r.to <= (byChoice.get(r.choice)?.steps.length ?? 0) &&
            (!r.item || itemById(r.item)?.choice?.id === r.choice),
        ),
    )
    .max(32)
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
