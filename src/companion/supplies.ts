import { z } from 'zod'
import type { Loot } from '@/features/grind/session'
import { buffById,buffLabel, buffMarketId, type SessionPlan } from '@/features/gear/consumables'
import type { Listing } from '@/features/market/model'

const elapsed = z.int().nonnegative().max(604800)
export const supply = z.strictObject({
  id: z.int().refine((n) => buffById.has(n)),
  price: z.int().nonnegative().max(1e12),
  minutes:z.number().min(0).max(129600).refine(minutes=>Math.abs(minutes*60-Math.round(minutes*60))<1e-8),
  quantity: z.int().min(1).max(1000),
  start: elapsed,
  used: elapsed.optional(),
  observation: z.uuid().optional(),
}).refine(row=>row.minutes>0 || buffById.get(row.id)?.minutes===0)
export type Supply = z.infer<typeof supply>
export const supplies = z.array(supply).max(24)
export function supplyTime(row: Supply, seconds: number) {
  const total = Math.round(row.minutes * 60) * row.quantity
  const used = Math.min(total, row.used ?? Math.max(0, seconds - row.start))
  return { used, remaining: row.used === undefined ? total - used : 0, stopped: row.used !== undefined || !total }
}
export function supplyChoice(
  id: number,
  plan: SessionPlan | undefined,
  prices: Map<number, Listing>,
  seconds: number = 0,
) {
  const item = buffById.get(id)!
  const minutes = plan?.durations[id] ?? item.minutes
  const fromPlan = plan?.prices[id]
  const basePrice = prices.get(buffMarketId(id))?.basePrice
  const market = basePrice!==undefined && item.doublePriceOf ? 2*basePrice : basePrice
  const price = fromPlan ?? item.fixed ?? market ?? 0
  const source =
    fromPlan !== undefined
      ? 'Planner price'
      : item.fixed !== undefined
        ? 'Fixed cost'
        : market
          ? item.doublePriceOf ? '2 × '+buffById.get(item.doublePriceOf)!.name : 'Market price'
          : 'Enter cost'
  const quantity = minutes ? Math.min(1000, Math.max(1, Math.ceil(seconds / Math.round(minutes * 60)))) : 1
  return { item, source, row: { id, minutes, price, quantity, start: 0 } as Supply }
}
export const supplyCost = (values: Supply[]) => values.reduce((sum, v) => sum + v.quantity * v.price, 0)
export function chargeSupplies(values: Supply[]): Loot[] {
  return values.map((row) => ({
    id: Math.max(0, row.id),
    item: buffLabel(buffById.get(row.id)!),
    quantity: row.quantity,
    price: row.price,
    channel: 'cost',
  }))
}
export function supplyLog(rows: Supply[], seconds: number) {
  return rows
    .map((row) => {
      const used = supplyTime(row, seconds).used
      const duration = row.minutes ? Math.floor(used / 60) + 'm ' + (used % 60) + 's' : 'Untimed'
      return buffLabel(buffById.get(row.id)!) + ' ×' + row.quantity + ' · ' + duration
    })
    .join('\n')
}
export function stopSupplies(rows: Supply[], seconds: number) {
  return rows.map((r) => ({ ...r, used: supplyTime(r, seconds).used }))
}
