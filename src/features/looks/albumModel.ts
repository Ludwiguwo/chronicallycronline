import { classNames } from '@/lib/classes'
import { includesQuery } from './common'
import { expressionName, facialFeatures, visibleGear, template, type Look, type LookRecord } from './lookModel'
import type { Entry } from './sharing'

export type Card = {
  id: string
  data: Look
  entry?: Entry<Look>
  record?: LookRecord
  starter?: boolean
}
export const starters: Card[] = classNames.map((character) => ({
  id: 'class-' + character.toLowerCase().replaceAll(' ', '-'),
  data: template(character),
  starter: true,
}))
export const localCards = (records: LookRecord[]): Card[] =>
  records.map((record) => ({ id: 'mine-' + record.id, record, data: record.look }))
export const publicCards = (entries: Entry<Look>[]): Card[] =>
  entries.map((entry) => ({ id: 'post-' + entry.id, entry, data: entry.data }))

export function filterAlbum(
  cards: Card[],
  filters: { query: string; character: string; piece: string; days: number },
  now = Date.now(),
) {
  return cards.filter(({ data, entry }) => {
    if (filters.character && data.character !== filters.character) return false
    if (filters.piece && visibleGear(data).weapon !== filters.piece) return false
    if (entry && filters.days && now - entry.createdAt > filters.days * 86400000) return false
    const face = facialFeatures(data)
    return includesQuery(
      [
        data.title,
        data.character,
        data.description,
        data.hair,
        data.scene,
        data.pose,
        expressionName(face) ?? 'Custom',
        face.wink !== 'None' ? 'Wink ' + face.wink : '',
        face.ears,
        face.earrings,
        face.glasses,
        face.mark,
        ...Object.values(data.gear),
        entry?.author || '',
      ].join(' '),
      filters.query,
    )
  })
}

// Keep the random gallery stable across likes, searches and preview closes.
export function shuffled<T>(items: T[], seed: number): T[] {
  let n = seed
  const result = [...items]
  for (let i = items.length - 1; i > 0; i--) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    const j = Math.floor((n / 4294967296) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
