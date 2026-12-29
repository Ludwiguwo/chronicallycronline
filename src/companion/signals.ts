import { z } from 'zod'
import type { PercentCrop } from 'react-image-crop'

export const alertSchema = z.object({
  goals: z.boolean(),
  sound: z.boolean(),
  speech: z.boolean(),
  desktop: z.boolean(),
})
export type AlertPreferences = z.infer<typeof alertSchema>
export const silentAlerts: AlertPreferences = { goals: true, sound: false, speech: false, desktop: false }

export const modes = {
  craft: 'Crafting activity',
  buff: 'Active buff',
  fairy: 'Fairy auto-potion',
  gauge: 'Loot gauge',
}
export type SignalMode = keyof typeof modes
export type Sensitivity = 'low' | 'normal' | 'high'
export type Rule = { mode: SignalMode; hold: number; sensitivity: Sensitivity }
export type Status = 'waiting' | 'active' | 'checking' | 'alerted' | 'paused'
type Sample = Uint8ClampedArray
export type Sensor = {
  original: Sample
  previous: Sample
  sampledAt: number
  moving: boolean
  since: number | null
  fired: boolean
  running: boolean
  status: Status
}
export function readySensor(original: Sample, now: number, running: boolean): Sensor {
  return {
    original,
    previous: original,
    sampledAt: now,
    moving: false,
    since: null,
    fired: false,
    running,
    status: 'waiting',
  }
}

// A bright moving corner or a ticking number should have little influence on
// the whole icon. Treat each pixel as changed only above a color noise floor.
export function changedFraction(a: Sample, b: Sample) {
  if (!a.length || a.length !== b.length || a.length % 4 !== 0) return 0
  let changed = 0
  for (let i = 0; i < a.length; i += 4) {
    const distance = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
    if (distance >= 84) changed++
  }
  return (changed * 4) / a.length
}

export function suspendSensor(sensor: Sensor): Sensor {
  // Discard any elapsed observation time. A stalled video is never proof of
  // stopped crafting. A warning already sent needs recovery before repeating.
  return { ...sensor, status: 'paused', moving: false, since: null }
}

export function observe(sensor: Sensor, rule: Rule, frame: Sample, now: number, running: boolean, litGauge?: boolean) {
  const fresh = now > sensor.sampledAt && now - sensor.sampledAt <= 5000 && sensor.status !== 'paused'
  const next: Sensor = { ...sensor, previous: frame, sampledAt: now, running }
  if (!fresh || (rule.mode === 'gauge' && running !== sensor.running)) {
    next.since = null
    next.moving = false
    if (rule.mode === 'gauge' && running !== sensor.running) next.fired = false
    next.status = 'waiting'
    return { sensor: next, trigger: false }
  }
  const motion = rule.mode === 'craft'
  const ratio = changedFraction(motion ? sensor.previous : sensor.original, frame)
  const limit = motion ? { low: 0.12, normal: 0.045, high: 0.012 } : { low: 0.5, normal: 0.28, high: 0.12 }
  const changed = rule.mode === 'gauge' && litGauge !== undefined ? !litGauge : ratio >= limit[rule.sensitivity]
  if (motion && changed) next.moving = true
  // The user calibrates the gauge while active. Expect the opposite state
  // when the user has stopped or paused the shared grind clock.
  const problem = motion ? !changed : rule.mode === 'gauge' && !running ? !changed : changed
  if (!problem) {
    next.since = null
    next.fired = false
    next.status = 'active'
    return { sensor: next, trigger: false }
  }
  if (motion && !next.moving) {
    next.status = 'waiting'
    return { sensor: next, trigger: false }
  }
  next.since ??= now
  const hold = rule.mode === 'gauge' ? (running ? 30 : 20) : rule.hold
  const trigger = !next.fired && now - next.since >= hold * 1000
  if (trigger) next.fired = true
  next.status = next.fired ? 'alerted' : 'checking'
  return { sensor: next, trigger }
}

export function sample(video: HTMLVideoElement, area: PercentCrop, ctx: CanvasRenderingContext2D) {
  const { videoWidth: w, videoHeight: h } = video
  const sourceWidth = (w * area.width) / 100,
    sourceHeight = (h * area.height) / 100
  if (sourceWidth < 6 || sourceHeight < 6 || video.readyState < 2)
    throw new Error('Choose a larger part of a playing window.')
  const { width, height } = ctx.canvas
  ctx.drawImage(video, (w * area.x) / 100, (h * area.y) / 100, sourceWidth, sourceHeight, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height).data
}

export function sampler(width = 36, height = 22) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!ctx) throw new Error('Your browser could not read this selection.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'medium'
  return ctx
}
