import type { Build } from './build'
import { cups, marketId, marketLevel, pieceByKey, pieceLabel, slotNames, slots, type Piece } from './equipment'
import { artifactByKey, stoneById } from './lightstones'
import { crystalById } from './crystals'
import { crystalReference, crystalReferenceLabel } from './crystalPrices'
import { statNames } from './stats'
import { reforgeRows } from './equipment'
import {buffMarketId,type PriceMap} from './consumables'
import { caphrasDetails, caphrasId, type CaphrasBasis } from './enhancing'
import { materials, quote, type Prices as SharedPrices } from '@/features/enhance/prices'

export interface QuoteBook {
  prices: PriceMap
  variants: PriceMap
  variantSids?: PriceMap
  region?: string
  // Region-scoped enhance.prices values stay outside the saved/shared build.
  manual?: SharedPrices
}
const materialById = new Map<number, string>()
for (const [key, material] of Object.entries(materials)) if (material.item) materialById.set(material.item, key)
export function materialKey(id?: number) {
  return id === undefined ? undefined : materialById.get(id)
}
export type Source = typeof crystalReferenceLabel | 'Build override' | 'Shared price' | 'Market' | 'Blacksmith' | 'Crafting' | 'Reference' | 'Unpriced'
export function baseQuote(id: number | undefined, book: QuoteBook): { price?: number; source: Source } {
  const key = materialKey(id)
  if (key) {
    const result = quote(key, book.manual ?? {}, book.prices)
    return { price: result.value, source: result.source === 'Manual' ? 'Shared price' : result.source }
  }
  const price = id ? book.prices[id] : undefined
  return { price, source: price === undefined ? 'Unpriced' : 'Market' }
}
export const emptyPrices: QuoteBook = { prices: {}, variants: {} }
export interface MarketVariant {
  id: number
  sid: number
  basePrice: number
  minEnhance: number
  maxEnhance: number
}
export function includeVariants(book: QuoteBook, rows: MarketVariant[]) {
  const sids = (book.variantSids ??= {})
  for (const row of rows) {
    if (!Number.isFinite(row.basePrice) || row.basePrice <= 0) continue
    for (let n = Math.max(0, row.minEnhance); n <= Math.min(row.maxEnhance, 30); n++) {
      const key = row.id + ':' + n
      book.variants[key] = row.basePrice
      sids[key] = row.sid
    }
  }
}
export function lookupPiece(p: Piece, cls: string, book: QuoteBook) {
  const g = pieceByKey.get(p.key)
  const id = g ? marketId(g, cls) : p.listing
  const level = g ? marketLevel(g, p.level) : p.level
  // Apeiron base accessories can be consumed as materials. Their override
  // must never price a PRI–DEC variant or replace a per-piece override.
  const base = !level ? baseQuote(id, book) : undefined
  const price = p.price ?? (level ? (id ? book.variants[id + ':' + level] : undefined) : base?.price)
  const source: Source =
    p.price !== undefined ? 'Build override' : (base?.source ?? (price === undefined ? 'Unpriced' : 'Market'))
  const sid = level ? book.variantSids?.[id + ':' + level] : 0
  const marketUrl = id && sid !== undefined ? '/market/item/' + id + '/' + sid : undefined
  return { id, level, price, source, marketUrl }
}
export interface BillRow {
  key: string
  label: string
  name: string
  id?: number
  marketUrl?: string
  price?: number
  manual?: boolean
  caphrasStones?: number
  source?: Source
  part: 'Gear' | 'Crystals' | 'Artifacts' | 'Reforms'
}
export function bill(b: Build, book: QuoteBook, basis: CaphrasBasis = 'guide'): BillRow[] {
  const rows: BillRow[] = []
  for (const slot of slots) {
    const p = b.gear[slot]
    if (!p) continue
    const { id, price, source, marketUrl } = lookupPiece(p, b.cls, book)
    rows.push({
      key: slot,
      part: 'Gear',
      label: slotNames[slot],
      name: pieceLabel(p, b.cls),
      id,
      price,
      source,
      marketUrl,
      manual: p.price !== undefined,
    })
    const caphras = p.caphras ? caphrasDetails(pieceByKey.get(p.key), p, basis) : undefined
    if (caphras) {
      const { price: unit, source } = baseQuote(caphrasId, book)
      rows.push({
        key: slot + '-caphras',
        part: 'Reforms',
        label: slotNames[slot] + ' Caphras',
        caphrasStones: caphras.stones,
        name: caphras.stones.toLocaleString('en-US') + ' × Caphras Stone',
        id: caphrasId,
        source,
        price: unit === undefined ? undefined : unit * caphras.stones,
      })
    }
    const cup = cups.find((c) => c.id === p.cup)
    if (cup)
      rows.push({
        key: slot + '-cup',
        part: 'Reforms',
        label: slotNames[slot] + ' cup',
        name: cup.name,
        id: cup.id,
        price: book.prices[cup.id],
      })
    p.reforges?.forEach((r, i) => {
      const id = r < 11 ? 820953 + r : undefined
      rows.push({
        key: slot + '-r' + (p.reforgeSlots?.[i] ?? i),
        part: 'Reforms',
        label: slotNames[slot] + ' reforge',
        name: (r >= 11 ? 'HAN ' : '') + statNames[reforgeRows[r % 11][0]],
        id,
        price: id ? book.prices[id] : undefined,
      })
    })
  }
  b.artifacts.forEach((key, i) => {
    const a = artifactByKey.get(key)
    if (a)
      rows.push({
        key: 'artifact' + i,
        part: 'Artifacts',
        label: 'Artifact ' + (i + 1),
        name: a.name,
        id: a.id,
        price: a.id ? book.prices[a.id] : undefined,
      })
  })
  b.stones.forEach((id, i) => {
    if (id)
      rows.push({
        key: 'stone' + i,
        part: 'Artifacts',
        label: 'Lightstone ' + (i + 1),
        name: stoneById[id].name,
        id: id>0?id:undefined,
        price: id>0?book.prices[id]:undefined,
      })
  })
  b.crystals.forEach((id, i) => {
    if (!id) return
    const reference=crystalReference(id,book.region)
    rows.push({
      key: 'crystal' + i,
      part: 'Crystals',
      label: 'Crystal ' + (i + 1),
      name: crystalById.get(id)!.name,
      id: id > 0 ? id : undefined,
      price: id > 0 ? book.prices[id] : reference,
      source: reference!==undefined?crystalReferenceLabel:undefined,
    })
  })
  for (const row of rows) {
    if (row.id && row.part !== 'Gear') {
      row.marketUrl = '/market/item/' + row.id + '/0'
      if (!row.source) Object.assign(row, baseQuote(row.id, book))
    }
  }
  return rows
}
export function subtotal(rows: BillRow[]) {
  return {
    value: rows.reduce((n, r) => n + (r.price ?? 0), 0),
    missing: rows.filter((r) => r.price === undefined).length,
    count: rows.length,
  }
}
export function priceRequests(builds: Build[], ids: number[] = [], extraVariants: number[] = []) {
  const variants = new Set(extraVariants)
  const basic = new Set(ids)
  for (const b of builds) {
    for (const p of Object.values(b.gear)) {
      const { id, level } = lookupPiece(p, b.cls, emptyPrices)
      if (id && level) variants.add(id)
    }
    for (const r of bill(b, emptyPrices))
      if (r.id && (r.part !== 'Gear' || !b.gear[r.key as keyof Build['gear']]?.level)) basic.add(r.id)
    for (const id of b.session.ids) basic.add(buffMarketId(id))
  }
  return {
    basic: Array.from(basic)
      .filter((id) => id > 0)
      .sort((a, b) => a - b)
      .join(','),
    variants: Array.from(variants)
      .filter((id) => id > 0)
      .sort((a, b) => a - b)
      .join(','),
  }
}
// Match existing stones by identity across sockets. This is a materials list,
// so reused pieces cost nothing regardless of their original position.
export function presetPurchases(before: Build, after: Build, book: QuoteBook) {
  const kept = new Map<string, number>()
  const rows = (b: Build) => bill(b, book).filter((r) => r.part !== 'Gear')
  const key = (r: BillRow) => r.part + '|' + (r.id ?? r.name)
  for (const row of rows(before)) {
    const k = key(row)
    kept.set(k, (kept.get(k) ?? 0) + 1)
  }
  const additions = rows(after).filter((row) => {
    const k = key(row),
      count = kept.get(k) ?? 0
    if (!count) return true
    kept.set(k, count - 1)
    return false
  })
  const groups = new Map<string, { row: BillRow; count: number }>()
  for (const row of additions) {
    const k = key(row)
    groups.set(k, { row, count: (groups.get(k)?.count ?? 0) + 1 })
  }
  return { groups: [...groups.values()], ...subtotal(additions) }
}
