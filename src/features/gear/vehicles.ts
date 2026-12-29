import { z } from 'zod'
import { utilityListings } from './utilityListings'
import {
  horseEffects,
  vehicleBonus,
  vehicleLabels,
  completedFalasi,
  falasi,
  type VehicleBonus,
  type VehicleStat,
} from './vehicleStats'

export const horseSlots = ['champron', 'barding', 'saddle', 'stirrups', 'horseshoe'] as const
export const shipSlots = ['figurehead', 'plating', 'cannon', 'sail'] as const
export const hulls = ['Advance', 'Balance', 'Volante', 'Valor', 'Sailboat', 'Frigate'] as const
export type Hull = (typeof hulls)[number]
export const hullName = (h: Hull) => (h === 'Sailboat' || h === 'Frigate' ? 'Epheria ' + h : 'Epheria Carrack · ' + h)
export const tackNames = {
  champron: 'Champron',
  barding: 'Barding',
  saddle: 'Saddle',
  stirrups: 'Stirrups',
  horseshoe: 'Horseshoe',
  figurehead: 'Figurehead',
  plating: 'Plating',
  cannon: 'Cannon',
  sail: 'Sail',
}
export const vehicleKeys = Object.keys(vehicleLabels) as VehicleStat[]
export const horseStats: VehicleStat[] = ['speed', 'accel', 'turn', 'brake', 'hp', 'stamina', 'dp', 'eva']
export const shipStats: VehicleStat[] = [
  'speed',
  'accel',
  'turn',
  'brake',
  'weight',
  'power',
  'dp',
  'hp',
  'ram',
  'cannon',
  'reload',
  'reduction',
  'durability',
  'rations',
  'extra',
  'equipmentDurability',
]
const bonusSchema = z.partialRecord(z.enum(vehicleKeys), z.number().min(-10000000).max(10000000))
const baseSchema = z.partialRecord(z.enum(vehicleKeys), z.number().min(0).max(10000000))
const part = z.strictObject({
  id: z.int().positive(),
  level: z.int().min(0).max(10),
  manual: bonusSchema.optional(),
})
export type VehiclePart = z.infer<typeof part>
export const utilityNames = new Map(Object.values(utilityListings).flat())
export const groupFor = (slot: string, h?: Hull) => (h ? h + '.' + slot : slot)
export const inGroup = (id: number, slot: string, h?: Hull) =>
  !!utilityListings[groupFor(slot, h)]?.some(([n]) => id === n)
const validStats = (bonus: VehicleBonus | undefined, h?: Hull) =>
  !bonus || Object.keys(bonus).every((k) => (h ? shipStats : horseStats).includes(k as VehicleStat))
const valid = (pieces: Record<string, VehiclePart | undefined>, h?: Hull) =>
  Object.entries(pieces).every(([slot, p]) => !!p && inGroup(p.id, slot, h) && validStats(p.manual, h))
export const horseSchema = z
  .strictObject({ parts: z.partialRecord(z.enum(horseSlots), part), base: baseSchema })
  .refine((g) => valid(g.parts) && validStats(g.base))
const layout = z.strictObject({ parts: z.partialRecord(z.enum(shipSlots), part), base: baseSchema })
export const shipSchema = z
  .strictObject({ hull: z.enum(hulls), layouts: z.partialRecord(z.enum(hulls), layout) })
  .refine((b) =>
    hulls.every((h) => !b.layouts[h] || (valid(b.layouts[h]!.parts, h) && validStats(b.layouts[h]!.base, h))),
  )
export type HorseGear = z.infer<typeof horseSchema>
export type ShipGear = z.infer<typeof shipSchema>
export type ShipLayout = z.infer<typeof layout>
export const emptyHorse: HorseGear = { parts: {}, base: {} }
export const emptyShip: ShipGear = { hull: 'Advance', layouts: {} }
export const emptyLayout: ShipLayout = { parts: {}, base: {} }
export const horseSets = ['Storm', 'Granverre', 'Earth', 'Wind', 'Sea'] as const
export function equipSet(name: string, level: number, hull?: Hull) {
  const slots = hull ? shipSlots : horseSlots
  return Object.fromEntries(
    slots.flatMap((slot) => {
      const row = utilityListings[groupFor(slot, hull)].find(([, title]) => title.includes(name))
      return row ? [[slot, { id: row[0], level }]] : []
    }),
  ) as Record<string, VehiclePart>
}
export function equipmentTotals(g: HorseGear | ShipLayout, h?: Hull) {
  const values = Object.values(g.parts)
  const bonuses: VehicleBonus = {}
  let missing = 0,
    manual = 0
  for (const p of values) {
    const base = vehicleBonus(p.id, p.level)
    if (!base && !Object.keys(p.manual ?? {}).length) missing++
    if (Object.keys(p.manual ?? {}).length) manual++
    const effect = { ...base, ...p.manual }
    for (const k of vehicleKeys) if (effect[k] !== undefined) bonuses[k] = (bonuses[k] ?? 0) + effect[k]!
  }
  const combined: VehicleBonus = { ...g.base }
  for (const key of vehicleKeys) if (bonuses[key] !== undefined) combined[key] = (combined[key] ?? 0) + bonuses[key]!
  const complete =
    h && values.length === 4 && values.every((p) => p.level === 10 && falasi[p.id]) ? completedFalasi[h] : undefined
  const effects = h
    ? []
    : (Object.keys(horseEffects) as (keyof typeof horseEffects)[]).flatMap((name) => {
        const count = values.filter((p) => utilityNames.get(p.id)?.endsWith(' - ' + name)).length
        return horseEffects[name].flatMap((description, i) => (count >= 3 + i ? [{ tier: 3 + i, description }] : []))
      })
  return { bonuses, combined, missing, manual, complete, effects, count: values.length }
}
