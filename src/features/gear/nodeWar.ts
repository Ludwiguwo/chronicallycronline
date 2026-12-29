import { z } from 'zod'
import { calculate, type Build, type Summary } from './build'

// PC NA/EU 2026-09-03, patch 10550. Listed values cross-checked against
// Adventurer's Guide 56 (2026-12-21). An explicit zero is a hard cap.
export const nodeRows = [
  ['ap', 'AP', 395, ''],
  ['dr', 'Damage reduction', 335, ''],
  ['accuracy', 'Accuracy', 650, ''],
  ['eva', 'Evasion', 738, ''],
  ['drRate', 'Damage reduction rate', 20, '%'],
  ['accuracyRate', 'Accuracy rate', 0, '%'],
  ['evaRate', 'Evasion rate', 0, '%'],
  ['hp', 'Max HP', 6500, ''],
  ['hpRecovery', 'HP recovery', 5, ''],
  ['stamina', 'Stamina', 2100, ''],
  ['bSr', 'Max Black Spirit’s Rage', 100, '%'],
  ['rageRecovery', 'Rage recovery per second', 0.15, '%'],
  ['special', 'Special attack extra damage', 20, '%'],
  ['crit', 'Critical hit rate', 20, '%'],
] as const
export type NodeStat = (typeof nodeRows)[number][0]
export const exceptions = ['hp', 'crit', 'special', 'hpRecovery'] as const
const keys = z.enum(nodeRows.map(([key]) => key) as [NodeStat, ...NodeStat[]])
const value = z.number().min(0).max(1e6)
export const nodeSchema = z.strictObject({
  totals: z.partialRecord(keys, value),
  limits: z.partialRecord(keys, value),
  skills: z.partialRecord(z.enum(exceptions), value),
})
export type NodePlan = z.infer<typeof nodeSchema>
export const emptyNode: NodePlan = { totals: {}, limits: {}, skills: {} }
export function nodeBasis(s: Summary): Partial<Record<NodeStat, number>> {
  return {
    ap: s.pvp,
    dr: s.dr,
    accuracy: s.stats.accuracy,
    eva: s.stats.eva,
    drRate: s.dpRate,
    accuracyRate: s.stats.accuracyRate,
    evaRate: s.stats.evaRate,
    hp: s.stats.hp,
    stamina: s.stats.stamina,
    bSr: s.stats.bSr,
    special: s.stats.special,
    crit: s.stats.crit,
  }
}
export function nodeProjection(b: Build) {
  const plan = b.nodeWar ?? emptyNode
  const tracked = nodeBasis(calculate({ ...b, addonsOn: false }))
  return nodeRows.map(([key, name, published, unit]) => {
    const limit = plan.limits[key] ?? published
    const base = tracked[key]
    const observed = plan.totals[key]
    const total = observed ?? (base === undefined ? undefined : Math.max(0, base))
    const exempt = exceptions.find((k) => k === key)
    const skill = exempt ? (plan.skills[exempt] ?? 0) : 0
    const applied = total === undefined ? undefined : Math.min(limit, total) + skill
    const remaining = total === undefined ? undefined : limit - total
    return { key, name, published, unit, limit, base, observed, total, exempt, skill, applied, remaining }
  })
}
