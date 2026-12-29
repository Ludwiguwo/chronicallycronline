import { z } from 'zod'
import type { Draft } from './loot'
import type { Spot } from '@/features/grind/catalog'

export const itemKey = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[’'‘]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
export const goalNames = {
  silver: 'Net silver',
  item: 'Item',
  junk: 'Junk loot',
  kills: 'Kills',
  minutes: 'Minutes',
  exp: 'EXP gained',
}
export const goalKinds = ['silver', 'item', 'junk', 'kills', 'minutes', 'exp'] as const
export const repeatKinds = ['never', 'individual', 'group'] as const
export const maxGoals = 8
export const repeatMode = z.enum(repeatKinds)
export type RepeatMode = z.infer<typeof repeatMode>
export type GoalKind = (typeof goalKinds)[number]
export const goalLimits: Record<GoalKind, number> = {
  silver: 1e14,
  item: 1e8,
  junk: 1e8,
  kills: 1e8,
  minutes: 10080,
  exp: 100,
}
const objective = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/),
    kind: z.enum(goalKinds),
    name: z.string().max(96),
    amount: z.number().positive(),
    baseline: z.number().min(-1e15).max(1e15),
  })
  .refine(
    (r) =>
      r.amount <= goalLimits[r.kind] &&
      (r.kind === 'exp' ? r.amount >= 0.0001 : Number.isSafeInteger(r.amount)) &&
      (r.kind !== 'item' || !!itemKey(r.name)),
  )
export const objectiveList = z
  .array(objective)
  .max(maxGoals)
  .refine((rows) => {
    const keys = rows.map((r) => (r.kind === 'item' ? 'item-' + itemKey(r.name) : r.kind))
    return new Set(keys).size === rows.length && new Set(rows.map((r) => r.id)).size === rows.length
  })
export type Objective = z.infer<typeof objective>
export function targetCount(draft: Draft, spot?: Spot, target = draft.target) {
  const key = itemKey(target)
  if (!key) return 0
  return draft.loot
    .filter((r) => itemKey(r.item) === key && r.channel !== 'cost')
    .reduce((n, r) => n + r.quantity, spot?.trash && itemKey(spot.trash.name) === key ? draft.trash : 0)
}
export function readObjectives(draft: Draft) {
  if (draft.objectives) return draft.objectives
  const rows: Objective[] = []
  if (draft.goal > 0) rows.push({ id: 'silver', kind: 'silver', name: '', amount: draft.goal, baseline: 0 })
  if (draft.target && draft.quantity > 0)
    rows.push({ id: 'item', kind: 'item', name: draft.target, amount: draft.quantity, baseline: 0 })
  return rows
}
// Keep the first item and silver values readable by older clients. Saved
// session totals never change when a goal is reordered, repeated or reset.
export function setObjectives(objectives: Objective[], repeatGoals: RepeatMode) {
  const first = objectives.find((r) => r.kind === 'item')
  return {
    objectives,
    repeatGoals,
    goal: objectives.find((r) => r.kind === 'silver')?.amount ?? 0,
    target: first?.name ?? '',
    quantity: first?.amount ?? 0,
  }
}
export function resetObjectives(draft: Draft) {
  const fresh = readObjectives(draft).map((r) => ({ ...r, baseline: 0 }))
  return setObjectives(fresh, draft.repeatGoals ?? 'never')
}
export type Metrics = { draft: Draft; net: number; seconds: number; spot?: Spot }
export function measurement(row: Objective, { draft, net, seconds, spot }: Metrics) {
  switch (row.kind) {
    case 'silver':
      return net
    case 'item':
      return targetCount(draft, spot, row.name)
    case 'junk':
      return draft.trash
    case 'kills':
      return draft.combat?.kills ?? 0
    case 'exp':
      return draft.combat?.exp ?? 0
    case 'minutes':
      return seconds / 60
  }
}
export function goalProgress(metrics: Metrics) {
  const { draft } = metrics
  const mode = draft.repeatGoals ?? 'never'
  const base = readObjectives(draft).map((row) => {
    const measured = measurement(row, metrics)
    const actual = Math.max(0, measured - row.baseline)
    const cycles = Math.floor(actual / row.amount + 1e-10)
    return { ...row, label: row.kind === 'item' ? row.name : goalNames[row.kind], actual, measured, cycles }
  })
  const rounds = base.length ? Math.min(...base.map((r) => r.cycles)) : 0
  const rows = base.map((row) => {
    const completed = mode === 'never' ? Math.min(1, row.cycles) : mode === 'group' ? rounds : row.cycles
    const value = mode === 'never' ? row.actual : Math.max(0, row.actual - completed * row.amount)
    return { ...row, completed, value, met: value + 1e-10 >= row.amount }
  })
  return { mode, rows, rounds: mode === 'group' ? rounds : 0 }
}
export type ProgressState = ReturnType<typeof goalProgress>
export function resetObjective(metrics: Metrics, id: string) {
  const { rounds, mode } = goalProgress(metrics)
  // If objectives repeat together, preserve the current round's contribution
  // of the other goals instead of counting old completed rounds a second time.
  return setObjectives(
    readObjectives(metrics.draft).map((row) => ({
      ...row,
      baseline: row.id === id ? measurement(row, metrics) : row.baseline + rounds * row.amount,
    })),
    mode,
  )
}
export function goalNumber(kind: GoalKind, n: number, compact = false) {
  return (
    n.toLocaleString('en-US', {
      notation: compact && kind === 'silver' ? 'compact' : 'standard',
      maximumFractionDigits: kind === 'exp' ? 4 : kind === 'minutes' ? 1 : compact ? 2 : 0,
    }) + (kind === 'exp' ? '%' : '')
  )
}
