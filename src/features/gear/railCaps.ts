import { apBonus, monsterBonus } from '@/features/enhance/brackets'
import type { Build, Summary } from './build'
import { magicDrAdjustment } from './railBase'

export const damageTypes = ['Melee', 'Ranged', 'Magic'] as const
export const defenseKeys = {
  Melee: ['meleeDr', 'meleeEva'],
  Ranged: ['rangedDr', 'rangedEva'],
  Magic: ['magicDr', 'magicEva'],
} as const
export type WarMode = 'Nodewar' | 'Siege'
export type Tier = 'Tier 1' | 'Tier 2'

export function weaponTotals(s: Summary, awake: boolean) {
  const sheet = awake ? s.aap : s.ap
  // The displayed sheet combines both weapons before flooring. The Caps
  // comparison retains the main/awakening half point but drops the one on
  // a sub-weapon such as Roaring Magical Shield (17–18). The bracket still
  // comes from the displayed sheet, including when those halves carry.
  const sharedEquipment = s.sources.Equipment?.sheet ?? 0
  const key = awake ? 'awake' : 'main'
  const midpoint = Math.max(0, s.stats[key] + s.stats.sheet - (sharedEquipment % 1) + (awake ? s.awakeningOffset : 0))
  const fraction = ((s.sources.Equipment?.[key] ?? 0) + (awake ? s.awakeningOffset : 0)) % 1
  const bracket = apBonus(sheet)
  const monsterBracket = monsterBonus(sheet)
  const pveBonuses = bracket + monsterBracket + s.stats.ap + s.stats.monster
  return {
    bracket,
    monsterBracket,
    cappedPvp: midpoint + bracket + s.stats.ap + s.stats.pvp,
    // Monster Zone AP Caps uses the integer Stats values. Compare
    // PvE Damage keeps the attacking weapon's remaining half point.
    zoneAP: Math.max(0, Math.floor(midpoint - fraction)) + pveBonuses,
    damageAP: midpoint + pveBonuses,
  }
}

export type CapRow = {
  label: string
  type?: string
  required: number
  yours: number
  unit?: string
}

// Fixed limits displayed by the four Gear Builder presets. The separate
// Node War planner owns the user's editable scenarios and skill exceptions.
export function railCaps(b: Build, summary: Summary, mode: WarMode, tier: Tier) {
  const { stats: s, dr, dpRate } = summary
  const node = mode === 'Nodewar',
    first = tier === 'Tier 1'
  const [ap, ev, red, rate, accuracy] = !first
    ? [680, 908, 530, 30, 820]
    : node
      ? [395, 738, 335, 20, 650]
      : [560, 768, 410, 20, 680]
  const rows: CapRow[] = [
    { label: 'Total Attack AP', required: ap, yours: weaponTotals(summary, false).cappedPvp },
    { label: 'Total Awakening AP', required: ap, yours: weaponTotals(summary, true).cappedPvp },
    ...damageTypes.map((type) => ({ label: 'Evasion', type, required: ev, yours: s.eva + s[defenseKeys[type][1]] })),
    ...damageTypes.map((type) => ({
      label: 'Damage Reduction',
      type,
      required: red,
      yours: dr + s[defenseKeys[type][0]] + (type === 'Magic' ? magicDrAdjustment(b.cls) : 0),
    })),
    { label: 'Damage Reduction Rate', required: rate, yours: dpRate, unit: '%' },
    { label: 'All Accuracy', required: accuracy, yours: s.accuracy },
  ]
  if (node) rows.push({ label: 'Health Points', required: first ? 6500 : 11000, yours: s.hp })
  if (node && first)
    rows.push(
      { label: 'HP Recovery', required: 5, yours: s.hpRegen },
      { label: 'Stamina', required: 2100, yours: s.stamina },
      { label: 'Black Spirit Rage', required: 100, yours: 100 + s.bSr, unit: '%' },
      { label: 'Black Spirit Recovery', required: 0.15, yours: s.rage, unit: '%' },
      { label: 'Critical Hit Chance', required: 20, yours: s.crit, unit: '%' },
      { label: 'Critical Hit Damage', required: 20, yours: s.critDmg + s.special, unit: '%' },
      { label: 'Additional Back Attack Damage', required: 20, yours: s.back + s.special, unit: '%' },
      { label: 'Additional Down Attack Damage', required: 20, yours: s.down + s.special, unit: '%' },
      { label: 'Additional Air Attack Damage', required: 20, yours: s.air + s.special, unit: '%' },
    )
  return { rows, extraPvp: s.pvp, met: rows.filter((r) => r.yours >= r.required).length }
}
