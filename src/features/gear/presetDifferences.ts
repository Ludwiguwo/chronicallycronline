import type { Build } from './build'
import { buffEffects, shopping, type PriceMap } from './consumables'
import { activeCrystals, crystalEffects, presetUnlocks } from './crystals'
import { buffPresetOrder, crystalPresetId } from './presetCodes'
import { presetStatGroups, statRowKey } from './railModel'
import type { Stats } from './stats'

export type PricedPreset = 'crystals' | 'consumables'
export type PresetItem = { id: number; count: number; inactive?: boolean }

function itemCounts(ids: number[]) {
  const count = new Map<number, number>()
  for (const id of ids) if (id) count.set(id, (count.get(id) ?? 0) + 1)
  return count
}
export function crystalStacks(ids: number[], active?: number[]): PresetItem[] {
  const counts = itemCounts(ids)
  const enabled = active ? itemCounts(active) : counts
  const on: PresetItem[] = [],
    off: PresetItem[] = []
  for (const id of [...counts.keys()].sort((a, b) => (crystalPresetId(a) ?? a) - (crystalPresetId(b) ?? b))) {
    const count = enabled.get(id) ?? 0
    const inactive = counts.get(id)! - count
    if (count) on.push({ id, count })
    if (inactive) off.push({ id, count: inactive, inactive: true })
  }
  return [...on, ...off]
}
function changes(left: number[], right: number[]) {
  const a = itemCounts(left),
    b = itemCounts(right)
  const shared: PresetItem[] = [],
    first: PresetItem[] = [],
    second: PresetItem[] = []
  for (const [id, n] of a) {
    const count = Math.min(n, b.get(id) ?? 0)
    if (count) shared.push({ id, count })
    if (n > count) first.push({ id, count: n - count })
  }
  for (const [id, n] of b) {
    const count = n - (a.get(id) ?? 0)
    if (count > 0) second.push({ id, count })
  }
  return { first, second, shared }
}
// Request the full row order once, so a stat present only on the right
// stays in the same section and position after a swap.
const layout = presetStatGroups({}, true)
const statValues = (stats: Stats) =>
  new Map(presetStatGroups(stats).flatMap((g) => g.rows.map((r) => [g.name + '|' + statRowKey(r), r.value] as const)))
export function pairedStats(left: Stats, right: Stats) {
  const a = statValues(left),
    b = statValues(right)
  return layout.flatMap(({ name, rows }) => {
    const paired = rows.flatMap((row) => {
      const key = name + '|' + statRowKey(row)
      const value = a.get(key) ?? 0,
        prior = b.get(key) ?? 0
      if (!value && !prior) return []
      return [{ key, label: row.name, unit: row.unit, value, prior, diff: Number((value - prior).toFixed(6)) }]
    })
    return paired.length ? [{ name, rows: paired }] : []
  })
}

// The full comparison includes planned crystals. Only the equipment
// and inline totals depend on the receiving character's socket unlocks.
function summarize(kind: PricedPreset, preset: Build, target: Build, prices: PriceMap) {
  if (kind === 'crystals') {
    const ids = preset.crystals
    const active = activeCrystals(ids, target.gear, presetUnlocks(target.unlocks, preset.unlocks, ids))
    let cost = 0,
      missing = 0
    for (const id of ids) {
      if (!id) continue
      if (prices[id] === undefined) missing++
      else cost += prices[id]!
    }
    return { ids, active, stats: crystalEffects(ids), items: crystalStacks(ids, active), cost, missing }
  }
  const ids = buffPresetOrder(preset.session.ids)
  const bill = shopping({ ...preset.session, prices: target.session.prices }, prices)
  const items: PresetItem[] = ids.map((id) => ({ id, count: 1 }))
  return {
    ids,
    active: ids,
    stats: buffEffects(ids),
    items,
    cost: bill.hourly,
    missing: bill.rows.filter((r) => r.hourly === undefined).length,
  }
}
export function comparePresets(kind: PricedPreset, left: Build, right: Build, target: Build, prices: PriceMap) {
  const a = summarize(kind, left, target, prices),
    b = summarize(kind, right, target, prices)
  const groups = pairedStats(a.stats, b.stats)
  const rows = groups.flatMap((g) => g.rows)
  const higher = rows.filter((r) => r.diff > 0).length
  const lower = rows.filter((r) => r.diff < 0).length
  return {
    a,
    b,
    groups,
    higher,
    lower,
    equal: rows.length - higher - lower,
    cost: Math.round(a.cost - b.cost),
    ...changes(a.ids, b.ids),
  }
}
