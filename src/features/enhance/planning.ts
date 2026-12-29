import { z } from 'zod'
import { pityKey, stepFor, type Gear, type Step } from './gear'
import { getEquipment, equipmentById } from './equipment'
import { includeIngredients, materials, quote, VENDOR_CRON, type Prices, type Quote } from './prices'
import {
  bounded,
  forecast,
  MAX_ATTEMPTS,
  MAX_STACK,
  repairQuote,
  type Session,
  type Settings,
  type Trial,
} from './simulation'

export const SHARE_KIND = 'enhance-plan'
export const PLAN_PATH = '/enhancing-simulator?tool=upgrade-plan'
export const PLAN_LIMIT = 32
export const FILE_LIMIT = 32 * 1024
export const STOCK_LIMIT = 999_999_999
export const shareIdPattern = /^[A-Za-z0-9_-]{1,96}$/

const count = (max: number) => z.int().nonnegative().max(max)
const materialId = z.string().refine((id) => Object.hasOwn(materials, id))

export const settingsSchema = z
  .strictObject({
    gear: z.string().max(80),
    rank: z.int().min(-14).max(10),
    stack: count(MAX_STACK),
    cron: z.boolean(),
    artisan: z.boolean(),
    limit: count(MAX_ATTEMPTS).min(1),
    failGain: count(50).optional(),
    durability: count(200).optional(),
    cronCount: count(99_999).optional(),
  })
  .refine((value) => {
    const step = equipmentById.get(value.gear)?.steps.find((s) => s.target === value.rank)
    if (!step) return false
    if (step.manualCron && value.cronCount == null) return false
    if (value.cronCount != null && !step.manualCron && (!step.cron || !value.cronCount)) return false
    if (step.base === 100 && value.durability != null && value.durability !== step.durability) return false
    return !step.fixed || !value.failGain
  })

export type Upgrade = { settings: Settings; pity: number }
export type PlanRow = Upgrade & { id: string; selected: boolean }
const upgradeFields = { settings: settingsSchema, pity: count(MAX_ATTEMPTS - 1) }
function validPity({ settings, pity }: Upgrade) {
  const step = equipmentById.get(settings.gear)?.steps.find((s) => s.target === settings.rank)
  return !!step && pity <= step.pity
}
const upgradeSchema = z.strictObject(upgradeFields).refine(validPity)
const rowSchema = z
  .strictObject({
    ...upgradeFields,
    id: z.string().regex(/^[A-Za-z0-9_-]{1,90}$/),
    selected: z.boolean(),
  })
  .refine(validPity)
export const planSchema = z.strictObject({
  rows: z
    .array(rowSchema)
    .max(PLAN_LIMIT)
    .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length),
  inventory: z.record(materialId, count(STOCK_LIMIT)),
  source: z.record(
    materialId.refine((k) => !!materials[k]?.recipe),
    z.enum(['craft', 'price']),
  ),
})
export type Plan = z.infer<typeof planSchema>
export const emptyPlan: Plan = { rows: [], inventory: {}, source: {} }

const documentSchema = z
  .strictObject({
    kind: z.literal(SHARE_KIND),
    version: z.literal(1),
    part: z.enum(['upgrade', 'budget']),
    upgrades: z.array(upgradeSchema).min(1).max(PLAN_LIMIT),
  })
  .refine((d) => d.part === 'budget' || d.upgrades.length === 1)
export type PlanDocument = z.infer<typeof documentSchema>

// Copy only the fields needed for a roll. No prices, stock, names, history,
// region, account information or counters for other upgrades go into links.
export function snapshot(settings: Settings, pity: number, tooltipCount?: number): Upgrade {
  const piece = getEquipment(settings.gear)
  const step = stepFor(piece, settings.rank)
  const result: Settings = {
    gear: settings.gear,
    rank: settings.rank,
    stack: settings.stack,
    limit: settings.limit,
    cron: settings.cron,
    artisan: settings.artisan,
  }
  if (settings.failGain != null && !step.fixed) result.failGain = settings.failGain
  if (settings.durability != null && step.base !== 100) result.durability = settings.durability
  if (step.manualCron) result.cronCount = settings.cronCount ?? tooltipCount ?? 0
  else if (step.cron && settings.cronCount != null) result.cronCount = settings.cronCount
  return { settings: result, pity: bounded(pity, step.pity) }
}

export function documentFor(upgrades: Upgrade[], part: PlanDocument['part']): PlanDocument {
  return documentSchema.parse({
    kind: SHARE_KIND,
    version: 1,
    part,
    upgrades: upgrades.map(({ settings, pity }) => snapshot(settings, pity)),
  })
}
export function readDocument(data: unknown) {
  const parsed = documentSchema.safeParse(data)
  return parsed.success ? parsed.data : null
}

export function readShare(response: unknown) {
  if (
    !response ||
    typeof response !== 'object' ||
    !('kind' in response) ||
    response.kind !== SHARE_KIND ||
    !('data' in response)
  )
    return null
  return readDocument(response.data)
}

/** A pasted URL is only an identifier for the shared, same-origin API. */
export function readInput(text: string, origin: string): { doc: PlanDocument } | { id: string } | null {
  if (!text.trim() || text.length > FILE_LIMIT || new TextEncoder().encode(text).length > FILE_LIMIT) return null
  try {
    if (text.trimStart().startsWith('{')) {
      const doc = readDocument(JSON.parse(text))
      return doc ? { doc } : null
    }
    const url = new URL(text.trim(), origin)
    const ids = url.searchParams.getAll('share')
    if (
      url.origin !== origin ||
      url.username ||
      url.password ||
      url.pathname !== '/enhancing-simulator' ||
      ids.length !== 1 ||
      !shareIdPattern.test(ids[0])
    )
      return null
    return { id: ids[0] }
  } catch {
    return null
  }
}

export function describeUpgrade({ settings, pity }: Upgrade) {
  const piece = getEquipment(settings.gear)
  const baseStep = stepFor(piece, settings.rank)
  const step = {
    ...baseStep,
    cron: settings.cronCount ?? baseStep.cron,
    durability: settings.durability ?? baseStep.durability,
  }
  const guaranteed = step.pity > 0 && pity >= step.pity
  const protectedRoll = settings.cron && step.cron > 0 && !guaranteed
  const failGain = step.fixed ? 0 : (settings.failGain ?? (protectedRoll ? 1 : step.failGain))
  const max = step.base === 100 || guaranteed || (step.drop && !protectedRoll) ? 1 : step.pity - pity + 1
  const limit = bounded(settings.limit, max, 1)
  return { piece, step, baseStep, guaranteed, protectedRoll, failGain, limit, max, pityId: pityKey(piece, step) }
}

export function stagePreset(piece: Gear, step: Step, tooltip?: number, pity = 0): Upgrade {
  return snapshot(
    {
      gear: piece.id,
      rank: step.target,
      stack: step.reference,
      cron: true,
      artisan: false,
      limit: Math.max(1, step.pity - pity + 1),
    },
    pity,
    tooltip,
  )
}

export function applyUpgrade(current: Session, upgrade: Upgrade, includePity: boolean): Session {
  const { pityId } = describeUpgrade(upgrade)
  return {
    ...current,
    settings: { ...upgrade.settings },
    pity: includePity ? { ...current.pity, [pityId]: upgrade.pity } : current.pity,
  }
}

let serial = 0
function rowId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '_' + (++serial).toString(36)
}

/** An import either appends each item or makes no changes. */
export function appendUpgrades(current: Plan, upgrades: Upgrade[]): Plan | null {
  if (!upgrades.length || current.rows.length + upgrades.length > PLAN_LIMIT) return null
  const rows = upgrades.map((u) => ({ id: rowId(), selected: true, ...snapshot(u.settings, u.pity) }))
  return { ...current, rows: [...current.rows, ...rows] }
}

export function upgradeMaterials(upgrades: Upgrade[]) {
  const keys = new Set<string>()
  for (const u of upgrades) {
    const { step, guaranteed } = describeUpgrade(u)
    keys.add(step.material)
    if (step.cron || step.manualCron) keys.add('cron')
    if (step.durability && !guaranteed) keys.add(step.repairWithCopy ? 'tuvalaCopy' : 'memory')
  }
  return [...keys]
}

export function trialFor(upgrade: Upgrade, get: (id: string) => Quote): Trial {
  const { step, protectedRoll, failGain } = describeUpgrade(upgrade)
  const material = get(step.material)
  return {
    step,
    pity: upgrade.pity,
    stack: upgrade.settings.stack,
    protected: protectedRoll,
    failGain,
    artisan: upgrade.settings.artisan,
    materialPrice: material.value,
    materialPartial: material.missing.length > 0,
    fragmentPrice: get('memory').value,
    copyPrice: get('tuvalaCopy').value,
    cronPrice: get('cron').value ?? VENDOR_CRON,
  }
}

export function reserve(upgrade: Upgrade, get: (id: string) => Quote) {
  const info = describeUpgrade(upgrade)
  const trial = trialFor(upgrade, get)
  const { step } = trial
  const stats = forecast(trial, info.limit)
  const attempts = stats.rows.length
  const demand: Prices = { [step.material]: attempts * step.count }
  if (stats.maxCron) demand.cron = stats.maxCron
  // Only an Anvil success skips repairs on the longest possible path. Safe
  // TRI and lower Tuvala steps can use durability even though they cannot fail.
  const repairs = step.base === 100 ? 1 : Math.min(attempts, step.pity - upgrade.pity)
  const repair = repairQuote(trial)
  if (repairs * repair.copies) demand.tuvalaCopy = repairs * repair.copies
  if (repairs * repair.fragments) demand.memory = repairs * repair.fragments
  return { ...info, stats, demand, attempts, last: stats.rows[attempts - 1] }
}

function recipeDepth(id: string): number {
  const recipe = materials[id]?.recipe
  return recipe ? 1 + Math.max(...Object.keys(recipe).map(recipeDepth)) : 0
}

export function planPricing(source: Plan['source'], manual: Prices, market: Prices) {
  const craft = (id: string) =>
    !!materials[id]?.recipe &&
    (source[id] === 'craft' || (source[id] !== 'price' && quote(id, manual, market).source !== 'Manual'))
  const memo = new Map<string, Quote>()
  function get(id: string): Quote {
    const prior = memo.get(id)
    if (prior) return prior
    const recipe = materials[id]?.recipe
    let value: Quote
    if (!recipe) value = quote(id, manual, market)
    else if (!craft(id)) {
      const q = quote(id, manual, market)
      value = q.source === 'Manual' ? q : { source: 'Unpriced', missing: [id] }
    } else {
      let total: number | undefined
      const missing = new Set<string>()
      for (const [ingredient, count] of Object.entries(recipe)) {
        const part = get(ingredient)
        for (const key of part.missing) missing.add(key)
        if (part.value != null) total = (total ?? 0) + part.value * count
      }
      value = { value: total, source: 'Crafting', missing: [...missing] }
    }
    memo.set(id, value)
    return value
  }
  return { craft, get }
}

export type ShoppingRow = {
  key: string
  required: number
  owned: number
  used: number
  craft: number
  purchase: number
  unit?: number
  spent?: number
}

/** Expand parents before leaves. Inventory for a shared ingredient is consumed
 * once after every recipe and every direct requirement has been combined. */
export function shoppingList(demand: Prices, inventory: Prices, pricing: ReturnType<typeof planPricing>) {
  const needs = { ...demand }
  const items = includeIngredients(Object.keys(needs)).sort((a, b) => recipeDepth(b) - recipeDepth(a))
  const rows: ShoppingRow[] = []
  const missing: string[] = []
  let cost = 0
  for (const key of items) {
    const required = needs[key] ?? 0
    if (!required) continue
    const owned = inventory[key] ?? 0
    const used = Math.min(owned, required)
    const craft = pricing.craft(key) ? required - used : 0
    const purchase = required - used - craft
    if (craft) {
      for (const [ingredient, n] of Object.entries(materials[key].recipe!)) {
        needs[ingredient] = (needs[ingredient] ?? 0) + n * craft
      }
    }
    const unit = pricing.get(key).value
    const spent = purchase === 0 ? 0 : unit == null ? undefined : unit * purchase
    if (spent == null) missing.push(key)
    else cost += spent
    rows.push({ key, required, owned, used, craft, purchase, unit, spent })
  }
  return { rows, missing, cost }
}

export function summarizePlan(plan: Plan, manual: Prices, market: Prices) {
  const pricing = planPricing(plan.source, manual, market)
  const rows = plan.rows.map((row) => ({ row, ...reserve(row, pricing.get) }))
  const selected = rows.filter(({ row }) => row.selected)
  const demand: Prices = {}
  let expected = 0,
    partial = false,
    attempts = 0,
    crons = 0
  for (const item of selected) {
    expected += item.stats.expectedCost
    partial ||= item.stats.partial
    attempts += item.attempts
    crons += item.stats.maxCron
    for (const [key, n] of Object.entries(item.demand)) demand[key] = (demand[key] ?? 0) + n
  }
  const shopping = shoppingList(demand, plan.inventory, pricing)
  return { rows, selected, demand, shopping, expected, partial, attempts, crons, pricing }
}
