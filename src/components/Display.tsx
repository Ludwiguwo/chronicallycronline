import { useEffect, useLayoutEffect } from 'react'
import { create } from 'zustand'
import { useSaved } from '@/lib/state'
import { accentKey, accents, awakeKey, readableAccent } from '@/lib/display'
import { clockKey, emptyClock, readClock } from '@/features/grind/clock'
import { Switch } from './ui'

const lockStatus = {
  off: 'Applies while the session timer is running and this tab is visible.',
  idle: 'Ready for the next timed session.',
  hidden: 'Suspended while this tab is hidden.',
  pending: 'Requesting permission to keep the screen on…',
  active: 'Screen is staying on during this session.',
  denied: 'Screen lock unavailable. Check battery or browser restrictions.',
  unsupported: 'Your browser does not support screen wake lock here.',
}
type Status = keyof typeof lockStatus
const useLock = create<{ state: Status }>(() => ({ state: 'off' }))
const status = (state: Status) => useLock.setState({ state })

export function DisplayEffects() {
  const [raw] = useSaved(accentKey, accents.Amber)
  const [enabled] = useSaved(awakeKey, false)
  const [timer] = useSaved(clockKey, emptyClock)
  const running = readClock(timer).startedAt !== null
  useLayoutEffect(() => {
    const root = document.documentElement
    const color = readableAccent(raw)
    if (color !== accents.Amber) {
      root.style.setProperty('--gold', color)
      root.style.setProperty('--gold-soft', color + '17')
      root.dataset.customAccent = 'true'
    }
    return () => {
      root.style.removeProperty('--gold')
      root.style.removeProperty('--gold-soft')
      delete root.dataset.customAccent
    }
  }, [raw])
  useEffect(() => {
    if (!navigator.wakeLock?.request) {
      status('unsupported')
      return
    }
    if (enabled !== true || !running) {
      status(enabled ? 'idle' : 'off')
      return
    }
    let current: WakeLockSentinel | undefined
    let generation = 0
    function release() {
      generation++
      const lock = current
      current = undefined
      if (lock && !lock.released) void lock.release().catch(() => {})
    }
    function hide() {
      release()
      status('hidden')
    }
    async function acquire() {
      if (document.hidden) {
        hide()
        return
      }
      if (current && !current.released) return
      const request = ++generation
      status('pending')
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (request !== generation || document.hidden) {
          void lock.release().catch(() => {})
          return
        }
        current = lock
        status(lock.released ? 'denied' : 'active')
        lock.addEventListener(
          'release',
          () => {
            if (current !== lock) return
            current = undefined
            status(document.hidden ? 'hidden' : 'denied')
          },
          { once: true },
        )
      } catch {
        if (generation === request) status('denied')
      }
    }
    document.addEventListener('visibilitychange', acquire)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', acquire)
    void acquire()
    return () => {
      document.removeEventListener('visibilitychange', acquire)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', acquire)
      release()
    }
  }, [enabled, running])
  return null
}

export function ScreenAwake({ compact = false }: { compact?: boolean }) {
  const [enabled, save] = useSaved(awakeKey, false)
  const state = useLock((v) => v.state)
  return (
    <div className={compact ? 'cc-awake-control' : 'st-row'}>
      <div>
        {compact ? <strong>Keep screen awake</strong> : <h3>Keep screen awake</h3>}
        <div className="cc-note" role="status">
          {lockStatus[state]}
        </div>
      </div>
      <Switch
        aria-label="Keep screen awake"
        checked={enabled === true}
        disabled={state === 'unsupported' && !enabled}
        onChange={save}
      />
    </div>
  )
}
