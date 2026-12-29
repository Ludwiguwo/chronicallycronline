import { z } from 'zod'
import type { Activity, Region } from './session'

export type Reminder = {
  id: string
  name: string
  period: number
  offset: number
  repeat: boolean
  enabled: boolean
  itemId: number
}
export type RunContext = { mode: Activity; spot?: string; date: number; region?: Region }
export type GrindClock = {
  context?: RunContext
  runId: string
  startedAt: number | null
  elapsed: number
  target: number
  sound: boolean
  notify: boolean
  reminders: Reminder[]
}
export const presets = [
  ['Simple Cron Meal', 120, 9692],
  ['Exquisite Cron Meal', 120, 9693],
  ['Seafood Cron Meal', 120, 9691],
  ['Frenzy Draught', 15, 795],
  ["Beast's Draught", 15, 792],
  ["Giant's Draught", 15, 793],
  ['Verdure Draught', 15, 791],
  ['Perfume of Courage', 20, 734],
  ['Perfume of Swiftness', 20, 735],
  ['Item Collection Increase', 60, 0],
  ['Villa buff', 180, 0],
  ['Church buff', 120, 0],
  ['Take a break', 60, 0],
] as const
const safeInt = z.number().int().min(0)
const key = z.string().regex(/^[\w-]{1,80}$/)
const clockSchema = z.object({
  context: z
    .object({
      mode: z.enum(['pve', 'life', 'scrolls', 'dungeon', 'bosses']),
      spot: z.string().min(1).max(90).optional(),
      region: z.enum(['EU', 'NA', 'SEA', 'MENA', 'SA', 'KR', 'JP', 'TW', 'RU', 'TH']).optional(),
      date: safeInt,
    })
    .optional(),
  runId: key,
  startedAt: safeInt.nullable(),
  elapsed: safeInt,
  target: safeInt.max(604800),
  sound: z.boolean(),
  notify: z.boolean(),
  reminders: z
    .array(
      z.object({
        id: key,
        name: z.string().trim().min(1).max(64),
        period: safeInt.min(1).max(604800),
        offset: safeInt,
        repeat: z.boolean(),
        enabled: z.boolean(),
        itemId: safeInt.max(999999999),
      }),
    )
    .max(24),
})
export const clockKey = 'grind.timer.v1'
export const emptyClock: GrindClock = {
  runId: 'new',
  startedAt: null,
  elapsed: 0,
  target: 3600,
  sound: true,
  notify: false,
  reminders: [],
}

export function readClock(value: unknown): GrindClock {
  const validated = clockSchema.safeParse(value)
  return validated.success ? validated.data : emptyClock
}
export function elapsedMs(clock: GrindClock, now: number) {
  return clock.elapsed + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt))
}
export function startClock(clock: GrindClock, now: number, context?: RunContext): GrindClock {
  if (clock.startedAt !== null) return clock
  return {
    ...clock,
    context: clock.context ?? context,
    startedAt: now,
    runId: clock.runId === 'new' ? crypto.randomUUID() : clock.runId,
  }
}
export function pauseClock(clock: GrindClock, now: number): GrindClock {
  return { ...clock, startedAt: null, elapsed: elapsedMs(clock, now) }
}
export function resetClock(clock: GrindClock): GrindClock {
  return {
    ...clock,
    context: undefined,
    runId: crypto.randomUUID(),
    startedAt: null,
    elapsed: 0,
    reminders: clock.reminders.map((r) => ({ ...r, offset: 0 })),
  }
}
export function reminderStatus(reminder: Reminder, elapsed: number) {
  const duration = reminder.period * 1000
  const age = Math.max(0, elapsed - reminder.offset)
  const cycle = reminder.repeat ? Math.floor(age / duration) : Math.min(1, Math.floor(age / duration))
  const remain = reminder.repeat ? duration - (age % duration) : Math.max(0, duration - age)
  return { cycle, remain, fraction: 1 - remain / duration, done: !reminder.repeat && cycle === 1 }
}
export type DueAlarm = { key: string; cycle: number; label: string }
export function dueAlarms(clock: GrindClock, elapsed: number, delivered: Record<string, number>) {
  const due: DueAlarm[] = []
  if (clock.target > 0 && elapsed >= clock.target * 1000) {
    const key = 'goal-' + clock.target
    if (!delivered[key]) due.push({ key, cycle: 1, label: 'Session goal reached' })
  }
  for (const reminder of clock.reminders) {
    if (!reminder.enabled) continue
    const { cycle } = reminderStatus(reminder, elapsed)
    const key = reminder.id + '-' + reminder.offset + '-' + reminder.period
    if (cycle > (delivered[key] ?? 0)) due.push({ key, cycle, label: reminder.name })
  }
  return due
}

/** After dueAlarms has been acknowledged, sleep until the next deadline.
 * A bounded recheck handles manual system clock changes while the tab stays focused. */
export function nextAlarmDelay(clock: GrindClock, elapsed: number, delivered: Record<string, number>) {
  if (clock.startedAt === null) return null
  let delay = Infinity
  if (clock.target > 0 && !delivered['goal-' + clock.target]) delay = clock.target * 1000 - elapsed
  for (const r of clock.reminders) {
    if (!r.enabled) continue
    const key = r.id + '-' + r.offset + '-' + r.period
    const sent = delivered[key] ?? 0
    if (!r.repeat && sent) continue
    delay = Math.min(delay, r.offset + (sent + 1) * r.period * 1000 - elapsed)
  }
  return Number.isFinite(delay) ? Math.max(1, Math.min(60000, delay)) : null
}
