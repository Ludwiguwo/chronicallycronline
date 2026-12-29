import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Crosshair, Plus, ScanEye, ScreenShare, Square, X } from 'lucide-react'
import ReactCrop, { type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { toast } from 'sonner'
import { Button, Input, Modal, Select } from '@/components/ui'
import {
  modes,
  observe,
  readySensor,
  sample,
  sampler,
  suspendSensor,
  type Rule,
  type Sensor,
  type Status,
  type SignalMode,
} from './signals'
import {
  calibrate,
  emptyMeter,
  gaugeLabels,
  gaugeText,
  matchIcon,
  measure,
  readingLabel,
  snapshot,
  uptimeText,
  type Calibration,
  type Gauge,
  type Meter,
  type Observation,
  type Reading,
} from './uptime'
import './signals.css'

interface Watch extends Rule {
  id: string
  name: string
  crop: PercentCrop
  sensor: Sensor
  refs?: Calibration
  meter?: Meter
}
type Row = Pick<Watch, 'name' | 'id' | 'mode'> & {
  status: Status
  reading?: Reading
  result?: Observation
  levels?: string[]
}
interface Source {
  stream: MediaStream
  video: HTMLVideoElement
  ctx: CanvasRenderingContext2D
}
type Props = {
  running: boolean
  runId: string
  notify: (message: string) => void
  unlock: () => void
  record: (value: Observation) => boolean
}
const instructions: Record<SignalMode, string> = {
  craft:
    'Crop tightly around the cooking, alchemy or processing progress bar. After it moves, a sustained pause triggers an alert.',
  gauge:
    'Select the lit gauge while it is on. Check for an inactive gauge after 30 seconds of grinding, or an active gauge 20 seconds after pausing.',
  buff: 'Select an active buff icon. Leave the changing time label outside the crop. An alert fires when the icon looks different.',
  fairy:
    'Select the active auto-potion indicator. Changes to its appearance can signal that your fairy needs attention.',
}
const names: Record<Status, string> = {
  waiting: 'Waiting for activity',
  active: 'Watching',
  checking: 'Checking change',
  alerted: 'Alert sent',
  paused: 'Waiting for video',
}
const initial: PercentCrop = { unit: '%', x: 20, y: 35, width: 60, height: 30 }
const defaults: Rule = { mode: 'craft', hold: 10, sensitivity: 'normal' }
const maxAreas = 6
const modeOptions = Object.entries(modes).map(([value, label]) => ({ value, label }))
const sensitivityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
]
const holdOptions = [3, 5, 10, 15, 20, 30, 60].map((seconds) => ({
  value: String(seconds),
  label: seconds + ' seconds',
}))
function message(watch: Watch, running: boolean) {
  switch (watch.mode) {
    case 'craft':
      return watch.name + ' appears to have stopped.'
    case 'gauge':
      return running
        ? 'Check your loot gauge. It appears to be off.'
        : 'Your timer is paused. The loot gauge still looks active.'
    default:
      return watch.name + ' changed. Check the indicator in game.'
  }
}
function dispose(source: Source | null) {
  if (!source) return
  source.stream.getTracks().forEach((track) => track.stop())
  source.video.pause()
  source.video.srcObject = null
  source.ctx.clearRect(0, 0, source.ctx.canvas.width, source.ctx.canvas.height)
}

export function ActivityWatch({ running, runId, notify, unlock, record }: Props) {
  const current = useRef<Source | null>(null)
  const watches = useRef<Watch[]>([])
  const sequence = useRef(0)
  const latest = useRef({ running, notify, runId })
  const [editing, show] = useState(false)
  const [choosing, busy] = useState(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [settings, configure] = useState(defaults)
  const [title, rename] = useState('')
  const [crop, select] = useState(initial)
  const [rows, update] = useState<Row[]>([])
  const [level, setLevel] = useState<'one' | 'two'>('one')
  const [review, inspect] = useState<string>()
  const chosen = rows.find((row) => row.id === review)
  const preview = useRef<HTMLVideoElement | null>(null)
  const supported = !!navigator.mediaDevices?.getDisplayMedia
  const bindPreview = useCallback(
    (el: HTMLVideoElement | null) => {
      if (!el) return
      preview.current = el
      el.srcObject = stream
      return () => {
        el.srcObject = null
        preview.current = null
      }
    },
    [stream],
  )
  const refresh = useCallback(() => {
    update(
      watches.current.map(({ name, id, mode, sensor, refs, meter }) => ({
        name,
        id,
        mode,
        status: sensor.status,
        reading: meter?.reading,
        levels: refs ? Object.keys(refs) : undefined,
        result: meter && (mode === 'buff' || mode === 'gauge') ? snapshot(meter, mode, name) : undefined,
      })),
    )
  }, [])
  useEffect(() => {
    const before = latest.current
    latest.current = { running, notify, runId }
    if (before.running === running && before.runId === runId) return
    for (const watch of watches.current) {
      if (!watch.meter) continue
      if (before.runId !== runId) watch.meter = emptyMeter(runId)
      else watch.meter.at = null
    }
    if (before.runId !== runId) inspect(undefined)
    refresh()
  }, [running, notify, runId, refresh])
  const clean = useCallback(() => {
    sequence.current++
    dispose(current.current)
    current.current = null
    watches.current = []
  }, [])
  const stop = useCallback(() => {
    clean()
    refresh()
    show(false)
    inspect(undefined)
    setStream(null)
    setReady(false)
    setError('')
    busy(false)
  }, [clean, refresh])
  useEffect(() => {
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      clean()
    }
  }, [stop, clean])
  useEffect(() => {
    const track = stream?.getVideoTracks()[0]
    const source = current.current
    if (!track || !source) return
    const ended = () => {
      stop()
      toast.info('The shared window closed. Screen alerts stopped.')
    }
    if (track.readyState === 'ended') {
      ended()
      return
    }
    let lastFrame = -1
    let lastTime = performance.now()
    const tick = () => {
      if (!watches.current.length || current.current !== source) return
      const { video, ctx } = source
      const now = performance.now()
      const frozen = video.currentTime === lastFrame
      const paused = track.muted || video.paused || video.readyState < 2 || (frozen && now - lastTime > 3000)
      if (frozen && !paused) return
      if (!frozen) {
        lastTime = now
        lastFrame = video.currentTime
      }
      let changed = false
      const { running, notify, runId } = latest.current
      for (const watch of watches.current) {
        const prior = watch.sensor.status
        try {
          if (paused) watch.sensor = suspendSensor(watch.sensor)
          else {
            const frame = sample(video, watch.crop, ctx)
            let activeGauge: boolean | undefined
            if (watch.meter && watch.refs) {
              const state = matchIcon(watch.refs, frame, watch.sensitivity)
              const before = watch.meter
              watch.meter = measure(before, runId, state, now, running)
              if (
                state !== before.reading ||
                Math.floor(before.watched / 1000) !== Math.floor(watch.meter.watched / 1000)
              )
                changed = true
              if (watch.mode === 'gauge') activeGauge = state === 'one' || state === 'two'
            }
            const reading = observe(watch.sensor, watch, frame, now, running, activeGauge)
            watch.sensor = reading.sensor
            if (reading.trigger) notify(message(watch, running))
          }
        } catch {
          watch.sensor = suspendSensor(watch.sensor)
        }
        if (watch.meter && watch.sensor.status === 'paused') {
          watch.meter.at = null
          watch.meter.reading = 'unknown'
        }
        if (prior !== watch.sensor.status) changed = true
      }
      if (changed) refresh()
    }
    const timer = window.setInterval(tick, 500)
    track.addEventListener('ended', ended)
    return () => {
      window.clearInterval(timer)
      track.removeEventListener('ended', ended)
    }
  }, [stream, refresh, stop])
  async function choose() {
    const request = ++sequence.current
    busy(true)
    setError('')
    let grant: MediaStream | undefined
    try {
      grant = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 4, max: 8 } }, audio: false })
      if (sequence.current !== request) {
        grant.getTracks().forEach((t) => t.stop())
        return
      }
      if (!grant.getVideoTracks().length) throw new Error('No video')
      const ctx = sampler()
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.srcObject = grant
      current.current = { stream: grant, ctx, video }
      setStream(grant)
      await video.play()
    } catch (e) {
      grant?.getTracks().forEach((track) => track.stop())
      if (sequence.current !== request) return
      dispose(current.current)
      current.current = null
      setStream(null)
      setReady(false)
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Window selection was cancelled or blocked.'
          : 'Could not start the video. Check your window sharing permissions.',
      )
    } finally {
      if (sequence.current === request) busy(false)
    }
  }
  function add() {
    if (watches.current.length >= maxAreas) return
    setError('')
    setReady(false)
    select(initial)
    configure(defaults)
    rename('')
    show(true)
  }
  function cancel() {
    if (!watches.current.length) stop()
    else {
      show(false)
      setReady(false)
      setError('')
    }
  }
  function arm() {
    const source = current.current
    if (!ready || !source || !preview.current || watches.current.length >= maxAreas) return
    try {
      if (source.stream.getVideoTracks()[0].muted || source.video.paused) {
        setError('Resume the shared window first.')
        return
      }
      const frame = sample(preview.current, crop, source.ctx)
      const watch: Watch = {
        ...settings,
        name: title.trim() || modes[settings.mode],
        id: crypto.randomUUID(),
        crop,
        sensor: readySensor(frame, performance.now(), running),
      }
      if (settings.mode === 'buff' || settings.mode === 'gauge') {
        watch.refs = settings.mode === 'buff' ? { buff: frame } : { [level]: frame }
        watch.meter = emptyMeter(runId)
      }
      watches.current = [...watches.current, watch]
      unlock()
      refresh()
      show(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this selection.')
    }
  }
  function calibrateGauge(id: string, key: Gauge) {
    const watch = watches.current.find((w) => w.id === id)
    const source = current.current
    if (!source || !watch?.meter || watch.mode !== 'gauge' || !watch.refs) return
    if (watch.sensor.status === 'paused' || source.video.paused || source.stream.getVideoTracks()[0]?.muted) {
      toast.warning('Resume the shared window first.')
      return
    }
    try {
      const frame = sample(source.video, watch.crop, source.ctx)
      const refs = calibrate(watch.refs, key, frame)
      if (!refs) {
        toast.warning('This looks too similar to another level. Change the gauge in game or tighten your crop.')
        return
      }
      watch.refs = refs
      watch.meter.at = null
      watch.meter.reading = key
      watch.sensor = readySensor(refs.one ?? refs.two!, performance.now(), running)
      refresh()
      toast.success(gaugeLabels[key] + ' reference saved for this watch')
    } catch {
      toast.warning('The crop is unavailable. Check the shared window.')
    }
  }
  function remove(id: string) {
    watches.current = watches.current.filter((w) => w.id !== id)
    if (watches.current.length) refresh()
    else stop()
  }
  return (
    <>
      {!!rows.length && (
        <div className="cr-signals-list">
          {rows.map(({ id, name, status, mode, result, reading }) => (
            <div key={id} className="cr-signal-row">
              <span>
                {name}
                <small data-status={status}>
                  {status === 'waiting' && mode !== 'craft' ? 'Checking indicator' : names[status]}
                  {reading && status !== 'paused' ? ' · ' + readingLabel(reading) : ''}
                </small>
                {result && !!result.watched && <small>{uptimeText(result)}</small>}
              </span>
              {result && (
                <Button size="sm" aria-label={'Review uptime for ' + name} onClick={() => inspect(id)}>
                  Uptime
                </Button>
              )}
              <Button size="icon" variant="ghost" aria-label={'Stop watching ' + name} onClick={() => remove(id)}>
                <X size={15} />
              </Button>
            </div>
          ))}
        </div>
      )}
      <div className="cr-mirror-action">
        {rows.length < maxAreas && (
          <Button onClick={add}>
            {rows.length ? (
              <>
                <Plus size={15} />
                Add area
              </>
            ) : (
              <>
                <ScanEye size={16} />
                Screen alerts
              </>
            )}
          </Button>
        )}
        {!!rows.length && (
          <Button variant="danger" onClick={stop}>
            <Square size={13} />
            Stop alerts
          </Button>
        )}
      </div>
      {chosen?.result && (
        <Modal
          open
          onOpenChange={(v) => !v && inspect(undefined)}
          title={'Icon uptime · ' + chosen.name}
          description="Estimates use only the periods we could watch while the session timer was running. Pauses and video interruptions are excluded."
        >
          <div className="stack">
            <div className="cr-uptime-result">
              <strong>{uptimeText(chosen.result)}</strong>
              <small>
                {chosen.status === 'paused' ? 'Waiting for video' : readingLabel(chosen.reading ?? 'unknown')}
              </small>
              {chosen.mode === 'gauge' && <small>{gaugeText(chosen.result)}</small>}
            </div>
            {chosen.mode === 'gauge' && (
              <>
                <p className="cc-note">
                  Set the gauge in game, then sample that state here. Each button reads the current crop once. A check
                  mark means that state has a reference. Unclear matches count as unmatched.
                </p>
                <div className="row">
                  {(Object.keys(gaugeLabels) as Gauge[]).map((key) => (
                    <Button
                      key={key}
                      disabled={chosen.status === 'paused'}
                      aria-label={'Sample ' + gaugeLabels[key]}
                      aria-description={chosen.levels?.includes(key) ? 'Reference saved' : 'No reference yet'}
                      onClick={() => calibrateGauge(chosen.id, key)}
                    >
                      {chosen.levels?.includes(key) && <Check size={14} />}Sample {gaugeLabels[key]}
                    </Button>
                  ))}
                </div>
              </>
            )}
            <p className="cc-note">
              Save a snapshot to this draft. Saving again updates the same reading.{' '}
              {chosen.mode === 'buff' ? 'To record a cost, choose the item in Consumables. ' : ''}Images stay in memory
              and disappear when you stop watching.
            </p>
            <div className="row cc-actions-end">
              <Button onClick={() => inspect(undefined)}>Close</Button>
              <Button
                variant="primary"
                disabled={!chosen.result.watched}
                onClick={() => {
                  if (chosen.result && record(chosen.result)) inspect(undefined)
                }}
              >
                Save reading
              </Button>
            </div>
          </div>
        </Modal>
      )}
      <Modal
        open={editing}
        onOpenChange={(v) => {
          if (!v) cancel()
        }}
        title="Screen alerts"
        description="Watch up to six areas in one window. The video and reference images stay in memory on this device. Leaving the companion ends capture."
        className={'cr-mirror-dialog cr-signal-dialog' + (stream ? ' has-source' : '')}
      >
        <div className="stack">
          <div className="cr-grid-inputs">
            <Select
              label="What to watch"
              value={settings.mode}
              options={modeOptions}
              onChange={(mode) => configure({ ...settings, mode: mode as SignalMode })}
            />
            <Input
              label="Alert name"
              placeholder={modes[settings.mode]}
              maxLength={50}
              value={title}
              onChange={(e) => rename(e.target.value)}
            />
          </div>
          <p className="cc-note">{instructions[settings.mode]}</p>
          {settings.mode === 'gauge' && (
            <Select
              label="Current gauge level"
              value={level}
              options={[
                { value: 'one', label: 'Level 1' },
                { value: 'two', label: 'Level 2' },
              ]}
              onChange={(v) => setLevel(v as 'one' | 'two')}
            />
          )}
          {(settings.mode === 'gauge' || settings.mode === 'buff') && (
            <p className="cc-note">Open Uptime on a watched area to review measured time before stopping capture.</p>
          )}
          {stream && (
            <>
              <div className="cr-mirror-crop">
                <ReactCrop crop={crop} minWidth={10} minHeight={10} keepSelection onChange={(_, area) => select(area)}>
                  <video
                    autoPlay
                    muted
                    playsInline
                    aria-label="Area to watch"
                    ref={bindPreview}
                    onLoadedData={() => setReady(true)}
                  />
                </ReactCrop>
              </div>
              <div className="cr-grid-inputs">
                <Select
                  label="Sensitivity"
                  value={settings.sensitivity}
                  onChange={(v) => configure({ ...settings, sensitivity: v as Rule['sensitivity'] })}
                  options={sensitivityOptions}
                />
                {settings.mode !== 'gauge' && (
                  <Select
                    label="Alert delay"
                    value={String(settings.hold)}
                    onChange={(v) => configure({ ...settings, hold: Number(v) })}
                    options={holdOptions}
                  />
                )}
              </div>
            </>
          )}
          <p className="cc-note">
            {supported
              ? 'Keep the game visible in the shared window. Moving the UI, covering the indicator or freezing the video can cause missed or false alerts.'
              : 'Screen alerts require window sharing in a desktop browser on HTTPS or localhost.'}
          </p>
          {error && (
            <p role="alert" className="cc-error">
              {error}
            </p>
          )}
          <div className="cc-form-row">
            <Button variant="ghost" onClick={cancel}>
              Cancel
            </Button>
            {stream ? (
              <Button
                variant="primary"
                loading={choosing}
                disabled={!ready || !crop.width || !crop.height}
                onClick={arm}
              >
                <Crosshair size={15} />
                Watch area
              </Button>
            ) : (
              <Button variant="primary" disabled={!supported} loading={choosing} onClick={choose}>
                <ScreenShare size={15} />
                Choose window
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  )
}
