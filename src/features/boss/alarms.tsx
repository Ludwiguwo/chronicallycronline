import { useEffect, useMemo, useRef } from 'react'
import { toast } from 'sonner'
import { timerSchema, settingsSchema } from './schemas'
import { localEnglishVoices, speakAlert, voiceDefaults } from './speech'
import { runAlertOnce } from './receipts'
import { useProfile, useRegion, useSaved } from '@/lib/state'
import { useBoard } from './board'
import { buffLocation } from './edana'
import {
  activeBuffs,
  buffs,
  caveStatus,
  newFieldSightings,
  tallySpawns,
  variants,
  type Buff,
  type FieldTarget,
} from './reports'
import {
  alarmMinutes,
  bossNames,
  bossSpawns,
  dueAlerts,
  hour,
  minute,
  reminderSpawns,
  type CustomTimer,
  type Reminder,
} from './schedule'

export { speakAlert, runAlertOnce }

export type Alerts = {
  on: boolean
  selected: string[]
  leads: number[]
  volume: number
  sound: boolean
  browser: boolean
  speech: boolean
  voice: string
  speechRate: number
  greater: boolean
  threshold: number
  cave: ('open' | 'closed')[]
  buffs: Buff[]
  fields: FieldTarget[]
}

const defaults: Alerts = {
  on: false,
  selected: [],
  leads: [5, 0],
  volume: 35,
  sound: true,
  browser: false,
  speech: false,
  ...voiceDefaults,
  greater: false,
  threshold: 1,
  cave: [],
  buffs: [],
  fields: [],
}
// Older backups and malformed synced records must not break the shell.
export function readSettings(raw: Partial<Alerts>): Alerts {
  let result = settingsSchema.safeParse({ ...defaults, ...raw })
  // Preserve earlier alarm choices even if an optional voice/field setting in
  // a manually modified or newer synced record cannot be understood here.
  if (!result.success) result = settingsSchema.safeParse({ ...defaults, ...raw, ...voiceDefaults, fields: [] })
  if (!result.success) return defaults
  const s = result.data
  return {
    ...s,
    selected: [...new Set(s.selected)],
    leads: [...new Set(s.leads)],
    fields: [...new Set(s.fields)],
    on: s.on && !!s.selected.length,
  }
}
export function toggleValue<T>(values: T[], value: T) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}
export function useAlarmSettings() {
  const [raw, save] = useSaved<Alerts>('boss:alerts', defaults)
  const settings = useMemo(() => readSettings(raw), [raw])
  function change(partial: Partial<Alerts>) {
    const next = { ...settings, ...partial }
    if (next.sound && next.volume > 0) enableAudio()
    save((old) => ({ ...readSettings(old), ...partial }))
  }
  function toggle(name: string) {
    const selected = toggleValue(settings.selected, name)
    change({ selected, on: !!selected.length && (settings.on || !settings.selected.length) })
  }
  function turnOn(on: boolean) {
    change({ on, selected: on && !settings.selected.length ? [...bossNames] : settings.selected })
  }
  return { settings, change, toggle, turnOn }
}

export function useBossAlerts(): { enabled: (name: string) => boolean; toggle: (name: string) => void } {
  const { settings, change, toggle } = useAlarmSettings()
  return {
    enabled: (name) => settings.on && settings.selected.includes(name),
    toggle(name) {
      if (!bossNames.some((b) => b === name)) return
      if (!settings.on) change({ on: true, selected: [name] })
      else toggle(name)
    },
  }
}

const emptyTimers: CustomTimer[] = []
export function useCustomTimers() {
  const region = useRegion()
  const [raw, set] = useSaved<CustomTimer[]>('boss:timers:' + region, emptyTimers)
  const timers = useMemo(
    () =>
      (Array.isArray(raw) ? raw : []).flatMap((input) => {
        const row = timerSchema.safeParse(input)
        return row.success ? [row.data] : []
      }),
    [raw],
  )
  return {
    timers,
    put: (timer: CustomTimer) =>
      set(
        timers.some((t) => t.id === timer.id) ? timers.map((t) => (t.id === timer.id ? timer : t)) : [...timers, timer],
      ),
    remove: (id: string) => set(timers.filter((t) => t.id !== id)),
  }
}

let audioContext: AudioContext | undefined
export function enableAudio() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return
  try {
    if (!audioContext || audioContext.state === 'closed') audioContext = new window.AudioContext()
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {})
  } catch {
    /* A blocked browser can still show the toast. */
  }
}

function ping(level: number) {
  enableAudio()
  const ctx = audioContext
  if (!ctx) {
    toast.warning('This browser cannot play an alert sound.', { id: 'boss-audio' })
    return
  }
  const time = ctx.currentTime
  // A short bell sound with an inharmonic overtone.
  for (const [hz, gain] of [
    [880, 0.24],
    [2114, 0.052],
  ]) {
    const osc = ctx.createOscillator()
    const envelope = ctx.createGain()
    osc.frequency.value = hz
    envelope.gain.setValueAtTime(0, time)
    envelope.gain.linearRampToValueAtTime(level * gain, time + 0.009)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.8)
    osc.connect(envelope).connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.85)
  }
  window.setTimeout(() => {
    if (ctx.state === 'suspended') toast.warning('Click Test sound in Boss Timer to allow audio.', { id: 'boss-audio' })
  }, 600)
}

function notify(settings: Alerts, title: string, description: string, id: string) {
  toast(title, { id: 'boss-' + id, description, duration: 12_000 })
  const volume = settings.volume / 100
  if (settings.sound && volume > 0) {
    try {
      ping(volume)
    } catch {
      toast.warning('This browser blocked the bell sound.', { id: 'boss-audio' })
    }
  }
  speakAlert(title + '. ' + description, settings)
  if (settings.browser && typeof window !== 'undefined') {
    try {
      if (window.Notification?.permission !== 'granted') return
      const note = new window.Notification(title, { body: description, tag: 'boss-' + id, silent: true })
      note.onclick = () => {
        window.focus()
        note.close()
      }
      window.setTimeout(() => note.close(), 25_000)
    } catch {
      toast.warning('Desktop notifications are unavailable in this browser.', { id: 'boss-notifications' })
    }
  }
}

export function testAlert(settings: Alerts) {
  notify(settings, 'Boss alert test', 'Garmoth in 5 minutes.', 'test')
}

function announce(settings: Alerts, title: string, body: string, key: string) {
  void runAlertOnce(key, () => notify(settings, title, body, key))
}

function ScheduledAlarms({ settings, timers }: { settings: Alerts; timers: CustomTimer[] }) {
  const region = useRegion()
  useEffect(() => {
    let last = Date.now()
    let horizon = 0
    let events: Reminder[] = []
    function tick() {
      const now = Date.now()
      if (now >= horizon || now < last) {
        const start = now - 90_000
        const end = now + 3 * hour
        events = settings.on ? bossSpawns(region, start, end).filter((s) => settings.selected.includes(s.name)) : []
        for (const timer of timers) if (timer.active) events.push(...reminderSpawns(timer, start, end))
        horizon = end - 60 * minute
      }
      const leads = settings.leads.filter((value) => alarmMinutes.some((n) => n === value))
      for (const event of dueAlerts(events, leads, last, now)) {
        const label = event.lead ? 'In ' + event.lead + ' minute' + (event.lead === 1 ? '' : 's') : 'Starting now'
        announce(
          settings,
          event.names.join(' & '),
          label + ' · ' + region,
          'timer-' + region + '-' + event.trigger + '-' + event.lead,
        )
      }
      last = now
    }
    tick()
    const interval = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [region, settings, timers])
  return null
}

function GreaterAlarms({ settings }: { settings: Alerts }) {
  const { region, entries, checked } = useBoard('greater-bosses')
  const seen = useRef(new Set<string>())
  const started = useRef(Date.now())
  useEffect(() => {
    if (!checked) return
    const events = bossSpawns(region, checked - 30 * minute, checked + 1)
    for (const group of tallySpawns(events, entries)) {
      const key = 'greater-' + region + '-' + group.spawn + '-' + group.boss
      if (group.greater - group.normal < settings.threshold || seen.current.has(key)) continue
      seen.current.add(key)
      if (group.votes[0].createdAt < started.current) continue
      announce(
        settings,
        variants[group.boss],
        'Reported in ' + region + ' · ' + group.greater + ' greater, ' + group.normal + ' normal',
        key,
      )
    }
  }, [checked, entries, region, settings])
  return null
}

function CaveAlarms({ settings }: { settings: Alerts }) {
  const { region, entries, checked } = useBoard('golden-pig')
  const previous = useRef<string | null>(null)
  useEffect(() => {
    if (!checked) return
    const { state, latest } = caveStatus(entries, checked)
    if (
      previous.current &&
      previous.current !== state &&
      latest &&
      state !== 'unknown' &&
      settings.cave.includes(state) &&
      checked - latest.createdAt < 3 * minute
    ) {
      announce(settings, 'Golden Pig Cave', 'Reported ' + state + ' · ' + region, 'cave-' + latest.id)
    }
    previous.current = state
  }, [checked, entries, region, settings])
  return null
}

// Claim individual entries before grouping a poll into one notification.
// Two tabs can observe overlapping but different batches of channel reports.
async function announceReports(settings: Alerts, title: string, rows: { id: string; label: string }[]) {
  const fresh: typeof rows = []
  await Promise.all(rows.map((row) => runAlertOnce(row.id, () => fresh.push(row))))
  if (fresh.length) notify(settings, title, fresh.map((row) => row.label).join(', '), fresh[0].id)
}

function FieldAlarms({ settings }: { settings: Alerts }) {
  const { region, entries, checked } = useBoard('field-reports')
  const last = useRef(Date.now())
  useEffect(() => {
    // A cached page snapshot can predate the opt-in. Never move the
    // notification baseline back to that earlier check.
    if (checked <= last.current) return
    const reports = newFieldSightings(entries, settings.fields, last.current, checked)
    last.current = checked
    if (reports.length)
      void announceReports(
        settings,
        region + ' field sightings',
        reports.map(({ data, first }) => ({
          id: 'field-' + first.id,
          label: data.target + ' · ' + data.channel + ' · ' + data.area,
        })),
      )
  }, [checked, entries, region, settings])
  return null
}

function BuffAlarms({ settings }: { settings: Alerts }) {
  const { region, entries, checked } = useBoard('server-buffs')
  const last = useRef(Date.now())
  useEffect(() => {
    if (checked <= last.current) return
    const recent = activeBuffs(entries, checked).filter(
      (row) =>
        row.createdAt > last.current &&
        row.createdAt <= checked &&
        checked - row.createdAt < 3 * minute &&
        settings.buffs.includes(row.data.buff),
    )
    last.current = checked
    if (recent.length) {
      void announceReports(
        settings,
        region + ' server buffs',
        recent.map(({ id, data }) => ({
          id: 'buff-' + id,
          label: buffs[data.buff].short + ' · ' + buffs[data.buff].effect + ' · ' + buffLocation(data),
        })),
      )
    }
  }, [checked, entries, region, settings])
  return null
}

export function BossAlarms() {
  const region = useRegion()
  const user = useProfile()
  const { settings } = useAlarmSettings()
  const { timers } = useCustomTimers()
  const scheduled = settings.on || timers.some((t) => t.active)
  const active =
    scheduled || settings.greater || !!settings.cave.length || !!settings.buffs.length || !!settings.fields.length
  const audio = active && settings.sound && settings.volume > 0
  useEffect(() => {
    // Some browsers populate the voice list asynchronously after the first read.
    if (settings.speech) localEnglishVoices()
  }, [settings.speech])
  useEffect(() => {
    if (!audio) return
    const unlock = () => enableAudio()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [audio])
  const scope = region + ':' + (user?.id ?? 'guest')
  return (
    <>
      {scheduled && <ScheduledAlarms key={'scheduled:' + scope} settings={settings} timers={timers} />}
      {settings.greater && <GreaterAlarms key={'variants:' + scope} settings={settings} />}
      {!!settings.cave.length && <CaveAlarms key={'cave:' + scope} settings={settings} />}
      {!!settings.fields.length && <FieldAlarms key={'fields:' + scope} settings={settings} />}
      {!!settings.buffs.length && <BuffAlarms key={'buffs:' + scope} settings={settings} />}
    </>
  )
}
