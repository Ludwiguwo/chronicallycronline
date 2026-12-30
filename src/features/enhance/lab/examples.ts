import { choices } from './catalog.ts'
import { polishing } from './polishing.ts'
import type { SilverBook } from './stackCost.ts'

// These are editable scenario inputs, not a live feed. Never fall back to
// this table when another region has no listing.
export const sample: SilverBook = {
  black: 129000,
  despair: 60e6,
  primordial: 39.4e6,
  faint: 500e6,
  origin: 1e9,
  refined: 2e9,
  resplendent: 1.5e9,
  essence: 250e6,
  refinedEssence: 540e6,
  resplendentEssence: 375e6,
  cron: 3e6,
  valksCry: 7e6,
  memory: 3060000,
  dawn: 69500000,
  dawnStone: 3e7,
  sharp: 61e5,
  concentrated: 6750000,
  flawless: 12276250,
  chaotic: 20476250,
  originCrystal2: 1e7,
  originCrystal3: 42e8,
  originCrystal4: 61e8,
  gem: 175e5,
  blackGem: 67e4,
  caphras: 82e4,
  pure: 76250,
  magical: 5e6,
  tidal: 3e6,
  coral: 0,
  sunset: 3e8,
  evergreenShard: 3e8,
  pri: 191e7,
  pen: 194e8,
  ether: 1e7,
  oquilla: 5e7,
}
// Only grades with an observed separate comparison quote belong here.
// Omit stock, since it is unknown for these historical offers.
export const sampleListings = {
  '11653:5': { price: 56e9 },
  '715001:16': { price: 191e7 },
  '715001:20': { price: 194e8 },
}
const stonePrices = [
  [60e6, 2230e6, 31900e6, 189e9, 1e12],
  [60e6, 481e6, 10e9, 150e9, 1e12],
  [60e6, 2250e6, 31400e6, 156e9, 1e12],
]
stonePrices.forEach((prices, t) => prices.forEach((price, i) => (sample['stone' + (45216 + 32 * t + i * 4)] = price)))
for (let i = 0; i < 4; i++) {
  sample['apeiron' + i] = 55e8
  sample['twilight' + i] = 55e7
  sample['causality' + i] = 3503200000
}
for (const c of choices) sample[c.base] = c.example
for (const list of Object.values(polishing)) for (const [id, , , cost] of list) if (cost) sample['polish' + id] = cost

for (const id of [4090, 4723, 4686, 4722, 5479, 820125, 5469, 5466, 7015, 7012, 820130, 7013, 7014])
  sample['stock' + id] = 0
