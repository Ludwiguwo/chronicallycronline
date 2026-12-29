import { useEffect, useState } from 'react'
import { Slider } from 'radix-ui'
import { Bell, BellOff, BellRing, Check, Play, RotateCcw, Settings2, Timer, Volume2, VolumeX } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { Button, Modal, Select, Switch } from '@/components/ui'
import { speakAlert, testAlert, toggleValue, useAlarmSettings } from './alarms'
import { localEnglishVoices, maxSpeechRate, minSpeechRate, speechAvailable, voiceDefaults, voiceId } from './speech'
import { alarmMinutes, bossNames } from './schedule'
import { buffNames, buffs, fieldNames } from './reports'
import { BossFace, Hint } from './ui'

function Volume() {
  const { settings, change } = useAlarmSettings()
  const [drag, setDrag] = useState<number | null>(null)
  const value = drag ?? settings.volume
  return (
    <div className="bo-volume">
      {value > 0 ? <Volume2 size={17} aria-label="Volume" /> : <VolumeX size={17} aria-label="Muted" />}
      <Slider.Root
        min={0}
        max={100}
        step={1}
        value={[value]}
        className="bo-slider"
        onValueChange={([v]) => setDrag(v)}
        onValueCommit={([volume]) => {
          change({ volume })
          setDrag(null)
        }}
      >
        <Slider.Track className="bo-track">
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb aria-label="Alert volume" aria-valuetext={value + ' percent'} className="bo-slider-knob" />
      </Slider.Root>
      <span>{value}%</span>
      <Button size="sm" onClick={() => testAlert(settings)} title="Test alert delivery">
        <Play size={13} />
        Test
      </Button>
    </div>
  )
}

export function VoiceSettings() {
  const { settings, change } = useAlarmSettings()
  const supported = speechAvailable()
  const [voices, setVoices] = useState(localEnglishVoices)
  const [drag, setDrag] = useState<number | null>(null)
  const rate = drag ?? settings.speechRate
  const match = voices.find((voice) => voiceId(voice) === settings.voice)
  const available = !!voices.length
  useEffect(() => {
    if (!supported) return
    const refresh = () => setVoices(localEnglishVoices())
    const engine = window.speechSynthesis
    engine.addEventListener?.('voiceschanged', refresh)
    refresh()
    return () => engine.removeEventListener?.('voiceschanged', refresh)
  }, [supported])
  function test() {
    if (!speakAlert('Garmoth will appear in five minutes.', settings))
      toast.warning('Voice playback is unavailable. Check your volume and installed English voices.')
  }
  return (
    <div className="bo-voice">
      <div className="bo-settings-row">
        <div>
          <strong>Voice announcements</strong>
          <small>
            {!supported
              ? 'Speech is unavailable in this browser. Other alerts still work.'
              : !available
                ? 'No local English voices found. Install one on this device and try again.'
                : 'Read alerts aloud using an English voice installed on this device.'}
          </small>
        </div>
        <Switch
          disabled={!available && !settings.speech}
          checked={settings.speech}
          aria-label="Voice announcements"
          onChange={(speech) => change({ speech })}
        />
      </div>
      {supported && !available && (
        <Button size="sm" onClick={() => setVoices(localEnglishVoices())}>
          Refresh voices
        </Button>
      )}
      {settings.speech && available && (
        <>
          <Select
            label="English voice"
            value={match ? voiceId(match) : ''}
            onChange={(voice) => change({ voice })}
            options={[
              { value: '', label: 'Automatic · ' + voices[0].name },
              ...voices.map((voice) => ({ value: voiceId(voice), label: voice.name + ' · ' + voice.lang })),
            ]}
          />
          {!!settings.voice && !match && <small>The saved voice is missing here. Using the automatic choice.</small>}
          <div className="bo-volume">
            <span>Speech speed</span>
            <Slider.Root
              min={minSpeechRate}
              max={maxSpeechRate}
              step={0.1}
              value={[rate]}
              className="bo-slider"
              onValueChange={([value]) => setDrag(value)}
              onValueCommit={([speechRate]) => {
                change({ speechRate })
                setDrag(null)
              }}
            >
              <Slider.Track className="bo-track">
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb
                aria-label="Speech speed"
                aria-valuetext={rate.toFixed(1) + ' times normal speed'}
                className="bo-slider-knob"
              />
            </Slider.Root>
            <span>{rate.toFixed(1)}×</span>
          </div>
          {settings.volume === 0 && <small>Raise the alert volume to hear speech.</small>}
          <div className="bo-between">
            <Button size="sm" onClick={test} disabled={!settings.volume}>
              <Play size={14} />
              Test voice
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDrag(null)
                change(voiceDefaults)
              }}
            >
              <RotateCcw size={14} />
              Reset voice
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export function AlarmDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { settings, change } = useAlarmSettings()
  const notifications = typeof window !== 'undefined' && 'Notification' in window && window.isSecureContext
  const [permission, setPermission] = useState(notifications ? Notification.permission : 'denied')
  useEffect(() => {
    if (open && notifications) setPermission(Notification.permission)
  }, [open, notifications])
  async function allowBrowser(on: boolean) {
    if (!on) {
      change({ browser: false })
      return
    }
    try {
      const next = await Notification.requestPermission()
      setPermission(next)
      change({ browser: next === 'granted' })
      if (next !== 'granted') toast.info('Enable notifications in your browser’s site settings to use this option.')
    } catch {
      toast.error('Notifications could not be enabled on this device.')
    }
  }

  return (
    <Modal
      title="Alert settings"
      description="Keep a tab open. A sleeping device or paused browser can delay alerts."
      open={open}
      onOpenChange={onOpenChange}
    >
      <div className="stack bo-settings">
        <div className="bo-settings-row">
          <div>
            <strong>Alert sound</strong>
            <small>Play a short bell when a timer fires.</small>
          </div>
          <Switch checked={settings.sound} aria-label="Play alert sound" onChange={(sound) => change({ sound })} />
        </div>
        <VoiceSettings />
        <div className="bo-settings-row">
          <div>
            <strong>Desktop notifications</strong>
            <small>
              {!notifications
                ? 'Requires a supported browser on HTTPS.'
                : permission === 'denied'
                  ? 'Blocked in your browser’s site settings.'
                  : 'Allow this site to send notifications on this device.'}
            </small>
          </div>
          <Switch
            disabled={!notifications || permission === 'denied'}
            checked={permission === 'granted' && settings.browser}
            aria-label="Desktop notifications"
            onChange={allowBrowser}
          />
        </div>
        <Volume />
        <hr />
        <GreaterControls />
        <Button variant="primary" onClick={() => onOpenChange(false)}>
          Done
        </Button>
      </div>
    </Modal>
  )
}

export function GreaterControls() {
  const { settings, change } = useAlarmSettings()
  return (
    <div className="stack">
      <div className="bo-settings-row">
        <div>
          <strong>Greater boss reports</strong>
          <small>Notify me when greater votes lead during a spawn’s first 30 minutes.</small>
        </div>
        <Switch
          checked={settings.greater}
          aria-label="Greater boss reports"
          onChange={(greater) => change({ greater })}
        />
      </div>
      {settings.greater && (
        <Select
          label="Minimum vote lead"
          value={String(settings.threshold)}
          options={[1, 2, 3, 5, 10].map((n) => ({
            label: n + (n === 1 ? ' vote' : ' votes'),
            value: String(n),
          }))}
          onChange={(value) => change({ threshold: Number(value) })}
        />
      )}
    </div>
  )
}

function AlarmButtons({ onCustom }: { onCustom: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="bo-action-pair">
        <Button onClick={() => setOpen(true)}>
          <Settings2 size={16} />
          Settings
        </Button>
        <Button onClick={onCustom}>
          <Timer size={16} />
          Custom timer
        </Button>
      </div>
      <AlarmDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

export function AlarmPanel({ onCustom }: { onCustom: () => void }) {
  const { settings, change, toggle, turnOn } = useAlarmSettings()
  const count = settings.selected.length
  function selectTime(value: number) {
    const leads = toggleValue(settings.leads, value)
    if (!leads.length) {
      toast.info('Keep at least one reminder time or switch off boss alerts.')
      return
    }
    change({ leads })
  }
  return (
    <aside className="panel bo-alerts" aria-label="Boss alert preferences">
      <div className="bo-between">
        <h2 className="bo-line">
          {settings.on ? <BellRing className="bo-accent" size={19} /> : <BellOff size={19} />}Boss alerts
        </h2>
        <Switch
          checked={settings.on}
          onChange={turnOn}
          label={settings.on ? 'On' : 'Off'}
          className="bo-switch"
          aria-label="Boss alerts"
        />
      </div>
      <div>
        <div className="bo-between bo-subheading">
          <span>
            Bosses · {count}/{bossNames.length}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="bo-link"
            onClick={() =>
              change(count === bossNames.length ? { selected: [], on: false } : { selected: [...bossNames], on: true })
            }
          >
            {count === bossNames.length ? 'Clear all' : 'Select all'}
          </Button>
        </div>
        <div className="bo-face-grid">
          {bossNames.map((name) => {
            const selected = settings.selected.includes(name)
            return (
              <Hint key={name} label={name}>
                <Button
                  className="bo-pick"
                  size="icon"
                  variant="ghost"
                  aria-label={name + ' alerts'}
                  aria-pressed={selected}
                  onClick={() => toggle(name)}
                >
                  <BossFace name={name} size={38} />
                  {selected && <Check size={11} />}
                </Button>
              </Hint>
            )
          })}
        </div>
      </div>
      <div>
        <div className="bo-subheading">Remind me</div>
        <div className="bo-leads">
          {alarmMinutes.map((n) => (
            <Button
              size="sm"
              key={n}
              className={clsx(settings.leads.includes(n) && 'bo-picked')}
              aria-pressed={settings.leads.includes(n)}
              onClick={() => selectTime(n)}
            >
              {n === 0 ? 'On spawn' : n + ' min'}
            </Button>
          ))}
        </div>
      </div>
      <Volume />
      <AlarmButtons onCustom={onCustom} />
    </aside>
  )
}

export function ReportingAlerts({ kind }: { kind: 'cave' | 'buff' | 'greater' | 'field' }) {
  const { settings, change } = useAlarmSettings()
  const [open, setOpen] = useState(false)
  const [config, configure] = useState(false)
  const cave = kind === 'cave'
  const field = kind === 'field'
  const active =
    kind === 'greater'
      ? settings.greater
      : field
        ? !!settings.fields.length
        : cave
          ? !!settings.cave.length
          : !!settings.buffs.length
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        {active ? <BellRing size={16} className="bo-accent" /> : <Bell size={16} />}Alerts {active ? 'on' : 'off'}
      </Button>
      <Modal
        title={
          kind === 'greater'
            ? 'Greater boss alerts'
            : field
              ? 'Field sighting alerts'
              : cave
                ? 'Cave alerts'
                : 'Server buff alerts'
        }
        open={open}
        onOpenChange={setOpen}
        description="New reports in your selected region can trigger an alert while this site stays open."
      >
        <div className="stack bo-settings">
          {kind === 'greater' ? (
            <GreaterControls />
          ) : field ? (
            fieldNames.map((target) => (
              <Switch
                key={target}
                checked={settings.fields.includes(target)}
                label={target}
                onChange={() => change({ fields: toggleValue(settings.fields, target) })}
              />
            ))
          ) : cave ? (
            (['open', 'closed'] as const).map((state) => (
              <Switch
                key={state}
                label={state === 'open' ? 'Cave opens' : 'Cave closes'}
                checked={settings.cave.includes(state)}
                onChange={() => change({ cave: toggleValue(settings.cave, state) })}
              />
            ))
          ) : (
            buffNames.map((buff) => (
              <Switch
                key={buff}
                checked={settings.buffs.includes(buff)}
                label={buffs[buff].name + ' · ' + buffs[buff].effect}
                onChange={() => change({ buffs: toggleValue(settings.buffs, buff) })}
              />
            ))
          )}
          <Volume />
          <div className="bo-between">
            <Button
              onClick={() => {
                setOpen(false)
                configure(true)
              }}
            >
              <Settings2 size={15} />
              Delivery settings
            </Button>
            <Button variant="primary" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
      <AlarmDialog open={config} onOpenChange={configure} />
    </>
  )
}
