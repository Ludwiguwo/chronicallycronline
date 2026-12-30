import { tiers, amounts, type Tier, type Benchmark } from './preferences'
export { tiers, amounts, tierLabel, benchmarkSchema, type Tier, type Benchmark } from './preferences'
import { bySpotId, dropByKey, icons, searchText, trackerRoot, type TrackerDrop } from './locations'
import { observedAt, rates, sessionValues, type PriceBook } from './economy'
import snapshots from './data/best.json'
import weekly from './data/periods.json'
import itemRates from './data/itemRates.json'

export const bestPath = trackerRoot + '/best-grind-spots'
export const amountIcons: (number | string)[][] = [
  [],
  [1],
  [2],
  [1000],
  [1000, 1],
  [1000, 2],
  [1000, '00752310.webp', 1],
  [1000, '00752310.webp', 2],
]
export const categories = ['Meta', 'Competitive', 'Treasure', 'Niche', 'Dead', 'None']
export const marniRanks = ['Better', 'Same', 'Viable (worse)', 'Bad', 'None', 'Unknown', '-']
export const marniKeys = ['better', 'same', 'viable_worse', 'bad', 'none', 'unknown', 'unset']
type DropRow = [key: string, quantity: number, silver: number]
export type Video = [id: string, classId: number, duration: string, rate: string, gear: string]
type BestSnapshot = {
  start: string
  end: string
  hours: number
  reset: boolean
  flags: string[]
  cc: string[]
  category: string
  marni: string
  amounts: [trash: number, silver: number][][]
  drops: DropRow[]
  videos: Video[]
  patches: [date: string, id: string][]
}
type Period = [
  start: string,
  end: string,
  hours: number,
  trash: number,
  silver: number,
  drops: DropRow[],
  prices?: Record<string, number>,
]
const archives = weekly as unknown as Record<string, Period[]>
const itemFigures = itemRates as unknown as Record<string, [title: string, quantities: Record<string, number>]>
const table = snapshots as unknown as Record<string, BestSnapshot>
export const bestZones = Object.entries(table).map(([id, e]) => {
  const spot = bySpotId.get(id)!
  const [itemName, exactRates] = itemFigures[id]
  const species =
    Object.keys(icons)
      .find((path) => icons[path] === spot.species)
      ?.split('/')
      .pop()
      ?.split('.')[0] ?? ''
  const category = String((categories.indexOf(e.category) + 1) % 6)
  const marni = marniKeys[marniRanks.indexOf(e.marni)]
  return {
    ...e,
    id,
    spot,
    itemName,
    exactRates,
    archives: archives[id] ?? [],
    tags: {
      Categories: [category],
      Marni: [marni],
      Specials: e.flags.map((k) => k.split('.')[0]),
      MobTypes: [species],
      CcEffects: e.cc.map((k) => k.split('.')[0]),
      Items: e.drops.map(([key]) => rates[key][0] + '_0'),
    },
  }
})
export type BestZone = (typeof bestZones)[number]
export const bestById = new Map(bestZones.map((z) => [z.id, z]))
export const bestItems = Object.entries(rates)
  .map(([key, [id]]) => ({ item: dropByKey.get(key)!, id: id + '_0' }))
  .sort((a, b) => a.item.name.localeCompare(b.item.name, 'en'))
export const detailPath = (z: BestZone, tier: Tier = 'average') =>
  bestPath + '/' + z.id + '?startDate=' + z.start + '&endDate=' + z.end + '&tier=' + tier
export const itemPath = (d: TrackerDrop) => bestPath + '/item/' + rates[d.key][0] + '?sub_key=0'
export function bestWeeks(z: Pick<BestZone, 'start' | 'end'>) {
  // The two period pickers use weekly Thursday boundaries.
  const first = Date.parse('2025-09-04'),
    week = 604800000
  const all = Array.from({ length: Math.max(1, 1 + Math.round((Date.parse('2026-12-31') - first) / week)) }, (_, i) =>
    new Date(first + i * week).toISOString().slice(0, 10),
  )
  return [...new Set([...all, z.start, z.end].filter(Boolean))].sort().reverse()
}
export function archiveFor(zone: BestZone, start: string, end: string) {
  return zone.archives.find((v) => v[0] === start && v[1] === end)
}
export const defaultBenchmark: Benchmark = { amount: 100, rate: 100, tier: 'average', personal: {} }
export function priceKey(zone: BestZone, amount: number) {
  return zone.id + '-' + amount
}
const net = (v: number, tax: boolean) => (tax ? v * 0.845 : v)
const sum = (list: { value: number }[]) => list.reduce((a, b) => a + b.value, 0)
function capturedUnit(d: TrackerDrop, quantity: number, silver: number) {
  const [, price, tax] = rates[d.key]
  const exact = sessionValues[d.key]
  if (!quantity || !silver) return price
  const observed = silver / quantity
  // Prefer exact whole-silver inputs when they agree with the captured
  // payout. A more recent market price must not rewrite a past observation.
  return exact !== undefined && Math.abs(net(exact, tax) - observed) < Math.abs(net(price, tax) - observed)
    ? exact
    : price
}
export function evaluateSpot(zone: BestZone, options: Benchmark, book: PriceBook, period?: Period) {
  const { amounts: scales } = zone
  const column = Math.max(0, amounts.indexOf(options.amount))
  const [baseTrash, baseTotal] = scales[0][2]
  const [trashAtAmount, totalAtAmount] = scales[0][column]
  const index = tiers.indexOf(options.tier)
  const [tierTrash, tierTotal] = scales[index][column]
  // A verified empty week has no loot table. A personal pace or different
  // tier must never turn it into a simulated public observation.
  const empty = period?.[5].length === 0
  const custom = (!empty && !index && options.personal[priceKey(zone, options.amount)]) || 0
  const rawTrash = period?.[3] ?? baseTrash
  const observed = period?.[4] ?? baseTotal
  const adjusted = Math.round((rawTrash * trashAtAmount) / baseTrash)
  const moderated = !empty && index > 0 && scales[index][2][0] !== baseTrash
  const trash = custom || (moderated ? tierTrash : adjusted)
  const source: Tier = moderated ? (index === 2 && scales[1][2][0] !== scales[2][2][0] ? 'top' : 'high') : 'average'
  const baseAtAmount = period
    ? observed + (adjusted - rawTrash) * (sessionValues[zone.spot.drops[0].key] ?? 0)
    : totalAtAmount
  const ratio = period || custom ? trash / Math.max(1, adjusted) : tierTotal / Math.max(1, totalAtAmount)
  const target = period || custom ? baseAtAmount * ratio : tierTotal
  const bonus = zone.flags.includes('no-scroll.png') ? 1 : (100 + options.rate) / 200
  const rows = period?.[5] ?? zone.drops
  const income = rows.reduce((n, r) => n + r[2], 0)
  const scale = income ? observed / income : 1
  const list = rows.map(([key, qty, pay]) => {
    const item = dropByKey.get(key)!
    const isTrash = zone.spot.drops[0].key === key
    const quote = book.priceFor(item)
    const [, base, tax] = rates[key]
    const reference = isTrash ? (sessionValues[item.key] ?? base) : (period?.[6]?.[key] ?? capturedUnit(item, qty, pay))
    const unit = net(reference, tax)
    const revised = !options.archive && (!!quote.rule || book.region !== 'EU' || (quote.asOf ?? 0) > observedAt)
    const price = revised ? quote.price : reference || base
    const taxed = revised ? quote.tax : tax
    const raw = unit && pay ? pay / unit : qty
    const actual = isTrash ? pay * scale + (baseAtAmount - observed) : pay * scale
    const quantity = (isTrash ? (unit ? actual / unit : adjusted) : raw * scale * bonus) * ratio
    const value = revised ? quantity * net(price, taxed) : actual * ratio * (isTrash ? 1 : bonus)
    const precise = zone.exactRates[key]
    return {
      item,
      quantity,
      rate:
        !period && precise !== undefined ? precise * (isTrash ? trashAtAmount / baseTrash : bonus) * ratio : quantity,
      price,
      taxed,
      isTrash,
      quote,
      value,
    }
  })
  // A spot's displayed total is independently rounded. Retain the published
  // total for unchanged inputs while applying edits at the line-item level.
  const measured = sum(list)
  const total = Math.round(Math.abs(measured - target) < 0.0001 ? target : measured)
  const average = period ? baseAtAmount : totalAtAmount
  const delta = empty ? 0 : Math.round((ratio - 1) * 100)
  const high = !empty && scales[1][2][0] !== baseTrash ? scales[1][column][0] : 0
  const top = !empty && scales[2][2][0] !== scales[1][2][0] ? scales[2][column][0] : 0
  return {
    zone,
    list,
    total,
    source,
    trash,
    average,
    delta,
    high,
    top,
    custom,
    hours: period?.[2] ?? zone.hours,
    defaultTrash: adjusted,
  }
}
export type BestRow = ReturnType<typeof evaluateSpot>
export type BestLine = BestRow['list'][number]
export function quantityLabel(n: number) {
  if (n >= 1000) return Math.round(n).toLocaleString('en-US')
  return String(Number(n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : n >= 1 ? 2 : n >= 0.1 ? 3 : 4)))
}
export function unitLabel(n: number) {
  const m = Math.abs(n)
  if (m >= 1e9) return (n / 1e9).toFixed(2) + ' B'
  if (m >= 1e6) return (n / 1e6).toFixed(1) + ' M'
  if (m >= 1000) return Math.round(n / 1000) + ' K'
  return String(n)
}
export function itemInterval(q: number) {
  if (!q) return 'No recorded drops'
  const seconds = 3600 / q
  if (seconds < 60) return 'every ' + Number(seconds.toFixed(2)) + ' sec'
  if (seconds < 3600) return 'every ' + Math.round(seconds / 60) + ' min'
  return 'every ' + (Math.round(seconds / 36) / 100).toLocaleString('en-US') + ' hr'
}
export function searchItems(query: string) {
  const key = searchText(query)
  return key ? bestItems.filter((v) => searchText(v.item.name).includes(key)) : []
}
