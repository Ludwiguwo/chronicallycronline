import { z } from 'zod'
import { timestamp } from './common'

export const tierKind = 'class-tiers'
export const lookKind = 'beauty-album'
export type Kind = typeof tierKind | typeof lookKind
export type BoardKind = Kind | `looks-chat-${string}`
export type Entry<T> = {
  id: string
  author: string
  playerHandle?: string
  userId: string
  createdAt: number
  likes: number
  region: string
  liked: boolean
  mine: boolean
  data: T
}

export const communityPath = (kind: Kind) => (kind === tierKind ? '/tier-list' : '/beauty-album/presets')
export const authorPath = (kind: Kind, userId: string) =>
  (kind === tierKind ? '/tier-list' : '/beauty-album') + '/author/' + encodeURIComponent(userId)
export const postPath = (kind: Kind, id: string) =>
  (kind === tierKind ? '/tier-list/view/' : '/beauty-album/preset/post-') + encodeURIComponent(id)

const publicId = /^[a-zA-Z0-9_-]{1,64}$/
const entryFields = z.object({
  id: z.string().regex(publicId),
  author: z.string().trim().min(1).max(120),
  playerHandle: z
    .string()
    .regex(/^[a-z0-9-]{3,30}$/)
    .optional()
    .catch(undefined),
  userId: z.string().regex(publicId),
  createdAt: z.number().refine(timestamp),
  likes: z.number().int().nonnegative(),
  region: z.string().min(1).max(8),
  liked: z.boolean(),
  mine: z.boolean(),
})
export function parseEntries<T>(input: unknown, schema: z.ZodType<T>): Entry<T>[] {
  if (!Array.isArray(input)) return []
  const validator = entryFields.extend({ data: schema })
  const seen = new Set<string>()
  return input.slice(0, 100).flatMap((item) => {
    const checked = validator.safeParse(item)
    if (!checked.success || seen.has(checked.data.id)) return []
    seen.add(checked.data.id)
    return [checked.data as Entry<T>]
  })
}

export type BoardFilter = {
  id?: string
  userId?: string
  ids?: string[]
  region?: string
  limit?: number
}

// An empty bookmark set must never fall back to fetching the entire board.
export function boardRequest(kind: BoardKind, filter: BoardFilter) {
  const base = '/api/board/' + kind
  const { id, userId, ids, region, limit } = filter
  if (id !== undefined) return publicId.test(id) ? base + '/' + id : null
  const params = new URLSearchParams({ limit: String(limit ?? 100) })
  if (userId !== undefined) {
    if (!publicId.test(userId)) return null
    params.set('userId', userId)
  }
  if (ids !== undefined) {
    if (!ids.length || ids.length > 100 || ids.some((id) => !publicId.test(id))) return null
    params.set('ids', [...new Set(ids)].join(','))
  }
  if (region) params.set('region', region)
  return base + '?' + params
}

export function readBoard<T>(payload: unknown, schema: z.ZodType<T>, filter: BoardFilter) {
  const { entry, entries } = (payload ?? {}) as { entry?: unknown; entries?: unknown }
  const exact = filter.id !== undefined
  return parseEntries(exact ? [entry] : entries, schema).filter((item) =>
    exact
      ? item.id === filter.id
      : (!filter.userId || filter.userId === item.userId) &&
        (!filter.region || filter.region === item.region) &&
        (!filter.ids || filter.ids.includes(item.id)),
  )
}

// Board slugs are lowercase. Hex retains the case of the original base64url ID,
// so two distinct post links never share a discussion.
export function commentBoard(id: string): BoardKind | null {
  if (!publicId.test(id) || id.length !== 22) return null
  return `looks-chat-${Array.from(id, (char) => char.charCodeAt(0).toString(16)).join('')}`
}
export const commentSchema = z.object({
  format: z.literal('looks-comment-1'),
  text: z.string().trim().min(1).max(800),
})
export const bookmarkPrefix = (kind: Kind) => (kind === lookKind ? 'post-' : 'tier-')
export const bookmarkSize = 48
export function bookmarkPage(bookmarks: string[], kind: Kind, requested: number) {
  const prefix = bookmarkPrefix(kind)
  const valid = kind === tierKind ? /^tier-[\w-]{1,100}$/ : /^(post|mine|class)-[\w-]{1,100}$/
  const keys = [...new Set(bookmarks.filter((key) => valid.test(key)))].reverse()
  const pages = Math.max(1, Math.ceil(keys.length / bookmarkSize))
  const page = Math.min(Math.max(1, requested), pages)
  const visible = keys.slice((page - 1) * bookmarkSize, page * bookmarkSize)
  const ids = visible
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length))
    .filter((id) => publicId.test(id))
  return { page, pages, total: keys.length, visible, ids }
}
