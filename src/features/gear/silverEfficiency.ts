import { calculate, withPiece, type Build, type Summary } from './build'
import { caphrasDetails, caphrasId } from './enhancing'
import { activeCrystals, crystalById, crystalSlotLabel } from './crystals'
import {
  activeGearSets,
  available,
  equipment,
  levelChoices,
  marketId,
  pieceByKey,
  pieceLabel,
  slots,
  slotType,
  type Piece,
  type Slot,
} from './equipment'
import { baseQuote, lookupPiece, type QuoteBook } from './pricing'

export type Metric = 'ap' | 'aap' | 'dp'
export interface CostOption {
  slot: Slot
  name: string
  kind: 'Purchase' | 'Caphras'
  price: number
  source: string
  marketUrl?: string
  stones?: number
  next: Piece
  ap: number
  aap: number
  dp: number
  summary: Summary
}
export function equipmentQuotes(b: Pick<Build, 'cls'>) {
  const basic = new Set<number>([caphrasId]),
    variants = new Set<number>()
  for (const g of equipment) {
    const id = marketId(g, b.cls)
    if (!id || !available(g, b.cls)) continue
    for (const level of levelChoices(g, b.cls)) (level ? variants : basic).add(id)
  }
  return {
    basic: [...basic].sort((a, b) => a - b).join(','),
    variants: [...variants].sort((a, b) => a - b).join(','),
  }
}
export type EquipmentChange = Pick<CostOption, 'slot' | 'next' | 'kind' | 'stones'>
export function* equipmentChanges(b: Build): Generator<EquipmentChange> {
  for (const slot of slots) {
    const current = b.gear[slot]
    for (const item of equipment) {
      if (item.type !== slotType[slot] || !available(item, b.cls) || !marketId(item, b.cls)) continue
      for (const level of levelChoices(item, b.cls)) {
        if (item.key === current?.key && level === current.level) continue
        const next = { key: item.key, level }
        yield { slot, next, kind: 'Purchase' }
      }
    }
    const g = pieceByKey.get(current?.key ?? '')
    if (!g || !current) continue
    const cap = caphrasDetails(g, current)
    if (!cap) continue
    let stones = 0
    for (let i = current.caphras ?? 0; i < cap.costs.length; i++) {
      stones += cap.costs[i]
      yield { slot, next: { ...current, caphras: i + 1 }, kind: 'Caphras', stones }
    }
  }
}
export function priceEquipment(change: EquipmentChange, cls: string, book: QuoteBook) {
  if (change.kind === 'Purchase') return lookupPiece(change.next, cls, book)
  const { price, source } = baseQuote(caphrasId, book)
  return {
    price: price === undefined ? undefined : price * change.stones!,
    source,
    marketUrl: '/market/item/' + caphrasId + '/0',
  }
}

// Gross cost is intentionally independent of sale proceeds and the current
// piece's personal valuation. Only an explicit switch opts into shared rates.
export function costOptions(b: Build, quotes: QuoteBook, shared = false) {
  const book = shared ? quotes : { ...quotes, manual: undefined }
  const before = calculate(b)
  const rows: CostOption[] = []
  let missing = 0
  for (const change of equipmentChanges(b)) {
    const {slot,next,kind,stones}=change
    const {price,source,marketUrl}=priceEquipment(change,b.cls,book)
    const summary = calculate(withPiece(b, slot, next))
    const ap = summary.ap - before.ap,
      aap = summary.aap - before.aap,
      dp = summary.dp - before.dp
    if (Math.max(ap, aap, dp) <= 0) continue
    if (price === undefined || !Number.isSafeInteger(price) || price < 0 || (!price && source !== 'Shared price')) {
      missing++
      continue
    }
    rows.push({
      slot,
      name: pieceLabel(next, b.cls),
      kind,
      price,
      source,
      marketUrl,
      stones,
      next,
      ap,
      aap,
      dp,
      summary,
    })
  }
  return { rows, missing }
}
export function rankOptions(rows: CostOption[], metric: Metric, guard: boolean, budget = 0) {
  return rows
    .filter((r) => r[metric] > 0 && (!guard || Math.min(r.ap, r.aap, r.dp) >= 0) && (!budget || r.price <= budget))
    .map((r) => ({ ...r, gain: r[metric], ratio: r.price / r[metric] }))
    .sort((a, b) => a.ratio - b.ratio || a.price - b.price || b.gain - a.gain)
}
export function swapEffects(b: Build, next: Build) {
  const before = activeGearSets(b.gear)
  const after = activeGearSets(next.gear)
  const previous = activeCrystals(b.crystals, b.gear, b.unlocks)
  const current = activeCrystals(next.crystals, next.gear, next.unlocks)
  const list = (gear: typeof before, other: typeof before, old: number[], now: number[], source:Build) => [
    ...gear.filter((set) => !other.includes(set)).map((set) => set.family + ' · ' + set.size + ' pieces'),
    ...old.flatMap((id, i) => (id && !now[i] ? [crystalSlotLabel(i, source.unlocks) + ' · ' + crystalById.get(id)?.name] : [])),
  ]
  return { lost: list(before, after, previous, current, b), gained: list(after, before, current, previous, next) }
}
