import { useState } from 'react'
import { BookmarkPlus, ListRestart, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { useLifePresets } from './dropPrices'
import { lifePreset, lifePresetsSchema, type LifePreset } from './dropModel'
import { timeLabel } from './insights'
import type { Session } from './session'
import { useGrind } from './state'

function presetOptions(rows: LifePreset[], empty: string) {
  return [{ value: '', label: empty }, ...rows.map((row) => ({ value: row.id, label: row.name + ' · ' + row.skill }))]
}

export function LifeShortcuts() {
  const { region, edit } = useGrind()
  const { presets } = useLifePresets(region)
  const [picked, setPicked] = useState(presets[0]?.id ?? '')
  const template = presets.find((p) => p.id === picked) ?? presets[0]
  if (!template) return null
  return (
    <section className="panel gr-between gr-life-quick">
      <div className="row">
        <ListRestart size={16} />
        <Select
          aria-label="Life skill preset"
          value={template.id}
          onChange={setPicked}
          options={presetOptions(presets, '').slice(1)}
        />
        <span className="gr-caption">
          {template.spot} · {timeLabel(template.seconds)}
          {template.mastery ? ' · ' + template.mastery + ' mastery' : ''}
        </span>
      </div>
      <Button size="sm" onClick={() => edit({ lifePreset: template })}>
        <Plus size={14} />
        Log from preset
      </Button>
    </section>
  )
}

export function LifeSetup({
  draft,
  selected,
  editing,
  onApply,
  extraDrops,
}: {
  draft: Session
  selected?: LifePreset
  editing: boolean
  onApply: (preset: LifePreset) => void
  extraDrops: string[]
}) {
  const { presets, all, setStored, corrupt } = useLifePresets(draft.region)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [replace, setReplace] = useState('')
  const [deleting, setDeleting] = useState(false)
  const current = presets.find((p) => p.id === replace)
  const active = presets.find((p) => p.id === selected?.id)
  const next = lifePreset(draft, name, extraDrops, replace || 'draft')
  function persist(data: LifePreset[]) {
    const valid = lifePresetsSchema.safeParse(data)
    if (corrupt || !valid.success) {
      toast.error(valid.error?.issues[0]?.message ?? 'These presets could not be read.')
      return false
    }
    setStored(valid.data)
    return true
  }
  function save() {
    if (!draft.spot.trim()) {
      toast.error('Choose a route before saving a preset.')
      return
    }
    if (!name.trim()) {
      toast.error('Name your preset.')
      return
    }
    if (replace && !current) {
      toast.error('Select an existing preset or save a new one.')
      return
    }
    const record = { ...next, id: current?.id ?? crypto.randomUUID() }
    if (!persist([record, ...all.filter((row) => row.id !== record.id)])) return
    setOpen(false)
    toast.success('Life skill preset saved.')
  }
  if (corrupt)
    return (
      <p role="alert" className="gr-warning">
        Your life skill presets could not be read. Export a backup from Settings.
      </p>
    )
  return (
    <div className="gr-life-setup row">
      {!editing && !!presets.length && (
        <Select
          aria-label="Load life skill preset"
          options={presetOptions(presets, 'Load a preset…')}
          value={active?.id ?? ''}
          onChange={(id) => {
            const template = presets.find((p) => p.id === id)
            if (template) onApply(template)
          }}
        />
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          setName(active?.name ?? draft.spot.slice(0, 64))
          setReplace(active?.id ?? '')
          setOpen(true)
        }}
      >
        <BookmarkPlus size={15} />
        {presets.length ? 'Save / manage presets' : 'Save preset'}
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Life skill presets" className="gr-dialog gr-detail">
        <div className="stack">
          <p className="gr-caption">
            Save this setup for new {draft.region} sessions. Only the fields below and suggested item names carry over.
            Saving a preset leaves your session open.
          </p>
          {!!presets.length && (
            <Select
              label="Save as"
              value={replace}
              onChange={(id) => {
                setReplace(id)
                setName(presets.find((p) => p.id === id)?.name ?? draft.spot.slice(0, 64))
              }}
              options={presetOptions(presets, 'New preset')}
            />
          )}
          <Input
            label="Preset name"
            placeholder="Evening fishing"
            required
            maxLength={64}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <dl className="gr-stat-grid">
            <div>
              <dt>{next.skill} route</dt>
              <dd>{next.spot || 'Choose a route first'}</dd>
            </div>
            <div>
              <dt>Duration</dt>
              <dd>{timeLabel(next.seconds, true)}</dd>
            </div>
            <div>
              <dt>Vendor price</dt>
              <dd>{next.price ? silver(next.price) : '—'}</dd>
            </div>
            <div>
              <dt>Character</dt>
              <dd>{next.character || '—'}</dd>
            </div>
            <div>
              <dt>Class</dt>
              <dd>{next.className || '—'}</dd>
            </div>
            <div>
              <dt>Mastery</dt>
              <dd>{next.mastery || '—'}</dd>
            </div>
          </dl>
          <div className="gr-caption">
            Suggested drops (up to 12) · {next.drops.join(', ') || 'Add items to this session to include them.'}
          </div>
          {current && (
            <p className="gr-warning">
              Replacing “{current.name}” changes your saved setup for {current.spot}. Existing sessions stay unchanged.
            </p>
          )}
          <div className="gr-between">
            {current ? (
              <Button variant="ghost" onClick={() => setDeleting(true)}>
                <Trash2 size={15} />
                Delete preset
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            )}
            <Button variant="primary" disabled={!draft.spot.trim() || !name.trim()} onClick={save}>
              {current ? 'Replace preset' : 'Save preset'}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete preset?"
        description={
          'Remove “' +
          (current?.name ?? '') +
          '” from this region? Your current draft and past sessions will stay unchanged.'
        }
      >
        <div className="row">
          <Button onClick={() => setDeleting(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (!current || !persist(all.filter((row) => row.id !== current.id))) return
              setDeleting(false)
              setReplace('')
              setOpen(false)
              toast.success('Preset deleted.')
            }}
          >
            Delete preset
          </Button>
        </div>
      </Modal>
    </div>
  )
}
