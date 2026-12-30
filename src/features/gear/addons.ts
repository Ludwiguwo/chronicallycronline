import { empoweredName, skillCatalog, type SkillChoice } from './skillCatalog'
import { add, type Stats } from './stats'

export interface Addon {
  skill: string
  variant?: 1
  tier: number
  effects: [string, string]
  // Existing presets can contain an effect saved at a different tier.
  effectTiers?: [number, number]
  note: string
}
export function blankAddon(): Addon {
  return { skill: '', tier: 2, effects: ['', ''], note: '' }
}
export function skillTier(seconds: number, whileCooling: boolean) {
  return seconds <= 5 ? 1 : seconds < 13 || whileCooling ? 2 : 3
}
export function availableSkills(level: number) {
  return Math.max(0, Math.min(6, Math.floor((level - 50) / 2) + 1))
}
export type Effect = { key: string; label: string; stats: Stats }
export const effects: Effect[] = [
  { key: 'monster', label: 'Monster AP', stats: { monster: 30 } },
  { key: 'human', label: 'Human & PvP AP', stats: { human: 15, pvp: 15 } },
  { key: 'critical', label: 'Critical hit rate', stats: { crit: 30 } },
  { key: 'speed', label: 'Attack & casting speed', stats: { speed: 10 } },
  { key: 'move', label: 'Movement speed', stats: { move: 10 } },
  { key: 'accuracy', label: 'Accuracy rate', stats: { accuracyRate: 5 } },
  { key: 'back', label: 'Back attack damage', stats: { back: 5 } },
  { key: 'down', label: 'Down attack damage', stats: { down: 5 } },
  { key: 'air', label: 'Air attack damage', stats: { air: 5 } },
  { key: 'critDmg', label: 'Critical damage', stats: { critDmg: 5 } },
  { key: 'dr', label: 'Defense', stats: { dr: 20 } },
  { key: 'evasion', label: 'Evasion rate', stats: { evaRate: 5 } },
  { key: 'shred', label: 'Target defense', stats: { targetDr: -20 } },
  { key: 'targetPvp', label: 'Target PvP AP', stats: { targetPvp: -15 } },
  { key: 'targetEva', label: 'Target evasion', stats: { targetEva: -5 } },
  { key: 'targetAccuracy', label: 'Target accuracy', stats: { targetAccuracy: -5 } },
  { key: 'targetMove', label: 'Target movement speed', stats: { targetMove: -5 } },
  { key: 'targetSpeed', label: 'Target attack speed', stats: { targetSpeed: -5 } },
  { key: 'flatAccuracy', label: 'All Accuracy', stats: { accuracy: 20 } },
  { key: 'flatEva', label: 'All Evasion', stats: { eva: 20 } },
  { key: 'enemyAccuracy', label: 'Target accuracy', stats: { targetAccuracyFlat: -20 } },
  { key: 'enemyEva', label: 'Target evasion', stats: { targetEvaFlat: -20 } },
  { key: 'bleeding', label: 'Bleeding per 3 seconds', stats: { bleed: 100 } },
  { key: 'recovery', label: 'Recover HP per target', stats: { recovery: 35 } },
  { key: 'mp', label: 'Recover resource per target', stats: { mpRecovery: 20 } },
  { key: 'downSmash', label: 'Down smash', stats: { smash: 15 } },
  { key: 'airSmash', label: 'Air smash', stats: { airSmash: 15 } },
]
export const byEffect = new Map(effects.map((e) => [e.key, e]))
// A rank or spelling variation does not let the same skill earn a second
// set of effects. Keep non-Latin custom names distinct as well.
export function skillKey(text: string) {
  const name = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
  return (
    (name
      .replace(/\s+(?:i{1,3}|iv|v|vi{1,3}|ix|x)$/, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim() || name) + (empoweredName(text) ? '!' : '')
  )
}
export function addonKey(row: Pick<Addon, 'skill' | 'variant'>) {
  const name = skillKey(row.skill)
  return name && row.variant ? name + '#' + row.variant : name
}
export function addonEffects(rows: Addon[], level: number) {
  const seen = new Set<string>()
  const valid = rows.slice(0, availableSkills(level)).filter((a) => {
    const key = addonKey(a)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
  const active = valid.flatMap((a) => a.effects).filter(Boolean)
  const unique = [...new Set(active)]
  return {
    unique,
    duplicates: active.length - unique.length,
    stats: add(...unique.map((k) => byEffect.get(k)?.stats)),
  }
}

// Keep the original all-styles export for consumers of the gear model.
export const skillSuggestions: Record<string, string[]> = Object.fromEntries(
  Object.entries(skillCatalog).map(([cls, skills]) => [cls, skills.map((skill) => skill.name)]),
)
export function suggestedTier(skill: SkillChoice) {
  if (skill.tier !== undefined) return skill.tier
  if (skill.seconds === undefined || (skill.seconds >= 13 && skill.reusable === undefined)) return undefined
  return skillTier(skill.seconds, !!skill.reusable)
}

// The three removed effects have no current duration. New selections follow
// the three tier columns in the PC skill picker.
export const legacyEffects = new Set(['monster', 'human', 'targetPvp'])
const durationGroups: [readonly string[], readonly [number, number, number]][] = [
  [
    ['critical', 'speed', 'move', 'accuracy', 'flatAccuracy'],
    [7, 12, 20],
  ],
  [
    ['critDmg', 'back', 'down', 'air'],
    [5, 7, 10],
  ],
  [
    ['dr', 'evasion', 'flatEva'],
    [10, 15, 25],
  ],
  [
    ['shred', 'targetEva', 'targetAccuracy', 'enemyAccuracy', 'enemyEva'],
    [7, 10, 12],
  ],
  [
    ['targetMove', 'targetSpeed'],
    [3, 4, 5],
  ],
]
export function effectDuration(key: string, tier: number) {
  if (key === 'bleeding') return [9, 15, 27][tier - 1]
  return durationGroups.find(([keys]) => keys.includes(key))?.[1][tier - 1]
}
export function effectTier(row: Addon, index: number) {
  return row.effectTiers?.[index] ?? row.tier
}
export function editAddon(row: Addon, patch: Partial<Addon>): Addon {
  const { effectTiers, ...updated } = { ...row, ...patch }
  if (updated.skill !== row.skill && !Object.hasOwn(patch, 'variant')) delete updated.variant
  if (!effectTiers || updated.skill !== row.skill || updated.variant !== row.variant || updated.tier !== row.tier)
    return updated
  const tierAt = (i: number) =>
    updated.effects[i] && updated.effects[i] === row.effects[i] ? effectTiers[i] : updated.tier
  const tiers: [number, number] = [tierAt(0), tierAt(1)]
  return tiers.every((t) => t === updated.tier) ? updated : { ...updated, effectTiers: tiers }
}

export const addonTemplates = {
  'Monster damage': [
    ['monster', 'speed'],
    ['critical', 'shred'],
    ['critDmg', 'back'],
    ['accuracy', 'targetEva'],
    ['recovery', 'dr'],
    ['monster', 'speed'],
  ],
  'PvP pressure': [
    ['human', 'speed'],
    ['accuracy', 'targetEva'],
    ['shred', 'critical'],
    ['move', 'targetMove'],
    ['critDmg', 'back'],
    ['dr', 'evasion'],
  ],
  Sustain: [
    ['recovery', 'speed'],
    ['mp', 'dr'],
    ['evasion', 'targetAccuracy'],
    ['monster', 'shred'],
    ['critical', 'accuracy'],
    ['dr', 'recovery'],
  ],
}
export function applyAddonTemplate(rows: Addon[], name: keyof typeof addonTemplates): Addon[] {
  return rows.map((row, i) =>
    editAddon(row, { effects: [addonTemplates[name][i][0], addonTemplates[name][i][1]], effectTiers: undefined }),
  )
}
