import {
  canReforge,
  canonicalPiece,
  equipmentFor,
  levelChoices,
  marketLevel,
  pieceByKey,
  type Category,
  type Gear,
  type Piece,
} from './equipment'
import { caphrasDetails, dormantInfusion } from './enhancing'
import order from './catalog/order.json'
import variants from './catalog/variants.json'

export const sorting = [
  'Popularity',
  'Rarity',
  'AP',
  'All Accuracy',
  'Dmg. Reduc.',
  'Evasion',
  'Arena of Solare',
] as const
export type SortBy = (typeof sorting)[number]
// The public picker has independent orders for each weapon model. In particular,
// popularity and the AP, accuracy and defense tie-breaks cannot be reconstructed
// from the highest enhancement alone. Tables address positions in the rarity list.
const orderIndex: Record<string, Record<string, number[]>> = order.index
export function orderedEquipment(type: Category, cls: string, by: SortBy) {
  const items = equipmentFor(type, cls)
  const index = orderIndex[type]
  const ids = index?.[cls] ?? index?.['*']
  const positions = ids && order.sequences[ids[sorting.indexOf(by)]]
  if (!positions) return items
  // Backward-compatible life accessories are appended after combat items.
  return [...positions.map((n) => items[n]), ...items.slice(positions.length)]
}
// Variant groups refer to the unfiltered rarity order. The names alone do
// not identify them, especially for alchemy stones and dual sub-weapons.
const variantIndex: Record<string, Record<string, number[][]>> = variants
export function variantsFor(g: Gear, cls: string) {
  const index = variantIndex[g.type]
  const groups = index?.[cls] ?? index?.['*']
  if (!groups) return []
  const items = equipmentFor(g.type, cls)
  const i = items.indexOf(g)
  return groups.find((group) => group.includes(i))?.map((n) => items[n]) ?? []
}

// The builder keeps the selected Caphras level across eligible replacements
// in this slot, even if the new item uses another stone table. Visiting a
// grade or item with no Caphras control clears the selection.
function infusion(item: Gear, level: number, from: Piece) {
  if (!from.caphras || pieceByKey.get(from.key)?.type !== item.type) return {}
  const kept = item.key === from.key && dormantInfusion(item, level)
  return kept || caphrasDetails(item, { key: item.key, level }) ? { caphras: from.caphras } : {}
}

export function selectedGrade(piece: Piece, level: number): Piece {
  if (piece.level === level) return piece
  const { price, caphras, returnEnhancement, ...rest } = piece
  const item = pieceByKey.get(piece.key)
  return { ...rest, level, ...(item && infusion(item, level, piece)) }
}

export function selectedPiece(item: Gear, cls: string, from?: Piece): Piece {
  // A reformed item picked by name and the corresponding variant button
  // must serialize identically so pricing and Dawn socket checks see the base.
  const { key, cup } = canonicalPiece({ key: item.key, level: 0 })
  if (cup) {
    if (from?.key === key && from.cup === cup) return from
    return { ...selectedPiece(pieceByKey.get(key)!, cls, from), cup }
  }
  const prev = pieceByKey.get(from?.key ?? '')
  const index = from && prev ? marketLevel(prev, from.level) : 0
  const levels = levelChoices(item, cls)
  const level =
    levels.find((l) => marketLevel(item, l) === index) ??
    levels.filter((l) => marketLevel(item, l) <= index).at(-1) ??
    levels[0]
  if (!prev || !from) return { key: item.key, level }
  if (item.key === from.key && !from.cup) return from
  // Resolute DR and evasion pieces share their slot's crystal choices but
  // are separate picker entries. Preserve both sockets, including gaps.
  if (from.solare && prev.type === item.type && item.sockets && item.family === 'Arena of Solare') {
    return { key: item.key, level, solare: [...from.solare] }
  }
  if (variantsFor(item, cls).includes(prev)) {
    const { cup, price, caphras, returnEnhancement, reforges, reforgeSlots, solare, ...rest } = from
    return {
      ...rest,
      key: item.key,
      level,
      ...(reforges && canReforge(item) ? { reforges, ...(reforgeSlots ? { reforgeSlots } : {}) } : {}),
      ...infusion(item, level, from),
    }
  }
  return { key: item.key, level, ...infusion(item, level, from) }
}
