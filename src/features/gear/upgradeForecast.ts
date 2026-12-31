import {
  forecast,
  rangePrice,
  sumEstimates,
  units,
  value,
  type Context,
  type Estimate,
  type Level,
} from '@/features/enhance/lab/cost'
import { equipmentChoice, keysFor } from '@/features/enhance/lab/resources'
import { itemById, itemForMarket, lookupItem, levelOf, type Item } from '@/features/enhance/lab/items'
import type { Choice } from '@/features/enhance/lab/catalog'
import type { SourceItem } from '@/features/enhance/lab/bridge'
import {
  available,
  equipmentName,
  marketId,
  marketLevel,
  pieceByKey,
  profileFor,
  type Piece,
  type Slot,
} from './equipment'
import type { UpgradeStep } from './comparisonUpgrade'

export function pieceSource(p: Piece, cls: string): SourceItem | undefined {
  const gear = pieceByKey.get(p.key)
  if (!gear) return p.listing ? { id: p.listing, level: p.level, name: '' } : undefined
  return { id: marketId(gear, cls), name: equipmentName(gear, cls), level: marketLevel(gear, p.level), key: gear.key }
}

export type UpgradeItem = { item: Item; choice: Choice; stage: number }
export type UpgradeRange = UpgradeItem & {
  from: number
  to: number
  rows: Level[]
  selected: Level[]
  cost: Estimate
  transform?: 'edana' | 'fiery'
}

// Equipment stores +15 as -1, while price variants use 15. Resolve the real
// class weapon first, including its hand, then translate the market grade.
export function upgradeItem(piece: Piece, cls: string): UpgradeItem | undefined {
  if (piece.listing || piece.name || Object.keys(piece.custom ?? {}).length) return
  const gear = pieceByKey.get(piece.key)
  if (!gear || !available(gear, cls) || !Object.hasOwn(profileFor(gear, cls).levels, piece.level)) return
  const p = pieceSource(piece, cls)
  if (!p) return
  const item = itemById(p.key) ?? (p.id ? itemForMarket(p.id) : undefined) ?? lookupItem(p.name)
  if (!item?.choice || item.legacy) return
  const choice = equipmentChoice(item.choice, item)
  const stage = levelOf(item, p.level)
  if (p.level && !stage && !(choice.stages[1] === '+8' && p.level < 8)) return
  return { item, choice, stage }
}

export function upgradeResources(cls: string, pieces: (Piece | undefined)[]) {
  const choices = new Set<Choice>()
  const variants = new Set<number>()
  for (const piece of pieces) {
    const ladder = piece && upgradeItem(piece, cls)
    if (!ladder) continue
    choices.add(ladder.choice)
    if (ladder.item.market) variants.add(ladder.item.market)
  }
  return { keys: [...new Set([...choices].flatMap(keysFor))], variants: [...variants] }
}

export type UpgradeChange = { slot: Slot; from?: Piece; to: Piece; kind?: UpgradeStep['kind'] }
export type UpgradeForecast = ReturnType<typeof upgradeForecast>

// Each forecast carries its own lower levels for recovery even when the
// player only needs the final grade. Share those distributions across rows.
export function upgradeForecast(cls: string, ctx: Context) {
  const cache = new Map<Choice, Level[]>()
  function price(ladder: UpgradeItem, from: number, to: number): UpgradeRange {
    const { choice } = ladder
    let rows = cache.get(choice)
    if (!rows) {
      rows = forecast(choice, ctx)
      cache.set(choice, rows)
    }
    const selected = rows.slice(from, Math.max(from, to))
    const cost = rangePrice(rows, from, to, ctx.book)
    return { ...ladder, from, to, rows, selected, cost }
  }
  function forStep({ from, to, kind }: UpgradeChange): UpgradeRange | undefined {
    if (kind === 'starter' || !from) return
    const source = upgradeItem(from, cls)
    const target = upgradeItem(to, cls)
    if (!source || !target || !target.stage) return
    // The first modeled roll on these ladders starts at +7 and ends at +8.
    // Preview the table in the editor, but never quote a partial jump as a full one.
    if (source.choice.stages[1] === '+8' && marketLevel(pieceByKey.get(from.key)!, from.level) < 7) return
    let transform: UpgradeRange['transform']
    if (from.key !== to.key) {
      if (source.choice.family === 'slumbering' && source.stage === 4 && target.choice.family === 'edana')
        transform = 'edana'
      else if (
        target.choice.family === 'sovereign' &&
        source.item === target.item &&
        pieceByKey.get(to.key)?.name.startsWith('Fiery ') &&
        !pieceByKey.get(from.key)?.name.startsWith('Fiery ')
      )
        transform = 'fiery'
      else return
    }
    const owned = transform === 'edana' ? 0 : source.stage
    if (target.stage <= owned) return
    return { ...price(target, owned, target.stage), transform }
  }
  function attempt(range: UpgradeRange, protect: boolean) {
    return sumEstimates(
      range.selected.map(({ rule }) =>
        value(units(rule, protect && rule.crons ? 'cron' : 'raw', 1, 0, 1, range.choice.base), ctx.book),
      ),
      ctx.book,
    )
  }
  return { price, forStep, attempt, ctx }
}
