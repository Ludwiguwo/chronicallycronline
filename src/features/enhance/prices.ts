export const VENDOR_CRON = 3_000_000
export const MAX_PRICE = 999_999_999_999
// Only "item" is a tradable ID. Bound supplies still have item artwork.
export type Material = { name: string; vendor?: number; reference?: number; recipe?: Record<string, number> } & (
  { item: number; art?: never } | { art: number; item?: never }
)
export function materialIcon(material: Material): number {
  return material.item ?? material.art
}
export const materials: Record<string, Material> = {
  cron: { art: 16080, name: 'Cron Stone', vendor: VENDOR_CRON },
  valksCry: { art: 17643, name: "Valks' Cry", reference: 7_000_000 },
  blackstarCrystal: { art: 44405, name: 'Clear Blackstar Crystal', reference: 10_000_000_000 },
  memory: { name: 'Memory Fragment', item: 44195 },
  caphras: { name: 'Caphras Stone', item: 721003 },
  black: { name: 'Black Stone', item: 16001 },
  concentrated: { name: 'Concentrated Magical Black Stone', item: 16004 },
  // The shared price for duplicate Tuvala pieces is represented by base Tuvala Armor.
  tuvalaCopy: { art: 694106, name: 'Base Tuvala gear', vendor: 100_000 },
  ascentWeapon: { art: 761391, name: 'Essence of Ascent · Weapon' },
  ascentArmor: { art: 761805, name: 'Essence of Ascent · Defense Gear' },
  primordial: { name: 'Primordial Black Stone', item: 820934 },
  sharp: { name: 'Sharp Black Crystal Shard', item: 4998 },
  magical: { name: 'Magical Shard', item: 4918 },
  dawn: { name: 'Essence of Dawn', item: 820979 },
  dawnStone: { art: 820984, name: 'Dawn Black Stone' },
  blackGem: { name: 'Black Gem', item: 5000 },
  gem: { name: 'Concentrated Magical Black Gem', item: 4987 },
  pure: { art: 752023, name: 'Mass of Pure Magic' },
  flawless: { art: 752021, name: 'Flawless Magical Black Stone', recipe: { sharp: 2, pure: 1 } },
  chaotic: { art: 752022, name: 'Flawless Chaotic Black Stone', recipe: { flawless: 1, caphras: 10 } },
  piece: { art: 821248, name: 'Piece of Edana' },
  edana: { art: 821249, name: 'Edana’s Black Stone', recipe: { piece: 1, sharp: 3, caphras: 20 } },
  despair: { name: 'Crystallized Despair', item: 8411 },
  origin: { name: 'Origin of Dark Hunger', item: 65319 },
  faint: { name: 'Faint Origin of Dark Hunger', item: 767102 },
  dim: { art: 760738, name: 'Dim Origin of Dark Hunger' },
  refined: { name: 'Refined Origin of Hunger', item: 767337 },
  resplendent: { name: 'Resplendent Origin of Dark Hunger', item: 767346 },
}
;['Necklace', 'Earring', 'Ring', 'Belt'].forEach((part, i) => {
  materials['apeiron' + i] = { name: 'Apeiron ' + part, item: [11733, 11898, 12144, 12298][i] }
  materials['twilight' + i] = { name: 'Twilight of the End · ' + part, item: 821421 + i }
  materials['causality' + i] = {
    name: 'Causality Shardstone · ' + part,
    art: 821425 + i,
    recipe: { ['twilight' + i]: 5, caphras: 10, magical: 10, dawn: 10 },
  }
})

export type Prices = Record<string, number>
export type Quote = {
  value?: number
  source: 'Manual' | 'Market' | 'Blacksmith' | 'Crafting' | 'Reference' | 'Unpriced'
  missing: string[]
}

export function quote(key: string, manual: Prices, market: Prices): Quote {
  const mat = materials[key]
  const custom = manual[key]
  if (Number.isSafeInteger(custom) && custom >= 0 && custom <= MAX_PRICE)
    return { value: custom, source: 'Manual', missing: [] }
  if (mat?.vendor != null) return { value: mat.vendor, source: 'Blacksmith', missing: [] }
  if (mat?.reference != null) return { value: mat.reference, source: 'Reference', missing: [] }
  const marketPrice = mat?.item ? market[mat.item] : undefined
  if (marketPrice != null && Number.isSafeInteger(marketPrice) && marketPrice > 0)
    return { value: marketPrice, source: 'Market', missing: [] }
  if (mat?.recipe) {
    let value: number | undefined
    const missing: string[] = []
    for (const [ingredient, count] of Object.entries(mat.recipe)) {
      const part = quote(ingredient, manual, market)
      missing.push(...part.missing)
      if (part.value != null) value = (value ?? 0) + part.value * count
    }
    return { value, source: 'Crafting', missing }
  }
  return { source: 'Unpriced', missing: [key] }
}

export function includeIngredients(keys: string[]) {
  const all = new Set<string>()
  function add(key: string) {
    if (all.has(key)) return
    all.add(key)
    for (const ingredient of Object.keys(materials[key]?.recipe ?? {})) add(ingredient)
  }
  keys.forEach(add)
  return Array.from(all)
}

export function cronBudget(crons: number, attempts: number, owned: number, price: number) {
  const total = crons * attempts
  const purchase = Math.max(0, total - owned)
  return { total, purchase, spent: purchase * price, value: total * price }
}

/** Lower bound for shopping when only whole outfit extractions and individual
 * blacksmith stones are available. An empty quote cannot imply a free outfit.
 * The price difference for every full bundle is constant, so only zero,
 * floor(required / yield) and one extra bundle can be optimal. Break ties in
 * favor of fewer outfits, avoiding surplus stones and scarce market items. */
export function outfitBudget(required: number, yieldPerItem: number, price: number) {
  if (
    !Number.isSafeInteger(required) ||
    required < 0 ||
    !Number.isSafeInteger(yieldPerItem) ||
    yieldPerItem <= 0 ||
    !Number.isSafeInteger(price) ||
    price <= 0 ||
    !Number.isSafeInteger(required * VENDOR_CRON)
  )
    return undefined
  const blacksmith = required * VENDOR_CRON
  const whole = Math.ceil(required / yieldPerItem)
  let best = { outfits: 0, stones: required, surplus: 0, cost: blacksmith }
  for (const outfits of [Math.floor(required / yieldPerItem), whole]) {
    const extracted = outfits * yieldPerItem
    const stones = Math.max(0, required - extracted)
    const cost = outfits * price + stones * VENDOR_CRON
    if (cost < best.cost) best = { outfits, stones, surplus: extracted + stones - required, cost }
  }
  return {
    ...best,
    blacksmith,
    saving: blacksmith - best.cost,
    whole,
    extra: whole * yieldPerItem - required,
    wholeCost: Number.isSafeInteger(whole * price) ? whole * price : undefined,
  }
}
