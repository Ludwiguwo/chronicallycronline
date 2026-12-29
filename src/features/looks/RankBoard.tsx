import { useCallback, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import clsx from 'clsx'
import { ArrowDown, ArrowUp, Check, CircleHelp, MessageSquareText, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { classImage } from '@/lib/classes'
import { ClassChange } from './ClassChange'
import { includesQuery, newId, options } from './common'
import {
  classOf,
  dropOnSlot,
  moveByKey,
  moveSlot,
  moveTier,
  pool,
  rankOf,
  styleOf,
  tones,
  unranked,
  type TierList,
  type TierRow,
} from './tierModel'

type Change = (next: TierList) => void
type BoardProps = { list: TierList; onChange: Change; compact: boolean }

export function Portrait({ id, rank, withNote }: { id: string; rank?: number; withNote?: boolean }) {
  const name = classOf(id)
  const style = styleOf(id)
  return (
    <>
      <span className="lk-face">
        <img src={classImage(name)} alt="" draggable="false" />
        {!!rank && <span className="lk-rank">{rank}</span>}
        {withNote && <MessageSquareText aria-label="Has a note" size={16} />}
      </span>
      <span className="lk-name">{name}</span>
      {style && <span className="lk-spec">{style}</span>}
    </>
  )
}

function DragClass({
  id,
  rank,
  note,
  onMove,
  open,
}: {
  id: string
  rank?: number
  note: string
  onMove: (id: string, key: string) => void
  open: () => void
}) {
  const { attributes, listeners, setNodeRef: drag, isDragging } = useDraggable({ id })
  const { setNodeRef: drop, isOver } = useDroppable({ id: 'card:' + id, data: { target: id } })
  const ref = useCallback(
    (el: HTMLButtonElement | null) => {
      drag(el)
      drop(el)
    },
    [drag, drop],
  )
  const keydown = (event: KeyboardEvent) => {
    if (event.altKey && event.key.startsWith('Arrow')) {
      event.preventDefault()
      onMove(id, event.key)
    } else listeners?.onKeyDown?.(event)
  }
  return (
    <Button
      ref={ref}
      {...attributes}
      {...listeners}
      onKeyDown={keydown}
      aria-label={id + (note ? ' · ' + note : '')}
      title={note || id}
      data-slot={id}
      onClick={open}
      variant="ghost"
      className={clsx('lk-card', { 'lk-dragging': isDragging, 'lk-over': isOver && !isDragging })}
    >
      <Portrait id={id} rank={rank} withNote={!!note} />
    </Button>
  )
}

function Lane({ id, label, index, children }: { id: string; label: string; index: number; children: ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id: 'lane:' + id, data: { target: id, lane: true, index, label } })
  return (
    <div ref={setNodeRef} className={clsx('lk-lane', { 'lk-over': isOver })} role="group" aria-label={label}>
      {children}
    </div>
  )
}

// Pointer drags use the hovered card for ordering. Keyboard drags target lanes,
// including empty tiers. Direct Alt+arrow moves support ordering inside a lane.
const hitTest: CollisionDetection = (args) => {
  if (args.pointerCoordinates) {
    const hits = pointerWithin(args)
    const card = hits.find((hit) => String(hit.id).startsWith('card:'))
    return card ? [card] : hits
  }
  const areas = { ...args, droppableContainers: args.droppableContainers.filter((c) => c.data.current?.lane) }
  const { left, top, width, height } = args.collisionRect
  const hits = pointerWithin({ ...areas, pointerCoordinates: { x: left + width / 2, y: top + height / 2 } })
  return hits.length ? hits : closestCenter(areas)
}
const laneCoordinates: KeyboardCoordinateGetter = (e, { context }) => {
  if (!['ArrowUp', 'ArrowDown'].includes(e.code)) return
  const { over, droppableContainers, droppableRects, collisionRect } = context
  if (!over || !collisionRect) return
  const order = over.data.current?.index + (e.code === 'ArrowUp' ? -1 : 1)
  const next = droppableContainers.getEnabled().find((c) => c.data.current?.index === order)
  const rect = next && droppableRects.get(next.id)
  if (rect)
    return {
      x: rect.left + (rect.width - collisionRect.width) / 2,
      y: rect.top + (rect.height - collisionRect.height) / 2,
    }
}

function SlotEditor({
  list,
  id,
  close,
  onChange,
}: {
  list: TierList
  id: string
  close: () => void
  onChange: Change
}) {
  const start = rankOf(list, id)
  const [to, setTo] = useState(start)
  const [note, setNote] = useState(list.notes[id] || '')
  const [position, setPosition] = useState(list.rows.find((r) => r.id === start)?.slots.indexOf(id) ?? 0)
  const row = list.rows.find((r) => r.id === to)
  const others = row?.slots.filter((k) => k !== id) ?? []
  const save = () => {
    const notes = { ...list.notes }
    if (note.trim()) notes[id] = note.trim()
    else delete notes[id]
    onChange({ ...moveSlot(list, id, to, position), notes })
    close()
  }
  return (
    <Modal
      title={id}
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      description="Choose a tier and where to place this class."
    >
      <div className="stack">
        <div className="lk-two">
          <Select
            label="Tier"
            value={to}
            onChange={(v) => {
              setTo(v)
              setPosition(list.rows.find((r) => r.id === v)?.slots.filter((k) => k !== id).length ?? 0)
            }}
            options={[...list.rows.map((r) => ({ value: r.id, label: r.label })), { value: pool, label: 'Unranked' }]}
          />
          <Select
            label="Position"
            disabled={!row}
            value={String(position)}
            onChange={(v) => setPosition(Number(v))}
            options={[...others, ''].map((other, i) => ({
              value: String(i),
              label: other ? i + 1 + ' · Before ' + other : row ? i + 1 + ' · Last' : 'Auto',
            }))}
          />
        </div>
        <Input
          label="Class note"
          value={note}
          maxLength={280}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Why this position?"
        />
        <ClassChange keepEditor name={classOf(id)} />
        <div className="row lk-end">
          {start !== pool && (
            <Button
              onClick={() => {
                onChange(moveSlot(list, id, pool))
                close()
              }}
            >
              Unrank
            </Button>
          )}
          <Button onClick={save} variant="primary">
            <Check />
            Apply
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function TierSettings({
  row,
  list,
  onChange,
  close,
}: {
  row?: TierRow
  list: TierList
  onChange: Change
  close: () => void
}) {
  const [draft, setDraft] = useState<TierRow>(
    () =>
      row ?? {
        id: 'tier-' + newId(),
        label: '',
        description: '',
        color: tones[list.rows.length % tones.length],
        slots: [],
      },
  )
  const [removing, remove] = useState(false)
  const save = () => {
    const updated = { ...draft, label: draft.label.trim(), description: draft.description.trim() }
    const rows = row ? list.rows.map((r) => (r.id === updated.id ? updated : r)) : [...list.rows, updated]
    onChange({ ...list, rows })
    close()
  }
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title={row ? 'Edit tier' : 'Add tier'}
    >
      <div className="stack">
        <Input
          label="Tier name"
          maxLength={28}
          value={draft.label}
          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
          placeholder="S+ · Best in slot"
        />
        <Input
          label="Description"
          maxLength={240}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          placeholder="What does this tier mean?"
        />
        <div className="row">
          {tones.map((color) => (
            <Button
              size="icon"
              key={color}
              style={{ background: color, color: '#101216' }}
              onClick={() => setDraft({ ...draft, color })}
              aria-label={'Color ' + color}
              aria-pressed={draft.color === color}
            >
              {draft.color === color && <Check />}
            </Button>
          ))}
          <Input
            type="color"
            className="lk-color"
            value={draft.color}
            aria-label="Custom tier color"
            onChange={(e) => setDraft({ ...draft, color: e.target.value })}
          />
        </div>
        {removing && <div role="alert">Remove this tier? Its cards will return to the unranked pool.</div>}
        <div className="row lk-between">
          {row && list.rows.length > 1 && (
            <Button
              variant={removing ? 'danger' : 'ghost'}
              onClick={() => {
                if (!removing) {
                  remove(true)
                  return
                }
                onChange({ ...list, rows: list.rows.filter((r) => r.id !== draft.id) })
                close()
              }}
            >
              <Trash2 />
              {removing ? 'Confirm removal' : 'Remove tier'}
            </Button>
          )}
          <Button variant="primary" onClick={save} disabled={!draft.label.trim()}>
            <Check />
            {row ? 'Apply' : 'Add tier'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function RankBoard({ list, onChange, compact }: BoardProps) {
  const [dragging, setDragging] = useState('')
  const [editing, edit] = useState<string>()
  const [active, select] = useState('')
  const [search, find] = useState('')
  const [filter, setFilter] = useState('')
  const [announcement, announce] = useState('')
  const [help, show] = useState(false)
  const remaining = unranked(list)
  const filtered = remaining.filter((id) => includesQuery(id, search) && (!filter || styleOf(id) === filter))
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: laneCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter', 'Tab'] },
    }),
  )
  const applyMove = (id: string, next: TierList) => {
    if (next === list) return
    const row = next.rows.find((r) => r.slots.includes(id))
    if (!row) {
      find('')
      setFilter('')
    }
    onChange(next)
    announce(id + (row ? ' moved to ' + row.label + ', position ' + (row.slots.indexOf(id) + 1) : ' unranked'))
  }
  const focusSlot = (id: string) =>
    requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>('[data-slot="' + CSS.escape(id) + '"]')?.focus()
    })
  const end = ({ active, over, activatorEvent }: DragEndEvent) => {
    setDragging('')
    const id = String(active.id)
    const target = over?.data.current?.target
    if (!over || !target) return
    if (activatorEvent instanceof KeyboardEvent && rankOf(list, id) === target) return
    const rect = active.rect.current.translated
    const after = !!rect && rect.left + rect.width / 2 > over.rect.left + over.rect.width / 2
    applyMove(id, dropOnSlot(list, id, target, after))
    if (activatorEvent instanceof KeyboardEvent) focusSlot(id)
  }
  const renderCard = (id: string, rank?: number) => (
    <DragClass
      id={id}
      key={id}
      note={list.notes[id]}
      rank={rank}
      open={() => select(id)}
      onMove={(id, key) => {
        applyMove(id, moveByKey(list, id, key))
        focusSlot(id)
      }}
    />
  )
  let ordinal = 0
  return (
    <div className={clsx('lk-board', { 'lk-compact': compact })}>
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={hitTest}
        onDragStart={({ active }) => setDragging(String(active.id))}
        onDragCancel={() => setDragging('')}
        onDragEnd={end}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Press Enter for placement options. Alt and arrows move the card. Space picks it up, up and down choose a tier, space drops, Escape cancels.',
          },
          announcements: {
            onDragStart: ({ active }) => 'Picked up ' + active.id,
            onDragOver: ({ over }) =>
              over ? 'Over ' + (over.data.current?.label || over.data.current?.target) : 'Outside the board',
            onDragEnd: ({ active, over }) => (over ? 'Dropped ' + active.id : 'Canceled move'),
            onDragCancel: () => 'Move canceled',
          },
        }}
      >
        <div className="stack lk-grid-tiers">
          <div className="row lk-between">
            <span className="muted">Drag a card or select it to place it.</span>
            <Button size="sm" variant="ghost" onClick={() => show(true)}>
              <CircleHelp />
              Controls
            </Button>
          </div>
          {list.rows.map((r, i) => (
            <div key={r.id} className="panel lk-tier">
              <div
                className="lk-tier-head"
                style={{ backgroundColor: 'color-mix(in srgb, ' + r.color + ' 10%, var(--surface))' }}
              >
                <Button
                  className="lk-tier-label"
                  variant="ghost"
                  style={{ color: r.color }}
                  onClick={() => edit(r.id)}
                  aria-label={'Edit tier ' + r.label}
                >
                  {r.label}
                  <Pencil />
                </Button>
                <div className="lk-arrows">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={'Move tier ' + r.label + ' up'}
                    disabled={!i}
                    onClick={() => onChange(moveTier(list, r.id, -1))}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={'Move tier ' + r.label + ' down'}
                    disabled={i === list.rows.length - 1}
                    onClick={() => onChange(moveTier(list, r.id, 1))}
                  >
                    <ArrowDown />
                  </Button>
                </div>
              </div>
              <Lane label={r.label} id={r.id} index={i}>
                {r.description && <p className="lk-lane-note muted">{r.description}</p>}
                {r.slots.length ? (
                  r.slots.map((slot) => renderCard(slot, ++ordinal))
                ) : (
                  <span className="muted lk-drop">Drop here</span>
                )}
              </Lane>
            </div>
          ))}
          <Button size="sm" disabled={list.rows.length === 10} onClick={() => edit('new')}>
            <Plus />
            Add tier
          </Button>
        </div>
        <section className="panel lk-pool stack">
          <div className="row lk-between">
            <h3>Unranked</h3>
            <span className="lk-mini">{remaining.length}</span>
          </div>
          <div className="row lk-tools">
            <Input
              type="search"
              value={search}
              onChange={(e) => find(e.target.value)}
              placeholder="Search classes"
              aria-label="Search unranked classes"
            />
            {list.mode === 'specs' && (
              <Select
                aria-label="Specialization"
                value={filter}
                onChange={setFilter}
                options={options(['Succession', 'Awakening', 'Ascension', 'Talent'], 'All styles')}
              />
            )}
          </div>
          <Lane label="Unranked" id={pool} index={list.rows.length}>
            {filtered.length ? (
              filtered.map((id) => renderCard(id))
            ) : (
              <div className="muted lk-drop">
                {remaining.length ? 'No matches' : 'All ranked · Drop here to unrank'}
              </div>
            )}
          </Lane>
        </section>
        {typeof document !== 'undefined' &&
          createPortal(
            <DragOverlay dropAnimation={null}>
              {dragging ? (
                <div className={clsx('lk-overlay', { 'lk-compact': compact })}>
                  <div className="lk-card">
                    <Portrait id={dragging} />
                  </div>
                </div>
              ) : null}
            </DragOverlay>,
            document.body,
          )}
      </DndContext>
      {editing && (
        <TierSettings
          list={list}
          row={list.rows.find((r) => r.id === editing)}
          onChange={onChange}
          close={() => edit(undefined)}
        />
      )}
      {active && (
        <SlotEditor
          list={list}
          id={active}
          onChange={onChange}
          close={() => {
            select('')
            focusSlot(active)
          }}
        />
      )}
      <Modal open={help} onOpenChange={show} title="Moving cards">
        <div className="stack">
          <div>
            <strong>Mouse or touch</strong>
            <p>
              Drag a card into a tier. On touch, hold briefly to start dragging. Select a card for exact placement or to
              add a note.
            </p>
          </div>
          <div>
            <strong>Keyboard</strong>
            <p>
              Focus a card and press Enter for placement options. Alt + ↑ or ↓ changes tier. Alt + ← or → reorders a
              tier.
            </p>
            <p>Space picks up a card. Use ↑ or ↓ to choose a tier, then Space to place it. Escape cancels the move.</p>
          </div>
          <div>
            <strong>Tiers</strong>
            <p>
              Select the tier name to change its label, color or description. Use the arrows to change the order of
              whole tiers.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  )
}
