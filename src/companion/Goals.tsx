import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Flag, GripVertical, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { Progress } from 'radix-ui'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button, Input, Modal, Select } from '@/components/ui'
import {
  goalKinds,
  goalLimits,
  goalNames,
  goalNumber,
  goalProgress,
  maxGoals,
  objectiveList,
  readObjectives,
  resetObjective,
  setObjectives,
  type GoalKind,
  type Metrics,
  type Objective,
  type RepeatMode,
} from './goals'
import type { Draft } from './loot'

const choices = goalKinds.map((value) => ({ value, label: goalNames[value] }))
const repeats = [
  { value: 'never', label: 'Once per session' },
  { value: 'individual', label: 'Repeat each goal' },
  { value: 'group', label: 'Repeat all together' },
]
function newRow(kind: GoalKind): Objective {
  return { kind, id: crypto.randomUUID(), amount: 0, baseline: 0, name: '' }
}
function GoalEditor({
  row,
  index,
  rows,
  set,
}: {
  row: Objective
  index: number
  rows: Objective[]
  set: (list: Objective[]) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id })
  const save = (o: Partial<Objective>) => set(rows.map((other, i) => (i === index ? { ...row, ...o } : other)))
  const available = choices.map((c) => ({
    ...c,
    disabled: c.value !== 'item' && rows.some((r) => r.id !== row.id && r.kind === c.value),
  }))
  return (
    <div
      ref={setNodeRef}
      className="cr-objective"
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 1 }}
    >
      <Button size="icon" variant="ghost" {...attributes} {...listeners} aria-label={'Drag goal ' + (index + 1)}>
        <GripVertical size={15} />
      </Button>
      <Select
        aria-label={'Goal type ' + (index + 1)}
        value={row.kind}
        options={available}
        onChange={(v) => save({ ...newRow(v as GoalKind), id: row.id })}
      />
      {row.kind === 'item' ? (
        <Input
          className="cr-objective-name"
          placeholder="Caphras Stone"
          required
          aria-label={'Item name ' + (index + 1)}
          list="cr-goal-choices"
          value={row.name}
          maxLength={96}
          onChange={(e) => save({ name: e.target.value, baseline: 0 })}
        />
      ) : (
        <span className="cc-note">
          {row.kind === 'silver'
            ? 'After costs and tax'
            : row.kind === 'minutes'
              ? 'Timer or manual'
              : row.kind === 'junk'
                ? 'Junk quantity'
                : 'Combat details'}
        </span>
      )}
      <Input
        className="cr-objective-value"
        type="number"
        aria-label={'Target ' + (index + 1)}
        required
        step={row.kind === 'exp' ? 0.0001 : 1}
        min={row.kind === 'exp' ? 0.0001 : 1}
        max={goalLimits[row.kind]}
        placeholder={row.kind === 'exp' ? 'EXP %' : 'Amount'}
        value={row.amount || ''}
        onChange={(e) => save({ amount: Number(e.target.value) })}
      />
      <Button
        size="icon"
        variant="ghost"
        aria-label={'Move goal ' + (index + 1) + ' up'}
        disabled={!index}
        onClick={() => set(arrayMove(rows, index, index - 1))}
      >
        <ArrowUp size={14} />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label={'Move goal ' + (index + 1) + ' down'}
        disabled={index === rows.length - 1}
        onClick={() => set(arrayMove(rows, index, index + 1))}
      >
        <ArrowDown size={14} />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label={'Remove goal ' + (index + 1)}
        onClick={() => set(rows.filter((r) => r.id !== row.id))}
      >
        <Trash2 size={14} />
      </Button>
    </div>
  )
}
export function Goals({ metrics, patch }: { metrics: Metrics; patch: (changes: Partial<Draft>) => void }) {
  const [edit, show] = useState(false)
  const [error, warn] = useState('')
  const [rows, set] = useState<Objective[]>([])
  const [repeat, cycle] = useState<RepeatMode>('never')
  const { draft, spot } = metrics
  const progress = goalProgress(metrics)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  function open() {
    const list = readObjectives(draft)
    set(list.length ? list : [newRow('silver')])
    cycle(draft.repeatGoals ?? 'never')
    warn('')
    show(true)
  }
  function clear() {
    patch(setObjectives([], 'never'))
    show(false)
  }
  function save() {
    const result = objectiveList.safeParse(rows.map((row) => ({ ...row, name: row.name.trim() })))
    if (!result.success) {
      warn('Choose a distinct target for each goal and enter a positive amount.')
      return
    }
    patch(setObjectives(result.data, repeat))
    show(false)
  }
  return (
    <section className="panel cr-goals" id="grind-goals">
      <header className="cr-block-head">
        <h2>Grind goals</h2>
        <button className="cc-more-link" type="button" onClick={open}>
          <Flag size={14} />
          {progress.rows.length ? 'Edit goals' : 'Set goals'}
        </button>
      </header>
      {!progress.rows.length && (
        <p className="cc-note">Set a silver target or track a specific drop during this session.</p>
      )}
      {progress.mode === 'group' && !!progress.rows.length && (
        <p className="cr-rounds">
          {progress.rounds} complete {progress.rounds === 1 ? 'round' : 'rounds'}
        </p>
      )}
      {progress.rows.map((row) => (
        <div className="cr-goal" key={row.id}>
          <div className="cr-goal-heading">
            <span>
              {row.met && <Check size={14} />}
              {row.label}
            </span>
            <strong title={goalNumber(row.kind, row.value) + ' / ' + goalNumber(row.kind, row.amount)}>
              {goalNumber(row.kind, row.value, true)} / {goalNumber(row.kind, row.amount, true)}
            </strong>
            <Button
              size="icon"
              variant="ghost"
              aria-label={'Reset ' + row.label + ' goal'}
              title="Start counting from the current amount"
              disabled={!row.actual}
              onClick={() => patch(resetObjective(metrics, row.id))}
            >
              <RotateCcw size={12} />
            </Button>
          </div>
          <Progress.Root
            className="cr-progress"
            value={Math.min(100, (row.value / row.amount) * 100)}
            aria-label={row.label + ' goal'}
          >
            <Progress.Indicator
              style={{ transform: 'translateX(' + Math.min(0, (row.value / row.amount - 1) * 100) + '%)' }}
            />
          </Progress.Root>
          {progress.mode === 'individual' && (
            <small>
              Completed {row.completed} {row.completed === 1 ? 'time' : 'times'}
            </small>
          )}
        </div>
      ))}
      <Modal
        open={edit}
        onOpenChange={show}
        title="Grind goals"
        className="cr-goal-dialog"
        description="Reorder up to eight objectives with the handles or arrows. Item names match your loot. Targets carry over to the next session and progress starts over."
      >
        <form
          className="cc-form-box"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <datalist id="cr-goal-choices">
            {[...new Set([...draft.loot.map((l) => l.item), ...(spot?.drops ?? []), spot?.trash?.name])]
              .filter(Boolean)
              .map((name) => (
                <option key={name}>{name}</option>
              ))}
          </datalist>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (over && over.id !== active.id)
                set(
                  arrayMove(
                    rows,
                    rows.findIndex((r) => r.id === active.id),
                    rows.findIndex((r) => r.id === over.id),
                  ),
                )
            }}
          >
            <SortableContext items={rows} strategy={verticalListSortingStrategy}>
              {rows.map((row, index) => (
                <GoalEditor key={row.id} {...{ row, index, rows, set }} />
              ))}
            </SortableContext>
          </DndContext>
          <div className="cr-goals-config">
            <Button onClick={() => set([...rows, newRow('item')])} disabled={rows.length >= maxGoals}>
              <Plus size={15} />
              Add goal
            </Button>
            <Select
              aria-label="Repeat when complete"
              options={repeats}
              value={repeat}
              onChange={(v) => cycle(v as RepeatMode)}
            />
          </div>
          {repeat !== 'never' && (
            <p className="cc-note">
              {repeat === 'group'
                ? 'Each round finishes when every goal is met. Extra amounts carry forward. Resetting one goal starts a new round and preserves other progress.'
                : 'Each goal counts its own completions. Extra amounts carry forward.'}
            </p>
          )}
          {error && (
            <p className="cc-error" role="alert">
              {error}
            </p>
          )}
          <div className="cc-form-row">
            <Button variant="ghost" onClick={clear}>
              Clear goals
            </Button>
            <Button variant="primary" type="submit">
              <Check size={16} />
              Save goals
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
