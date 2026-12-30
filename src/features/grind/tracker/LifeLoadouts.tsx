import { useState } from 'react'
import { FaFloppyDisk, FaPlus, FaTrash } from 'react-icons/fa6'
import { toast } from 'sonner'
import { Input } from '@/components/ui'
import { lifePresetsSchema, type LifePreset } from '../dropModel'
import { useLifePresets } from '../dropPrices'
import type { Session } from '../session'
import { fitsLifeLoadout, saveLifeLoadout, type Entry } from './entry'
import { runTime, number } from './stats'
import { Action, ClassArt, Sheet, Section, Tip } from './controls'

type Props = { entry: Entry; run: Session; apply: (row: LifePreset) => void }
export default function LifeLoadouts({ entry, run, apply }: Props) {
  const { presets, all, setStored, corrupt } = useLifePresets(run.region)
  const [editing, edit] = useState<LifePreset | 'new'>()
  const [removing, remove] = useState<LifePreset>()
  const [name, label] = useState('')
  const [active, choose] = useState('')
  const local = presets.filter((p) => fitsLifeLoadout(run, p))
  const current = editing === 'new' ? undefined : editing
  const preview = saveLifeLoadout(entry, run, name.trim(), current?.id ?? 'draft')
  function persist(next: LifePreset[]) {
    if (corrupt) return false
    const validated = lifePresetsSchema.safeParse(next)
    if (!validated.success) {
      toast.error(validated.error.issues[0]?.message ?? 'Check the loadout.')
      return false
    }
    setStored(validated.data)
    return true
  }
  function save() {
    if (!name.trim() || !editing) return
    if (current && !local.some((p) => p.id === current.id)) {
      toast.error('This loadout is no longer available.')
      return
    }
    const stored = { ...preview, id: current?.id ?? crypto.randomUUID() }
    if (!persist([stored, ...all.filter((p) => p.id !== stored.id)])) return
    choose(stored.id)
    edit(undefined)
    toast.success('Loadout saved.')
  }
  return (
    <Section title="Saved loadouts" initial className="gt-loadouts">
      {corrupt ? (
        <p role="alert">Couldn’t read life presets. Export a backup from Settings.</p>
      ) : (
        <>
          {local.map((p) => (
            <div key={p.id} className="gt-loadout">
              <button
                type="button"
                className="gt-preset"
                aria-label={'Use loadout ' + p.name}
                aria-pressed={p.id === active}
                onClick={() => {
                  apply(p)
                  choose(p.id)
                }}
              >
                {p.className && <ClassArt name={p.className} size={25} />}
                <span>
                  <b>{p.name}</b>
                  <small>
                    {p.skill} · {number(p.mastery)} · {runTime(p.seconds)}
                  </small>
                </span>
              </button>
              <Tip text="Update from this session">
                <Action
                  small
                  square
                  aria-label={'Update ' + p.name}
                  onClick={() => {
                    edit(p)
                    label(p.name)
                  }}
                >
                  <FaFloppyDisk />
                </Action>
              </Tip>
              <Tip text="Delete loadout">
                <Action small square aria-label={'Delete ' + p.name} onClick={() => remove(p)}>
                  <FaTrash />
                </Action>
              </Tip>
            </div>
          ))}
          <Action
            small
            onClick={() => {
              edit('new')
              label(run.spot.slice(0, 64))
            }}
          >
            <FaPlus />
            Save loadout
          </Action>
        </>
      )}
      {editing && (
        <Sheet title={current ? 'Update loadout' : 'Save loadout'} close={() => edit(undefined)} initialFocus>
          <div className="gt-sheet-inner">
            <Input label="Loadout name" value={name} onChange={(e) => label(e.target.value)} maxLength={64} />
            <div className="gt-loadout-preview">
              <b>
                {run.spot} · {run.region}
              </b>
              <span>
                {run.skill} · {number(run.mastery)} Mastery · {runTime(run.seconds)}
              </span>
              {run.className && (
                <span>
                  {run.className} {run.character}
                </span>
              )}
              {run.tracker?.gearName && <span>{run.tracker.gearName}</span>}
              {run.tracker?.crystalName && <span>{run.tracker.crystalName}</span>}
              {!!preview.drops.length && <p>Suggested items · {preview.drops.join(', ')}</p>}
            </div>
            <small>
              Reuse this equipment and up to 12 suggested items here. Quantities, energy used, and notes stay with each
              session.
            </small>
            {current && (
              <p>Replace “{current.name}” with the current settings? Your previous sessions will stay unchanged.</p>
            )}
          </div>
          <div className="gt-sheet-actions">
            <Action onClick={() => edit(undefined)}>Cancel</Action>
            <Action tone="green" disabled={!name.trim()} onClick={save}>
              {current ? 'Replace' : 'Save'}
            </Action>
          </div>
        </Sheet>
      )}
      {removing && (
        <Sheet title="Delete loadout?" close={() => remove(undefined)}>
          <p className="gt-sheet-inner">
            Delete “{removing.name}” from {run.region}? Your sessions will stay unchanged.
          </p>
          <div className="gt-sheet-actions">
            <Action onClick={() => remove(undefined)}>Cancel</Action>
            <Action
              tone="red"
              onClick={() => {
                if (persist(all.filter((p) => p.id !== removing.id))) remove(undefined)
              }}
            >
              Delete loadout
            </Action>
          </div>
        </Sheet>
      )}
    </Section>
  )
}
