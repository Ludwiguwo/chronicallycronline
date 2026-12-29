import { z } from 'zod'
import type { Gear } from './gear'
import { equipmentById, itemStages } from './equipment'

// Only confirmed catalog IDs may request quotes. In particular this rules out
// assigning a Blackstar listing to Tuvala or Sovereign based on its weapon type.
const listedFamilies = new Set(['blackstar', 'boss', 'slumbering', 'apeiron', 'preonne'])

export function listingId(piece: Gear) {
  const confirmed = equipmentById.get(piece.id)
  return confirmed && listedFamilies.has(confirmed.key) ? confirmed.icon : undefined
}

export function listingLevel(piece: Gear, stage: number) {
  if (!listingId(piece) || !itemStages(piece).includes(stage)) return
  // Enhancement profiles index PRI at 1. Boss armor starts here at +15,
  // hence its stage 0 is market level 15, never a base item quote.
  return piece.plus15 ? stage + 15 : stage
}

export function variantsPath(region: string, id: number) {
  return '/api/market/variants?region=' + encodeURIComponent(region) + '&ids=' + id
}

const envelope = z.object({
  data: z.array(z.unknown()).max(2000),
  source: z.string().trim().min(1).max(200),
  asOf: z.int().positive().max(8_640_000_000_000_000),
  stale: z.boolean().optional(),
  region: z.string().optional(),
})
const listing = z.object({
  id: z.int().positive(),
  sid: z.int().nonnegative().max(99),
  basePrice: z.int().positive(),
  minEnhance: z.int().nonnegative().max(30),
  maxEnhance: z.int().nonnegative().max(30),
  currentStock: z.int().nonnegative().optional(),
})

export type Listing = z.infer<typeof listing>
export type ItemQuotes = {
  region: string
  id: number
  source: string
  asOf: number
  stale: boolean
  rows: Listing[]
}

export function readItemQuotes(value: unknown, region: string, id: number): ItemQuotes | undefined {
  const result = envelope.safeParse(value)
  if (!result.success) return
  const { data, source, asOf, stale, region: returnedRegion } = result.data
  if (returnedRegion !== undefined && region !== returnedRegion) return
  const rows: Listing[] = []
  for (const raw of data) {
    const row = listing.safeParse(raw)
    if (row.success && row.data.id === id) rows.push(row.data)
  }
  return { region, id, source, asOf, stale: !!stale, rows }
}

/** Match a single exact listing. A SID is a link to the server's sublisting,
 * not a substitute for its published enhancement limits. */
export function valueAt(quotes: ItemQuotes | undefined, region: string, piece: Gear, stage: number) {
  const id = listingId(piece)
  const level = listingLevel(piece, stage)
  if (!quotes || !id || quotes.id !== id || quotes.region !== region || level == null) return
  const rows = quotes.rows.filter((r) => r.id === id && r.minEnhance === level && r.maxEnhance === level)
  if (rows.length !== 1) return
  const row = rows[0]
  return { ...row, level, url: '/market/item/' + id + '/' + row.sid }
}
