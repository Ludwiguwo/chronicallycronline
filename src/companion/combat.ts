import { z } from 'zod'
const integer = (max: number) => z.int().min(0).max(max)
export const combatSchema = z.object({
  level: z.int().min(1).max(75),
  kills: integer(1e8),
  exp: z.number().min(0).max(100),
  start: z.number().min(0).max(100),
  excluded: z.number().min(0).max(100).optional(),
  expBonus: z.number().min(0).max(10000),
  dropRate: z.number().min(0).max(10000),
  agris: integer(1e7),
  scroll: integer(2),
  ap: integer(9999),
  dp: integer(9999),
  spec: z.enum(['', 'Succession', 'Awakening', 'Ascension', 'Talent']),
})
export type Combat = z.infer<typeof combatSchema>
export const blankCombat: Combat = {
  level: 62,
  kills: 0,
  start: 0,
  exp: 0,
  expBonus: 0,
  dropRate: 0,
  agris: 0,
  scroll: 0,
  ap: 0,
  dp: 0,
  spec: '',
}
export function combatStats(combat: Combat | undefined, seconds: number) {
  const { exp, kills, start, level, excluded = 0 } = combat ?? blankCombat
  const rate = seconds > 0 ? (exp * 3600) / seconds : 0
  const rateKills = seconds > 0 ? Math.round((kills * 3600) / seconds) : 0
  const current = Math.min(100, Math.round((start + exp + excluded) * 10000) / 10000)
  const remaining = rate > 0 ? Math.max(0, Math.ceil(((100 - current) * 3600) / rate - 1e-7)) : null
  return { exp, kills, level, current, rate, rateKills, remaining }
}
export function forJournal(combat?: Combat) {
  if (!combat) return {}
  const { start: _, excluded: _excluded, ...stats } = combat
  return stats
}
export function carryCharacter(combat?: Combat) {
  if (!combat) return undefined
  const { ap, dp, level, spec } = combat
  return { ...blankCombat, ap, dp, level, spec }
}
export const percent = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 4 }) + '%'
