import { distribution, value, sumEstimates, type Estimate } from './cost.ts'
import { polishing, type PolishEntry } from './polishing.ts'
import type { SilverBook } from './stackCost.ts'

export const types = ['destruction', 'protection', 'life'] as const
export type StoneType = (typeof types)[number]
export function isStone(v: unknown): v is StoneType {
  return types.some((t) => t === v)
}
export const stoneName = (t: StoneType) => t[0].toUpperCase() + t.slice(1)
export const stoneId = (t: StoneType, i: number) => 45216 + 32 * types.indexOf(t) + 4 * i
export const growth = ['Sturdy', 'Sharp', 'Resplendent', 'Splendid', 'Shining'].map((name, i) => ({
  name,
  i,
  rate: [55.055, 20.064, 3.3158, 1.2588, 0.4005][i],
  pity: [2, 5, 30, 80, 250][i],
  essence: [2, 3, 10, 20, 30][i],
  fill: [1, 4, 5, 6, 7][i],
  byPity: i >= 2,
}))
export type GrowthSettings = { pity?: Record<string, boolean>; materials?: Partial<Record<StoneType, number>> }
export const stoneUrl = (t: StoneType, id?: number) => '/enhancing-simulator/alchemy-stones/' + t + (id ? '/' + id : '')
export function essenceQuote(book: SilverBook) {
  const shards = value({ sharp: 20 }, book),
    pieces = value({ oquilla: 2 }, book)
  const useShards = !shards.missing.length && (!!pieces.missing.length || shards.total < pieces.total)
  const essence = value({ ether: 1, ...(useShards ? shards : pieces).items }, book)
  return { shards, pieces, essence, useShards }
}
export const polishKey = (id: number) => 'polish' + id
export const growthKey = (t: StoneType, i: number) => t + ':' + i
export function materialComparison(type: StoneType, stage: number, book: SilverBook) {
  const materials = polishing[type].map((entry) => {
    const [id, name, count] = entry
    const quantity = Math.ceil(1.5 * count * growth[stage].fill)
    const unit = book[polishKey(id)]
    return {
      entry,
      id,
      name,
      quantity,
      unit,
      unlisted: book['stock' + id] === 0,
      total: unit == null ? undefined : unit * quantity,
    }
  })
  const best = materials.reduce((low, m) => (m.unlisted ? low : Math.min(low, m.total ?? Infinity)), Infinity)
  return materials.map((r) => ({ ...r, best: !r.unlisted && r.total === best }))
}
export function selectedMaterial(t: StoneType, id: number | undefined, book: SilverBook) {
  return (
    polishing[t].find((p) => p[0] === id) ??
    materialComparison(t, 0, book).find((p) => p.best)?.entry ??
    polishing[t][0]
  )
}

export function growthPrice(
  entry: PolishEntry,
  i: number,
  book: SilverBook,
  clicks: number,
  guaranteed: number,
  cycles = 1,
) {
  const { essence } = essenceQuote(book)
  const stage = growth[i],
    key = polishKey(entry[0])
  // One initial polish. Later fills restore half of the 150% charge.
  // The game lists a material's progress to four decimal places.
  const polish = (75 / Number((100 / entry[2]).toFixed(4))) * stage.fill
  const charge = Math.round(polish * (book[key] ?? 0)) * cycles
  const essences = Math.round(clicks * stage.essence)
  const refill = Math.round(Math.max(0, clicks - guaranteed) * polish)
  const items = Object.fromEntries(Object.entries(essence.items).map(([k, n]) => [k, n * essences]))
  const cost = value({ ...items, [key]: refill + polish * cycles }, book)
  cost.total = charge + refill * (book[key] ?? 0) + essences * essence.total
  return { cost, polish, charge, refill, essences, unit: charge + stage.essence * essence.total }
}
export function stoneForecast(
  t: StoneType,
  book: SilverBook,
  settings: GrowthSettings = {},
  material = settings.materials?.[t],
) {
  const entry = selectedMaterial(t, material, book)
  const expenses: Estimate[] = []
  return growth.map((stage) => {
    const { rate, pity, i } = stage
    const odds = distribution(() => rate / 100, pity)
    const byPity = settings.pity?.[growthKey(t, i)] ?? stage.byPity
    const clicks = byPity ? pity + 1 : odds.mean
    const price = growthPrice(entry, i, book, clicks, Number(byPity))
    expenses.push(price.cost)
    const total = sumEstimates(expenses, book)
    total.total = expenses.reduce((sum, e) => sum + e.total, 0)
    const perCycle = 120 / stage.essence
    return {
      ...stage,
      ...odds,
      ...price,
      byPity,
      clicks,
      entry,
      total,
      perCycle,
      days: (clicks * 5) / perCycle,
      over: odds.survive[Math.floor(odds.mean)],
      item: stoneId(t, i),
    }
  })
}
export type Growth = ReturnType<typeof stoneForecast>[number]
