import { useEffect, useRef, useState } from 'react'
import { Eye, ScanText, Square } from 'lucide-react'
import { Button, Check, Input, Select } from '@/components/ui'
import { CaptureArea, useCaptureSource } from './CaptureSource'
import { applyReading, parseExpReading, type Reading, type UpdateKind } from './expReader'
import { combatStats, percent, type Combat } from './combat'
import { fullCrop, prepareImage, TextReader } from './ocr'

type Props = { combat: Combat; save: (value: Combat) => void; startedAt: number | null; paused: boolean }
const speeds = [15, 30, 60].map((n) => ({
  label: n === 60 ? 'Every minute' : 'Every ' + n + ' seconds',
  value: String(n),
}))
const signature = (combat: Combat) => [combat.level, combat.start, combat.exp, combat.excluded ?? 0].join('/')

// Off-screen or muted streams can leave an old image in the element.
// A paused session must resume from the first *new* frame.
function nextFrame(player: HTMLVideoElement) {
  const before = player.currentTime
  return new Promise<boolean>((resolve) => {
    let frame: number | undefined
    const limit = window.setTimeout(() => {
      if (frame !== undefined) player.cancelVideoFrameCallback(frame)
      resolve(!player.paused && player.currentTime > before)
    }, 1800)
    if (player.requestVideoFrameCallback)
      frame = player.requestVideoFrameCallback(() => {
        window.clearTimeout(limit)
        resolve(true)
      })
  })
}

export function ExpReader({ combat, save, startedAt, paused }: Props) {
  const [text, update] = useState('')
  const [status, setStatus] = useState('')
  const [confidence, setConfidence] = useState<number>()
  const [error, setError] = useState('')
  const [invert, setInvert] = useState(false)
  const [working, busy] = useState(false)
  const [watching, watch] = useState(false)
  const [interval, speed] = useState('15')
  const [confirmed, confirm] = useState('')
  const reader = useRef<TextReader | null>(null)
  const active = useRef(false)
  const ignoreUntilResume = useRef(false)
  const latest = useRef({ combat, save, startedAt })
  latest.current = { combat, save, startedAt }
  const tick = useRef<() => void>(() => {})
  const busyNow = useRef(false)
  const capture = useCaptureSource({
    onStop: () => {
      reader.current?.close()
      reader.current = null
      active.current = busyNow.current = false
      watch(false)
      busy(false)
      setConfidence(undefined)
      update('')
      setStatus('')
    },
    onEnd: () => setStatus('Capture stopped. Your confirmed EXP is still in the draft.'),
    onError: setError,
  })
  const { source, stream, ready, video, image, area, crop, generation, mounted } = capture
  const reading = parseExpReading(text)
  const current = combatStats(combat, 0).current
  const matched = confirmed === signature(combat)
  const running = startedAt !== null
  useEffect(
    () => () => {
      active.current = false
      reader.current?.close()
    },
    [],
  )

  function stop(message = 'Automatic readings stopped.') {
    active.current = false
    watch(false)
    setStatus(message)
  }
  function apply(value: Reading, kind: UpdateKind, quality?: number) {
    const previous = latest.current.combat
    const result = applyReading(previous, value, kind, quality)
    if (!result.ok) {
      setError(result.error)
      if (active.current) stop('Review this reading to continue.')
      return
    }
    setError('')
    if (result.value !== previous) latest.current.save(result.value)
    confirm(signature(result.value))
    ignoreUntilResume.current = false
    setStatus(
      kind === 'start'
        ? 'Starting EXP confirmed.'
        : kind === 'skip'
          ? 'Current progress updated. Gain during the break was excluded.'
          : 'EXP updated · ' + percent(result.value.exp) + ' gained this session.',
    )
  }

  async function read(live = false) {
    const element = video.current ?? image.current
    if (!element || !ready || busyNow.current) return
    if (live && (!active.current || startedAt === null)) return
    const request = generation.current
    const old = signature(combat)
    let guard = 0
    busyNow.current = true
    busy(true)
    setError('')
    setStatus('Reading EXP on this device…')
    try {
      const track = stream?.getVideoTracks()[0]
      if (
        stream &&
        (!track || track.readyState !== 'live' || track.muted || !video.current || video.current.readyState < 2)
      ) {
        setStatus('Waiting for visible game frames…')
        return
      }
      if (live && ignoreUntilResume.current && video.current) {
        const fresh = await nextFrame(video.current)
        if (
          !mounted.current ||
          generation.current !== request ||
          !active.current ||
          startedAt !== latest.current.startedAt
        )
          return
        if (!fresh) {
          setStatus('Waiting for a fresh frame after the break…')
          return
        }
      }
      const canvas = prepareImage(element, area, invert)
      reader.current ??= new TextReader()
      const result = await Promise.race([
        reader.current.recognize(canvas, () => {}),
        new Promise<never>((_, reject) => {
          guard = window.setTimeout(() => reject(new Error('timeout')), 45000)
        }),
      ])
      if (!mounted.current || generation.current !== request) return
      if (
        live &&
        (!active.current || startedAt !== latest.current.startedAt || old !== signature(latest.current.combat))
      )
        return
      update(result.text.slice(0, 160))
      setConfidence(result.confidence)
      const next = parseExpReading(result.text)
      if (!next) {
        setStatus('Tighten the crop around one EXP percentage or correct the text.')
        if (live) stop('No single EXP reading found. Adjust the crop and try again.')
        return
      }
      if (!live) setStatus('Check the level and percentage before applying.')
      else apply(next, ignoreUntilResume.current ? 'skip' : 'current', result.confidence)
    } catch {
      if (!mounted.current || generation.current !== request) return
      reader.current?.close()
      reader.current = null
      stop('Could not read the crop. Try a larger selection or paste the percentage.')
    } finally {
      window.clearTimeout(guard)
      if (mounted.current && generation.current === request) {
        busyNow.current = false
        busy(false)
      }
    }
  }
  tick.current = () => {
    void read(true)
  }
  useEffect(() => {
    if (!watching) return
    if (!matched) {
      stop('EXP was edited. Confirm a reading to start again.')
      return
    }
    if (!running) {
      if (!paused) {
        stop('The timer was reset.')
        return
      }
      ignoreUntilResume.current = true
      setStatus('Timer paused. The next reading after you resume will establish a new baseline.')
      return
    }
    tick.current()
    const timer = window.setInterval(() => tick.current(), Number(interval) * 1000)
    return () => window.clearInterval(timer)
  }, [watching, startedAt, paused, interval, matched])

  const blocked = working || watching
  return (
    <section className="cr-exp-reader stack" aria-label="EXP reader" onPaste={!blocked ? capture.paste : undefined}>
      <p className="cc-note">
        Read your level and EXP bar from a screenshot or a window. Check your starting value before you turn on
        automatic updates. Closing this section stops capture.
      </p>
      <CaptureArea
        capture={capture}
        subject="EXP"
        disabled={blocked}
        hint="Drag around your level and EXP percentage. Leave other numbers and chat outside the crop."
      />
      {(stream || source) && (
        <>
          <div className="cc-form-row">
            <div className="row">
              <Check checked={invert} disabled={blocked} onChange={setInvert} label="Light text on dark" />
              <Button size="sm" variant="ghost" onClick={() => crop(fullCrop)} disabled={blocked}>
                Reset crop
              </Button>
            </div>
            <Button onClick={() => void read()} loading={working && !watching} disabled={watching || !ready}>
              <ScanText size={16} />
              Read EXP
            </Button>
          </div>
        </>
      )}
      <div className="cr-exp-input">
        <Input
          label="Reading"
          value={text}
          placeholder="Lv. 62 12.3456%"
          maxLength={160}
          readOnly={blocked}
          onChange={(e) => {
            update(e.target.value)
            setError('')
            setConfidence(undefined)
            setStatus('')
          }}
        />
        <div>
          <small>Level · progress</small>
          <strong>
            {reading ? 'Lv. ' + (reading.level ?? combat.level) + ' · ' + percent(reading.progress) : '—'}
          </strong>
        </div>
        <div>
          <small>Session gain</small>
          <strong>+{percent(combat.exp)}</strong>
        </div>
      </div>
      {text && !reading && (
        <small className="cc-note">Include a single percentage, for example 12.3456%. Level is optional.</small>
      )}
      {reading && reading.level === undefined && (
        <small className="cc-note">No level in the reading. Using level {combat.level} from the form.</small>
      )}
      {!!combat.exp && reading && (
        <small className="cc-note">Setting a new start will clear your recorded gain of {percent(combat.exp)}.</small>
      )}
      <div className="row">
        <Button disabled={!reading || blocked} onClick={() => reading && apply(reading, 'start')}>
          Use as start
        </Button>
        <Button variant="primary" disabled={!reading || blocked} onClick={() => reading && apply(reading, 'current')}>
          Use current EXP
        </Button>
        {reading && reading.progress > current && (
          <Button variant="ghost" disabled={blocked} onClick={() => apply(reading, 'skip')}>
            Exclude this gain
          </Button>
        )}
      </div>
      {stream && (
        <>
          <div className="row">
            <Select
              aria-label="EXP reading frequency"
              value={interval}
              options={speeds}
              onChange={speed}
              disabled={watching}
            />
            {watching ? (
              <Button variant="danger" onClick={() => stop()}>
                <Square size={14} />
                Stop watching EXP
              </Button>
            ) : (
              <Button
                disabled={!running || !matched || working || !ready || combat.level === 75 || current >= 100}
                onClick={() => {
                  active.current = true
                  watch(true)
                }}
              >
                <Eye size={16} />
                Watch EXP
              </Button>
            )}
          </div>
          <p className="cc-note">
            {!running && !watching ? 'Start the session timer first. ' : ''}
            {!matched ? 'Confirm a reading to enable watching. ' : ''}
            Watching updates your draft automatically. A level change, unclear reading or jump over five points pauses
            the reader for review. The first reading after you resume excludes gains during the break.
          </p>
        </>
      )}
      {status && (
        <p role="status" className="cr-status">
          {status}
          {confidence !== undefined && !working ? ' · OCR confidence ' + confidence + '%' : ''}
        </p>
      )}
      {error && (
        <p role="alert" className="cc-error">
          {error}
        </p>
      )}
    </section>
  )
}
