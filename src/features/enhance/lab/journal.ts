import { z } from 'zod'
import { growth } from './alchemy.ts'
import { itemById, stageNames, startingGrades, type Item } from './items.ts'
import type { Rule } from './catalog.ts'

export const journalKey = 'enhance.lab.journal'
export const workshopPath = '/enhancing-simulator/workshop'
export const MAX_ITEMS = 240
export const shareLimit = 32
export const states = ['blank', 'progress', 'success', 'pity', 'repeat'] as const
export const outcomeNames = {
  blank: 'Not recorded',
  progress: 'In progress',
  success: 'Succeeded',
  pity: 'Pitied',
  repeat: 'Repeated',
}
export type Outcome = (typeof states)[number]
export const newResult = { state: 'blank' as Outcome, failures: 0, successes: 0, pities: 0 }
export function parseClip(raw: string) {
  // Only keep the provider ID. Never forward a share token, playlist or query.
  if (!raw || raw.length > 500) return
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return
  const host = url.hostname.replace(/^(www|m)\./, '')
  const path = url.pathname.replace(/\/$/, '')
  const id =
    host === 'youtu.be'
      ? path.slice(1)
      : ['youtube.com', 'youtube-nocookie.com'].includes(host)
        ? path === '/watch'
          ? url.searchParams.get('v')
          : path.match(/^\/(?:shorts|embed|live)\/([\w-]+)$/)?.[1]
        : null
  if (id && /^[\w-]{11}$/.test(id))
    return {
      platform: 'YouTube',
      id,
      url: 'https://youtu.be/' + id,
      embed: 'https://www.youtube-nocookie.com/embed/' + id,
    }
  const clip =
    host === 'clips.twitch.tv'
      ? path.slice(1)
      : host === 'twitch.tv'
        ? path.match(/^\/[a-z\d_]{2,25}\/clip\/([\w-]+)$/i)?.[1]
        : null
  if (clip && clip.toLowerCase() !== 'embed' && /^[\w-]{4,120}$/.test(clip))
    return { platform: 'Twitch', id: clip, url: 'https://clips.twitch.tv/' + clip }
  if (host === 'twitch.tv' && /^\/videos\/\d{1,15}$/.test(path))
    return { platform: 'Twitch', id: path.split('/')[2], url: 'https://www.twitch.tv' + path }
}
export const resultSchema = z.strictObject({
  state: z.enum(states),
  failures: z.int().min(0).max(1000000),
  successes: z.int().min(0).max(1000),
  pities: z.int().min(0).max(1000),
  fs: z.int().min(0).max(538).optional(),
  limit: z.int().min(1).max(1000).optional(),
  clip: z
    .string()
    .max(200)
    .refine((s) => !!s && parseClip(s)?.url === s)
    .optional(),
})
export type Result = z.infer<typeof resultSchema>
export function periods(s: Rule) {
  const values = [{ label: s.family === 'godr' ? 'Final' : 'Current', limit: s.pity }]
  if (s.family === 'godr')
    values.push(
      { label: 'Through Feb 2025', limit: [10, 12, 15, 20, 25][s.index] },
      { label: 'Through Dec 2024', limit: [20, 25, 30, 40, 50][s.index] },
    )
  if (s.family === 'slumbering' && s.index < 4)
    values.push({ label: 'Through Jul 2026', limit: [12, 15, 20, 50][s.index] })
  return values
}
export const clicks = (v: Result) => v.failures + v.successes
export function validResult(r: Result, limit: number) {
  const { state, failures: f, successes: s, pities: p } = r
  if (state === 'blank') return f + s + p === 0
  if (state === 'progress') return !!limit && s + p === 0 && f <= limit
  if (state === 'success') return s === 1 && !p && f < Math.max(limit, 1)
  if (state === 'pity') return !!limit && p === 1 && s === 1 && f === limit
  return s >= 1 && p <= s && (!p || !!limit) && f >= p * limit && f <= p * limit + (s - p) * Math.max(0, limit - 1)
}
export function transition(r: Result, limit: number, state: Outcome, attempts = clicks(r)): Result {
  const cap = Math.max(0, limit - 1)
  switch (state) {
    case 'blank':
      return { ...r, ...newResult }
    case 'progress':
      return limit
        ? { ...r, state, failures: Math.min(attempts, limit), successes: 0, pities: 0 }
        : { ...r, ...newResult }
    case 'pity':
      return limit ? { ...r, state, failures: limit, successes: 1, pities: 1 } : transition(r, limit, 'success')
    case 'success':
      return { ...r, state, failures: Math.min(cap, Math.max(0, attempts - 1)), successes: 1, pities: 0 }
    case 'repeat': {
      const successes = Math.min(1000, Math.max(1, r.successes))
      const pities = limit ? Math.min(successes, r.pities) : 0
      const failures = Math.min(pities * limit + (successes - pities) * cap, Math.max(pities * limit, r.failures))
      return { ...r, state, failures, successes, pities }
    }
  }
}
export function tap(r: Result, limit: number, success: boolean) {
  if (r.successes || (!success && r.failures >= limit)) return r
  return transition(
    r,
    limit,
    success ? (limit && r.failures >= limit ? 'pity' : 'success') : 'progress',
    r.failures + 1,
  )
}
export function recordable(item: Item, grade: string, r: Result) {
  const index = stageNames(item).indexOf(grade) - 1
  if (index < 0) return false
  const rule = item.choice?.steps[index]
  const current = rule?.pity ?? growth[index]?.pity
  if (r.limit != null && (!rule || !periods(rule).some((p) => p.limit === r.limit))) return false
  if (r.fs != null && (!rule || rule.fixed)) return false
  return validResult(r, r.limit ?? current)
}
const instance = z.string().uuid()
export const logSchema = z
  .strictObject({
    id: instance,
    item: z.string().max(90),
    start: z.string().max(24),
    archived: z.int().min(1).max(8640000000000000).optional(),
    collapsed: z.boolean().optional(),
    levels: z.record(z.string().max(24), resultSchema),
  })
  .refine((e) => {
    const item = itemById(e.item)
    return (
      item &&
      startingGrades(item).includes(e.start) &&
      Object.entries(e.levels).every(([grade, r]) => recordable(item, grade, r))
    )
  })
export type Log = z.infer<typeof logSchema>
export const journalSchema = z
  .strictObject({ version: z.literal(1), entries: z.array(logSchema).max(MAX_ITEMS) })
  .refine((j) => new Set(j.entries.map((e) => e.id)).size === j.entries.length)
export type Journal = z.infer<typeof journalSchema>
export const emptyJournal: Journal = { version: 1, entries: [] }
export function freshLog(item: Item, start: string): Log {
  return {
    id: crypto.randomUUID(),
    item: item.id,
    start: startingGrades(item).includes(start) ? start : stageNames(item)[0],
    levels: {},
  }
}
export function changeLevel(e: Log, name: string, r: Result): Log {
  const levels = { ...e.levels }
  if (r.state === 'blank' && r.fs == null && r.limit == null && !r.clip) delete levels[name]
  else levels[name] = r
  return { ...e, levels }
}
export function scoped<T extends { id: string }>(logs: T[], selection: string[]) {
  const picked = logs.filter((l) => selection.includes(l.id))
  return picked.length ? picked : logs
}
