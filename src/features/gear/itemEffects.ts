import { amount, entries, statNames, type Stat, type Stats } from './stats'
import type { Buff } from './consumables'
export const labels: Partial<Record<Stat, string>> = {
  crit: 'Critical Hit Chance',
  edania: 'Extra AP Against Edania',
  ap: 'Hidden AP',
  hp: 'Health Points',
  resource: 'MP/WP/SP',
  stamina: 'Stamina',
  dr: 'Damage Reduction',
  eva: 'Evasion',
  special: 'All Special Attack Extra Damage',
  demi: 'Extra AP Against Demihumans',
  kama: 'Extra AP Against Kamasylvian Monsters',
  critLevel: 'Critical Hit Level',
  moveLevel: 'Movement Level',
  lucky: 'Luck',
  species: 'Extra AP Against All Species',
  fishing: 'Fishing Level',
  gather: 'Gathering Level',
  bSr: 'Black Spirit Rage',
  rage: 'Black Spirit Recovery',
  back: 'Additional Back Attack Damage',
  down: 'Additional Down Attack Damage',
  air: 'Additional Air Attack Damage',
  recovery: 'HP Recovery Per Hit',
  jumpMeters: 'Jump Height',
  delusiveLight: 'Talent (Delusive Light) Movement Speed reduction',
  sunMoonStars: 'Talent (Sun Moon Stars) All Speed increase',
  mistyHaze: 'Talent (Misty Haze) All Evasion Rate DP reduction effect',
}
export function expanded(data: Stats) {
  // Keep the display order from the catalog, including paired speed effects.
  const result: Stats = {}
  const addKey = (key: Stat, n: number) => {
    result[key] = (result[key] ?? 0) + n
  }
  for (const [key, n] of entries(data)) {
    if (key === 'speed') {
      addKey('attackSpeed', n)
      addKey('castSpeed', n)
    } else if (key === 'speedLevel') {
      addKey('attackLevel', n)
      addKey('castLevel', n)
    } else addKey(key, n)
  }
  return result
}
export function equipmentLines(stats: Stats, signed = true) {
  return entries(expanded(stats)).map(([key, n]) => ({
    key,
    label: labels[key] ?? statNames[key],
    amount: amount(key, n, signed)
      .replaceAll(',', '')
      .replace(' LT', 'LT')
      .replace(/(\d)s$/, '$1 sec'),
  }))
}
export function buffHeading(item: Buff) {
  return (item.section ?? item.group)
    .replace(/^Elixir \((.+)\)$/, '$1')
    .replace(/^Elixir Enhancer$/, 'Enhancer')
    .toUpperCase()
}
export const buffDuration = (duration: number) =>
  duration >= 1 ? duration + ' min' : duration ? Math.round(duration * 60) + ' sec' : ''
export function buffLines(item: Buff) {
  if (item.tooltipOnly) return []
  const values = { ...item.stats }
  // Hidden bonuses are already included in the raw defense totals.
  if (values.hiddenDr) values.dr = (values.dr ?? 0) - values.hiddenDr
  if (values.hiddenEva) values.eva = (values.eva ?? 0) - values.hiddenEva
  const names: Record<string, string> = {
    mastery: 'All Mastery',
    autoFish: 'Auto Fishing Time',
    mpRecovery: 'MP/WP/SP per hit',
  }
  return equipmentLines(values, false).map((line) => ({
    ...line,
    label: names[line.key] ?? line.label,
  }))
}
