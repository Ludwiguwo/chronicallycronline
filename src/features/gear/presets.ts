import { applyPart, partNames, partPaths, type Build, type Part } from './build'
import { canReforge, pieceByKey, slotNames, type Equipment } from './equipment'
import { lockReason, presetUnlocks } from './crystals'
import type { SessionPlan } from './consumables'

export const utilityParts = ['lifeGear', 'horse', 'ship', 'nodeWar'] as const
export type UtilityPart = (typeof utilityParts)[number]
export type PresetPart = Part | 'loadout' | 'reforms' | UtilityPart
export const isUtility = (part: string): part is UtilityPart => utilityParts.some((k) => k === part)
export const presetNames: Record<PresetPart, string> = {
  ...partNames,
  loadout: 'Combat & life preset',
  reforms: 'Reforge preset',
  lifeGear: 'Life skill gear',
  horse: 'Horse gear',
  ship: 'Ship gear',
  nodeWar: 'Node War worksheet',
}
export const presetPaths: Record<PresetPart, string> = {
  ...partPaths,
  loadout: partPaths.build + '/gear-optimizer',
  reforms: partPaths.build,
  lifeGear: partPaths.build + '/life-gear',
  horse: partPaths.build + '/horse-gear',
  ship: partPaths.build + '/ship-gear',
  nodeWar: partPaths.build + '/node-war',
}
export const weaponSlots = ['main', 'awake', 'sub'] as const
export function reforgeable(p: Equipment[(typeof weaponSlots)[number]]) {
  const g = p && pieceByKey.get(p.key)
  return !!g && canReforge(g)
}
export function reformPreset(gear: Equipment) {
  return Object.fromEntries(
    weaponSlots.flatMap((slot) => {
      const p = gear[slot]
      return p?.reforges?.length ? [[slot, { key: p.key, level: p.level, reforges: p.reforges,
        ...(p.reforgeSlots?{reforgeSlots:p.reforgeSlots}:{}) }]] : []
    }),
  )
}
export function hasPersonalData(b: Build, part: PresetPart) {
  return (
    (part === 'build' && [...Object.values(b.gear),...Object.values(b.extras??{})].some((p) => p?.price !== undefined)) ||
    ((part === 'build' || part === 'consumables' || part === 'loadout') &&
      [b.session.prices, b.session.inventory].some((record) =>
        Object.keys(record).some((id) => part === 'build' || b.session.ids.includes(Number(id))),
      ))
  )
}
export function withoutPersonalData(b: Build): Build {
  const gear: Equipment = {}
  for (const slot of Object.keys(b.gear) as (keyof Equipment)[]) {
    const { price, ...item } = b.gear[slot]!
    gear[slot] = item
  }
  const extras={...b.extras}
  for(const [key,piece] of Object.entries(extras)){
    if(!piece)continue
    const {price,...item}=piece
    extras[key]=item
  }
  return { ...b, gear, ...(b.extras?{extras}:{}), session: { ...b.session, prices: {}, inventory: {} } }
}
export function selectedSession(plan: SessionPlan) {
  const selected = (entries: Record<string, number>) =>
    Object.fromEntries(Object.entries(entries).filter(([id]) => plan.ids.includes(Number(id))))
  return {
    ...plan,
    inventory: selected(plan.inventory),
    prices: selected(plan.prices),
    durations: selected(plan.durations),
  }
}
export interface PresetOptions {
  personal?: boolean
  unlocks?: boolean
}
// Imported presets are a layer on top of the selected build. Never adopt the
// sender's weapons, item values, inventory or extra sockets by implication.
export function mergePreset(b: Build, source: Build, part: PresetPart, options: PresetOptions = {}) {
  const warnings: string[] = []
  let count = 0
  let build = b
  if (isUtility(part)) {
    if (!source[part])
      return { build, warnings: ['This build has no ' + presetNames[part].toLowerCase() + '.'], canApply: false }
    return { build: { ...b, [part]: source[part] }, warnings, canApply: true }
  }
  if (part === 'build') build = applyPart(b, options.personal ? source : withoutPersonalData(source), part)
  if (part === 'addons' || part === 'artifacts' || part === 'loadout') {
    build = applyPart(build, source, part === 'addons' ? 'addons' : 'artifacts')
  }
  if (part === 'consumables' || part === 'loadout') {
    const selected = selectedSession(source.session)
    const session = {
      ...selected,
      prices: { ...b.session.prices },
      inventory: { ...b.session.inventory },
      durations: { ...b.session.durations },
    }
    for (const id of selected.ids) {
      delete session.durations[id]
      if (options.personal) {
        delete session.prices[id]
        delete session.inventory[id]
      }
    }
    Object.assign(session.durations, selected.durations)
    if (options.personal) {
      Object.assign(session.prices, selected.prices)
      Object.assign(session.inventory, selected.inventory)
    }
    build = { ...build, session, buffsOn: source.buffsOn }
  }
  if (part === 'crystals' || part === 'loadout') {
    build = { ...build, crystals: source.crystals, unlocks: options.unlocks ? source.unlocks : presetUnlocks(b.unlocks,source.unlocks,source.crystals) }
    const dormant = build.crystals.filter((id, i) => id && lockReason(i, build.gear, build.unlocks)).length
    if (dormant) warnings.push(dormant + ' locked crystal' + (dormant === 1 ? ' remains' : 's remain') + ' inactive.')
  }
  if (part === 'reforms' || part === 'loadout') {
    const gear = { ...build.gear }
    for (const slot of weaponSlots) {
      const ids = source.gear[slot]?.reforges
      if (!ids?.length) continue
      const target = gear[slot]
      if (!target || !reforgeable(target)) {
        warnings.push(slotNames[slot] + ' skipped. Equip a reforgeable weapon first.')
        continue
      }
      count++
      const {reforgeSlots,...base}=target
      const positions=source.gear[slot]?.reforgeSlots
      gear[slot] = { ...base, reforges: [...ids], ...(positions?{reforgeSlots:[...positions]}:{}) }
    }
    build = { ...build, gear }
  }
  if (part === 'reforms' && count === 0 && !warnings.length) warnings.push('This build has no reforge stones.')
  return { build, warnings, canApply: part !== 'reforms' || count > 0 }
}
