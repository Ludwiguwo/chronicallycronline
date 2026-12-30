import { z } from 'zod'
import { presets } from './clock'
import { regions, runDetailsSchema, skills, type Loot, type Region, type Session } from './session'

const itemId = z.int().min(0).max(999_999_999)
const recordId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)
const timestamp = z
  .int()
  .min(Date.UTC(2000, 0, 1))
  .max(Date.UTC(2200, 0, 1))
const label = (n: number) =>
  z
    .string()
    .trim()
    .max(n)
    .regex(/^[^\x00-\x1F\x7F-\x9F\u202A-\u202E\u2066-\u2069]*$/, 'Use plain text without control characters.')
const itemName = label(96).min(1, 'Enter the item name.')
const maxPrice = 10_000_000_000_000
const price = z.int().min(1, 'Enter a positive price.').max(maxPrice)
const units = z.int().min(1, 'Enter a positive quantity.').max(1_000_000)
const distinct = (keys: string[]) => new Set(keys).size === keys.length
const fits = (rows: unknown[]) => new TextEncoder().encode(JSON.stringify(rows)).byteLength <= 445 * 1024

export const dropPriceKey = (region: Region) => 'grind.dropPrices.' + region
export const normalizedItem = (text: string) =>
  text.normalize('NFKC').replace(/[’‘]/g, "'").trim().replace(/\s+/gu, ' ').toLowerCase()
const quoteSchema = z.object({ source: label(120).min(1), asOf: timestamp })
const termSchema = z.object({
  item: itemName,
  id: itemId,
  units,
  price,
  quote: quoteSchema.optional(),
})
export type PriceTerm = z.infer<typeof termSchema>
const recipeSchema = z.object({
  method: z.enum(['component', 'batch']),
  quantity: units,
  terms: z.array(termSchema).min(1).max(8),
  fees: z.int().min(0).max(maxPrice),
})
export type PriceFormula = z.infer<typeof recipeSchema>

/** "component" values a material by the gross output less the other inputs.
 * "batch" values the product at the cost of the inputs. Tax is a journal decision. */
export function recipeEstimate(formula: PriceFormula) {
  const validated = recipeSchema.safeParse(formula)
  if (!validated.success) return null
  const { method, terms, quantity, fees } = validated.data
  const lines = terms.map((t) => BigInt(t.price) * BigInt(t.units))
  const supporting = lines.slice(1).reduce((a, b) => a + b, 0n) + BigInt(fees)
  const total = method === 'component' ? lines[0] - supporting : lines[0] + supporting
  const result = total / BigInt(quantity)
  if (result <= 0n || result > BigInt(maxPrice)) return null
  return { price: Number(result), total, remainder: total % BigInt(quantity) }
}

const ruleFields = {
  key: recordId,
  id: itemId,
  item: itemName,
  enabled: z.boolean(),
  tax: z.boolean().optional(),
  taxOnly: z.boolean().optional(),
  updatedAt: timestamp,
}
export const priceRuleSchema = z
  .discriminatedUnion('kind', [
    z.object({ ...ruleFields, kind: z.literal('manual'), price }),
    z.object({ ...ruleFields, kind: z.literal('recipe'), formula: recipeSchema }),
  ])
  .superRefine((row, ctx) => {
    if (row.kind !== 'recipe') return
    const terms = row.formula.terms
    if (!recipeEstimate(row.formula))
      ctx.addIssue({
        code: 'custom',
        message: 'The recipe must produce a positive whole-silver unit value within the price limit.',
      })
    const all = [row, ...terms]
    if (
      !distinct(all.map((t) => normalizedItem(t.item))) ||
      !distinct(all.filter((t) => t.id).map((t) => String(t.id)))
    )
      ctx.addIssue({ code: 'custom', message: 'Use a different item for each recipe line and the target drop.' })
  })
export type PriceRule = z.infer<typeof priceRuleSchema>
export const dropPricesSchema = z
  .array(priceRuleSchema)
  .max(500, 'Save up to 500 prices per region.')
  .refine((rows) => distinct(rows.map((r) => r.key)), 'Duplicate rule key.')
  .refine((rows) => distinct(rows.map((r) => normalizedItem(r.item))), 'Edit the existing price for this item instead.')
  .refine((rows) => distinct(rows.filter((r) => r.id).map((r) => String(r.id))), 'This item ID already has a price.')
  .refine(fits, 'The custom price library is full. Remove older rules to make space.')

export function ruleValue(rule: PriceRule) {
  return rule.kind === 'manual' ? rule.price : (recipeEstimate(rule.formula)?.price ?? 0)
}

export function priceTools(rules: PriceRule[], region: Region) {
  const prices = new Map<PriceRule, number>()
  const byId = new Map<number, PriceRule>()
  const byName = new Map<string, PriceRule>()
  for (const rule of rules) {
    if (!rule.enabled) continue
    if (rule.id) byId.set(rule.id, rule)
    byName.set(normalizedItem(rule.item), rule)
  }
  function lookup(id: number, name: string) {
    // An exact catalog ID wins. A name match must never substitute a different positive ID.
    const row = (id && byId.get(id)) || byName.get(normalizedItem(name))
    if (!row || row.taxOnly || (id && row.id && row.id !== id)) return undefined
    const price = prices.get(row) ?? ruleValue(row)
    prices.set(row, price)
    if (!price) return undefined
    return { price, source: row.kind === 'manual' ? 'Custom price' : 'Custom recipe', asOf: row.updatedAt }
  }
  function apply(line: Loot): Loot {
    if (line.channel === 'cost') return line
    const rule = (line.id && byId.get(line.id)) || byName.get(normalizedItem(line.item))
    if (rule?.tax !== undefined && (!line.id || !rule.id || line.id === rule.id) && line.channel !== 'keep')
      line = { ...line, channel: rule.tax ? 'market' : 'vendor' }
    const replacement = lookup(line.id, line.item)
    if (!replacement) return line
    const { price, asOf, source } = replacement
    return { ...line, price, quote: { region, source, asOf } }
  }
  return { lookup, apply }
}

export const lifePresetsKey = 'grind.lifePresets'
export const lifePresetSchema = z.object({
  id: recordId,
  region: z.enum(regions),
  name: label(64).min(1),
  skill: z.enum(skills),
  spot: label(90).min(1),
  character: label(40),
  className: label(32),
  seconds: z.int().min(1).max(604800),
  mastery: z.int().min(0).max(9999),
  // Only details about equipment belong in a reusable life setup. Exclude
  // prices for individual drops, quantities, notes, videos and session IDs.
  equipment: runDetailsSchema
    .pick({
      spotId: true,
      gearId: true,
      gearName: true,
      gearScore: true,
      crystalId: true,
      crystalName: true,
      crystals: true,
      crystalRate: true,
    })
    .optional(),
  price: z.int().min(0).max(maxPrice),
  drops: z
    .array(itemName)
    .max(12)
    .refine((rows) => distinct(rows.map(normalizedItem)), 'Remove duplicate drops.'),
})
export type LifePreset = z.infer<typeof lifePresetSchema>
export const lifePresetsSchema = z
  .array(lifePresetSchema)
  .max(80, 'Save up to 80 life skill presets.')
  .refine((rows) => distinct(rows.map((r) => r.id)), 'Duplicate preset ID.')
  .refine(
    (rows) => distinct(rows.map((r) => r.region + '/' + normalizedItem(r.name))),
    'Use a distinct preset name in this region.',
  )
  .refine(fits, 'The preset library is full.')
export function lifePreset(
  session: Session,
  name: string,
  drops: string[] = [],
  id: string = crypto.randomUUID(),
): LifePreset {
  const { region, skill, spot, character, className, seconds, mastery, price } = session
  const names = new Map<string, string>()
  for (const value of [...session.loot.filter((r) => r.channel !== 'cost').map((r) => r.item), ...drops]) {
    if (value.trim()) names.set(normalizedItem(value), value.trim())
    if (names.size === 12) break
  }
  return { id, region, name, skill, spot, character, className, seconds, mastery, price, drops: [...names.values()] }
}
export function presetDefaults(template: LifePreset, region: Region) {
  if (template.region !== region) return null
  const { skill, spot, character, className, seconds, mastery, price } = template
  return { skill, spot, character, className, seconds, mastery, price }
}
export const pinnedBuffsKey = 'grind.pinnedBuffs'
export const pinnedBuffsSchema = z
  .array(z.enum(presets.map((p) => p[0])))
  .max(6)
  .refine(distinct, 'Pin each shortcut once.')
export type BuffName = (typeof presets)[number][0]
export const defaultPins: BuffName[] = [presets[0][0], presets[3][0], presets[7][0], presets[9][0]]
