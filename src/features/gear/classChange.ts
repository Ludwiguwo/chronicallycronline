import { incompatibleWeapons, type Build } from './build'
import { guildRanks } from './character'
import { pieceLabel } from './equipment'
import { handSlots, transferWeapon } from './weaponTransfer'

export function confirmClassChange(builds: Build[], cls: string) {
  return builds.some((build) => {
    if (build.cls === cls) return false
    const retained = guildRanks(build.passives)
    return (
      build.addons.some((a) => a.skill || a.note || a.effects.some(Boolean)) ||
      Object.keys(build.passives ?? {}).some((key) => !retained?.[key]) ||
      incompatibleWeapons(build, cls).length > 0 ||
      (!!build.gear.awake && (build.cls === 'Shai' || cls === 'Shai'))
    )
  })
}

export function classChangeDetails(builds: Build[], cls: string, includeScope = true) {
  if (!cls) return ''
  const removed = new Set<string>()
  let capped = false
  let clearedPrice = false
  for (const b of builds) {
    for (const slot of handSlots) {
      const current = b.gear[slot]
      if (!current) continue
      const next = transferWeapon(slot, current, b.cls, cls)
      if (!next) removed.add(pieceLabel(current, b.cls))
      else {
        capped ||= !!next.returnEnhancement || !!(next.caphras && cls === 'Shai' && slot === 'awake')
        clearedPrice ||= current.price !== next.price
      }
    }
  }
  return [
    includeScope && builds.length > 1 && 'This affects all ' + builds.length + ' builds on this character.',
    'Class passives and skill add-ons reset. Guild passives stay active.',
    'Weapons switch to their equivalents when available.',
    removed.size > 0 &&
      [...removed].slice(0, 3).join(', ') +
        (removed.size > 3 ? ' and ' + (removed.size - 3) + ' more' : '') +
        ' will be unequipped.',
    capped && 'Unsupported enhancements stay saved for a switch back and add no stats.',
    clearedPrice && 'Manual prices on replaced weapons reset.',
  ]
    .filter(Boolean)
    .join(' ')
}
