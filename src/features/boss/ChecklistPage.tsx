import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Progress } from 'radix-ui'
import { taskSchema } from './schemas'
import {
  CalendarDays,
  CheckCheck,
  CircleCheckBig,
  Clock3,
  GripVertical,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import clsx from 'clsx'
import { toast } from 'sonner'
import { Button, Check, Empty, Input, Modal, PageTitle, Select, Switch } from '@/components/ui'
import { useProfile, useSaved } from '@/lib/state'
import {
  editTask,
  emptyTask,
  recordProgress,
  reorderTasks,
  restoreMissing,
  standardTasks,
  taskProgress,
  type Task,
  type TaskFields,
} from './checklist'
import {
  bossSpawns,
  calendarFor,
  day,
  minute,
  resetWindow,
  weekdays,
  weeklyResets,
  type Boss,
  type Reset,
} from './schedule'
import { BossFace, compactDuration, countdown, newLocalId, Source, useClock, useNow, wiki, type Clock } from './ui'

function readTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return standardTasks
  const ids = new Set<string>()
  const rows = raw.flatMap((item) => {
    const row = taskSchema.safeParse(item)
    if (!row.success || ids.has(row.data.id)) return []
    ids.add(row.data.id)
    return [row.data]
  })
  return !rows.length && raw.length ? standardTasks : rows
}
const options = [
  { label: 'Daily', value: 'daily' },
  ...weeklyResets.map((value, i) => ({ value, label: 'Every ' + weekdays[i] })),
]
const weeklyOrder: Reset[] = ['thursday', 'sunday', 'monday', 'tuesday', 'wednesday', 'friday', 'saturday']
const titleOf = (reset: Reset) => (reset === 'daily' ? 'Daily' : weekdays[weeklyResets.indexOf(reset)])

type Editor = { item: Task; creating: boolean }
type TaskRowProps = {
  task: Task
  value: number
  editing: () => void
  adjust: (progress: number) => void
  next?: number
  now: number
  clock: Clock
  sortable: boolean
}

function TaskRow({ task, value, editing, adjust, next, now, clock, sortable }: TaskRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !sortable,
  })
  const complete = value >= task.target
  return (
    <div
      ref={setNodeRef}
      className={clsx('bo-task', complete && 'bo-finished', isDragging && 'bo-dragging')}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      {sortable && (
        <Button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          variant="ghost"
          size="icon"
          className="bo-grab"
          aria-label={'Reorder ' + task.name}
        >
          <GripVertical size={16} />
        </Button>
      )}
      <Check aria-label={task.name} checked={complete} onChange={(checked) => adjust(checked ? task.target : 0)} />
      {task.boss && <BossFace name={task.boss} size={34} />}
      <div className="bo-grow">
        <strong>{task.name}</strong>
        {task.note && <small>{task.note}</small>}
        {next && !complete && (
          <Link to="/boss-timer" title={clock.stamp(next)} className="bo-next-link">
            <Clock3 size={12} />
            Next in {compactDuration(next - now)}
          </Link>
        )}
      </div>
      {task.target > 1 && (
        <div className="bo-task-counter">
          <Button
            variant="ghost"
            size="icon"
            disabled={value === 0}
            aria-label={'Decrease ' + task.name}
            onClick={() => adjust(value - 1)}
          >
            <Minus size={14} />
          </Button>
          <span>
            {value}/{task.target}
          </span>
          <Button
            variant="ghost"
            size="icon"
            disabled={complete}
            aria-label={'Increase ' + task.name}
            onClick={() => adjust(value + 1)}
          >
            <Plus size={14} />
          </Button>
        </div>
      )}
      <Button size="icon" variant="ghost" className="bo-edit" aria-label={'Edit ' + task.name} onClick={editing}>
        <Pencil size={15} />
      </Button>
    </div>
  )
}

function EditTask({
  editor,
  close,
  save,
  remove,
}: {
  editor: Editor
  close: () => void
  save: (fields: TaskFields) => void
  remove: () => void
}) {
  const { item, creating } = editor
  const [name, setName] = useState(item.name)
  const [note, setNote] = useState(item.note)
  const [reset, setReset] = useState<Reset>(item.reset)
  const [count, setCount] = useState(String(item.target))
  const [deleting, setDeleting] = useState(false)
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Enter a task name.')
      return
    }
    save({ name, note, reset, target: Number(count) })
  }
  return (
    <Modal
      title={deleting ? 'Delete this task?' : creating ? 'Add task' : 'Edit task'}
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={deleting ? item.name : 'Use a target above one for repeatable quests or weekly attempts.'}
    >
      {deleting ? (
        <div className="row bo-end">
          <Button onClick={() => setDeleting(false)}>Cancel</Button>
          <Button variant="danger" onClick={remove}>
            Delete task
          </Button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit}>
          <Input
            label="Task name"
            placeholder="Guild missions"
            maxLength={70}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />
          <Input
            label="Notes (optional)"
            placeholder="Where to go or what to collect"
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="bo-task-fields">
            <Select label="Resets" value={reset} options={options} onChange={(v) => setReset(v as Reset)} />
            <Input
              label="Target"
              type="number"
              min={1}
              max={99}
              step={1}
              required
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>
          {!creating && reset !== item.reset && (
            <p className="bo-note">Changing the reset day clears this task’s progress.</p>
          )}
          <div className="bo-between">
            {!creating && (
              <Button variant="ghost" aria-label="Delete task" size="icon" onClick={() => setDeleting(true)}>
                <Trash2 size={16} />
              </Button>
            )}
            <div className="row bo-to-end">
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {creating ? 'Add task' : 'Save changes'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  )
}

function TaskGroup({
  tasks,
  reset,
  clock,
  now,
  hidden,
  nextSpawns,
  edit,
  update,
  sort,
  add,
}: {
  tasks: Task[]
  reset: Reset
  clock: Clock
  now: number
  hidden: boolean
  nextSpawns: Map<Boss, number>
  edit: (task: Task) => void
  update: (item: Task, n: number) => void
  sort: (ids: string[], from: string, to: string) => void
  add: () => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const { start, next } = resetWindow(clock.region, now, reset)
  const todo = tasks.filter((item) => taskProgress(item, start) < item.target)
  const shown = hidden ? todo : tasks
  const ids = shown.map((task) => task.id)
  const done = tasks.length - todo.length
  const daily = reset === 'daily'
  return (
    <section className="panel bo-task-group">
      <div className="bo-task-head">
        <div className="bo-between">
          <h2 className="bo-line">
            {daily ? <Clock3 size={18} /> : <CalendarDays size={18} />}
            {daily ? 'Daily tasks' : titleOf(reset) + ' weeklies'}
          </h2>
          <span className={clsx('bo-completed', done === tasks.length && 'bo-positive')}>
            {done} / {tasks.length} done
          </span>
        </div>
        <Progress.Root
          className="bo-progress"
          aria-label={titleOf(reset) + ' checklist progress'}
          value={done}
          max={tasks.length}
        >
          <Progress.Indicator style={{ width: (100 * done) / tasks.length + '%' }} />
        </Progress.Root>
        <div className="bo-between bo-reset">
          <span>
            Resets in <strong>{countdown(next - now)}</strong>
          </span>
          <time title={clock.zone} dateTime={new Date(next).toISOString()}>
            {clock.when(next, now)}
          </time>
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="bo-done-note">
          <CheckCheck size={19} />
          All caught up until reset.
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (over && over.id !== active.id) sort(ids, String(active.id), String(over.id))
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            {shown.map((task) => (
              <TaskRow
                key={task.id}
                sortable={shown.length > 1}
                task={task}
                value={taskProgress(task, start)}
                now={now}
                next={task.boss ? nextSpawns.get(task.boss) : undefined}
                clock={clock}
                editing={() => edit(task)}
                adjust={(value) => update(task, value)}
              />
            ))}
          </SortableContext>
        </DndContext>
      )}
      <Button className="bo-task-add" variant="ghost" size="sm" onClick={add}>
        <Plus size={15} />
        Add {daily ? 'daily task' : 'weekly task'}
      </Button>
    </section>
  )
}

export default function ChecklistPage() {
  const clock = useClock()
  const profile = useProfile()
  const now = useNow()
  const { region } = clock
  const { resetZone } = calendarFor(region)
  const [raw, setRaw] = useSaved<Task[]>('boss:checklist:' + region, standardTasks)
  const tasks = useMemo(() => readTasks(raw), [raw])
  function setTasks(update: (list: Task[]) => Task[]) {
    setRaw((previous) => update(readTasks(previous)))
  }
  const [hidden, setHidden] = useSaved<boolean>('boss:hide-done', false)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [resetting, setResetting] = useState(false)
  const slot = Math.floor(now / minute)
  const nextSpawns = useMemo(() => {
    const next = new Map<Boss, number>()
    for (const row of bossSpawns(region, slot * minute + 1, slot * minute + 8 * day)) {
      if (!next.has(row.name)) next.set(row.name, row.at)
    }
    return next
  }, [region, slot])
  const serverTime = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone: resetZone,
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short',
      }),
    [resetZone],
  )
  const missing = standardTasks.filter((task) => !tasks.some((t) => t.id === task.id)).length
  const add = (reset: Reset) => setEditor({ item: emptyTask(newLocalId(), reset), creating: true })
  const save = (fields: TaskFields) => {
    if (!editor) return
    if (editor.creating) setTasks((old) => [...old, editTask(editor.item, fields)])
    else setTasks((old) => old.map((t) => (t.id === editor.item.id ? editTask(t, fields) : t)))
    setEditor(null)
  }
  function update(item: Task, value: number) {
    const start = resetWindow(region, Date.now(), item.reset).start
    setTasks((old) => old.map((t) => (t.id === item.id ? recordProgress(t, start, value) : t)))
  }
  function section(reset: Reset) {
    const items = tasks.filter((t) => t.reset === reset)
    if (!items.length) return null
    return (
      <TaskGroup
        key={reset}
        tasks={items}
        reset={reset}
        clock={clock}
        now={now}
        hidden={hidden}
        nextSpawns={nextSpawns}
        edit={(item) => setEditor({ item, creating: false })}
        update={update}
        add={() => add(reset)}
        sort={(ids, from, to) => setTasks((old) => reorderTasks(old, ids, from, to))}
      />
    )
  }
  const anyProgress = tasks.some((t) => taskProgress(t, resetWindow(region, now, t.reset).start) > 0)
  const hasThursday = tasks.some((t) => t.reset === 'thursday')
  const left = tasks.some((t) => t.reset === 'daily' || (t.reset === 'sunday' && hasThursday))
  const right = weeklyOrder.filter((reset) => reset !== 'sunday' || !hasThursday)
  return (
    <>
      <PageTitle
        title="Checklist"
        description={'PC ' + region + ' · Server time ' + serverTime.format(now) + ' · Tasks reset at server midnight.'}
        actions={
          <>
            <Switch label="Hide completed" checked={hidden} onChange={setHidden} />
            <Button variant="primary" onClick={() => add('daily')}>
              <Plus size={16} />
              Add task
            </Button>
          </>
        }
      />
      <div className="stack">
        {tasks.length ? (
          <div className="bo-task-layout">
            {left && (
              <div className="stack">
                {section('daily')}
                {hasThursday && section('sunday')}
              </div>
            )}
            {tasks.some((t) => right.includes(t.reset)) && <div className="stack">{right.map(section)}</div>}
          </div>
        ) : (
          <div className="panel">
            <Empty title="Your checklist is empty" description="Add a task or restore the suggested activities.">
              <Button onClick={() => add('daily')}>Add task</Button>
            </Empty>
          </div>
        )}
        <div className="bo-between bo-task-foot">
          <span className="bo-line">
            <CircleCheckBig size={16} />
            {profile ? 'Synced with your account' : 'Saved on this device'} · {clock.zone.replaceAll('_', ' ')} display
            time
          </span>
          <div className="row">
            {missing > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setTasks(restoreMissing)}>
                Restore missing tasks ({missing})
              </Button>
            )}
            {anyProgress && (
              <Button size="sm" variant="ghost" onClick={() => setResetting(true)}>
                <RotateCcw size={14} />
                Clear progress
              </Button>
            )}
            <Source url={wiki(15)}>Quest guide</Source>
          </div>
        </div>
      </div>
      {editor && (
        <EditTask
          editor={editor}
          close={() => setEditor(null)}
          save={save}
          remove={() => {
            setTasks((old) => old.filter((t) => t.id !== editor.item.id))
            setEditor(null)
          }}
        />
      )}
      <Modal
        title="Clear current progress?"
        open={resetting}
        onOpenChange={setResetting}
        description={
          'This clears daily and weekly checkmarks for ' + region + '. Your tasks, notes and targets stay in place.'
        }
      >
        <div className="row bo-end">
          <Button onClick={() => setResetting(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              setTasks((old) => old.map((t) => ({ ...t, period: null, progress: 0 })))
              setResetting(false)
            }}
          >
            Clear progress
          </Button>
        </div>
      </Modal>
    </>
  )
}
