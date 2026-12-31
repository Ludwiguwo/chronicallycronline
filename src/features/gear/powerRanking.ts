import { calculate, withPiece, type Build, type Summary } from './build'
import { speciesOrder, speciesPower, spotPower, optimizerAreas, type GrindArea, type Target } from './combat'
import { buffMarketId, shopping } from './consumables'
import { crystalById } from './crystals'
import {
  equipmentFor,
  equipmentName,
  levelChoices,
  pieceByKey,
  pieceLabel,
  slotNames,
  slots,
  slotType,
  type Piece,
  type Slot,
} from './equipment'
import { caphrasId } from './enhancing'
import { crystalSetPlans, eligibleSlots } from './optimizeLoadout'
import { enhancePiece, preservesApDp, singleEdits, type Section } from './optimizer'
import { baseQuote, emptyPrices, lookupPiece, presetPurchases, type QuoteBook } from './pricing'
import { exchangeIds, exchangeQuote } from './railEnhancement'
import { equipmentChanges, priceEquipment, type EquipmentChange } from './silverEfficiency'
import { upgradeItem, type UpgradeForecast, type UpgradeRange } from './upgradeForecast'
import { resourceName } from '@/features/enhance/lab/resources'
import { matches } from './stats'

export type UpgradeCategory = Section | 'Crystal set' | 'Exchange' | 'Reform'
export type PowerMetric = 'monster' | 'total' | 'spot'
export type PowerSort = 'ratio' | 'cost' | 'gain'
export type PowerFilter = {
  type: 'permanent' | 'all' | UpgradeCategory
  guard: boolean
  budget: number
  query: string
  sort: PowerSort
}
export const powerDefaults: PowerFilter = { type: 'permanent', guard: true, budget: 0, query: '', sort: 'ratio' }

function readout(b: Build, t: Target, s: Summary) {
  return {
    monster: s.pve,
    total: s.common,
    dp: s.dp,
    sheet: s.sheet,
    zones: speciesPower(b, t, s),
  }
}
export type PowerReadout = ReturnType<typeof readout>
type Proposal = {
  section: UpgradeCategory
  title: string
  detail: string
  build: Build
  slot?: Slot
  market?: EquipmentChange
  trade?: { base: Piece; count: number; owned: boolean }
}
export type PowerChange = Proposal & {
  key: number
  safe: boolean
  after: PowerReadout
}
export type PowerScan = {
  before: PowerReadout
  changes: PowerChange[]
  tested: number
  request: { basic: string; variants: string }
}
export type PriceLine = { name: string; count: number; url?: string; price?: number }
type Quote = {
  cost?: number
  source: string
  lines?: PriceLine[]
  missing?: string[]
  range?: UpgradeRange
}
export type PowerOption = PowerChange & Quote
export type RankedOption = { option: PowerOption; gain: number; rawGain: number; ratio?: number }

// Count an ingredient only once if this very slot supplies it. Do not spend
// items from a second slot, or assume sale proceeds for the outgoing gear.
function* exchanges(b: Build, slot: Slot): Generator<Proposal> {
  const from = b.gear[slot]
  const current = from && pieceByKey.get(from.key)
  const type = slotType[slot]
  const detail = slotNames[slot] + ' · ' + (from ? 'replaces ' + pieceLabel(from, b.cls) : 'empty slot')
  function trade(to: Piece, base: Piece, count: number): Proposal {
    const owned = !!from && from.key === base.key && from.level === base.level
    return {
      section: 'Exchange',
      slot,
      title: pieceLabel(to, b.cls),
      detail,
      trade: { base, count: count - Number(owned), owned },
      build: withPiece(b, slot, to),
    }
  }
  if (['necklace', 'ring', 'ear', 'belt'].includes(type)) {
    if (current?.family === 'Ekleta') return
    const previous = current?.family === 'Kharazad' ? from!.level : -1
    if (previous < 5) yield trade({ key: 'kh-' + type, level: 5 }, { key: 'deb-' + type, level: 4 }, 1)
    if (previous < 9) yield trade({ key: 'kh-' + type, level: 9 }, { key: 'deb-' + type, level: 5 }, 1)
    if (previous === 9 || previous === 10) {
      const next = { key: 'ek-' + type, level: previous === 9 ? 0 : 4, ...(from?.cup ? { cup: from.cup } : {}) }
      yield {
        section: 'Exchange',
        slot,
        title: pieceLabel(next, b.cls),
        detail: slotNames[slot] + ' · trade ' + pieceLabel(from, b.cls),
        build: withPiece(b, slot, next),
      }
    }
  } else if (type === 'main' || type === 'sub' || type === 'awake') {
    if (from && current?.family === 'Sovereign') {
      if (!current.name.startsWith('Sovereign ') || !upgradeItem(from, b.cls)) return
      const name = 'Fiery ' + equipmentName(current, b.cls)
      const reform = equipmentFor(type, b.cls).find((g) => equipmentName(g, b.cls) === name)
      if (!reform || !levelChoices(reform, b.cls).includes(from.level)) return
      const next = { ...enhancePiece(from, from.level), key: reform.key }
      yield {
        section: 'Reform',
        slot,
        title: pieceLabel(next, b.cls),
        detail: slotNames[slot] + ' · Inverted Heart of Garmoth',
        build: withPiece(b, slot, next),
      }
    } else {
      const next = { key: 'sov-' + type, level: 0 }
      if (upgradeItem(next, b.cls)) yield trade(next, { key: 'bs-' + type, level: 5 }, 2)
    }
  }
}

function* proposals(b: Build, t: Target, amplified: boolean, han: boolean): Generator<Proposal> {
  for (const market of equipmentChanges(b)) {
    const { slot, kind, next, stones } = market
    const old = b.gear[slot]
    yield {
      section: kind === 'Purchase' ? 'Equipment' : 'Caphras',
      slot,
      market,
      title: pieceLabel(next, b.cls),
      detail:
        slotNames[slot] +
        ' · ' +
        (stones
          ? stones.toLocaleString('en-US') + ' stones'
          : old
            ? 'replaces ' + pieceLabel(old, b.cls)
            : 'empty slot'),
      build: withPiece(b, slot, next),
    }
  }
  for (const slot of slots) {
    yield* exchanges(b, slot)
    const from = b.gear[slot]
    if (!from || !upgradeItem(from, b.cls)) continue
    const gear = pieceByKey.get(from.key)!
    const grades = levelChoices(gear, b.cls)
    const start = grades.indexOf(from.level)
    if (start === -1) continue
    // Include multi-grade jumps to reach the next AP bracket, even if a
    // preceding level grants no AP. Charge for the entire range.
    for (const level of grades.slice(start + 1)) {
      const next = enhancePiece(from, level)
      yield {
        section: 'Enhancement',
        slot,
        title: pieceLabel(next, b.cls),
        detail: slotNames[slot] + ' · from ' + pieceLabel(from, b.cls),
        build: withPiece(b, slot, next),
      }
    }
  }
  yield* singleEdits(b, amplified, han, undefined, undefined, true)
  const open = eligibleSlots(b, false).sockets
  if (open.length >= 2)
    for (const build of crystalSetPlans(b, open, t, 'power')) {
      const added = build.crystals.filter((id, i) => id && id !== b.crystals[i])
      if (added.length < 2) continue
      yield {
        section: 'Crystal set',
        build,
        title: crystalById.get(added[0])!.name + ' × ' + added.length,
        detail: 'Crystal set bonus',
      }
    }
}

function requests(b: Build, change: PowerChange, basic: Set<number>, variants: Set<number>) {
  if (change.market) {
    if (change.market.kind === 'Caphras') basic.add(caphrasId)
    else {
      const { id, level } = lookupPiece(change.market.next, b.cls, emptyPrices)
      if (id) (level ? variants : basic).add(id)
    }
  } else if (change.trade) {
    if (change.trade.count) for (const id of exchangeIds(change.trade.base, b.cls)) variants.add(id)
  } else if (change.section === 'Reform') {
    basic.add(9771)
  } else if (change.section === 'Consumable') {
    const id = change.build.session.ids.find((id) => !b.session.ids.includes(id))
    if (id && buffMarketId(id)) basic.add(buffMarketId(id))
  } else if (change.section !== 'Enhancement' && change.section !== 'Exchange') {
    for (const { row } of presetPurchases(b, change.build, emptyPrices).groups) if (row.id) basic.add(row.id)
  }
}

// Yield between batches so changing builds does not have to wait for the
// market catalog. Keep one readout per edit, shared by every monster zone.
export function* scanPower(b: Build, t: Target, amplified = false, han = false): Generator<number, PowerScan> {
  const summary = calculate(b)
  const before = readout(b, t, summary)
  const changes: PowerChange[] = []
  const basic = new Set<number>(),
    variants = new Set<number>()
  let tested = 0
  for (const proposal of proposals(b, t, amplified, han)) {
    if (++tested % 32 === 0) yield tested
    const next = calculate(proposal.build)
    const after = readout(proposal.build, t, next)
    if (
      after.monster <= before.monster &&
      after.total <= before.total &&
      !speciesOrder.some((key) => after.zones[key] > before.zones[key])
    )
      continue
    const change = { ...proposal, key: tested, safe: preservesApDp(summary, next), after }
    requests(b, change, basic, variants)
    changes.push(change)
  }
  const ids = (list: Set<number>) => [...list].sort((a, b) => a - b).join(',')
  return { before, changes, tested, request: { basic: ids(basic), variants: ids(variants) } }
}

function priceChange(b: Build, row: PowerChange, book: QuoteBook, engine: UpgradeForecast): Quote {
  if (row.market) {
    const q = priceEquipment(row.market, b.cls, book)
    const price = q.price !== 0 || q.source === 'Shared price' ? q.price : undefined
    const { stones } = row.market
    return {
      cost: price,
      source: q.source,
      lines: [{ name: stones ? 'Caphras Stone' : row.title, count: stones ?? 1, price, url: q.marketUrl }],
    }
  }
  if (row.trade) {
    const { base, count, owned } = row.trade
    const q = exchangeQuote(base, b.cls, book)
    const cost = !count ? 0 : q.price ? count * q.price : undefined
    const name = pieceLabel(base, b.cls)
    const source =
      (base.key.startsWith('bs-') ? 'PEN Blackstar exchange' : 'Deboreka exchange') +
      (owned ? ' · uses equipped ' + name : '')
    const lines = count ? [{ name: q.benchmark ? 'PEN: ' + q.name : name, count, price: cost, url: q.marketUrl }] : []
    return { source, lines, cost }
  }
  if (row.section === 'Reform') {
    const { price, source } = baseQuote(9771, book)
    const cost = price || undefined
    return {
      source,
      cost,
      lines: [{ name: 'Inverted Heart of Garmoth', count: 1, price: cost, url: '/market/item/9771/0' }],
    }
  }
  if (row.section === 'Exchange') return { source: 'Kharazad exchange', cost: 0 }
  if (row.section === 'Enhancement' && row.slot) {
    const slot = row.slot
    const range = engine.forStep({ slot, from: b.gear[slot], to: row.build.gear[slot]! })
    if (!range) return { source: 'No matching cost table' }
    return {
      source: 'Enhancement estimate',
      cost: range.cost.missing.length ? undefined : Math.round(range.cost.total),
      range,
      missing: range.cost.missing.map(resourceName),
    }
  }
  if (row.section === 'Consumable') {
    const ids = row.build.session.ids.filter((id) => !b.session.ids.includes(id))
    const { rows } = shopping({ ...row.build.session, ids, minutes: 60 }, book.prices, book.region)
    const item = rows[0]
    if (!item || !ids.length) return { source: 'Unpriced' }
    const id = buffMarketId(item.item.id)
    return {
      source: item.need ? item.source + ' · 1 hour' : 'In inventory · 1 hour',
      cost: item.buy,
      lines: [
        { name: item.item.name, count: item.need, price: item.buy, url: id ? '/market/item/' + id + '/0' : undefined },
      ],
    }
  }
  const { groups, missing, value } = presetPurchases(b, row.build, book)
  const lines = groups.map(({ row, count }) => ({
    name: row.name,
    price: row.price != null ? row.price * count : undefined,
    count,
    url: row.marketUrl,
  }))
  return {
    cost: missing ? undefined : value,
    lines,
    source: groups.length
      ? [...new Set(groups.map((g) => g.row.source ?? (g.row.price == null ? 'Unpriced' : 'Market')))].join(' · ')
      : 'Reuse owned items',
    missing: lines.filter((line) => line.price == null).map((line) => line.name),
  }
}
export function pricePower(b: Build, changes: PowerChange[], book: QuoteBook, engine: UpgradeForecast): PowerOption[] {
  return changes.map((row) => {
    const quote = priceChange(b, row, book, engine)
    if (quote.cost != null && (!Number.isSafeInteger(quote.cost) || quote.cost < 0)) quote.cost = undefined
    return { ...row, ...quote }
  })
}

export function filterPower(options: PowerOption[], filter: PowerFilter) {
  return options.filter(
    (row) =>
      (!filter.guard || row.safe) &&
      (filter.type === 'permanent'
        ? row.section !== 'Consumable'
        : filter.type === 'all' || filter.type === row.section) &&
      (!filter.budget || (row.cost != null && row.cost <= filter.budget)) &&
      (!filter.query || matches(filter.query, row.title, row.detail, row.section)),
  )
}
function delta(n: number) {
  return Math.round(n * 1e8) / 1e8
}
export function gainFor(before: PowerReadout, after: PowerReadout, metric: PowerMetric, area?: GrindArea) {
  if (metric !== 'spot') return delta(after[metric] - before[metric])
  if (!area) return 0
  return delta(spotPower(after.zones[area.species], area) - spotPower(before.zones[area.species], area))
}
function compare(a: RankedOption, b: RankedOption, sort: PowerSort) {
  const unknown = Number(a.ratio === undefined) - Number(b.ratio === undefined)
  if (unknown) return unknown
  if (sort === 'gain' && a.gain !== b.gain) return b.gain - a.gain
  if (sort === 'cost' && a.option.cost !== b.option.cost) return a.option.cost! - b.option.cost!
  return (
    (a.ratio ?? 0) - (b.ratio ?? 0) ||
    (a.option.cost ?? 0) - (b.option.cost ?? 0) ||
    b.gain - a.gain ||
    a.option.key - b.option.key
  )
}
function improvement(
  before: PowerReadout,
  row: PowerOption,
  metric: PowerMetric,
  area?: GrindArea,
): RankedOption | undefined {
  const gain = gainFor(before, row.after, metric, area)
  if (gain <= 0) return
  return {
    option: row,
    gain,
    ratio: row.cost == null ? undefined : row.cost / gain,
    rawGain: metric === 'spot' && area ? delta(row.after.zones[area.species] - before.zones[area.species]) : gain,
  }
}
export function rankPower(
  before: PowerReadout,
  options: PowerOption[],
  metric: PowerMetric,
  sort: PowerSort = 'ratio',
  area?: GrindArea,
) {
  const ranked: RankedOption[] = []
  for (const option of options) {
    const row = improvement(before, option, metric, area)
    if (row) ranked.push(row)
  }
  return ranked.sort((a, b) => compare(a, b, sort))
}
export function spotLeaders(before: PowerReadout, options: PowerOption[]) {
  return optimizerAreas.map((area) => {
    let best: RankedOption | undefined
    for (const option of options) {
      if (option.cost === undefined) continue
      const row = improvement(before, option, 'spot', area)
      if (row && (!best || compare(row, best, 'ratio') < 0)) best = row
    }
    const ap = before.zones[area.species]
    return { area, ap, gap: area.cap - ap, best }
  })
}

// A small increase can win on silver per AP while leaving the player below
// the spot threshold. Surface the minimum total spend that closes the gap.
export function cheapestThreshold(before: PowerReadout, ranked: RankedOption[], area: GrindArea) {
  const ap = before.zones[area.species]
  if (ap >= area.cap) return
  const targets = ap < area.band.initial ? [area.cap, area.band.initial] : [area.cap]
  for (const target of targets) {
    let best: RankedOption | undefined
    for (const row of ranked) {
      if (row.option.cost == null || row.option.after.zones[area.species] < target) continue
      if (!best || compare(row, best, 'cost') < 0) best = row
    }
    if (best) return { target, label: target === area.cap ? 'softcap' : 'initial AP', best }
  }
}
