import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlarmClock, Bell, Check, Pencil, Plus, Repeat2, RotateCcw, Settings2, Trash2, Volume2 } from 'lucide-react'
import { Collapsible, Tooltip } from 'radix-ui'
import { PickSpot, useLibrary } from './tracker/Navigation'
import { bySpotId, modePath, spotPath } from './tracker/locations'
import Stopwatch from './tracker/Stopwatch'
import { Action } from './tracker/controls'
import { toast } from 'sonner'
import { Button, Input, ItemIcon, Modal, Select, Switch } from '@/components/ui'
import { moveSaved, readSaved, useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { draftKey } from '@/companion/activities'
import { draftSchema, emptyDraft } from '@/companion/loot'
import { clearedDraft, detachedDraft, sameDraft, sameRun, timedSession, timerLink } from '@/companion/timed'
import { enableChime, chime } from './alarms'
import PinnedBuffs from './PinnedBuffs'
import {
  alignReminder,
  clockKey,
  elapsedMs,
  emptyClock,
  pauseClock,
  presets,
  readClock,
  reminderStatus,
  resetClock,
  startClock,
  type GrindClock,
  type Reminder,
} from './clock'
import { useCustomSpots, useGrind } from './state'
import { timeLabel } from './insights'
import { Field, Meter, tracker } from './common'
import { spotIndex } from './catalog'
import { activities, totals, type Activity } from './session'

function ReminderForm({
  item,
  onSave,
  close,
}: {
  item?: Reminder
  onSave: (item: Reminder) => void
  close: () => void
}) {
  const [selected, setSelected] = useState<string>(item?.name ?? 'Frenzy Draught')
  const [name, setName] = useState(item?.name ?? 'Frenzy Draught')
  const [period, setPeriod] = useState(item?.period ?? 900)
  const [itemId, setItemId] = useState(item?.itemId ?? 795)
  const [repeat, setRepeat] = useState(item?.repeat ?? true)
  function handlePreset(value: string) {
    setSelected(value)
    const preset = presets.find((p) => p[0] === value)
    setName(preset?.[0] ?? '')
    setPeriod((preset?.[1] ?? 15) * 60)
    setItemId(preset?.[2] ?? 0)
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!name.trim() || period < 1 || period > 604800 || !Number.isInteger(period)) {
      toast.error('Give your reminder a name and a duration between 1 second and 7 days.')
      return
    }
    onSave({
      id: item?.id ?? crypto.randomUUID(),
      tone: item?.tone,
      name: name.trim(),
      period,
      itemId,
      repeat,
      offset: 0,
      enabled: item?.enabled ?? true,
    })
  }
  return (
    <Modal
      title={item ? 'Edit reminder' : 'Add reminder'}
      open
      onOpenChange={(state) => !state && close()}
      className="gr-dialog"
    >
      <form onSubmit={submit} className="stack">
        <Select
          label="Consumable or custom timer"
          value={presets.some((p) => p[0] === selected) ? selected : ''}
          onChange={handlePreset}
          options={[
            { value: '', label: 'Custom timer' },
            ...presets.map(([label, mins]) => ({ value: label, label: label + ' · ' + mins + ' min' })),
          ]}
        />
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={64} />
        <div className="gr-fields gr-two">
          <Field
            label="Minutes"
            max={10080}
            value={Math.floor(period / 60)}
            onChange={(v) => setPeriod(v * 60 + (period % 60))}
          />
          <Field
            label="Seconds"
            max={59}
            value={period % 60}
            onChange={(v) => setPeriod(Math.floor(period / 60) * 60 + v)}
          />
        </div>
        <Switch label="Repeat until the session ends" checked={repeat} onChange={setRepeat} />
        <p className="gr-caption">
          Default intervals are suggestions. Check your item tooltip and adjust for buffs. Saving starts a fresh
          interval on the session clock.
        </p>
        <Button variant="primary" type="submit">
          {item ? 'Save reminder' : 'Add reminder'}
        </Button>
      </form>
    </Modal>
  )
}
function TimerSettings({
  clock,
  onSave,
  close,
}: {
  clock: GrindClock
  onSave: (opts: Partial<GrindClock>) => void
  close: () => void
}) {
  const [target, setTarget] = useState(clock.target)
  const [sound, setSound] = useState(clock.sound)
  const [notify, setNotify] = useState(clock.notify)
  const supported = typeof Notification !== 'undefined' && window.isSecureContext
  async function toggleNotify(next: boolean) {
    if (!next) {
      setNotify(false)
      return
    }
    try {
      if (supported && (await Notification.requestPermission()) === 'granted') {
        setNotify(true)
        return
      }
    } catch {
      /* show permission help below */
    }
    toast.error('Notifications are unavailable. Check your site permissions.')
    setNotify(false)
  }
  return (
    <Modal open onOpenChange={(state) => !state && close()} title="Timer settings" className="gr-dialog">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (target > 604800 || !Number.isInteger(target)) {
            toast.error('Choose a goal of up to 7 days.')
            return
          }
          if (sound) enableChime()
          onSave({ target, sound, notify })
        }}
      >
        <div className="gr-fields gr-two">
          <Field
            label="Goal minutes"
            value={Math.floor(target / 60)}
            max={10080}
            onChange={(m) => setTarget(m * 60 + (target % 60))}
          />
          <Field
            label="Seconds"
            value={target % 60}
            max={59}
            onChange={(s) => setTarget(Math.floor(target / 60) * 60 + s)}
          />
        </div>
        <p className="gr-caption">Leave both at zero for a stopwatch. The clock keeps running past your goal.</p>
        <div className="gr-between">
          <Switch
            label="Play a chime"
            checked={sound}
            onChange={(v) => {
              if (v) enableChime()
              setSound(v)
            }}
          />
          <Button
            size="sm"
            onClick={() => {
              if (enableChime()) window.setTimeout(() => chime(0, clock.volume), 120)
              else toast.error("Audio isn't available on this browser.")
            }}
          >
            <Volume2 size={15} />
            Test sound
          </Button>
        </div>
        <Switch
          label="Desktop notifications when hidden"
          disabled={!supported}
          checked={supported && notify}
          onChange={toggleNotify}
        />
        <p className="gr-caption">
          {!supported ? 'This browser does not support desktop notifications here. ' : ''}Keep the site open. Sleeping
          devices can delay alarms. After a reload, click Test sound or pause and resume to unlock audio.
        </p>
        <Button type="submit" variant="primary">
          Save settings
        </Button>
      </form>
    </Modal>
  )
}

export default function TimerPage() {
  const { edit, region, regional } = useGrind()
  const [picking, setPicking] = useState(false)
  const library = useLibrary()
  const [stored, setStored] = useSaved(clockKey, emptyClock)
  const clock = useMemo(() => readClock(stored), [stored])
  const [now, setNow] = useState(Date.now)
  const [mode, setMode] = useState<'settings' | 'reminder' | 'reset' | null>(null)
  const [selected, setSelected] = useState<Reminder>()
  const [params, setParams] = useSearchParams()
  const { spots } = useCustomSpots()
  const customId = params.get('custom')
  const locationId = params.get('location') ?? ''
  const findSpot = (id: string) => bySpotId.get(id) ?? library.find((s) => s.id === id)
  const location = findSpot(locationId)
  const template = location ? undefined : spots.find((s) => s.id === customId)
  const requestedMode = params.get('mode') ?? ''
  const requestSpot = spotIndex.get(params.get('spot') ?? '')
  const modeName: Activity =
    clock.context?.mode ??
    location?.mode ??
    template?.mode ??
    (!requestSpot && Object.hasOwn(activities, requestedMode) ? (requestedMode as Activity) : 'pve')
  const spotName = clock.context ? clock.context.spot : (location?.name ?? template?.name ?? requestSpot?.name)
  const requested = location ?? template ?? requestSpot
  const different =
    clock.context &&
    requested &&
    (requested.name !== clock.context.spot ||
      (location?.mode ?? template?.mode ?? 'pve') !== clock.context.mode ||
      !!(location && clock.context.trackerSpot && location.id !== clock.context.trackerSpot))
  const navigate = useNavigate()
  const differentRegion = !!clock.context?.region && clock.context.region !== region
  const running = clock.startedAt !== null
  const key = draftKey(region, modeName)
  const [record] = useSaved(key, emptyDraft)
  const companion = useMemo(() => draftSchema.safeParse(record).data, [record])
  const match = companion ? timerLink(clock, region, modeName, companion) : 'none'
  const [inclusion, include] = useState<{ runId: string; selected: boolean }>()
  const canInclude = match === 'current' || match === 'available'
  const includeDraft = canInclude && (inclusion?.runId === clock.runId ? inclusion.selected : match === 'current')
  const estimate = useMemo(
    () =>
      companion && canInclude ? timedSession({ ...clock, startedAt: null }, region, modeName, companion) : undefined,
    [clock, companion, canInclude, region, modeName],
  )
  const elapsed = elapsedMs(clock, now),
    seconds = Math.floor(elapsed / 1000)
  useEffect(() => {
    if (!running) return
    const update = () => setNow(Date.now())
    update()
    const id = window.setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [running])
  const change = (fields: Partial<GrindClock>) => setStored((current) => ({ ...readClock(current), ...fields }))
  function toggle() {
    if (differentRegion) return
    const at = Date.now()
    if (!running && clock.sound) enableChime()
    setNow(at)
    setStored(
      running
        ? pauseClock(clock, at)
        : startClock(clock, at, {
            region,
            mode: modeName,
            spot: spotName,
            trackerSpot: location?.id,
            date: at - clock.elapsed,
          }),
    )
  }
  function finish() {
    if (differentRegion) return
    const paused = pauseClock(clock, Date.now())
    if (paused.elapsed < 1000 || paused.elapsed > 604800000) {
      toast.error('Log a duration between one second and seven days. Split longer sessions into separate entries.')
      return
    }
    setStored(paused)
    const fromCompanion = includeDraft && companion ? timedSession(paused, region, modeName, companion) : undefined
    // Continue a tracker-selected location across reloads. A Companion draft
    // has its own cost lines and review, which must stay attached to that draft.
    const tracked = paused.context?.trackerSpot && !fromCompanion ? findSpot(paused.context.trackerSpot) : undefined
    const target = tracked?.mode === modeName && tracked.name === paused.context?.spot ? tracked : undefined
    edit({
      trackerSpot: target?.id,
      fromCompanion,
      reviewCurrent: () =>
        sameRun(paused, readClock(readSaved(clockKey, emptyClock))) &&
        (!fromCompanion || sameDraft(record, readSaved(key, emptyDraft))),
      seconds: Math.floor(paused.elapsed / 1000),
      date: paused.context?.date,
      mode: modeName,
      spot: spotName,
      relatedChanges: () => {
        const changes: [string, unknown][] = []
        if (companion && (fromCompanion || match === 'current') && sameDraft(record, readSaved(key, emptyDraft))) {
          changes.push([
            key,
            fromCompanion ? clearedDraft(companion) : detachedDraft(companion, Math.floor(paused.elapsed / 1000)),
          ])
        }
        changes.push([clockKey, resetClock(readClock(readSaved(clockKey, emptyClock)))])
        return changes
      },
      onSaved: (session) => navigate(target ? spotPath(target.id) : tracker + '/user/sessions?mode=' + session.mode),
    })
  }
  const saveItem = (item: Reminder) => {
    if (!clock.reminders.some((r) => r.id === item.id) && clock.reminders.length >= 24) {
      toast.error('Use up to 24 active reminders.')
      return
    }
    const next = { ...item, offset: elapsedMs(clock, Date.now()) }
    const exists = clock.reminders.some((r) => r.id === item.id)
    change({
      reminders: exists ? clock.reminders.map((r) => (r.id === item.id ? next : r)) : [...clock.reminders, next],
    })
    setMode(null)
  }
  function reset() {
    if (differentRegion) return
    if (match === 'current' || match === 'available') {
      setMode('reset')
      return
    }
    const paused = pauseClock(clock, Date.now())
    const cleared = resetClock(clock)
    setStored(cleared)
    toast('Timer reset', {
      action: {
        label: 'Undo',
        onClick: () =>
          setStored((current) => {
            const check = readClock(current)
            if (check.runId !== cleared.runId || check.startedAt !== null || check.elapsed !== 0) return current
            return {
              ...check,
              context: paused.context,
              elapsed: paused.elapsed,
              runId: paused.runId,
              reminders: check.reminders.map((t) => {
                const prior = paused.reminders.find((r) => r.id === t.id)
                return prior && prior.period === t.period
                  ? { ...t, offset: prior.offset }
                  : alignReminder(t, paused.elapsed)
              }),
            }
          }),
      },
    })
  }
  function addPreset([name, m, itemId]: (typeof presets)[number]) {
    saveItem({ name, period: m * 60, itemId, id: crypto.randomUUID(), repeat: true, offset: 0, enabled: true })
  }
  function removeReminder(item: Reminder) {
    change({ reminders: clock.reminders.filter((r) => r.id !== item.id) })
    toast('Reminder removed', {
      action: {
        label: 'Undo',
        onClick: () =>
          setStored((current) =>
            current.reminders.length >= 24 || current.reminders.some((r) => r.id === item.id)
              ? current
              : { ...current, reminders: [...current.reminders, { ...item, offset: elapsedMs(current, Date.now()) }] },
          ),
      },
    })
  }
  const goalReached = clock.target && seconds >= clock.target
  return (
    <>
      <div className="gt-skin gt-timer">
        <Stopwatch
          activity={modeName}
          clock={clock}
          elapsed={elapsed}
          toggle={toggle}
          reset={reset}
          blocked={differentRegion}
          remove={removeReminder}
          change={change}
        />
        <Collapsible.Root className="gt-timer-tools">
          {differentRegion && (
            <p className="gr-warning">
              This timer belongs to PC {clock.context?.region}. Switch back to log the session there.
            </p>
          )}
          {different && (
            <p className="gr-warning">
              Your current timer is still active. Log or reset it before starting {requested.name}.
            </p>
          )}
          {!clock.context && customId && !template && (
            <p className="gr-warning">
              This private spot isn’t in your current region. Choose another spot or use a timer without a spot.
            </p>
          )}
          <div className="gt-clock-rail">
            {spotName || modeName !== 'pve' ? <strong>{spotName || activities[modeName]}</strong> : null}
            {!clock.context && !location && !!spots.length && (
              <div className="gr-timer-spot">
                <Select
                  aria-label="Private spot"
                  value={template?.id ?? ''}
                  onChange={(value) => {
                    const next = new URLSearchParams(params)
                    if (value) next.set('custom', value)
                    else next.delete('custom')
                    setParams(next, { replace: true })
                  }}
                  options={[
                    { value: '', label: requestSpot?.name ?? 'Choose a private spot (optional)' },
                    ...spots.map((s) => ({ value: s.id, label: s.name + ' · ' + (s.skill ?? activities[s.mode]) })),
                  ]}
                />
              </div>
            )}
            {!clock.context && (
              <Action small onClick={() => setPicking(true)}>
                {location ? 'Change spot' : 'Pick spot'}
              </Action>
            )}
            {picking && (
              <Tooltip.Provider>
                <PickSpot
                  mode={modeName}
                  rows={regional.filter((r) => r.mode === modeName)}
                  close={() => setPicking(false)}
                  choose={(s) => {
                    setPicking(false)
                    const next = new URLSearchParams(params)
                    next.delete('spot')
                    next.delete('custom')
                    next.set('location', s.id)
                    setParams(next, { replace: true })
                  }}
                />
              </Tooltip.Provider>
            )}
            <Action small asChild>
              <Link to={modePath(modeName)}>My sessions</Link>
            </Action>
            <Collapsible.Trigger asChild>
              <Action small>
                <Bell />
                Buff shortcuts
              </Action>
            </Collapsible.Trigger>
            <Action small onClick={() => setMode('settings')}>
              <Settings2 />
              Settings
            </Action>
            <Action small disabled={differentRegion || seconds < 1} className="gt-log-btn" onClick={finish}>
              <Check />
              Log session
            </Action>
          </div>
          {estimate && (
            <div className="gr-clock-import">
              <Switch
                label="Include Companion draft"
                checked={includeDraft}
                onChange={(selected) => include({ runId: clock.runId, selected })}
              />
              <span className="gr-caption">
                {[estimate.spot || activities[modeName], silver(totals(estimate).net) + ' net silver'].join(' · ')}
              </span>
              <small className="gr-caption">
                {includeDraft
                  ? 'Review your drops and expenses before saving.'
                  : match === 'available'
                    ? 'Another draft is available. The measured duration takes priority.'
                    : 'This draft will stay in Companion.'}
              </small>
            </div>
          )}
          {match === 'mismatch' && (
            <p className="gr-warning">Your Companion draft is for another location. It will stay separate.</p>
          )}
          <Collapsible.Content className="gt-clock-tools" forceMount>
            <div className="gr-timer-layout">
              <section className="panel gr-alert-controls">
                <h2>Session clock</h2>
                <div className="gr-goal">
                  {clock.target > 0 ? (
                    <>
                      <div className="gr-between">
                        <span>Goal · {timeLabel(clock.target)}</span>
                        <b className={goalReached ? 'gr-green' : ''}>
                          {goalReached ? 'Goal reached' : timeLabel(clock.target - seconds) + ' left'}
                        </b>
                      </div>
                      <Meter label="Session goal" fraction={seconds / clock.target} />
                    </>
                  ) : (
                    <span className="muted">Stopwatch · no goal</span>
                  )}
                </div>
                <p className="gr-caption">
                  Leaving this page or reloading keeps your time. Logging pauses the clock and resets it after you save.
                </p>
              </section>
              <section className="panel gr-reminders">
                <div className="gr-between">
                  <h2>Reminders</h2>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSelected(undefined)
                      setMode('reminder')
                    }}
                    disabled={clock.reminders.length >= 24}
                  >
                    <Plus size={16} />
                    Add reminder
                  </Button>
                </div>
                {!clock.reminders.length && (
                  <p className="gr-caption">Add a preset to start with the clock, or set a custom interval.</p>
                )}
                {clock.reminders.map((r) => {
                  const status = reminderStatus(r, elapsed)
                  return (
                    <div key={r.id} className="gr-reminder">
                      <div className="gr-reminder-top">
                        {r.itemId ? <ItemIcon id={r.itemId} size={38} /> : <AlarmClock size={23} />}
                        <div>
                          <h4>{r.name}</h4>
                          <small className="muted">
                            {r.repeat && <Repeat2 size={13} />} {timeLabel(r.period)} · {r.repeat ? 'Repeat' : 'Once'}
                          </small>
                        </div>
                        <strong className={status.done ? 'gr-green' : 'gr-gold'}>
                          {!r.enabled
                            ? 'Off'
                            : status.done
                              ? 'Finished'
                              : timeLabel(Math.ceil(status.remain / 1000), true)}
                        </strong>
                      </div>
                      <Meter fraction={r.enabled ? status.fraction : 0} label={r.name + ' progress'} />
                      <div className="gr-between">
                        <Switch
                          checked={r.enabled}
                          label={r.enabled ? 'Enabled' : 'Disabled'}
                          aria-label={'Enable ' + r.name}
                          onChange={(enabled) =>
                            change({
                              reminders: clock.reminders.map((t) =>
                                t.id === r.id
                                  ? enabled
                                    ? alignReminder(t, elapsedMs(clock, Date.now()))
                                    : { ...t, enabled }
                                  : t,
                              ),
                            })
                          }
                        />
                        <div className="row">
                          <Button
                            aria-label={'Restart ' + r.name}
                            title="Restart interval"
                            variant="ghost"
                            size="icon"
                            onClick={() => saveItem({ ...r, enabled: true })}
                          >
                            <RotateCcw size={15} />
                          </Button>
                          <Button
                            aria-label={'Edit ' + r.name}
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setSelected(r)
                              setMode('reminder')
                            }}
                          >
                            <Pencil size={15} />
                          </Button>
                          <Button
                            aria-label={'Delete reminder ' + r.name}
                            variant="ghost"
                            size="icon"
                            onClick={() => removeReminder(r)}
                          >
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
                <PinnedBuffs reminders={clock.reminders} add={addPreset} />
                <div className="gr-caption row">
                  <Bell size={14} />
                  Site alerts on · Sound {clock.sound ? 'on' : 'off'} · Desktop {clock.notify ? 'requested' : 'off'}
                </div>
              </section>
            </div>
          </Collapsible.Content>
        </Collapsible.Root>
      </div>
      {mode === 'settings' && (
        <TimerSettings
          clock={clock}
          onSave={(settings) => {
            change(settings)
            setMode(null)
          }}
          close={() => setMode(null)}
        />
      )}
      {mode === 'reminder' && <ReminderForm item={selected} onSave={saveItem} close={() => setMode(null)} />}
      <Modal
        open={mode === 'reset'}
        onOpenChange={(v) => !v && setMode(null)}
        title="Reset the timer?"
        description="This clears the elapsed time and restarts your reminder intervals. The reminders stay in your list."
      >
        <div className="row">
          <Button onClick={() => setMode(null)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (differentRegion) return
              const changes: [string, unknown][] = []
              if (companion && match === 'current') changes.push([key, detachedDraft(companion, seconds)])
              changes.push([clockKey, resetClock(clock)])
              if (moveSaved(changes, 'Unable to reset the timer.')) setMode(null)
            }}
          >
            Reset timer
          </Button>
        </div>
      </Modal>
    </>
  )
}
