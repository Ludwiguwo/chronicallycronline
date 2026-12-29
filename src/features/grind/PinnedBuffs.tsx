import { useMemo, useState } from 'react'
import { FlaskConical, Pin, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, ItemIcon, Modal } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { presets, type Reminder } from './clock'
import { defaultPins, pinnedBuffsKey, pinnedBuffsSchema, type BuffName } from './dropModel'

export default function PinnedBuffs({
  reminders,
  add,
}: {
  reminders: Reminder[]
  add: (preset: (typeof presets)[number]) => void
}) {
  const [stored, setStored] = useSaved(pinnedBuffsKey, defaultPins)
  const checked = useMemo(() => pinnedBuffsSchema.safeParse(stored), [stored])
  const pins = checked.data ?? defaultPins
  const [selected, setSelected] = useState<BuffName[]>()
  const available = presets.filter(([name]) => pins.includes(name) && !reminders.some((r) => r.name === name))
  const full = reminders.length >= 24
  return (
    <div className="gr-pinned">
      <div className="gr-between">
        <h3>Buff shortcuts</h3>
        <Button size="sm" variant="ghost" onClick={() => setSelected(pins)}>
          <Pin size={14} />
          Edit pins
        </Button>
      </div>
      {!checked.success && (
        <p className="gr-caption" role="alert">
          Your pinned shortcuts could not be read. Showing defaults.
        </p>
      )}
      {full ? (
        <p className="gr-caption">Remove a reminder before adding another.</p>
      ) : available.length ? (
        <div className="gr-preset-list">
          {available.map((p) => (
            <Button key={p[0]} variant="ghost" onClick={() => add(p)}>
              {p[2] ? <ItemIcon id={p[2]} size={36} /> : <FlaskConical size={21} />}
              <span>{p[0]}</span>
              <small>{p[1]} min</small>
              <Plus size={16} />
            </Button>
          ))}
        </div>
      ) : (
        <p className="gr-caption">
          {pins.length
            ? 'All pinned shortcuts are already in your reminders.'
            : 'Pin your usual reminders for quick access.'}
        </p>
      )}
      {selected && (
        <Modal
          open
          onOpenChange={(state) => !state && setSelected(undefined)}
          title="Pin buff shortcuts"
          className="gr-dialog gr-detail"
          description="Choose up to six quick picks. This changes the shortcuts below the clock and leaves your active reminders alone."
        >
          <div className="stack">
            <div className="gr-pin-grid">
              {presets.map(([name, minutes, id]) => {
                const active = selected.includes(name)
                return (
                  <Check
                    key={name}
                    checked={active}
                    disabled={!active && selected.length >= 6}
                    aria-label={'Pin ' + name}
                    onChange={(v) => setSelected(v ? [...selected, name] : selected.filter((s) => s !== name))}
                    label={
                      <>
                        {id ? <ItemIcon id={id} size={29} /> : <FlaskConical size={18} />}
                        <span>
                          {name}
                          <small>{minutes} minutes</small>
                        </span>
                      </>
                    }
                  />
                )
              })}
            </div>
            <div className="gr-between">
              <Button variant="ghost" onClick={() => setSelected(defaultPins)}>
                Restore defaults
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const result = pinnedBuffsSchema.safeParse(selected)
                  if (!result.success) return
                  setStored(result.data)
                  setSelected(undefined)
                  toast.success('Shortcuts updated.')
                }}
              >
                Save pins ({selected.length}/6)
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
