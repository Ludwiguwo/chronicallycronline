import transfers from './catalog/weaponTransfers.json'
import { caphrasDetails, dormantInfusion } from './enhancing'
import {
  canReforge,
  equipmentFor,
  equipmentName,
  gearIcon,
  isWeapon,
  levelChoices,
  marketId,
  marketLevel,
  pieceByKey,
  pieceGrade,
  validListing,
  type Gear,
  type Piece,
} from './equipment'

export const handSlots = ['main', 'awake', 'sub'] as const
type Hand = (typeof handSlots)[number]

// Each class array is in the picker's rarity order. The same number in
// another class means the guest planner transferred between these rows.
// -1 has no counterpart. A class can have two eligible rows (e.g. Kunai
// and Shuriken), in which case the first one receives the transfer.
const rows: Record<Hand, Record<string, number[]>> = transfers
const catalogs = new Map<string, Gear[]>()

function roster(slot: Hand, cls: string) {
  const key = slot + '/' + cls
  let items = catalogs.get(key)
  if (!items) {
    items = equipmentFor(slot, cls)
    catalogs.set(key, items)
  }
  return items
}

function counterpart(item: Gear, from: string, to: string) {
  const slot = item.type
  const model = item.models?.[from]
  if (!model || !isWeapon(slot)) return
  const family = rows[slot][from]?.[model[4]]
  if (family === undefined || family < 0) return
  const index = rows[slot][to]?.indexOf(family) ?? -1
  return index < 0 ? undefined : roster(slot, to)[index]
}

// Two classes may share the same weapon under different keys, or use
// different weapons under the same key.
function sameWeapon(a: Gear, from: string, b: Gear, to: string) {
  return (
    marketId(a, from) === marketId(b, to) &&
    gearIcon(a, from) === gearIcon(b, to) &&
    equipmentName(a, from) === equipmentName(b, to)
  )
}

// Cloning a single item keeps the exact model when the recipient can
// equip it. In particular a Shuriken clone is still a Shuriken, while a
// character class switch selects the first eligible offhand.
export function weaponForCopy(piece: Piece, item: Gear, from: string, to: string): Piece | undefined {
  if (from === to) return piece
  if (!isWeapon(item.type)) return
  const shared = item.models?.[to] ? item : undefined
  const exact =
    shared && sameWeapon(item, from, shared, to)
      ? shared
      : roster(item.type, to).find((g) => sameWeapon(item, from, g, to))
  const target = exact ?? shared
  if (!target || !levelChoices(target, to).includes(piece.level)) return
  const result = { ...piece, key: target.key }
  if (!exact) delete result.price
  // A higher grade saved for a later class change must never raise the
  // displayed grade when copying the item to an uncapped class.
  if (!validReturnEnhancement(result, to)) delete result.returnEnhancement
  return result
}

// A class can temporarily lack an enhancement, e.g. DEC Sovereign to
// Shai's ungraded Primordial Sol. Keep the ordinal for a switch back but
// never use an invalid stage for stats, art, purchases or upgrade paths.
function fitLevel(g: Gear, cls: string, ordinal: number) {
  const levels = levelChoices(g, cls)
  return levels.findLast((n) => marketLevel(g, n) <= ordinal) ?? levels[0]
}

export function returnGrade(piece: Piece, cls: string) {
  const value = piece.returnEnhancement
  if (value === undefined) return
  const item = pieceByKey.get(piece.key)
  if (!item || !isWeapon(item.type) || !item.models?.[cls]) return
  if (value <= marketLevel(item, piece.level) || piece.level !== fitLevel(item, cls, value)) return
  for (const other of Object.keys(rows[item.type])) {
    const target = counterpart(item, cls, other)
    if (!target) continue
    const level = fitLevel(target, other, value)
    if (marketLevel(target, level) === value) return pieceGrade({ key: target.key, level })
  }
}

export function validReturnEnhancement(piece: Piece, cls: string) {
  return piece.returnEnhancement === undefined || !!returnGrade(piece, cls)
}

export function transferWeapon(slot: Hand, piece: Piece, from: string, to: string): Piece | undefined {
  if (from === to) return piece
  const original = pieceByKey.get(piece.key)
  if (!original) return !piece.listing || validListing(piece, slot, to) ? piece : undefined
  const target = counterpart(original, from, to)
  if (!target) return
  const ordinal = piece.returnEnhancement ?? marketLevel(original, piece.level)
  const level = fitLevel(target, to, ordinal)
  const result: Piece = { ...piece, key: target.key, level }
  if (marketLevel(target, level) < ordinal) result.returnEnhancement = ordinal
  else delete result.returnEnhancement
  if (piece.price !== undefined && (piece.level !== level || !sameWeapon(original, from, target, to)))
    delete result.price
  if (piece.caphras && !caphrasDetails(target, result) && !dormantInfusion(target, level)) delete result.caphras
  if (!canReforge(target)) {
    delete result.reforges
    delete result.reforgeSlots
  }
  if (!target.sockets || target.family !== 'Arena of Solare') delete result.solare
  return result
}
