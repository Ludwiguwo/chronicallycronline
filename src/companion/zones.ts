import { useMemo } from 'react'
import { spots, spotIndex, choicesFor, type Spot } from '@/features/grind/catalog'
import { useCustomSpots } from '@/features/grind/state'
import { activities, type Activity, type Session } from '@/features/grind/session'
import { bossNames } from '@/features/boss/schedule'
import { fieldNames, isHunt } from '@/features/boss/reports'
import type { CustomSpot } from '@/features/grind/community'

export type Destination = Spot & { hint?: string }
// Only publisher-backed PvE zones carry AP or vendor recommendations by default.
export function companionZones(library: CustomSpot[], mode: Activity = 'pve', skill: Session['skill'] = 'Gathering') {
  const custom: Destination[] = library
    .filter(
      (row) =>
        row.mode === mode &&
        (mode !== 'pve' || !spotIndex.has(row.name)) &&
        (mode !== 'life' || !row.skill || row.skill === skill),
    )
    .map((row) => ({
      name: row.name,
      region: row.territory || 'Custom spot',
      source: 0,
      ap: row.ap || null,
      dp: row.dp || null,
      marni: false,
      drops: row.drops,
      trash: row.vendor ? { name: row.vendor, price: row.price, source: 0 } : undefined,
      hint: 'Custom',
    }))
  const index = new Map<string, Destination>(custom.map((row) => [row.name, row]))
  function add(name: string, hint: string) {
    if (!index.has(name))
      index.set(name, { name, region: hint, hint, source: 0, ap: null, dp: null, marni: false, drops: [] })
  }
  if (mode === 'pve') for (const zone of spots) index.set(zone.name, zone)
  else {
    if (mode === 'bosses') {
      for (const name of bossNames) add(name, 'World boss')
      for (const name of fieldNames) add(name, isHunt(name) ? 'Hunting' : 'Field boss')
      add('Dark Rift', 'Rift')
    }
    for (const name of choicesFor(mode, skill)) add(name, mode === 'life' ? skill : activities[mode])
  }
  return { zones: [...index.values()], index }
}
export function useCompanionZones(mode: Activity, skill: Session['skill']) {
  const { spots } = useCustomSpots()
  return useMemo(() => companionZones(spots, mode, skill), [spots, mode, skill])
}
