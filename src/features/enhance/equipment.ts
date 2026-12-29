import { marketFamilies, weaponModels } from '../gear/weapons'
import { gear, linkedUpgrade, type Gear } from './gear'

// Match only the three tradeable Blackstar profiles. The gear planner also
// knows other weapon families with no verified enhancement profile here.
const slots = [
  { key: 'bs-main', label: 'Main weapon', profile: 'blackstar-0' },
  { key: 'bs-awake', label: 'Awakening weapon', profile: 'blackstar-2' },
  { key: 'bs-sub', label: 'Sub-weapon', profile: 'blackstar-3' },
] as const

export type Weapon = {
  piece: Gear
  slot: (typeof slots)[number]['label']
  classes: string[]
}

const models = new Map<number, Weapon>()
for (const [cls, row] of Object.entries(weaponModels)) {
  for (const [index, slot] of slots.entries()) {
    const id = row.ids[marketFamilies.indexOf(slot.key)]
    const model = row.names[index]
    // A name alone is not evidence of a tradeable model, e.g. Agent's
    // awakening weapon. Never use an icon proxy as a market identifier.
    if (!id || !model) continue
    const existing = models.get(id)
    if (existing) {
      existing.classes.push(cls)
      continue
    }
    const original = gear.find((g) => g.key === 'blackstar' && g.icon === id)
    const profile = gear.find((g) => g.id === slot.profile)!
    // Keep the four existing IDs. Other models are addressed by their actual
    // item IDs so adding a class cannot change saved setups or shared links.
    const piece = original ?? { ...profile, id: 'blackstar-item-' + id, name: 'Blackstar ' + model, icon: id }
    models.set(id, { piece, slot: slot.label, classes: [cls] })
  }
}

export const weapons = [...models.values()].sort((a, b) => a.piece.name.localeCompare(b.piece.name, 'en'))
export function weaponInfo(piece: Gear) {
  return piece.key === 'blackstar' && piece.icon ? models.get(piece.icon) : undefined
}
export function weaponsFor(cls: string) {
  return cls ? weapons.filter((w) => w.classes.includes(cls)) : weapons
}
export function weaponForClass(current: Gear, cls: string) {
  const choices = weaponsFor(cls)
  if (choices.some((w) => w.piece.id === current.id)) return current
  const hand = weaponInfo(current)?.slot
  return (choices.find((w) => w.slot === hand) ?? choices.find((w) => w.slot === 'Main weapon'))?.piece
}

// Keep the original costing/reference rows separate from actual selectable
// models. Named setups, links, history, plans and inventory share this lookup.
export const equipment = gear.flatMap((piece) =>
  piece.key !== 'blackstar' ? [piece] : piece.part === 0 ? weapons.map((w) => w.piece) : [],
)
export const equipmentById = new Map(equipment.map((p) => [p.id, p]))
export function getEquipment(id: string) {
  return equipmentById.get(id) ?? gear[0]
}

/** Validate the tier against the same original profile as an ordinary
 * simulator link, then return the exact model the user requested. */
export function linkedEquipment(search: URLSearchParams) {
  const piece = equipmentById.get(search.get('gear') ?? '')
  if (!piece) return
  const profile = new URLSearchParams(search)
  profile.set('gear', piece.key + '-' + piece.part)
  const target = linkedUpgrade(profile)
  if (target) return { piece, step: target.step }
}

/** Actual states an item can occupy, including terminal and downgraded
 * stages that can be inspected but have no supported next attempt. */
export function itemStages(piece: Gear) {
  const values = piece.steps.flatMap((step) => [step.target - 1, step.target, ...(step.drop ? [step.target - 2] : [])])
  return [...new Set(values)].sort((a, b) => a - b)
}
