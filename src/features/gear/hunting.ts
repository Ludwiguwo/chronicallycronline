import { masteries, masteryAt } from '@/features/enhance/mastery'
import type { Build, Summary } from './build'
import { trades } from './character'
import { isHunting, isMatchlock } from './equipment'

export const huntingIndex = trades.indexOf('Hunting')
export function totalHuntingMastery(b: Build, s: Summary) {
  return Math.max(0, b.life[huntingIndex] + s.stats.mastery + s.stats.huntingMastery)
}
export function huntingOverview(b: Build, s: Summary) {
  const weapon = b.gear.main
  const listing = weapon?.listing
  const bonus = s.stats.mastery + s.stats.huntingMastery
  const base = b.life[huntingIndex]
  const mastery = totalHuntingMastery(b, s)
  const { current, next } = masteryAt(masteries.hunting, mastery)
  return {
    equipped: isHunting(listing),
    matchlock: isMatchlock(listing),
    base,
    bonus,
    mastery,
    exp: s.stats.lifeExp + s.stats.huntingExp,
    damage: isHunting(listing) ? weapon?.custom?.huntingDamage : undefined,
    reload: isMatchlock(listing) ? s.stats.reload : undefined,
    bracket: current[0],
    items: current[1],
    next: next ? { mastery: next[0], items: next[1], gap: next[0] - mastery } : undefined,
  }
}
