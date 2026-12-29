import { useState, type FormEvent } from 'react'
import { AlarmClock, Pencil, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { Button, Input, Modal, Select, Switch } from '@/components/ui'
import { toggleValue, useCustomTimers } from './alarms'
import { day, weekdays, reminderSpawns, type CustomTimer, type TimerSlot } from './schedule'
import { countdown, newLocalId, type Clock } from './ui'

const everyDay = [0, 1, 2, 3, 4, 5, 6]
export function newTimer(zone: string): CustomTimer {
  return { id: newLocalId(), zone, name: '', active: true, slots: [{ time: '', days: everyDay }] }
}

export function TimerEditor({ clock, timer, close }: { clock: Clock; timer: CustomTimer; close: () => void }) {
  const [draft, setDraft] = useState(timer)
  const { put } = useCustomTimers()
  const zones = [...new Set([draft.zone, Intl.DateTimeFormat().resolvedOptions().timeZone, clock.regional, 'UTC'])]
  const update = (index: number, patch: Partial<TimerSlot>) =>
    setDraft((old) => ({
      ...old,
      slots: old.slots.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)),
    }))
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.name.trim()) {
      toast.error('Give this timer a name.')
      return
    }
    if (draft.slots.some((s) => !s.time || !s.days.length)) {
      toast.error('Each time needs at least one weekday.')
      return
    }
    put({
      ...draft,
      name: draft.name.trim(),
      slots: draft.slots.map((s) => ({ ...s, days: [...s.days].sort() })),
    })
    toast.success('Timer saved for ' + clock.region)
    close()
  }
  return (
    <Modal
      title={timer.name ? 'Edit timer' : 'New custom timer'}
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description="Custom reminders follow their own time zone and use your boss alert times and delivery settings. Keep a tab open."
    >
      <form className="stack bo-timer-form" onSubmit={submit}>
        <Input
          label="Name"
          placeholder="Guild boss"
          autoFocus
          maxLength={60}
          required
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <Select
          label="Time zone"
          value={draft.zone}
          onChange={(zone) => setDraft({ ...draft, zone })}
          options={zones.map((zone) => ({ label: zone.replaceAll('_', ' '), value: zone }))}
        />
        {draft.slots.map((slot, index) => (
          <div className="bo-time-slot" key={index}>
            <div className="bo-between">
              <Input
                type="time"
                required
                value={slot.time}
                aria-label={'Time ' + (index + 1)}
                onChange={(e) => update(index, { time: e.target.value })}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => update(index, { days: slot.days.length === 7 ? [] : everyDay })}
              >
                {slot.days.length === 7 ? 'Clear days' : 'Every day'}
              </Button>
              {draft.slots.length > 1 && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Remove time"
                  onClick={() => setDraft({ ...draft, slots: draft.slots.filter((_, i) => i !== index) })}
                >
                  <X size={16} />
                </Button>
              )}
            </div>
            <div className="bo-weekdays">
              {weekdays.map((label, i) => (
                <Button
                  size="sm"
                  key={label}
                  aria-label={label}
                  aria-pressed={slot.days.includes(i)}
                  className={clsx(slot.days.includes(i) && 'bo-picked')}
                  onClick={() => update(index, { days: toggleValue(slot.days, i) })}
                >
                  {label.slice(0, 2)}
                </Button>
              ))}
            </div>
          </div>
        ))}
        <Button
          disabled={draft.slots.length >= 12}
          onClick={() => setDraft({ ...draft, slots: [...draft.slots, { time: '', days: everyDay }] })}
        >
          <Plus size={16} />
          Add another time
        </Button>
        <div className="bo-between">
          <Switch checked={draft.active} label="Alerts" onChange={(active) => setDraft({ ...draft, active })} />
          <div className="row">
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save timer
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

export function CustomTimers({ clock, now, edit }: { clock: Clock; now: number; edit: (timer: CustomTimer) => void }) {
  const { timers, put, remove } = useCustomTimers()
  const [deleting, setDeleting] = useState<CustomTimer | null>(null)
  if (!timers.length) return null
  return (
    <section className="panel bo-block">
      <div className="bo-between">
        <h2 className="bo-line">
          <AlarmClock size={18} />
          Custom timers
        </h2>
        <Button size="sm" onClick={() => edit(newTimer(clock.zone))}>
          <Plus size={15} />
          Add timer
        </Button>
      </div>
      <div className="bo-custom-list">
        {timers.map((timer) => {
          const next = reminderSpawns(timer, now + 1, now + 8 * day)[0]
          return (
            <div key={timer.id} className="bo-custom-row">
              <div className="bo-grow">
                <strong>{timer.name}</strong>
                <small>
                  {timer.slots
                    .map(
                      (slot) =>
                        slot.time +
                        ' ' +
                        (slot.days.length === 7 ? 'daily' : slot.days.map((i) => weekdays[i].slice(0, 3)).join(', ')),
                    )
                    .join(' · ')}{' '}
                  · {timer.zone.replaceAll('_', ' ')}
                </small>
              </div>
              {next && (
                <div className="bo-custom-next">
                  <strong>{countdown(next.at - now)}</strong>
                  <small>{clock.when(next.at, now)}</small>
                </div>
              )}
              <div className="row">
                <Switch
                  aria-label={'Alerts for ' + timer.name}
                  checked={timer.active}
                  onChange={(active) => put({ ...timer, active })}
                />
                <Button variant="ghost" size="icon" aria-label={'Edit ' + timer.name} onClick={() => edit(timer)}>
                  <Pencil size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={'Delete ' + timer.name}
                  onClick={() => setDeleting(timer)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          )
        })}
      </div>
      <Modal
        title="Delete timer?"
        description={deleting?.name}
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      >
        <div className="row bo-end">
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (deleting) remove(deleting.id)
              setDeleting(null)
            }}
          >
            Delete timer
          </Button>
        </div>
      </Modal>
    </section>
  )
}
