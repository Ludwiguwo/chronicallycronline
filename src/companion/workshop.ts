import { z } from 'zod'
export const fieldNames = {
  item: 'Item name',
  grade: 'Target grade',
  attempts: 'Attempts and outcome',
  pity: 'Pity progress',
  odds: 'Starting chance',
  stack: 'Recorded failstack',
  spend: 'Materials spent',
  luck: 'Luck',
  total: 'Item totals',
}
export type Field = keyof typeof fieldNames
export const fields = Object.keys(fieldNames) as Field[]
const style = z.strictObject({
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  compact: z.boolean(),
  transparent: z.boolean(),
  fullSilver: z.boolean(),
})
export const streamPreferences = style.extend({
  fields: z
    .array(z.enum(fields))
    .min(1)
    .max(fields.length)
    .refine((a) => a.length === new Set(a).size),
})
export type Preferences = z.infer<typeof streamPreferences>
export const streamDefault: Preferences = {
  accent: '#f2bb64',
  compact: false,
  transparent: false,
  fullSilver: false,
  fields: ['item', 'grade', 'attempts', 'pity', 'odds'],
}
const count = z.int().min(0).max(1e8)
const price = z.number().finite().min(-1e23).max(1e23)
const luck = z.string().regex(/^(?:≈ )?(?:Top|Bottom) (?:<1|\d{1,3})%$/)
export const workshopFrame = style
  .extend({
    item: z.string().trim().min(1).max(96).optional(),
    grade: z
      .string()
      .regex(/^(?:[+]\d{1,2}|[A-Za-z]{2,22})$/)
      .optional(),
    attempts: z.strictObject({ count, state: z.enum(['blank', 'progress', 'success', 'pity', 'repeat']) }).optional(),
    pity: z
      .strictObject({ failed: count, limit: count.min(1).max(1000) })
      .refine((r) => r.failed <= r.limit)
      .optional(),
    odds: z.number().min(0).max(1).optional(),
    stack: count.max(538).optional(),
    spend: price.nonnegative().optional(),
    luck: luck.optional(),
    total: z.strictObject({ attempts: count, pities: count, savings: price.optional() }).optional(),
  })
  .refine((r) => fields.some((f) => r[f] != null))
export type WorkshopFrame = z.infer<typeof workshopFrame>
export const streamApi = '/api/workshop-broadcast'
