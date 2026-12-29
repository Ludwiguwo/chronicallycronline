import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth, useProfile, useSaved } from '@/lib/state'
import { clockKey, dueAlarms, elapsedMs, emptyClock, nextAlarmDelay, readClock, type GrindClock } from './clock'

let audio: AudioContext | undefined

/** Unlock sound only from an explicit user interaction on the timer. */
export function enableChime() {
  try {
    if (typeof AudioContext === 'undefined') return false
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
    return true
  } catch {
    return false
  }
}
export function chime() {
  if (!audio || audio.state !== 'running') return
  try {
    const oscillator = audio.createOscillator(),
      gain = audio.createGain()
    const t = audio.currentTime
    oscillator.frequency.value = 880
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.14, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(t)
    oscillator.stop(t + 0.51)
  } catch {
    /* The toast is always available when audio is blocked. */
  }
}
const receipts = new Map<string, Record<string, number>>()
function readReceipts(runId: string, receiptKey: string) {
  let delivered = receipts.get(runId) ?? {}
  try {
    const data = JSON.parse(localStorage.getItem(receiptKey) ?? 'null')
    if (data?.runId === runId && data.delivered && typeof data.delivered === 'object') {
      delivered = { ...delivered, ...data.delivered }
    }
  } catch {
    /* In-memory fallback for restricted browser storage. */
  }
  return delivered
}

/** Preserve the point in a restored run without replaying expired alerts. */
export function acknowledgePastAlarms(clock: GrindClock) {
  const delivered = Object.fromEntries(dueAlarms(clock, clock.elapsed, {}).map((r) => [r.key, r.cycle]))
  const receiptKey = 'cronline-grind-reminders:' + (useAuth.getState().profile?.id ?? 'guest')
  receipts.set(clock.runId, delivered)
  try {
    localStorage.setItem(receiptKey, JSON.stringify({ runId: clock.runId, delivered }))
  } catch {
    /* In memory only. */
  }
}

/** One mount inside the app router. Wall time continues while browsers throttle callbacks. */
export function GrindAlarms() {
  const [stored] = useSaved(clockKey, emptyClock)
  const receiptKey = 'cronline-grind-reminders:' + (useProfile()?.id ?? 'guest')
  const clock = useMemo(() => readClock(stored), [stored])
  const navigate = useNavigate()
  useEffect(() => {
    if (clock.startedAt === null) return
    let timer: number | undefined
    const check = () => {
      window.clearTimeout(timer)
      const elapsed = elapsedMs(clock, Date.now())
      const delivered = readReceipts(clock.runId, receiptKey)
      const due = dueAlarms(clock, elapsed, delivered)
      for (const alarm of due) delivered[alarm.key] = alarm.cycle
      const delay = nextAlarmDelay(clock, elapsed, delivered)
      if (delay !== null) timer = window.setTimeout(check, delay)
      if (!due.length) return
      receipts.set(clock.runId, delivered)
      try {
        localStorage.setItem(receiptKey, JSON.stringify({ runId: clock.runId, delivered }))
      } catch {
        /* local only */
      }
      const description = due.map((a) => a.label).join(' · ')
      toast('Grind timer', {
        description,
        duration: 15000,
        action: { label: 'View timer', onClick: () => navigate('/grind-timer') },
      })
      if (clock.sound) chime()
      if (
        clock.notify &&
        document.hidden &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          const alert = new Notification('Grind timer', { body: description, tag: 'grind-' + clock.runId })
          alert.onclick = () => {
            window.focus()
            navigate('/grind-timer')
            alert.close()
          }
        } catch {
          /* No system notification support on some mobile browsers. */
        }
      }
    }
    check()
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [clock, navigate, receiptKey])
  return null
}
