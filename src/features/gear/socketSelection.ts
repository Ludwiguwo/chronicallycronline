import { canReforge, reforgeEffect, reforgeIcon, reforgeName, reforgeRows, type Gear, type Piece } from './equipment'
import { arenaChoices, arenaIconId } from './solare'

const reforges = Array.from({ length: reforgeRows.length * 2 }, (_, i) => {
  const id = reforgeRows.length * 2 - 1 - i
  return { id, name: reforgeName(id), icon: reforgeIcon(id), stats: reforgeEffect(id) }
})

// World reforge 0 is an AP stone. Arena 0 means an empty slot.
export function socketValues(item: Gear, piece: Piece) {
  if (!item.sockets) return []
  if (item.family === 'Arena of Solare') return Array.from({ length: 2 }, (_, i) => piece.solare?.[i] || undefined)
  if (!canReforge(item)) return []
  const values = Array<number | undefined>(5).fill(undefined)
  piece.reforges?.forEach((id, i) => {
    values[piece.reforgeSlots?.[i] ?? i] = id
  })
  return values
}

export function socketChoices(item: Gear, values: (number | undefined)[], slot: number) {
  if (slot < 0 || slot >= values.length || !Number.isInteger(slot)) return []
  if (item.family === 'Arena of Solare') {
    return arenaChoices(item.type).map((c) => ({ id: c.key, name: c.name, icon: arenaIconId(c.key), stats: c.stats }))
  }
  // Ordinary and HAN versions share a limit on each weapon. The crystal
  // currently in this position can be replaced by its other grade.
  const count = reforgeRows.length
  return reforges.filter(({ id }) => !values.some((v, i) => i !== slot && v !== undefined && v % count === id % count))
}

export function selectedSocket(item: Gear, piece: Piece, slot: number, id?: number): Piece {
  const values = socketValues(item, piece)
  if (slot < 0 || slot >= values.length || !Number.isInteger(slot) || values[slot] === id) return piece
  if (id !== undefined && !socketChoices(item, values, slot).some((c) => c.id === id)) return piece
  values[slot] = id
  if (item.family === 'Arena of Solare') return { ...piece, solare: [values[0] ?? 0, values[1] ?? 0] }
  const pairs = values.flatMap((id, index) => (id === undefined ? [] : [{ index, id }]))
  const { reforges, reforgeSlots, ...rest } = piece
  return {
    ...rest,
    ...(pairs.length ? { reforges: pairs.map((p) => p.id) } : {}),
    ...(pairs.some((p, i) => p.index !== i) ? { reforgeSlots: pairs.map((p) => p.index) } : {}),
  }
}
