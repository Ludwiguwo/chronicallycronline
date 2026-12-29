import { z } from 'zod'
import { observations, observationLog } from './uptime'
import { lifeSchema, emptyLife } from './activities'
import { combatSchema, forJournal } from './combat'
import { itemKey, objectiveList, repeatMode } from './goals'
export { itemKey, targetCount } from './goals'
import { supplies, chargeSupplies, supplyLog } from './supplies'
import type { ItemIdentity } from '@/lib/marketDirectory'
import type { Listing, Source } from '@/features/market/model'
import type { Loot, Region, Session } from '@/features/grind/session'
import type { Spot } from '@/features/grind/catalog'

const text = z.string().max(96)
const integer = (max: number) => z.number().int().min(0).max(max)
const detail = z.object({
  item: text,
  id: integer(999999999),
  price: integer(1e13),
  quantity: integer(1e8),
  channel: z.enum(['market', 'vendor', 'keep', 'cost']),
  pass: z.boolean().optional(),
  quote: z
    .object({
      asOf: integer(1e13),
      source: z.string().max(120),
      region: z.enum(['EU', 'NA', 'SEA', 'SA', 'KR', 'MENA', 'TW', 'JP', 'TH', 'RU']),
    })
    .optional(),
})
export const draftSchema = z.object({
  runId: z
    .string()
    .regex(/^[\w-]{1,80}$/)
    .optional(),
  life: lifeSchema.optional(),
  objectives: objectiveList.optional(),
  repeatGoals: repeatMode.optional(),
  combat: combatSchema.optional(),
  spot: z.string().max(90),
  character: z.string().max(40),
  className: z.string().max(32),
  seconds: integer(604800),
  supplies: supplies.optional(),
  observations: observations.optional(),
  loot: z.array(detail).max(80),
  trash: integer(1e8),
  price: integer(1e13),
  costs: integer(1e14),
  silver: integer(1e14),
  goal: integer(1e14),
  target: text,
  quantity: integer(1e8),
  notes: z.string().max(1800),
  tax: z.object({ valuePack: z.boolean(), tradeBonus: z.boolean(), fame: z.number().min(0).max(5) }),
})
export type Draft = z.infer<typeof draftSchema>
export const emptyDraft: Draft = {
  spot: '',
  character: '',
  className: '',
  seconds: 0,
  loot: [],
  trash: 0,
  price: 0,
  costs: 0,
  silver: 0,
  goal: 0,
  target: '',
  quantity: 0,
  notes: '',
  tax: { valuePack: false, tradeBonus: false, fame: 0 },
}

export type Candidate = { item: string; quantity: number }
export type MatchedLine = { value: Loot; known: boolean; trash: boolean }
const count = '([0-9][0-9,]{0,11})'
const trailing = new RegExp('\\s*(?:[x×✕*]\\s*' + count + '|\\(\\s*' + count + '\\s*\\))\\s*$', 'i')
const leading = new RegExp('^' + count + '\\s*[x×✕*]\\s*', 'i')
/** Accept explicit inventory messages or one item per line. Ignore chatter and system notices. */
export function parseLootLine(value: string): Candidate | null {
  let line = value
    .normalize('NFKC')
    .trim()
    .replace(/^\[?\d{1,2}:\d\d(?::\d\d)?\]?\s*/, '')
    .replace(/^\[(?:item|loot|system|general)\]\s*/i, '')
  if (!line || line.length > 180 || /https?:|@everyone|fail(?:ed|ure)|enhancement success|lost durability/i.test(line))
    return null
  const acquired =
    /^(?:you\s+(?:have\s+)?|item\s+)?(?:acquired|obtained|received|looted|picked up)(?:\s+an?\s+item)?\s*:?\s*/i
  line = line
    .replace(acquired, '')
    .replace(/[.!。]+$/, '')
    .trim()
  if (!line || /[:|<>]/.test(line)) return null
  let quantity = 1
  const a = line.match(trailing)
  const b = line.match(leading)
  if (a && b) return null
  if (a || b) {
    const num = a?.[1] ?? a?.[2] ?? b?.[1] ?? ''
    if (num.includes(',') && !/^\d{1,3}(,\d{3})+$/.test(num)) return null
    quantity = Number(num.replaceAll(',', ''))
    line = line.replace(a ? trailing : leading, '').trim()
  } else if (/\s[x×*]\s*[-+.\d]+$/i.test(line)) return null
  // Retain internal category tags such as [Event] and [Season].
  if (line.startsWith('[') && line.endsWith(']')) line = line.slice(1, -1)
  const item = line.trim().replace(/\s+/g, ' ')
  if (
    item.length < 2 ||
    item.length > 96 ||
    !/\p{L}/u.test(item) ||
    quantity < 1 ||
    quantity > 1e8 ||
    !Number.isInteger(quantity)
  )
    return null
  return { item, quantity }
}
export const batchLimit = 2000
export function parseLoot(text: string): Candidate[] {
  return text
    .split(/\r?\n/)
    .filter((s) => s.trim())
    .slice(0, batchLimit)
    .map(parseLootLine)
    .filter((c) => c !== null)
}
export function lineId(value: Candidate) {
  return itemKey(value.item) + '|' + value.quantity
}
/** Drop the shared tail/head of two consecutive windows. Ambiguous repeated drops need review. */
export function changedLines(previous: Candidate[], current: Candidate[]) {
  for (let count = Math.min(previous.length, current.length); count > 0; count--) {
    let matches = true
    for (let i = 0; i < count; i++)
      if (lineId(previous[previous.length - count + i]) !== lineId(current[i])) {
        matches = false
        break
      }
    if (matches) return current.slice(count)
  }
  return current
}
export type LootItem = Listing | ItemIdentity
export function marketIndex(rows: LootItem[]) {
  const index = new Map<string, LootItem | null>()
  for (const row of rows) {
    for (const name of [row.name, row.localName]) {
      if (!name) continue
      const key = itemKey(name)
      if (!key) continue
      // Two IDs sharing a translated or English name require manual review.
      if (!index.has(key)) index.set(key, row)
      else if (index.get(key)?.id !== row.id) index.set(key, null)
    }
  }
  return index
}
export function marketLoot(row: LootItem, source: Source<Listing[]> | undefined, region: Region, quantity = 1): Loot {
  const price = 'basePrice' in row && row.basePrice > 0 ? row.basePrice : 0
  return {
    item: row.name,
    id: row.id,
    price,
    quantity,
    channel: 'market',
    ...(source && price ? { quote: { source: source.source, asOf: source.asOf, region } } : {}),
  }
}
export function matchLoot(
  candidates: Candidate[],
  index: Map<string, LootItem | null>,
  spot: Spot | undefined,
  source: Source<Listing[]> | undefined,
  region: Region,
): MatchedLine[] {
  const groups = new Map<string, MatchedLine>()
  for (const { item, quantity } of candidates) {
    const key = itemKey(item)
    if (!key) continue
    const trade = index.get(key)
    const trash = spot?.trash && itemKey(spot.trash.name) === key ? spot.trash : null
    const alt = spot?.alt && itemKey(spot.alt.name) === key ? spot.alt : null
    const vendor = trash ?? alt
    let value: Loot
    if (vendor) value = { item: vendor.name, id: 0, price: vendor.price, quantity, channel: 'vendor' }
    else if (trade) value = marketLoot(trade, source, region, quantity)
    else value = { item, id: 0, price: 0, quantity, channel: 'vendor' }
    const group = value.id ? 'item:' + value.id : 'text:' + key
    const prev = groups.get(group)
    if (prev) prev.value.quantity += quantity
    else groups.set(group, { value, known: !!trade || !!vendor, trash: !!trash })
  }
  return Array.from(groups.values())
}
export function addLoot(previous: Draft, incoming: MatchedLine[]): Draft | null {
  const next = { ...previous, loot: previous.loot.map((item) => ({ ...item })) }
  for (const { value, trash } of incoming) {
    if (trash) {
      if (!next.trash && !next.price) next.price = value.price
      next.trash += value.quantity
      continue
    }
    const existing = next.loot.find(
      (v) =>
        itemKey(v.item) === itemKey(value.item) &&
        v.id === value.id &&
        v.price === value.price &&
        v.channel === value.channel &&
        !!v.pass === !!value.pass,
    )
    if (existing) existing.quantity += value.quantity
    else next.loot.push({ ...value })
  }
  if (next.loot.length + (next.supplies?.length ?? 0) > 80) return null
  const validated = draftSchema.safeParse(next)
  return validated.success ? validated.data : null
}
export function sessionFor(base: Session, draft: Draft, seconds: number): Session {
  const { spot, character, className, loot, trash, price, costs, silver, notes, tax } = draft
  const charges = chargeSupplies(draft.supplies ?? [])
  const record = charges.length ? supplyLog(draft.supplies!, seconds) : ''
  const estimates = observationLog(draft.observations ?? [])
  const sessionNotes = [notes, record && 'Buffs used', record, estimates && 'Estimated icon uptime', estimates]
    .filter(Boolean)
    .join('\n')
  return {
    ...base,
    ...(base.mode === 'life' ? (draft.life ?? emptyLife) : forJournal(draft.combat)),
    spot,
    character,
    className,
    loot: [...loot, ...charges],
    trash,
    price,
    costs,
    silver,
    notes: sessionNotes,
    tax,
    seconds,
  }
}
