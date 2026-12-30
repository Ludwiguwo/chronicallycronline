import { treasures } from './character'
import { materialByToken, treasureItem, type CharacterItem } from './characterItems'

export const treasureCategories = ['PvE', 'Life', 'PvP', 'Other'] as const
export type TreasureKind = (typeof treasureCategories)[number]
type Part = {
  item: CharacterItem
  key: string
  quantity: number
  location?: string
  detail?: string
}
type Details = {
  grade: 'red' | 'yellow' | 'blue' | 'white'
  parts?: [number, number, (number | string)?, string?][]
  guide?: string
  market?: boolean
  subtitle?: string
  stages?: boolean
}

// Each pair is [illustration ID, original save position]. Keep the historical
// checklist order in character.ts even when the displayed order differs.
function collection(index: number, id: number, { parts = [], ...details }: Details) {
  const { name, kind, pieces } = treasures[index]
  const item = treasureItem.get(id)!
  const visible: Part[] = parts.map(([art, slot, hint, detail]) => ({
    item: treasureItem.get(art)!,
    key: index + '-' + slot,
    quantity: typeof hint === 'number' ? hint : 1,
    location: typeof hint === 'string' ? hint : undefined,
    detail,
  }))
  const milestones = pieces.map((name, i) => {
    const key = index + '-' + i
    return { name, key, item: materialByToken.get(key) }
  })
  const tokens = visible.length ? visible.map((p) => p.key) : milestones.map((m) => m.key)
  const additional = milestones.filter((m) => !tokens.includes(m.key))
  return { ...details, name, kind: kind as TreasureKind, item, parts: visible, tokens, additional, index }
}

export const treasureCards = [
  collection(0, 40770, {
    grade: 'red',
    guide: 'the-infinite-hp-potion',
    market: true,
    parts: [
      [40714, 3],
      [40716, 4],
    ],
  }),
  collection(1, 40771, {
    grade: 'red',
    guide: 'the-infinite-mp-potion',
    market: true,
    parts: [
      [40715, 3],
      [40717, 4],
    ],
  }),
  collection(4, 12034, {
    grade: 'yellow',
    guide: 'rich-merchants-ring-guide',
    parts: [
      [44268, 0, 'Ash Forest'],
      [44269, 1, 'Padix Island'],
      [44270, 2, 'Sycraia Underwater Ruins'],
      [44271, 4, 'Crypt of Resting Thoughts'],
      [44272, 3, 'Olun’s Valley'],
    ],
  }),
  collection(3, 16019, {
    grade: 'yellow',
    guide: 'archaeologists-map',
    parts: [
      [44412, 0, 'Roud Sulfur Mine (Tukar)', 'Roud Sulfur Mine (Lava Tukar)'],
      [44413, 2, 'Pila Ku Jail (Warder)', 'Pila Ku Jail (Iron Fist Warder)'],
      [44414, 1, 'Roud Sulfur Mine (Devourer)', 'Roud Sulfur Mine (Lava Devourer)'],
      [44415, 3, 'Pila Ku Jail (Deportee)', 'Pila Ku Jail (Sordid Deportee)'],
    ],
  }),
  collection(2, 16016, {
    grade: 'yellow',
    guide: 'lafi-bedmountains-upgraded-compass',
    parts: [
      [44416, 2, 'Hystria Ruins (Vodkhan)'],
      [44417, 0, 'Aakman Temple'],
      [44418, 1, 'Hystria Ruins (Elten)'],
    ],
  }),
  collection(5, 65299, {
    grade: 'yellow',
    parts: [
      [65327, 0, 'Tungrad Ruins'],
      [65331, 1, 'City of the Dead'],
      [65332, 2, 'Any zone, or Ulubala exchange', 'Any Ulukita zone or Ulubala exchange'],
    ],
  }),
  collection(10, 767290, {
    grade: 'red',
    guide: 'star-of-nostos',
    parts: [
      [821325, 0],
      [821323, 1],
      [821324, 2],
      [821328, 3],
      [821326, 4],
      [821327, 5],
    ],
  }),
  collection(6, 59321, {
    grade: 'red',
    parts: [
      [59320, 0],
      [59324, 1],
    ],
  }),
  collection(8, 53803, {
    grade: 'yellow',
    parts: [
      [53804, 0, 4],
      [53805, 1],
    ],
  }),
  collection(9, 890566, {
    grade: 'red',
    parts: [
      [821475, 0, 1000],
      [821477, 1, 1000],
      [66293, 2],
    ],
  }),
  collection(11, 50801, {
    grade: 'white',
    guide: 'tier-9-dream-horse',
    parts: [
      [50133, 0],
      [50131, 1],
      [50129, 2],
    ],
  }),
  collection(7, 59418, {
    grade: 'yellow',
    guide: 'krogdalos-sanctuary',
    parts: [
      [50206, 0],
      [50207, 1],
      [50208, 2],
    ],
  }),
  collection(12, 59435, { grade: 'white', guide: 'voltarion-dream-horse' }),
  collection(13, 16433, { grade: 'blue', subtitle: 'TET or PEN', stages: true }),
  collection(14, 52609, { grade: 'yellow', subtitle: 'Full set' }),
  collection(15, 52612, { grade: 'yellow', subtitle: 'Full set' }),
  collection(16, 52615, { grade: 'yellow', subtitle: 'Full set' }),
  collection(17, 52622, { grade: 'yellow', subtitle: 'Full set' }),
]
export type TreasureCard = (typeof treasureCards)[number]
export const treasureQuotes = {
  basic: treasureCards
    .filter((c) => c.market)
    .map((c) => c.item.id)
    .join(','),
  variants: '',
}

export function partLabel(card: TreasureCard, part: Part, i: number, detailed = false) {
  const location = detailed ? (part.detail ?? part.location) : part.location
  return (
    part.item.name +
    (location ? ' (' + (i + 1) + ' / ' + card.parts.length + '), ' + location : '') +
    (part.quantity > 1 ? ' ×' + part.quantity.toLocaleString('en-US') : '')
  )
}
export function collectionProgress(keys: string[]) {
  const selected = new Set(keys)
  const cards = treasureCards.map((card) => {
    const count = card.tokens.filter((token) => selected.has(token)).length
    const complete = card.stages ? count > 0 : count === card.tokens.length
    return { ...card, count, complete }
  })
  const tracked = cards.filter((c) => c.kind !== 'Other')
  const collected = tracked.filter((c) => c.complete).length
  return { cards, collected, total: tracked.length, percent: Math.round((collected * 100) / tracked.length) }
}
export function toggleTreasure(keys: string[], card: TreasureCard, token?: string) {
  const selected = new Set(keys)
  if (card.stages) {
    if (!token || !card.tokens.includes(token)) return keys
    const remove = selected.has(token)
    for (const stage of card.tokens) selected.delete(stage)
    if (!remove) selected.add(token)
  } else {
    const targets = token ? [token] : card.tokens
    if (token && !card.tokens.includes(token) && !card.additional.some((m) => m.key === token)) return keys
    const remove = targets.every((k) => selected.has(k))
    for (const k of targets) {
      if (remove) selected.delete(k)
      else selected.add(k)
    }
  }
  return [...selected]
}
