import { dropForKey, lookupItem, unknownDrop, seasonDrops, type TrackerDrop, type TrackerSpot } from './locations'
import type { PriceBook } from './economy'
import {
  newSession,
  sessionSchema,
  totals,
  itemProceeds,
  type Session,
  type Region,
  type Loot,
  type RunDetails,
} from '../session'
import { normalizedItem, presetDefaults, lifePreset, type LifePreset } from '../dropModel'
import type { EditorRequest } from '../state'
import { rateFor, selectedScroll } from './rate'

export type EntryLine = {
  drop: TrackerDrop
  trash?: boolean
  quantity: number
  original?: Loot
  manual?: Partial<Loot>
  extra?: boolean
}
export type Entry = { run: Session; lines: EntryLine[]; expanded: boolean; season: boolean; manualRate: boolean }
export function lineFor(row: EntryLine, book: PriceBook, spot: TrackerSpot): Loot {
  const base = row.original ?? book.loot(row.drop, row.quantity)
  const custom = row.trash && spot.custom?.price && !row.original && !book.priceFor(row.drop).rule
  const line = custom ? { ...base, price: spot.custom!.price, channel: 'vendor' as const, quote: undefined } : base
  const raw = { ...line, ...row.manual, quantity: row.quantity }
  return raw
}
export function dropFromLine(l: Loot) {
  const drop = (l.dropKey && dropForKey(l.dropKey)) || lookupItem(l.item)
  if (drop && (!l.id || !drop.marketId || drop.marketId === l.id)) return drop
  return unknownDrop(l.item, l.dropKey || 'manual-' + l.id, l.id)
}

/** A keyed occurrence is distinct from a market listing. Two columns may have
 * the same display name, and a legacy run may even split a stack by sale mode. */
export function bindLines(spot: TrackerSpot, run?: Session, season = false): EntryLine[] {
  const drops = [...spot.expanded]
  if (season) for (const d of seasonDrops) if (!drops.some((t) => t.key === d.key)) drops.push(d)
  const rows: EntryLine[] = drops.map((drop) => ({ drop, trash: spot.trash?.key === drop.key, quantity: 0 }))
  if (!run) return rows
  const main = rows.find((row) => row.trash)
  if (main || run.trash || run.price) {
    const item =
      main ?? ({ drop: unknownDrop('Trash loot', 'legacy-trash'), quantity: run.trash, trash: true } as EntryLine)
    item.quantity = run.trash
    item.original = {
      item: item.drop.name,
      id: 0,
      quantity: run.trash,
      price: run.price,
      channel: run.tracker?.trashTax ? 'market' : 'vendor',
    }
    if (!main) rows.unshift(item)
  }
  const seen = new Set(rows.map((r) => r.drop.key))
  for (const [i, l] of run.loot.entries()) {
    const compatible = ({ drop, trash, original }: EntryLine) =>
      !original && !trash && (!l.id || !drop.marketId || drop.marketId === l.id)
    const row =
      rows.find((r) => compatible(r) && l.dropKey === r.drop.key) ??
      rows.find((r) => compatible(r) && !l.dropKey && normalizedItem(l.item) === normalizedItem(r.drop.name))
    if (row) {
      row.quantity = l.quantity
      row.original = l
      continue
    }
    let drop = dropFromLine(l)
    if (seen.has(drop.key)) drop = { ...drop, key: 'extra-' + i + '-' + drop.key.slice(0, 59) }
    seen.add(drop.key)
    rows.push({ drop, original: l, quantity: l.quantity, extra: true })
  }
  return rows
}
export function startEntry(
  spot: TrackerSpot,
  region: Region,
  request: EditorRequest,
  season = false,
  now = Date.now(),
): Entry {
  const old = request.session
  const run = old
    ? { ...old, ...(request.duplicate ? { id: crypto.randomUUID(), date: now } : {}) }
    : newSession(region, spot.mode, now)
  if (!old) {
    run.spot = spot.name
    run.tax = { valuePack: true, tradeBonus: false, fame: 0 }
    run.skill = spot.skill ?? run.skill
    run.seconds = request.seconds ?? run.seconds
    run.date = request.date ?? run.date
    if (spot.mode === 'pve') {
      run.scroll = 1
      run.dropRate = 112.5
      run.tracker = { buffs: ['scroll1'], baseRate: 12.5, amount: 50 }
    }
  }
  const seasonal = old
    ? !!old.tracker?.season || old.loot.some((l) => seasonDrops.some((d) => d.name === l.item))
    : season
  run.tracker = {
    ...run.tracker,
    spotId: spot.id,
    season: seasonal,
    origin:
      old?.tracker?.origin ?? (request.trackerSpot && request.seconds && request.reviewCurrent ? 'timer' : 'tracker'),
  }
  const lines = bindLines(spot, old, seasonal)
  const expanded = lines.some(
    (l) =>
      l.quantity > 0 &&
      !l.extra &&
      !spot.drops.some((d) => d.key === l.drop.key) &&
      !seasonDrops.some((d) => d.key === l.drop.key),
  )
  // Preserve recorded values when the catalog changes or an imported effect is
  // unknown. A deliberate buff edit will opt this run back into calculation.
  const oldComputed = old?.tracker?.buffs ? rateFor(old.tracker, old.tracker.agrisOn ?? old.agris > 0).rate : undefined
  const manualRate = !!old && (!!old.tracker?.rateOverride || oldComputed !== old.dropRate)
  return { run, lines, expanded, season: seasonal, manualRate }
}
export function saveLifeLoadout(entry: Entry, run: Session, name: string, id?: string): LifePreset {
  const extras = entry.lines
    .filter((l) => l.extra && !l.trash && l.original?.channel !== 'cost' && l.manual?.channel !== 'cost')
    .map((l) => l.drop.name)
  const preset = lifePreset(
    { ...run, loot: [] },
    name,
    [...extras, ...run.loot.filter((r) => r.channel !== 'cost').map((r) => r.item)],
    id,
  )
  const { spotId, gearId, gearName, gearScore, crystalId, crystalName, crystals, crystalRate } = run.tracker ?? {}
  return {
    ...preset,
    equipment: { spotId, gearId, gearName, gearScore, crystalId, crystalName, crystals, crystalRate },
  }
}
export function fitsLifeLoadout(run: Session, preset: LifePreset) {
  return (
    run.mode === 'life' &&
    run.region === preset.region &&
    run.spot === preset.spot &&
    (!preset.equipment?.spotId || preset.equipment.spotId === run.tracker?.spotId)
  )
}
export function applyLifeLoadout(entry: Entry, preset: LifePreset, retainDuration = false): Entry {
  const { run } = entry
  const defaults = presetDefaults(preset, run.region)
  if (!defaults || !fitsLifeLoadout(run, preset)) return entry
  const { skill, character, className, seconds, mastery, price } = defaults
  // Carry preferences across sessions, with the original duration for timed
  // runs and edits. User-entered loot, quote overrides, energy and taxes stay.
  const lines = entry.lines.map((line) =>
    line.trash && price && !line.manual && !line.original ? { ...line, manual: { price, quote: undefined } } : line,
  )
  let expanded = entry.expanded
  for (const name of preset.drops) {
    const found = lines.find((l) => normalizedItem(l.drop.name) === normalizedItem(name))
    if (found) {
      if (found.drop.level > 0) expanded = true
      continue
    }
    const drop = lookupItem(name) ?? unknownDrop(name, 'preset-' + crypto.randomUUID())
    lines.push({ drop, extra: true, quantity: 0 })
  }
  return {
    ...entry,
    lines,
    expanded,
    run: {
      ...run,
      skill,
      character,
      className,
      mastery,
      seconds: retainDuration ? run.seconds : seconds,
      spec: '',
      ap: 0,
      dp: 0,
      tracker: {
        ...run.tracker,
        gearId: undefined,
        gearName: undefined,
        gearScore: undefined,
        crystalId: undefined,
        crystalName: undefined,
        crystals: undefined,
        crystalRate: undefined,
        ...preset.equipment,
      },
    },
  }
}
export function visibleLines(entry: Entry, spot: TrackerSpot) {
  const enabled = new Set((entry.expanded ? spot.expanded : spot.drops).map((d) => d.key))
  return entry.lines.filter(
    (l) =>
      l.trash ||
      l.extra ||
      enabled.has(l.drop.key) ||
      l.quantity !== 0 ||
      (entry.season && seasonDrops.some((d) => d.key === l.drop.key)),
  )
}
export function resolveEntry(entry: Entry, book: PriceBook, spot: TrackerSpot): Session {
  const { run, lines } = entry
  const trash = lines.find((row) => row.trash)
  const value = trash && lineFor(trash, book, spot)
  const loot = lines.filter((row) => !row.trash && row.quantity !== 0).map((row) => lineFor(row, book, spot))
  const meta: RunDetails = {
    ...run.tracker,
    season: entry.season,
    trashTax: value?.channel === 'market',
    rateOverride: entry.manualRate || undefined,
  }
  const tracking = run.tracker?.buffs !== undefined
  const rate = rateFor(meta, meta.agrisOn ?? run.agris > 0)
  if (tracking) meta.amount = rate.amount
  return {
    ...run,
    tracker: meta,
    trash: trash?.quantity ?? 0,
    price: value?.price ?? 0,
    loot,
    scroll: tracking ? selectedScroll(meta.buffs) : run.scroll,
    dropRate: tracking && !entry.manualRate ? rate.rate : run.dropRate,
  }
}
export function entryError(entry: Entry, run: Session) {
  if (run.seconds < 1 || run.seconds > 604800) return 'Enter a duration between 1 second and 7 days.'
  if (run.level === 75 && run.exp > 0 && run.mode !== 'life')
    return 'Combat EXP stops at level 75. Set the gain to zero.'
  if (entry.lines.some((l) => l.quantity < 0 || l.quantity > 100000000)) return 'Check the loot quantities.'
  const result = sessionSchema.safeParse(run)
  if (!result.success) {
    const issue = result.error.issues[0]
    return (issue.path.join(' · ') || 'Session') + ' — ' + issue.message
  }
  return ''
}
export type HistoryDrop = { drop: TrackerDrop; quantity: number; value: number; extra: boolean }

/** Combine matching stacks only for display. Round each original sale before
 * summing it, and keep repeated slots with their own catalog keys distinct. */
export function historyDrops(spot: TrackerSpot, run: Session) {
  const groups = new Map<string, HistoryDrop>()
  for (const row of bindLines(spot, run, true)) {
    const line = row.original
    if (!line || !row.quantity) continue
    let drop = row.drop
    let extra = !!row.extra
    if (extra) {
      // bindLines gives repeated entries a temporary key while editing. Find
      // their primary column again without combining trash with manual sales.
      const source = dropFromLine(line)
      const existing = spot.expanded.find((d) => d.key === source.key && d.key !== spot.trash?.key)
      if (existing && (!line.id || !existing.marketId || line.id === existing.marketId)) {
        drop = existing
        extra = false
      } else {
        // Many older CSVs use id=0 for every hand-written item. This key is
        // only for table grouping, and is never written to the journal.
        const key = !source.image
          ? 'other:' + source.marketId + ':' + normalizedItem(source.name)
          : source.key === spot.trash?.key
            ? 'other:' + source.key
            : source.key
        drop = { ...source, key }
      }
    }
    const previous = groups.get(drop.key)
    if (previous) {
      previous.quantity += row.quantity
      previous.value += itemProceeds(line, run.tax)
    } else {
      groups.set(drop.key, { drop, extra, quantity: row.quantity, value: itemProceeds(line, run.tax) })
    }
  }
  return groups
}
export function rowTotals(rows: Session[], spot: TrackerSpot, season = false, expanded = false) {
  const keyed = new Map<string, TrackerDrop>()
  const regular = new Set(spot.drops.map((d) => d.key))
  const occupied = new Map<string, TrackerDrop>()
  const extraKeys = new Set<string>()
  const extras = new Map<string, HistoryDrop[]>()
  const entries = rows.map((run) => {
    const quantities = new Map<string, number>()
    const other: HistoryDrop[] = []
    for (const [key, line] of historyDrops(spot, run)) {
      quantities.set(key, line.quantity)
      occupied.set(key, line.drop)
      if (line.extra) {
        other.push(line)
        extraKeys.add(key)
      }
    }
    if (other.length) extras.set(run.id, other)
    return { run, summary: totals(run), quantities }
  })
  for (const item of spot.expanded)
    if (expanded || regular.has(item.key) || occupied.has(item.key)) keyed.set(item.key, item)
  for (const item of seasonDrops) if (season || occupied.has(item.key)) keyed.set(item.key, item)
  for (const [key, drop] of occupied) if (!keyed.has(key)) keyed.set(key, drop)
  return { columns: [...keyed.values()], entries, extraKeys, extras }
}
