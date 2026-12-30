import { crystalById, type Crystal } from './crystals'
import rows from './catalog/crystalPicker.json'

// The picker combines several independent groups under Unlimited. Only the
// heading and order use this grouping. Slot limits use each crystal's family.
const display = new Map(
  (rows as [number, string, string, number | null][]).map(([id, heading, description, share]) => [
    id,
    { heading, description, share },
  ]),
)
export const crystalList = [...display.keys()].map((id) => crystalById.get(id)!)
export const crystalHeading = (crystal: Crystal) => display.get(crystal.id)?.heading ?? crystal.group
export const crystalDescription = (id: number) => display.get(id)?.description
export const crystalShare = (id: number) => display.get(id)?.share

// Compact picker labels are already in the item card's effect order. Split
// only the numeric suffix, retaining skill names, units and negative values.
export function crystalLines(id: number) {
  const effects = crystalDescription(id)
  if (!effects) return []
  return effects.split(', ').map((line) => {
    const match = /^(.+) \+?(-?[\d.]+(?:%|LT| sec|m)?)$/.exec(line)
    return { label: match?.[1] ?? line, amount: match?.[2] ?? '' }
  })
}
