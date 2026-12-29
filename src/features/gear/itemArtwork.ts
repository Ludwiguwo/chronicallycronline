import { classes } from '@/lib/classes'
import artwork from './itemArtwork.json'

// Art IDs and market IDs are separate. A reformed or bound piece can have
// artwork even when it cannot be traded. Never guess a similar market item.
const bundled = new Set<number>(artwork)
export function gearItemUrl(id: number): string {
  return bundled.has(id) ? '/gear/items/' + id + '.webp' : '/api/icon/' + id
}
export function classEmblemUrl(cls: string): string {
  return '/gear/classes/' + classes[cls] + '.svg'
}
const slots: Record<string, string> = {
  main: 'main_weapon', sub: 'sub_weapon', awake: 'awakening_weapon', chest: 'armor',
  ear1: 'earring', ear2: 'earring', ring1: 'ring', ring2: 'ring', alchemy: 'alchemy_stone',
  artifact1: 'artifact', artifact2: 'artifact',
}
export function emptySlotUrl(slot: string): string {
  return '/gear/slots/' + (slots[slot] ?? slot) + '.png'
}
