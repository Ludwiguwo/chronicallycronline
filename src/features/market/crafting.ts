import { crystals, type Craft } from './exchangeData'
import type { Listing } from './model'
import { sale, type TaxSettings } from './math'
import { orderPlan } from './plan'

/** Reserve the raw lightstones used by the recipe before exchanging stock
 * for crystals. Purchasing the target itself is not a crafting route. */
export function crystalPlan(
  byId: ReadonlyMap<number, Listing>,
  required: number,
  reserved: ReadonlyMap<number, number> = new Map(),
  exclude?: number,
) {
  if (required === 0) return { total: 0, produced: 0, buy: [] }
  const offers = crystals.flatMap(({ id, yield: amount }) => {
    const item = byId.get(id)
    if (!item || item.id === exclude) return []
    const stock = item.currentStock - (reserved.get(id) ?? 0)
    return stock > 0 ? [{ id, price: item.basePrice, stock, yield: amount }] : []
  })
  return orderPlan(offers, required)
}

export function estimateCraft(
  recipe: Craft,
  count: number,
  owned: number,
  byId: ReadonlyMap<number, Listing>,
  settings: TaxSettings,
) {
  const product = byId.get(recipe.id)
  if (!product || !Number.isInteger(count) || count < 1 || count > 20 || !Number.isInteger(owned) || owned < 0)
    return null
  const reserve = new Map(recipe.inputs.map(([id, n]) => [id, n * count]))
  const ingredients = Array.from(reserve, ([id, quantity]) => ({ id, quantity, item: byId.get(id) }))
  const complete = ingredients.every(({ item }) => item)
  const enough = ingredients.every(({ item, quantity }) => item && item.currentStock >= quantity)
  const required = count * recipe.crystals
  const used = Math.min(owned, required)
  const exchange = crystalPlan(byId, required - used, reserve, product.id)
  const materials = complete ? ingredients.reduce((s, v) => s + v.item!.basePrice * v.quantity, 0) : null
  const total = materials !== null && exchange !== null ? materials + exchange.total : null
  const proceeds = sale(product.basePrice, count, 0, settings)
  const profit = proceeds && total !== null ? proceeds.net - total : null
  return {
    product,
    recipe,
    count,
    ingredients,
    materials,
    required,
    used,
    exchange,
    total,
    stocked: enough && !!exchange,
    savings: total !== null ? product.basePrice * count - total : null,
    proceeds: proceeds?.net ?? null,
    profit,
  }
}
