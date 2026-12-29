import { z } from 'zod'
import { elapsedMs, resetClock, type GrindClock } from '../features/grind/clock'
import { regions, type Activity, type Region } from '../features/grind/session'
import { activitySchema } from './activities'
import { draftSchema, type Draft } from './loot'
import { hasProgress } from './timed'

const week = 604800000
const stamp = z.int().nonnegative().max(8640000000000000)
const uid = z.string().regex(/^[\w-]{1,80}$/)
const offset = z.object({ id: uid, period: z.int().min(1).max(604800), offset: z.int().min(0).max(week) })
const entry = z
  .object({
    id: uid,
    region: z.enum(regions),
    mode: activitySchema,
    date: stamp,
    savedAt: stamp,
    elapsed: z.int().min(0).max(week),
    timed: z.boolean(),
    draft: draftSchema,
    offsets: z.array(offset).max(24),
  })
  .refine(
    (row) =>
      row.date <= row.savedAt &&
      row.draft.seconds === 0 &&
      !row.draft.runId &&
      row.draft.loot.length + (row.draft.supplies?.length ?? 0) <= 80 &&
      row.draft.loot.every((loot) => !loot.quote || loot.quote.region === row.region) &&
      row.offsets.every((o) => o.offset <= row.elapsed) &&
      (row.timed || row.elapsed % 1000 === 0),
  )
export type Unfinished = z.infer<typeof entry>
export const runLimit = 12
export const pendingKey = (region: Region) => 'companion.unfinished.' + region
export const pendingSchema = (region: Region) =>
  z
    .array(entry)
    .max(runLimit)
    .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length && rows.every((r) => r.region === region))
    .refine((rows) => new TextEncoder().encode(JSON.stringify(rows)).byteLength <= 440 * 1024)

export function holdRun(clock: GrindClock, region: Region, mode: Activity, draft: Draft, now: number) {
  const ctx = clock.context
  if (ctx && (ctx.mode !== mode || (ctx.region && ctx.region !== region))) return
  const timed = !!ctx || !!clock.elapsed || clock.startedAt !== null
  const elapsed = timed ? elapsedMs(clock, now) : draft.seconds * 1000
  if (!elapsed && !hasProgress(draft)) return
  const { runId: _, ...copy } = draft
  const offsets = timed
    ? clock.reminders.map(({ id, period, offset }) => ({ id, period, offset: Math.min(elapsed, offset) }))
    : []
  return entry.safeParse({
    id: crypto.randomUUID(),
    region,
    mode,
    date: ctx?.date ?? now - elapsed,
    savedAt: now,
    elapsed,
    timed,
    draft: { ...copy, seconds: 0 },
    offsets,
  }).data
}

export function restoreReason(clock: GrindClock, current: Draft | undefined) {
  if (clock.context || clock.startedAt !== null || clock.elapsed)
    return 'Save the active timer for later or finish it first.'
  if (!current) return 'Check this activity’s draft in Settings before replacing it.'
  if (hasProgress(current) || current.seconds) return 'Save or clear the current draft for this activity first.'
  return ''
}

export function openRun(stored: Unfinished, region: Region, clock: GrindClock, current: Draft | undefined) {
  if (stored.region !== region || restoreReason(clock, current)) return
  if (!stored.timed) return { draft: { ...stored.draft, seconds: stored.elapsed / 1000 }, clock }
  // The original start date and elapsed milliseconds belong to this session.
  // Keep current alert settings. Give newly configured reminders a fresh period.
  const restored: GrindClock = {
    ...resetClock(clock),
    elapsed: stored.elapsed,
    runId: stored.id,
    context: { date: stored.date, mode: stored.mode, region, spot: stored.draft.spot || undefined },
    reminders: clock.reminders.map((r) => ({
      ...r,
      offset: stored.offsets.find((o) => o.id === r.id && o.period === r.period)?.offset ?? stored.elapsed,
    })),
  }
  return { clock: restored, draft: { ...stored.draft, runId: restored.runId } }
}
