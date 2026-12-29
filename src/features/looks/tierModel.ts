import { z } from 'zod'
import { classNames } from '@/lib/classes'
import { spotIndex } from '@/features/grind/catalog'
import { idPattern, includesQuery, timestamp } from './common'
import type { Entry } from './sharing'

export const categories = ['PvE', 'PvP', 'Other'] as const
export const rankingZones = Array.from(spotIndex.keys()).sort((a, b) => a.localeCompare(b))
export const rankingZone = (value: string | null | undefined) => (value && spotIndex.has(value) ? value : '')
const special = new Map([
  ['Shai', 'Talent'],
  ['Archer', 'Ascension'],
  ['Scholar', 'Ascension'],
  ['Deadeye', 'Ascension'],
  ['Wukong', 'Ascension'],
  ['Seraph', 'Ascension'],
])
export const classStyles = (name: string) => (special.has(name) ? [special.get(name)!] : ['Succession', 'Awakening'])
export const catalog = [...classNames].sort()
export const specs = catalog.flatMap((name) => classStyles(name).map((style) => name + ' · ' + style))
export const classOf = (id: string) => id.split(' · ')[0]
export const styleOf = (id: string) => id.split(' · ')[1] || ''
export const pool = 'unranked'
export const tones = ['#ef8987', '#f2b66f', '#e3d275', '#88ce9e', '#72c7dd', '#96a6e9', '#c69ae2', '#9aa4b6']
export const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i)
const row = z.object({
  id: z.string().regex(/^tier-[a-zA-Z0-9_-]{1,80}$/),
  label: z
    .string()
    .max(28)
    .refine((v) => !!v.trim()),
  color: hexColor,
  description: z.string().max(240),
  slots: z.array(z.string().max(64)).max(90),
})
export type TierRow = z.infer<typeof row>
export const tierSchema = z
  .object({
    format: z.literal(1),
    title: z.string().max(100),
    category: z.enum(categories),
    grindSpot: z
      .string()
      .refine((value) => spotIndex.has(value))
      .optional(),
    about: z.string().max(2400),
    mode: z.enum(['classes', 'specs']),
    rows: z.array(row).min(1).max(10),
    notes: z.record(z.string().max(64), z.string().max(280)),
  })
  .superRefine((list, ctx) => {
    if (list.grindSpot && list.category !== 'PvE')
      ctx.addIssue({ code: 'custom', message: 'Only PvE rankings have a monster zone.' })
    const available = new Set(list.mode === 'specs' ? specs : catalog)
    const ids = new Set<string>()
    const ranked = new Set<string>()
    for (const r of list.rows) {
      if (ids.has(r.id)) ctx.addIssue({ code: 'custom', message: 'Duplicate tier id' })
      ids.add(r.id)
      for (const id of r.slots) {
        if (!available.has(id) || ranked.has(id)) ctx.addIssue({ code: 'custom', message: 'Invalid class placement' })
        ranked.add(id)
      }
    }
    if (Object.keys(list.notes).some((k) => !available.has(k)))
      ctx.addIssue({ code: 'custom', message: 'Invalid class note' })
  })
export type TierList = z.infer<typeof tierSchema>
export function withCategory(list: TierList, category: TierList['category'], zone?: string): TierList {
  const { grindSpot: _previous, ...rest } = list
  const grindSpot = category === 'PvE' ? rankingZone(zone) : ''
  return grindSpot ? { ...rest, category, grindSpot } : { ...rest, category }
}
export const tierRecord = z.object({
  id: z.string().regex(idPattern),
  updated: z.number().refine(timestamp),
  list: tierSchema,
})
export type TierRecord = z.infer<typeof tierRecord>
export const tierTitle = (list: TierList) => list.title.trim() || 'Untitled ' + list.category + ' list'
export function blankList(mode: TierList['mode'] = 'specs', category: TierList['category'] = 'PvE'): TierList {
  return {
    format: 1,
    title: '',
    category,
    about: '',
    mode,
    notes: {},
    rows: ['S', 'A', 'B', 'C', 'D'].map((label, i) => ({
      label,
      id: 'tier-' + i,
      description: '',
      color: tones[i],
      slots: [],
    })),
  }
}
export const roster = (list: TierList) => (list.mode === 'specs' ? specs : catalog)
export const ranked = (list: TierList) => list.rows.flatMap((r) => r.slots)
export function unranked(list: TierList) {
  const placed = new Set(ranked(list))
  return roster(list).filter((id) => !placed.has(id))
}
export function rankOf(list: TierList, id: string) {
  return list.rows.find((r) => r.slots.includes(id))?.id ?? pool
}

// position is the final zero-based index, after removing the previous copy.
export function moveSlot(list: TierList, id: string, to: string, position?: number): TierList {
  if (!roster(list).includes(id) || (to !== pool && !list.rows.some((r) => r.id === to))) return list
  const previous = list.rows.find((r) => r.slots.includes(id))
  if (!previous && to === pool) return list
  if (previous?.id === to && previous.slots.indexOf(id) === (position ?? previous.slots.length - 1)) return list
  const rows = list.rows.map((r) => {
    if (!r.slots.includes(id) && r.id !== to) return r
    const slots = r.slots.filter((item) => item !== id)
    if (r.id === to) slots.splice(Math.max(0, position ?? slots.length), 0, id)
    return { ...r, slots }
  })
  return { ...list, rows }
}
export function dropOnSlot(list: TierList, id: string, target: string, after: boolean): TierList {
  if (id === target) return list
  if (target === pool || list.rows.some((r) => r.id === target)) return moveSlot(list, id, target)
  const row = list.rows.find((r) => r.slots.includes(target))
  if (!row) return roster(list).includes(target) ? moveSlot(list, id, pool) : list
  const index = row.slots.filter((slot) => slot !== id).indexOf(target)
  return moveSlot(list, id, row.id, index + Number(after))
}
export function moveByKey(list: TierList, id: string, direction: string) {
  const index = list.rows.findIndex((r) => r.slots.includes(id))
  if (direction === 'ArrowUp' || direction === 'ArrowDown') {
    const from = index === -1 ? list.rows.length : index
    const next = from + (direction === 'ArrowUp' ? -1 : 1)
    if (next < 0 || next > list.rows.length) return list
    return moveSlot(list, id, list.rows[next]?.id ?? pool)
  }
  if (index < 0 || !['ArrowLeft', 'ArrowRight'].includes(direction)) return list
  const row = list.rows[index]
  const next = row.slots.indexOf(id) + (direction === 'ArrowLeft' ? -1 : 1)
  if (next < 0 || next >= row.slots.length) return list
  return moveSlot(list, id, row.id, next)
}
export function moveTier(list: TierList, id: string, by: number) {
  const i = list.rows.findIndex((r) => r.id === id)
  const to = i + by
  if (i < 0 || to < 0 || to >= list.rows.length) return list
  const rows = [...list.rows]
  rows.splice(to, 0, rows.splice(i, 1)[0])
  return { ...list, rows }
}
export function convertMode(list: TierList): TierList {
  const expand = list.mode === 'classes'
  const seen = new Set<string>()
  const notes: Record<string, string> = {}
  function convert(id: string) {
    const name = classOf(id)
    if (seen.has(name)) return []
    seen.add(name)
    const result = expand ? classStyles(name).map((style) => name + ' · ' + style) : [name]
    if (list.notes[id])
      result.forEach((k) => {
        notes[k] = list.notes[id]
      })
    return result
  }
  const rows = list.rows.map((row) => ({ ...row, slots: row.slots.flatMap(convert) }))
  unranked(list).forEach(convert)
  return { ...list, mode: expand ? 'specs' : 'classes', rows, notes }
}
type RankingFilter = { category: string; query: string; top: string; included?: string; spot?: string }
export function matchesRanking(data: TierList, filters: RankingFilter, author = '') {
  return (
    (!filters.category || data.category === filters.category) &&
    (!filters.spot || data.grindSpot === filters.spot) &&
    (!filters.included || ranked(data).some((id) => classOf(id) === filters.included)) &&
    (!filters.top || data.rows[0].slots.some((id) => classOf(id) === filters.top)) &&
    includesQuery([tierTitle(data), author, data.grindSpot].join(' '), filters.query)
  )
}
export function filterBoard(
  entries: Entry<TierList>[],
  filters: RankingFilter & { days: number; sort: string },
  now = Date.now(),
) {
  return entries
    .filter(
      ({ data, author, createdAt }) =>
        (!filters.days || now - createdAt <= filters.days * 86400000) && matchesRanking(data, filters, author),
    )
    .sort((a, b) => (filters.sort === 'Popular' ? b.likes - a.likes : 0) || b.createdAt - a.createdAt)
}
