import {
  blessingInputs,
  crystalCrafts,
  crystals,
  furniture,
  lantern,
  purification,
  type Conversion,
} from './exchangeData'
import { exchangeAmounts } from './math'

export type QuantityGroup = 'furniture' | 'crystals' | 'crafts' | 'lantern' | 'purified'
export type Material = { id: number; sid?: number; label?: string; count: number }
type Plan = { product: number | string; method: string; amount: number; materials: Material[]; fee?: number }
const part = (id: number, count: number, sid?: number): Material => ({ id, sid, count })
const owned = (label: string, count: number): Material => ({ id: 0, label, count })
const magic = (count: number) => owned('Magical Lightstone Crystals', count)
const exchangeRows = (rows: Conversion[], product: string, fuel = false): Plan[] =>
  rows.map((r) => ({
    product,
    amount: r.yield,
    method: fuel ? 'Heating' : 'Dalishain exchange',
    materials: [part(r.id, r.input, r.sid), ...(fuel ? [magic(10)] : [])],
  }))

export const quantityPlans: Record<QuantityGroup, Plan[]> = {
  furniture: exchangeRows(furniture, 'Remnants of Mystic Beasts'),
  crystals: exchangeRows(crystals, 'Magical Lightstone Crystals'),
  lantern: exchangeRows(lantern, 'Dehkia’s Light', true),
  crafts: crystalCrafts.map((r) => ({
    product: r.id,
    method: 'Heating',
    amount: 1,
    materials: [...r.inputs.map(([id, n]) => part(id, n)), magic(r.crystals)],
  })),
  purified: purification.flatMap((r) => {
    const base = [part(r.raw, 1), part(16001, 10), part(r.powder, 50), part(r.reagent, 50)]
    return [
      { product: r.product, method: 'Dalishain exchange', amount: 1, fee: 20000000, materials: [part(r.raw, 1)] },
      { product: r.product, method: 'Guru 1 · Fragments', amount: 1, materials: [...base, part(4999, 10)] },
      { product: r.product, method: 'Guru 1 · Crystals', amount: 1, materials: [...base, magic(10)] },
    ]
  }),
}

export function blessingPlan(effect: number, batch: 10 | 100, parchment: boolean): Plan {
  const buff = blessingInputs[effect]
  return {
    product: 'Blessing of Mystic Beasts · ' + buff.label,
    method: 'Simple Alchemy',
    amount: batch,
    materials: [
      owned('Remnants of Mystic Beasts', batch),
      magic(batch === 10 ? 350 : 3600),
      part(buff.id, 1),
      parchment ? owned('Mystical Parchment', batch) : owned('Supreme hide', batch * 10),
      ...(batch === 100 ? [part(4901, 1)] : []),
    ],
  }
}

export const priceKey = (m: Material) => (m.id ? m.id + ':' + (m.sid ?? 0) : m.label!)
export type Costs = Record<string, number | undefined>

/** Unpriced recipe materials have a known consumption but no implied value.
 * Enhancement stages use independent keys even when the item name matches. */
export function quantityPlan(plan: Plan, target: number, prices: Costs = {}) {
  const amounts = exchangeAmounts(target, 1, plan.amount)
  if (!amounts || target > 10000 || !plan.materials.length) return null
  const { batches, produced, surplus } = amounts
  const fee = (plan.fee ?? 0) * batches
  let total: number | null = fee
  const materials = plan.materials.map((m) => {
    const count = m.count * batches
    const price = prices[priceKey(m)]
    const subtotal =
      price !== undefined && Number.isSafeInteger(price) && price >= 0 && Number.isSafeInteger(price * count)
        ? price * count
        : null
    if (subtotal === null || total === null || !Number.isSafeInteger(total + subtotal)) total = null
    else total += subtotal
    return { ...m, count, subtotal }
  })
  return { materials, batches, produced, surplus, fee, total }
}
