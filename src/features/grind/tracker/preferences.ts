import { z } from 'zod'
import { customBuffSchema } from '../session'

export const tiers = ['average', 'high', 'top'] as const
export type Tier = (typeof tiers)[number]
export const tierLabel = (tier: Tier) => tier[0].toUpperCase() + tier.slice(1) + ' Tier'
export const amounts = [0, 50, 100, 300, 350, 400, 450, 500]
export const benchmarkSchema = z.object({
  archive: z.boolean().optional(),
  amount: z.number().refine((n) => amounts.includes(n)),
  rate: z.number().min(0).max(500),
  tier: z.enum(tiers),
  personal: z.record(z.string().regex(/^\d+-\d+$/), z.number().int().positive().max(10000000)),
})
export type Benchmark = z.infer<typeof benchmarkSchema>

export const sessionPinsSchema = z.object({
  pins: z
    .array(z.string().regex(/^[A-Za-z0-9_-]{1,80}$/))
    .max(64)
    .refine((rows) => new Set(rows).size === rows.length),
  custom: z
    .array(customBuffSchema)
    .max(32)
    .refine((rows) => new Set(rows.map((b) => b.id)).size === rows.length),
})
export type SessionPins = z.infer<typeof sessionPinsSchema>
