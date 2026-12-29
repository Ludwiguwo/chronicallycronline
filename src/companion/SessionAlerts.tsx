import { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, BellRing, Settings2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Modal, Switch } from '@/components/ui'
import { useProfile, useRegion, useSaved } from '@/lib/state'
import { runAlertOnce, speakAlert, useAlarmSettings } from '@/features/boss/alarms'
import { localEnglishVoices, speechAvailable } from '@/features/boss/speech'
import { enableChime, chime } from '@/features/grind/alarms'
import { DropSounds } from './DropSounds'
import type { Observation } from './uptime'
import { ActivityWatch } from './ActivityWatch'
import { alertSchema, silentAlerts, type AlertPreferences } from './signals'
import type { ProgressState } from './goals'

function announce(text: string, desktop: boolean) {
  toast('Companion', { description: text, duration: 12000 })
  if (desktop && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const alert = new Notification('ChronicallyCronline · Companion', {
        body: text,
        icon: '/crest.svg',
        silent: true,
      })
      alert.onclick = () => {
        window.focus()
        alert.close()
      }
    } catch {
      /* An in-page alert is always shown. */
    }
  }
}

function milestones(progress: ProgressState): Map<string, { count: number; label: string }> {
  if (progress.mode === 'group') return new Map([['group', { count: progress.rounds, label: 'All grind goals' }]])
  return new Map(progress.rows.map((row) => [row.id, { count: row.completed, label: row.label }]))
}

export function SessionAlerts({
  progress,
  runId,
  running,
  compact,
  record,
}: {
  progress: ProgressState
  runId: string
  running: boolean
  compact: boolean
  record: (value: Observation) => boolean
}) {
  const [saved, save] = useSaved('companion.alerts', silentAlerts)
  const prefs = useMemo(() => alertSchema.safeParse(saved).data ?? silentAlerts, [saved])
  const [open, show] = useState(false)
  const region = useRegion()
  const profile = useProfile()
  const { settings } = useAlarmSettings()
  const last = useRef<ReturnType<typeof milestones> | null>(null)
  const mounted = useRef(true)
  const [permission, setPermission] = useState(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )
  const voiceAvailable = speechAvailable()
  const canNotify = permission !== 'unsupported' && permission !== 'denied'
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (prefs.speech) localEnglishVoices()
    if (!prefs.sound) return
    const unlock = () => enableChime()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [prefs.sound, prefs.speech])
  function notify(message: string, test = false) {
    announce(message, prefs.desktop)
    if (prefs.sound) chime()
    if (prefs.speech && !speakAlert(message, { ...settings, speech: true }) && test)
      toast.warning('Check your installed English voices and boss alert volume.')
  }
  useEffect(() => {
    const next = milestones(progress)
    const prev = last.current
    last.current = next
    if (!prefs.goals || !prev) return
    for (const [id, { count, label }] of next) {
      const old = prev.get(id)
      if (!old || old.count >= count || old.label !== label) continue
      const key = ['goal', profile?.id ?? 'guest', region, runId, id, count].join('-')
      void runAlertOnce(key, () => {
        if (mounted.current)
          notify(
            label +
              ' reached.' +
              (progress.mode !== 'never' ? ' Completed ' + count + (count === 1 ? ' time.' : ' times.') : ''),
          )
      })
    }
  }, [progress, prefs, runId, profile?.id, region])
  function change(partial: Partial<AlertPreferences>) {
    save((old) => ({ ...(alertSchema.safeParse(old).data ?? silentAlerts), ...partial }))
  }
  async function desktop(on: boolean) {
    if (!on) {
      change({ desktop: false })
      return
    }
    if (typeof Notification === 'undefined') return
    try {
      const state =
        Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
      if (!mounted.current) return
      setPermission(state)
      change({ desktop: state === 'granted' })
      if (state !== 'granted') toast.info('Allow notifications in this site’s browser permissions for desktop alerts.')
    } catch {
      toast.warning('Desktop notifications are unavailable in this browser.')
    }
  }
  if (compact) return null
  return (
    <section className="cr-help panel cr-session-alerts" id="session-alerts">
      <div className="cr-alert-title">
        <h2>
          <Bell size={17} />
          Session alerts
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Session alert settings"
          onClick={() => {
            if (typeof Notification !== 'undefined') setPermission(Notification.permission)
            show(true)
          }}
        >
          <Settings2 size={16} />
        </Button>
      </div>
      <p>Watch a crafting bar or check a buff, fairy or loot gauge while you play.</p>
      <ActivityWatch
        runId={runId}
        record={record}
        running={running}
        notify={notify}
        unlock={() => {
          if (prefs.sound) enableChime()
        }}
      />
      <div id="drop-sounds" className="cr-sound-quick">
        <small>Items and silver value</small>
        <DropSounds compact />
      </div>
      <Modal
        title="Session alert settings"
        open={open}
        onOpenChange={show}
        description="Screen alerts and completed goals appear here while the companion is open. Other delivery options are optional."
      >
        <div className="stack">
          <Switch
            label="Notify when a grind goal is reached"
            checked={prefs.goals}
            onChange={(goals) => change({ goals })}
          />
          <Switch
            label="Play a chime"
            checked={prefs.sound}
            onChange={(sound) => {
              if (sound) enableChime()
              change({ sound })
            }}
          />
          <Switch
            label="Read alerts aloud"
            checked={prefs.speech}
            disabled={!prefs.speech && !voiceAvailable}
            onChange={(speech) => {
              if (speech) localEnglishVoices()
              change({ speech })
            }}
          />
          <p className="cc-note">
            {voiceAvailable
              ? 'Uses the local English voice, speed and volume chosen in Boss Timer.'
              : 'This browser does not support local speech.'}
          </p>
          <Switch
            label="Desktop notifications"
            checked={prefs.desktop && permission === 'granted'}
            disabled={!canNotify}
            onChange={desktop}
          />
          {!canNotify && (
            <p className="cc-note">
              {permission === 'denied'
                ? 'Allow notifications for this site in your browser to use desktop alerts.'
                : 'Desktop notifications are unavailable in this browser.'}
            </p>
          )}
          <div className="cc-form-row">
            <Button
              onClick={() => {
                if (prefs.sound) enableChime()
                notify('Your session alert is ready.', true)
              }}
            >
              <BellRing size={15} />
              Test alert
            </Button>
            <Button variant="primary" onClick={() => show(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  )
}
