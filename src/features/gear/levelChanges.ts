import { awakeningOffset, profileFor, type Gear, type Piece } from './equipment'
import { caphrasDetails } from './enhancing'
import { labels } from './itemEffects'
import { statNames, unit, type Stat, type Stats } from './stats'

export type LevelChange = { label: string; value: number; text: string; material?: boolean }

const changes = {
  ...labels,
  sheet: 'AP',
  minAP: 'Min AP',
  maxAP: 'Max AP',
}
type NumberKey = Stat | 'maxAP' | 'minAP'
const gradeOrder: NumberKey[] = [
  'sheet',
  'hpRegen',
  'resist',
  'resistGrapple',
  'resourceRegen',
  'dp',
  'dr',
  'eva',
  'hp',
  'moveLevel',
  'weight',
  'accuracy',
  'hiddenDr',
  'stamina',
  'resistFloat',
  'resistDown',
  'resistStun',
  'animal',
  'hiddenEva',
  'monsterDr',
  'monster',
  'human',
  'demi',
  'maxAP',
  'minAP',
  'pvp',
  'kama',
  'resource',
  'delusiveLight',
  'sunMoonStars',
  'mistyHaze',
]
const capOrder: NumberKey[] = ['sheet', 'dp', 'accuracy', 'eva', 'hiddenEva', 'dr', 'hiddenDr', 'hp', 'resource']

// Both gear and Caphras tables include hidden defense in each total.
// Separate those numbers before subtracting so the tooltip never counts them twice.
function values(stats: Stats, range?: number[]): Partial<Record<NumberKey, number>> {
  const { main, awake, sheet, dr, hiddenDr, eva, hiddenEva, ...rest } = stats
  return {
    ...rest,
    sheet: Math.floor(main ?? awake ?? sheet ?? 0),
    dr: (dr ?? 0) - (hiddenDr ?? 0),
    hiddenDr,
    eva: (eva ?? 0) - (hiddenEva ?? 0),
    hiddenEva,
    minAP: range?.[0],
    maxAP: range?.[1],
  }
}

function differences(before: ReturnType<typeof values>, after: ReturnType<typeof values>, order: NumberKey[]) {
  const rows: LevelChange[] = []
  const keys = new Set<NumberKey>([
    ...order,
    ...(Object.keys(before) as NumberKey[]),
    ...(Object.keys(after) as NumberKey[]),
  ])
  for (const key of keys) {
    const value = Number(((after[key] ?? 0) - (before[key] ?? 0)).toFixed(3))
    if (!value) continue
    const label = key === 'minAP' || key === 'maxAP' ? changes[key] : (changes[key] ?? statNames[key])
    const suffix = key === 'minAP' || key === 'maxAP' ? '' : unit(key)
    const text = (value > 0 ? '+' : '') + value.toLocaleString('en-US') + (suffix === '%' ? ' %' : suffix)
    rows.push({ label, value, text })
  }
  return rows
}

export function gradeChanges(item: Gear, cls: string, from: number, to: number) {
  if (from === to) return []
  const { levels, ranges } = profileFor(item, cls)
  if (!levels[from] || !levels[to]) return []
  const read = (n: number) => {
    const data = levels[n]
    const offset = awakeningOffset({ key: item.key, level: n }, cls)
    return values(offset ? { ...data, awake: (data.awake ?? 0) + offset } : data, ranges?.[n])
  }
  return differences(read(from), read(to), gradeOrder)
}

export function caphrasChanges(item: Gear, piece: Piece, to: number) {
  if ((piece.caphras ?? 0) === to) return []
  const current = caphrasDetails(item, piece, 'planner')
  const next = caphrasDetails(item, { ...piece, caphras: to }, 'planner')
  if (!current || !next) return []
  const rows = differences(values(current.stats), values(next.stats), capOrder)
  const stones = next.stones - current.stones
  if (stones) rows.push({ label: 'Caphras', value: stones, text: stones.toLocaleString('en-US'), material: true })
  return rows
}
