import type { PriceMap } from './consumables'

// The EU guest planner still shows these 25 older listings. Their item
// codes have no matching entry in our current PC market directory.
// Keep these prices separate from consumables, which also use local IDs.
export const crystalReferenceLabel = 'EU reference · December 2026'
const euReferences: PriceMap = {
  [-18]: 23_400, // Magic Crystal of Infinity - Counter Attack
  [-19]: 27_900, // Magic Crystal of Infinity - Speed Attack
  [-21]: 241_000, // Ancient Magic Crystal of Nature - Sturdiness
  [-25]: 458_000_000, // Vital Crystal: Fishing
  [-26]: 466_000_000, // Vital Crystal: Hunting
  [-27]: 459_000_000, // Vital Crystal: Training
  [-28]: 466_000_000, // Vital Crystal: Gathering
  [-29]: 466_000_000, // Vital Crystal: Cooking
  [-30]: 393_000_000, // Life Crystal: Gathering
  [-31]: 466_000_000, // Vital Crystal: Sailing
  [-32]: 412_000_000, // Life Crystal: Sailing
  [-33]: 444_000_000, // Life Crystal: Fishing
  [-34]: 376_000_000, // Life Crystal: Hunting
  [-35]: 466_000_000, // Life Crystal: Cooking
  [-36]: 457_000_000, // Life Crystal: Alchemy
  [-37]: 396_000_000, // Life Crystal: Processing
  [-38]: 466_000_000, // Life Crystal: Training
  [-39]: 434_000_000, // Life Crystal: Trade
  [-40]: 419_000_000, // Life Crystal: Farming
  [-41]: 466_000_000, // Life Crystal: Barter
  [-42]: 457_000_000, // Vital Crystal: Alchemy
  [-43]: 451_000_000, // Vital Crystal: Processing
  [-44]: 7_000_000_000, // JIN Dawn Crystal - Life EXP
  [-45]: 1_400_000_000, // BON Dawn Crystal - Life EXP
  [-46]: 280_000_000, // WON Dawn Crystal - Life EXP
}
export function crystalReference(id: number, region?: string) {
  return region === 'EU' ? euReferences[id] : undefined
}
export function regionalCrystalPrices(prices: PriceMap, region?: string): PriceMap {
  return region === 'EU' ? { ...euReferences, ...prices } : prices
}
