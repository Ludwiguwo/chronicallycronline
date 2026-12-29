import { useState } from 'react'
import { Backpack, PencilLine, Plus, Trash2 } from 'lucide-react'
import { Button, Input, Modal, Select, Switch } from '@/components/ui'
import { getEquipment, itemStages, weaponInfo } from './equipment'
import { rankName, type Gear } from './gear'
import { EquipmentValue } from './EquipmentValue'
import { GearIcon } from './items'
import { INVENTORY_LIMIT, LABEL_LIMIT, newCopyId, nextStep, type KeptPiece } from './inventory'

type Save = (before: KeptPiece | undefined, after: KeptPiece | undefined, track: boolean) => boolean
type Editor = { item: KeptPiece; before?: KeptPiece }

function EditPiece({
  editor,
  active,
  close,
  save,
}: {
  editor: Editor
  active: boolean
  close: () => void
  save: Save
}) {
  const { item, before } = editor
  const piece = getEquipment(item.gear)
  const [label, setLabel] = useState(item.label)
  const [stage, setStage] = useState(item.stage)
  const [cls, setClass] = useState(item.cls ?? '')
  const [tracking, setTracking] = useState(active || !before)
  const [remove, setRemove] = useState(false)
  const [conflict, setConflict] = useState(false)
  const info = weaponInfo(piece)
  const next = nextStep({ gear: item.gear, stage })
  const invalid = !label.trim() || /[\x00-\x1f\x7f]/.test(label)
  function submit() {
    const changed = { ...item, stage, label: label.trim(), cls: cls || undefined }
    if (save(before, remove ? undefined : changed, !remove && !!next && tracking)) close()
    else setConflict(true)
  }
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="enh-copy-modal"
      title={remove ? 'Delete this piece?' : before ? 'Edit inventory piece' : 'Keep simulated piece'}
      description={
        remove
          ? 'Only this copy will be removed. Setups, Agris and attempt history stay saved.'
          : 'Keep the item and its tier in this region. Simulator stacks, prices and Agris stay separate. Labels are private.'
      }
    >
      {remove ? (
        <div className="enh-item-name">
          <GearIcon piece={piece} />
          <div>
            <strong>{item.label}</strong>
            <small>
              {rankName(piece, item.stage)} {piece.name}
            </small>
          </div>
        </div>
      ) : (
        <div className="stack">
          <Input
            label="Character or item label"
            value={label}
            maxLength={LABEL_LIMIT}
            onChange={(event) => setLabel(event.currentTarget.value)}
            onFocus={(event) => event.currentTarget.select()}
            aria-invalid={invalid}
            placeholder="Character or equipment name"
          />
          <div className={info ? 'enh-form-grid' : undefined}>
            <Select
              label="Current tier"
              value={String(stage)}
              options={itemStages(piece).map((value) => ({ value: String(value), label: rankName(piece, value) }))}
              onChange={(v) => setStage(Number(v))}
            />
            {info && (
              <Select
                label="Character class"
                value={cls}
                onChange={setClass}
                options={[
                  { value: '', label: 'No class set' },
                  ...info.classes.map((name) => ({ value: name, label: name })),
                ]}
              />
            )}
          </div>
          <EquipmentValue piece={piece} stages={[{ label: 'Current', stage }]} />
          {next ? (
            <Switch
              label={'Track rolls to ' + rankName(piece, next.target)}
              checked={tracking}
              onChange={setTracking}
            />
          ) : (
            <p className="enh-hint">
              This tier can be kept and inspected. No further upgrade from {rankName(piece, stage)} is supported.
            </p>
          )}
          {next && tracking && (
            <p className="enh-hint">
              Loading this piece selects the next upgrade. Its tier will follow successes and downgrades while tracked.
            </p>
          )}
        </div>
      )}
      {conflict && <p role="alert">The inventory changed. Close this dialog and check the saved pieces.</p>}
      <div className="enh-footer-actions">
        {before && !remove && (
          <Button size="sm" variant="ghost" onClick={() => setRemove(true)}>
            <Trash2 size={15} /> Delete
          </Button>
        )}
        <Button onClick={() => (remove ? setRemove(false) : close())}>Cancel</Button>
        <Button variant={remove ? 'danger' : 'primary'} disabled={conflict || (!remove && invalid)} onClick={submit}>
          {remove ? 'Delete piece' : before ? 'Save changes' : next && tracking ? 'Keep and load' : 'Keep in inventory'}
        </Button>
      </div>
    </Modal>
  )
}

export function InventoryPanel({
  items,
  piece,
  rank,
  result,
  cls,
  active,
  load,
  save,
}: {
  items: KeptPiece[]
  piece: Gear
  rank: number
  result?: number
  cls: string
  active?: KeptPiece
  load: (item: KeptPiece) => void
  save: Save
}) {
  const [editor, edit] = useState<Editor>()
  const [search, setSearch] = useState('')
  const stages = [
    { label: result === rank - 1 ? 'Current' : 'Starting', stage: rank - 1 },
    { label: result === rank ? 'Result' : 'Target', stage: rank },
  ]
  if (result != null && !stages.some((s) => s.stage === result)) stages.push({ label: 'Result', stage: result })
  const full = items.length >= INVENTORY_LIMIT
  const term = search.trim().toLowerCase()
  const matching = term
    ? items.filter((item) => {
        const gear = getEquipment(item.gear)
        return [item.label, item.cls, rankName(gear, item.stage), gear.name].join(' ').toLowerCase().includes(term)
      })
    : items
  function keep() {
    let n = 1
    while (items.some((item) => item.label === 'Copy ' + n)) n++
    edit({
      item: {
        id: newCopyId(),
        gear: piece.id,
        stage: result ?? rank - 1,
        label: 'Copy ' + n,
        cls: cls || undefined,
      },
    })
  }
  function commit(before: KeptPiece | undefined, after: KeptPiece | undefined, track: boolean) {
    if (!save(before, after, track)) return false
    setSearch('')
    return true
  }
  return (
    <section className="panel enh-section enh-inventory">
      <div className="enh-section-head">
        <h2>
          <Backpack size={18} /> Inventory{' '}
          <small>
            {items.length} / {INVENTORY_LIMIT}
          </small>
        </h2>
        <Button size="sm" disabled={full} onClick={keep}>
          <Plus size={15} /> Keep {active ? 'copy' : result == null ? 'piece' : 'result'}
        </Button>
      </div>
      <EquipmentValue piece={piece} stages={stages} />
      {items.length > 0 ? (
        <>
          {(items.length > 5 || search) && (
            <Input
              type="search"
              aria-label="Filter inventory"
              placeholder="Find a character, tier or item"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          )}
          {matching.length ? (
            <ul className="enh-copies" aria-label="Saved inventory pieces">
              {matching.map((item) => {
                const gear = getEquipment(item.gear)
                const next = nextStep(item)
                const title = rankName(gear, item.stage) + ' ' + gear.name
                const selected = active?.id === item.id
                const inspect = () => edit({ item, before: item })
                return (
                  <li key={item.id} className={selected ? 'enh-copy-tracked' : undefined}>
                    <GearIcon piece={gear} size={32} />
                    <div className="enh-copy-info">
                      <strong>{item.label}</strong>
                      <small>
                        {title}
                        {item.cls ? ' · ' + item.cls : ''}
                      </small>
                    </div>
                    <Button
                      size="sm"
                      disabled={selected}
                      aria-label={(selected ? 'Tracking ' : next ? 'Load ' : 'View ') + item.label + ' · ' + title}
                      onClick={next ? () => load(item) : inspect}
                    >
                      {selected ? 'Tracking' : next ? 'Load' : 'View'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={'Edit ' + item.label + ' · ' + title}
                      title="Edit or delete piece"
                      onClick={inspect}
                    >
                      <PencilLine size={15} />
                    </Button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="enh-hint">No saved piece matches this search.</p>
          )}
          {full && <p className="enh-hint">Delete a piece to keep another copy.</p>}
        </>
      ) : (
        <p className="enh-hint">Keep a copy to track its tier. Load it here to resume later.</p>
      )}
      {editor && (
        <EditPiece editor={editor} active={active?.id === editor.item.id} close={() => edit(undefined)} save={commit} />
      )}
    </section>
  )
}
