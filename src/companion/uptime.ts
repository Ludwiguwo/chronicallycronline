import { z } from 'zod'
import { changedFraction, type Sensitivity } from './signals'
import { countdown } from '@/lib/format'

export const gaugeLabels = { one: 'Level 1', two: 'Level 2', off: 'Off' }
export type Gauge = keyof typeof gaugeLabels
export type Reference = 'buff' | Gauge
export type Reading = Reference | 'unknown'
export type Calibration = Partial<Record<Reference, Uint8ClampedArray>>
const sec = z.int().min(0).max(604800)
export const observationSchema = z
  .strictObject({
    id: z.uuid(),
    name: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .regex(/^[^\x00-\x1f]+$/),
    kind: z.enum(['buff', 'gauge']),
    watched: sec.min(1),
    active: sec,
    one: sec,
    two: sec,
    off: sec,
  })
  .refine(
    (row) =>
      row.watched >= row.active + row.off &&
      (row.kind === 'gauge' ? row.active === row.one + row.two : !row.one && !row.two && !row.off),
  )
export type Observation = z.infer<typeof observationSchema>
export const observations = z
  .array(observationSchema)
  .max(12)
  .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length)

export type Meter = {
  id: string
  runId: string
  at: number | null
  reading: Reading
  watched: number
  buff: number
  one: number
  two: number
  off: number
}
export function emptyMeter(runId: string): Meter {
  return { id: crypto.randomUUID(), runId, at: null, reading: 'unknown', watched: 0, buff: 0, one: 0, two: 0, off: 0 }
}

// Frames never leave the capture controller. An ambiguous reference is
// unrecognized rather than counted as the closest gauge level.
export function matchIcon(refs: Calibration, sample: Uint8ClampedArray, sensitivity: Sensitivity): Reading {
  if (!sample.length || sample.length % 4 !== 0) return 'unknown'
  const scores = (Object.keys(refs) as Reference[])
    .filter((key) => refs[key]?.length === sample.length)
    .map((key) => ({ key, diff: changedFraction(refs[key]!, sample) }))
    .sort((a, b) => a.diff - b.diff)
  const limit = { low: 0.5, normal: 0.28, high: 0.12 }[sensitivity]
  if (!scores.length || scores[0].diff >= limit || (scores[1] && scores[1].diff - scores[0].diff < 0.05))
    return 'unknown'
  return scores[0].key
}

export function calibrate(refs: Calibration, key: Gauge, frame: Uint8ClampedArray) {
  if (refs.buff || !frame.length || frame.length % 4) return
  for (const [name, ref] of Object.entries(refs)) {
    if (name !== key && (frame.length !== ref.length || changedFraction(ref, frame) < 0.08)) return
  }
  return { ...refs, [key]: frame }
}

// Count only short intervals between consecutive frames from a running
// session. Never bridge a pause, a stagnant capture, or a fresh run.
export function measure(last: Meter, runId: string, reading: Reading, now: number, running: boolean): Meter {
  const meter = last.runId === runId ? last : emptyMeter(runId)
  const delta = meter.at === null ? 0 : now - meter.at
  const next = { ...meter, reading, at: running ? now : null }
  if (running && delta > 0 && delta <= 3000 && meter.watched + delta <= 604800000) {
    next.watched += delta
    if (meter.reading === reading && reading !== 'unknown') next[reading] += delta
  }
  return next
}
export function snapshot(meter: Meter, kind: Observation['kind'], name: string): Observation {
  const seconds = (value: number) => Math.floor(value / 1000)
  const one = seconds(meter.one),
    two = seconds(meter.two)
  return {
    id: meter.id,
    name,
    kind,
    watched: seconds(meter.watched),
    active: kind === 'buff' ? seconds(meter.buff) : one + two,
    one,
    two,
    off: seconds(meter.off),
  }
}
export function readingLabel(value: Reading) {
  return value === 'unknown' ? 'Unmatched' : value === 'buff' ? 'Icon seen' : gaugeLabels[value]
}
export function uptimeText(row: Observation) {
  const time = (seconds: number) => countdown(seconds * 1000, false)
  return row.watched
    ? time(row.active) + ' of ' + time(row.watched) + ' watched · ' + Math.round((row.active / row.watched) * 100) + '%'
    : 'Start the timer to measure time'
}
export function gaugeText(row: Observation) {
  const time = (seconds: number) => countdown(seconds * 1000, false)
  return (
    'Lv. 1 ' +
    time(row.one) +
    ' · Lv. 2 ' +
    time(row.two) +
    ' · Off ' +
    time(row.off) +
    ' · Unmatched ' +
    time(row.watched - row.active - row.off)
  )
}
export function observationLog(rows: Observation[]) {
  return rows
    .map((row) => row.name + ' · ' + uptimeText(row) + (row.kind === 'gauge' ? '\n' + gaugeText(row) : ''))
    .join('\n')
}
