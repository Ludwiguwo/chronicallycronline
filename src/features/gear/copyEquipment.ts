import { withPiece, withArtifact, type Build } from './build'
import { available, isWeapon, levelChoices, pieceByKey, slots, validListing, type Piece, type Slot } from './equipment'
import { artifactByKey } from './lightstones'
import { weaponForCopy } from './weaponTransfer'
import type { WheelSlot } from './GearWheel'

export function slotItem(build: Build, slot: WheelSlot) {
  const side = slot === 'artifact1' ? 0 : slot === 'artifact2' ? 1 : undefined
  if (side !== undefined) return { artifact: artifactByKey.get(build.artifacts[side]), side }
  const main = slots.includes(slot as Slot) ? (slot as Slot) : undefined
  const piece = main ? build.gear[main] : build.extras?.[slot]
  return { piece, main, gear: pieceByKey.get(piece?.key ?? '') }
}
function itemForCopy(source: Build, other: Build, slot: WheelSlot) {
  if (source.kind === 'life' || other.kind === 'life' || source.id === other.id) return
  const item = slotItem(source, slot)
  const { artifact, piece, gear, main } = item
  if (artifact) return item
  if (!piece) return
  if (gear && isWeapon(gear.type)) {
    const translated = weaponForCopy(piece, gear, source.cls, other.cls)
    return translated ? { ...item, piece: translated } : undefined
  }
  if (gear) return available(gear, other.cls) && levelChoices(gear, other.cls).includes(piece.level) ? item : undefined
  if (piece.key === 'custom' && (!piece.listing || (!!main && validListing(piece, main, other.cls)))) return item
}
export function canCopyEquipment(source: Build, other: Build, slot: WheelSlot) {
  return !!itemForCopy(source, other, slot)
}
// Keep the receiving build's character, other slots, and unrelated sockets.
// A complete item includes its cup, Caphras, adjustments and sparse sockets.
export function copyEquipment(source: Build, other: Build, slot: WheelSlot): Build {
  const item = itemForCopy(source, other, slot)
  if (!item) return other
  const { artifact, side, piece, main } = item
  if (artifact && side !== undefined) {
    const target = withArtifact(other, side, artifact.key)
    target.stones = target.stones.toSpliced(2 * side, 2, ...source.stones.slice(2 * side, 2 * side + 2))
    return target
  }
  const cloned: Piece = structuredClone(piece!)
  if (!main) return { ...other, extras: { ...other.extras, [slot]: cloned } }
  const target = withPiece(other, main, cloned)
  if (main === 'alchemy') target.stoneOn = source.stoneOn
  return target
}
