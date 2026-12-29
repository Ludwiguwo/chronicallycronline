import { materials, includeIngredients, quote, type Prices } from '@/features/enhance/prices'
import { repairQuote } from '@/features/enhance/simulation'
import type { Build } from './build'
import { caphrasDetails, enhancementStage } from './enhancing'
import { marketId, pieceByKey, slotNames, slots } from './equipment'
import { materialKey, type QuoteBook } from './pricing'

export function upgradeMaterials(b: Build) {
  return slots.flatMap((slot) => {
    const piece = b.gear[slot]
    if (!piece) return []
    const stage = enhancementStage(pieceByKey.get(piece.key), piece)
    if (!stage) return []
    const { step } = stage
    const keys = [step.material]
    if (step.cron || step.manualCron) keys.push('cron')
    if (step.durability) keys.push(step.repairWithCopy ? 'tuvalaCopy' : 'memory')
    return [{ ...stage, slot, label: slotNames[slot], keys: includeIngredients(keys) }]
  })
}

export function relevantMaterials(b: Build) {
  const keys = new Set<string>()
  for (const p of Object.values(b.gear)) {
    const g = pieceByKey.get(p.key)
    if (caphrasDetails(g, p)) keys.add('caphras')
    const key = materialKey(g ? marketId(g, b.cls) : p.listing)
    if (key) keys.add(key)
  }
  for (const row of upgradeMaterials(b)) for (const key of row.keys) keys.add(key)
  return [...keys]
}
export function marketIds(keys: string[]) {
  return includeIngredients(keys).flatMap((key) => (materials[key]?.item ? [materials[key].item!] : []))
}

export type MaterialStage = ReturnType<typeof upgradeMaterials>[number]
export function materialLine(key: string, count: number, manual: Prices, market: Prices) {
  const { value, source, missing } = quote(key, manual, market)
  const price = missing.length ? undefined : value
  return {
    key,
    name: materials[key].name,
    count,
    source: source === 'Manual' ? 'Shared price' : source,
    missing,
    unit: price,
    total: price === undefined ? undefined : count * price,
  }
}

// A single roll is distinct from a replacement price, expected attempts, and
// the optional cost of repairing a failure. Never treat missing parts as free.
export function attemptMaterials(stage: MaterialStage, book: QuoteBook, protect: boolean, artisan: boolean) {
  const { step } = stage
  const manual = book.manual ?? {}
  const line = (key: string, count: number) => materialLine(key, count, manual, book.prices)
  const material = line(step.material, step.count)
  const crons = protect && step.cron > 0 ? line('cron', step.cron) : undefined
  const unknownProtection = protect && step.manualCron && !step.cron
  const { copies, fragments } = repairQuote({
    step,
    artisan,
    stack: 0,
    pity: 0,
    protected: !!crons,
    failGain: step.failGain,
    cronPrice: 0,
  })
  const repair = copies ? line('tuvalaCopy', copies) : fragments ? line('memory', fragments) : undefined
  const onRoll = [material, ...(crons ? [crons] : []), ...(repair && step.base === 100 ? [repair] : [])]
  const cost =
    unknownProtection || onRoll.some((x) => x.total === undefined)
      ? undefined
      : onRoll.reduce((sum, row) => sum + row.total!, 0)
  return { onRoll, cost, unknownProtection, onFailure: step.base === 100 ? undefined : repair }
}
