import Nav from '../Nav'
import type { Activity } from '../session'
import { useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { RadioGroup, Tooltip, Progress } from 'radix-ui'
import { FaPlay, FaPause, FaRotateRight, FaGripVertical, FaXmark } from 'react-icons/fa6'
import { toast } from 'sonner'
import { Button, Input, PageTitle } from '@/components/ui'
import { Plus, Volume2 } from 'lucide-react'
import { alignReminder, elapsedMs, reminderStatus, timerSounds, type GrindClock, type Reminder } from '../clock'
import { chime, enableChime } from '../alarms'
import { timeLabel } from '../insights'
import { Action, FigureInput, Sheet, Tip } from './controls'
import './stopwatch.css'

function NewTimer({
  close,
  create,
  volume,
}: {
  close: () => void
  create: (reminder: Reminder) => void
  volume: number
}) {
  const [name, rename] = useState('')
  const [sound, choose] = useState('')
  const [interval, setInterval] = useState([0, 0, 0])
  const seconds = interval[0] * 3600 + interval[1] * 60 + interval[2]
  const valid = !!name.trim() && !!sound && seconds > 0 && seconds <= 604800
  function play() {
    if (!volume) {
      toast('Volume is set to 0%.')
      return
    }
    if (enableChime()) window.setTimeout(() => chime(+sound, volume), 70)
    else toast.error('Sound is unavailable in this browser.')
  }
  return (
    <Sheet title="New Timer" close={close} className="gt-timer-dialog" overlay="gt-clock-overlay">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid)
            create({
              id: crypto.randomUUID(),
              name: name.trim(),
              tone: +sound,
              period: seconds,
              itemId: 0,
              offset: 0,
              enabled: true,
              repeat: true,
            })
        }}
      >
        <Input
          aria-label="Name"
          value={name}
          placeholder="Name"
          maxLength={64}
          onChange={(e) => rename(e.target.value)}
        />
        <div>
          <p>Sound</p>
          <RadioGroup.Root className="gt-timer-sounds" aria-label="Sound" value={sound} onValueChange={choose}>
            {timerSounds.map((label, i) => (
              <RadioGroup.Item key={label} value={String(i)}>
                {label}
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <Tip text="Preview the local alert tone">
            <Action tone="blue" className="gt-audio-sample" disabled={!sound} onClick={play}>
              <FaPlay />
              Play
            </Action>
          </Tip>
        </div>
        <div>
          <p>Time</p>
          <div className="gt-clock-fields">
            {['Hours', 'Minutes', 'Seconds'].map((label, i) => (
              <div key={label}>
                {i !== 0 && <span>:</span>}
                <FigureInput
                  label={label}
                  max={Math.floor(604800 / [3600, 60, 1][i])}
                  placeholder="00"
                  onChange={(v) => setInterval((a) => a.map((n, j) => (i === j ? v : n)))}
                  value={interval[i]}
                />
              </div>
            ))}
          </div>
          {seconds > 604800 && <small role="alert">Use a duration up to seven days.</small>}
        </div>
        <Action tone="green" type="submit" disabled={!valid}>
          Create
        </Action>
      </form>
    </Sheet>
  )
}

function TimerVolume({ volume, save }: { volume: number; save: (value: number) => void }) {
  const [value, setValue] = useState(volume)
  return (
    <Sheet title="Volume" hideTitle close={() => save(Math.min(100, value))} className="gt-timer-volume">
      <label>
        Volume:
        <FigureInput
          label="Volume"
          value={value}
          zero
          max={100}
          onChange={setValue}
          suffix="%"
          onKeyDown={(e) => {
            if (e.key === 'Enter') save(Math.min(100, value))
          }}
        />
      </label>
    </Sheet>
  )
}

const digits = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0'))
function Countdown({
  r,
  elapsed,
  toggle,
  remove,
}: {
  r: Reminder
  elapsed: number
  toggle: () => void
  remove: () => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: r.id,
  })
  const status = reminderStatus(r, elapsed)
  const time = Math.ceil(status.remain / 1000)
  const progress = (1 - status.fraction) * 100
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 1 }}
      className="gt-countdown"
    >
      <button
        type="button"
        className="gt-countdown-body"
        aria-label={(r.enabled ? 'Disable ' : 'Enable ') + r.name}
        aria-pressed={r.enabled}
        onClick={toggle}
      >
        <strong title={r.name}>{r.name}</strong>
        {r.enabled ? (
          <span role="timer" className="gt-countdown-digits" aria-label={timeLabel(time, true)}>
            {digits(time).map((s, i) => (
              <span key={i}>
                {i !== 0 && <span>:</span>}
                <b data-dim={i === 0 && s === '00'}>{s}</b>
              </span>
            ))}
          </span>
        ) : (
          <span className="gt-countdown-off">DISABLED</span>
        )}
        <Progress.Root className="gt-clock-meter" aria-label={r.name + ' remaining'} value={progress}>
          <Progress.Indicator style={{ width: progress + '%' }} />
          <span style={{ left: progress + '%' }}>{Math.round(progress)}%</span>
        </Progress.Root>
      </button>
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="gt-move-timer"
        {...attributes}
        {...listeners}
        aria-label={'Move ' + r.name}
      >
        <FaGripVertical />
      </button>
      <button type="button" className="gt-delete-timer" onClick={remove} aria-label={'Remove ' + r.name}>
        <FaXmark />
      </button>
    </div>
  )
}
type Props = {
  activity: Activity
  clock: GrindClock
  elapsed: number
  blocked: boolean
  toggle: () => void
  reset: () => void
  remove: (r: Reminder) => void
  change: (fields: Partial<GrindClock>) => void
}
export default function Stopwatch({ activity, clock, elapsed, blocked, toggle, reset, remove, change }: Props) {
  const [modal, open] = useState<'new' | 'volume'>()
  const seconds = Math.floor(elapsed / 1000)
  const active = clock.startedAt !== null
  const timers = clock.reminders
  const dragging = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  function toggleTimer(r: Reminder) {
    const next = r.enabled ? { ...r, enabled: false } : alignReminder(r, elapsedMs(clock, Date.now()))
    change({ reminders: timers.map((t) => (t.id === r.id ? next : t)) })
  }
  return (
    <Tooltip.Provider>
      <div className="gt-stopwatch">
        <PageTitle title="Grind Timer" description="Time your session and set reminders for buffs and consumables.">
          <Button onClick={() => open('volume')}>
            <Volume2 size={16} /> Volume
          </Button>
          <Button variant="primary" disabled={timers.length >= 24} onClick={() => open('new')}>
            <Plus size={16} /> New Timer
          </Button>
        </PageTitle>
        <Nav active="timer" activity={activity} />
        <div className="panel gt-clock-panel">
          <div className="gt-main-clock" role="timer" aria-label={timeLabel(seconds, true)}>
            {[...digits(seconds), '000'].map((value, i) => (
              <div key={i} aria-hidden="true">
                <span>{value}</span>
                <p>{['HOURS', 'MINUTES', 'SECONDS', 'MILLISECS'][i]}</p>
              </div>
            ))}
          </div>
          <div className="gt-timer-buttons">
            <button
              type="button"
              aria-label={active ? 'Pause' : elapsed ? 'Resume' : 'Start timer'}
              disabled={blocked}
              data-active={active}
              onClick={toggle}
            >
              {active ? <FaPause /> : <FaPlay />}
            </button>
            <button
              type="button"
              aria-label="Reset timer"
              disabled={blocked}
              onClick={() => {
                if (active || elapsed) reset()
              }}
            >
              <FaRotateRight />
            </button>
          </div>
        </div>
        <DndContext
          sensors={dragging}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return
            const from = timers.findIndex((t) => t.id === active.id),
              to = timers.findIndex((t) => t.id === over.id)
            if (from >= 0 && to >= 0) change({ reminders: arrayMove(timers, from, to) })
          }}
        >
          <SortableContext items={timers} strategy={rectSortingStrategy}>
            <div className="gt-clock-grid">
              {timers.map((t) => (
                <Countdown key={t.id} r={t} elapsed={elapsed} toggle={() => toggleTimer(t)} remove={() => remove(t)} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        <Button
          variant="ghost"
          aria-label="Add timer"
          className="gt-stopwatch-add"
          type="button"
          disabled={timers.length >= 24}
          onClick={() => open('new')}
        >
          <Plus size={16} /> Add timer
        </Button>
        {modal === 'new' && (
          <NewTimer
            volume={clock.volume ?? 50}
            close={() => open(undefined)}
            create={(t) => {
              if (timers.length >= 24) {
                toast.error('Use up to 24 active reminders.')
                return
              }
              change({ reminders: [...timers, alignReminder(t, elapsedMs(clock, Date.now()))] })
              open(undefined)
            }}
          />
        )}
        {modal === 'volume' && (
          <TimerVolume
            volume={clock.volume ?? 50}
            save={(value) => {
              if (value !== (clock.volume ?? 50)) change({ volume: value })
              open(undefined)
            }}
          />
        )}
      </div>
    </Tooltip.Provider>
  )
}
