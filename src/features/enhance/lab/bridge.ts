import {
  benchItems,
  itemForMarket,
  itemCostUrl,
  itemById,
  levelOf,
  lookupItem,
  stageNames,
  workshopUrl,
  type Item,
} from './items.ts'
import { choiceOf, costUrl, gradeNumber } from './catalog.ts'
import { growth, isStone, stoneId, stoneUrl, types } from './alchemy.ts'

export type Paths = { cost?: string; track?: string; label?: string }
export type SourceItem = { name: string; id?: number; level: number; key?: string }
export function equipmentPaths(
  source: SourceItem,
  to?: number,
  context: Record<string, string> = {},
): Paths | undefined {
  const { name, id, level, key } = source
  // The utility's +1 through +15 have no verified equivalence to PRI through DEC.
  if (id === 933601 || name === 'Evergreen Orb')
    return { cost: costUrl(choiceOf('evergreen')!, 0, 10, context), label: 'Orb costs · Base to DEC' }
  const stone = name.match(
    /(?:^| )(Imperfect|Rough|Polished|Sturdy|Sharp|Resplendent|Splendid|Shining) Alchemy Stone of (Life|Destruction|Protection)$/i,
  )
  const type = stone?.[2].toLowerCase()
  if (stone && isStone(type)) {
    const item = itemById('stone-' + type)!
    const index = stageNames(item).findIndex((s) => s.toLowerCase() === stone[1].toLowerCase())
    return { cost: stoneUrl(type), track: index >= 0 ? workshopUrl(item, index) : undefined, label: 'Alchemy Stones' }
  }
  const exact = key ? itemById(key) : undefined
  const item = exact ?? (id ? itemForMarket(id) : undefined) ?? lookupItem(name)
  if (!item?.choice) return
  const c = item.choice
  const start = levelOf(item, level)
  if (level && !start && !(level < 8 && c.stages[1] === '+8')) return
  const grade = level && !start ? '+' + level : c.stages[start]
  const target = to == null ? Math.min(c.steps.length, start + 1) : levelOf(item, to)
  const track = workshopUrl(item, start, grade)
  if (item.legacy) return { track }
  if (to != null && (!target || target <= start)) return
  const from = target === start ? 0 : start
  return { cost: itemCostUrl(item, from, target, context), track }
}

export function simulationItem(gear: string, preferred?: string | null) {
  const item = itemById(preferred)
  return item?.sim === gear ? item : benchItems.find((i) => i.sim === gear)
}
export function simulationPaths(gear: string, rank: number, preferred?: string | null, back?: string) {
  const item = simulationItem(gear, preferred)
  const index = item?.choice?.steps.findIndex((s) => s.rank === rank) ?? -1
  if (!item || index < 0) return
  return { cost: itemCostUrl(item, index, index + 1, back ? { return: back } : {}), track: workshopUrl(item, index) }
}
export function purchasePath(id: number, min: number, max: number, sid: number) {
  const back = '/market/item/' + id + '/' + sid
  const stone = types.find((t) => growth.some((g) => stoneId(t, g.i) === id))
  if (stone) return { url: stoneUrl(stone), label: 'Growth costs' }
  if (id === 933601) return { url: costUrl(choiceOf('evergreen')!, 0, 10, { return: back }), label: 'Orb costs' }
  const item = itemForMarket(id),
    c = item?.choice
  if (!item || !c || item.legacy) return
  // The market can group several consecutive grades under a single sid.
  // Choose the highest supported grade in that group and show it in the label.
  const goal =
    max === 0
      ? c.steps.length
      : c.steps.findLastIndex((_, i) => gradeNumber(c, i + 1) >= min && gradeNumber(c, i + 1) <= max) + 1
  if (!goal) return
  return {
    url: itemCostUrl(item, 0, goal, { return: back }),
    label: max === 0 ? 'Enhancement costs' : 'Buy vs enhance · ' + c.stages[goal],
  }
}
