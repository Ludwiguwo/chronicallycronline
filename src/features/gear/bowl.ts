// The quest materials are bound. Only the Jar of Plenty ingredients have
// market listings. NA/EU update 10931, 10 Dec 2026.
import type { PriceMap } from './consumables'
export const feeds = [
  { id: 54018, name: 'Organic Feed', qty: 5000 },
  { id: 54017, name: 'Good Feed', qty: 8000 },
]
export const sharedIngredients = [
  { id: 5406, name: 'Everlasting Herb', qty: 100 },
  { id: 5205, name: 'Fruit of Nature', qty: 100 },
  { id: 6656, name: 'Purified Water', qty: 50 },
  { id: 9057, name: 'Essence of Liquor', qty: 30 },
]
export const bowlQuotes = { basic: [...feeds, ...sharedIngredients].map((item) => item.id).join(','), variants: '' }
export function jarCosts(prices: PriceMap) {
  return feeds.map((feed) => {
    let total = 0,
      missing = 0
    for (const { id, qty } of [feed, ...sharedIngredients]) {
      const price = prices[id]
      if (Number.isSafeInteger(price) && price > 0) total += qty * price
      else missing++
    }
    return { feed, total: missing ? undefined : total, missing }
  })
}
