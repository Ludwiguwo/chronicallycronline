import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Progress, ToggleGroup } from 'radix-ui'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  LayoutDashboard,
  Pause,
  Pin,
  PinOff,
  Play,
  Settings2,
  X,
} from 'lucide-react'
import { useFloatingWindow } from './floating'
import { Button, Input, ItemIcon, Switch, Modal } from '@/components/ui'
import { BossWidget, GameWidget, TimerOptions, useBossSlots } from './TimerWidgets'
import { buffById } from '@/features/gear/consumables'
import { supplyTime } from './supplies'
import type { Spot } from '@/features/grind/catalog'
import { useRace } from './useRace'
import { ChaseWidget, RankOptions, RankWidget } from './LeagueWidget'
import { reminderStatus, type GrindClock } from '@/features/grind/clock'
import { countdown, silver } from '@/lib/format'
import { useRegion, useSaved } from '@/lib/state'
import { type Draft } from './loot'
import { combatStats, percent } from './combat'
import { goalProgress, goalNumber, type GoalKind } from './goals'
import { localDay, summarize, type JournalView } from './summary'
import {
  type Widget,
  type OverlaySettings,
  overlaySchema,
  defaultOverlay,
  widgetNames,
  accents,
  periods,
  overlayAccent,
  visibleWidgets,
} from './overlay'
import { Board } from './Board'
import './overlay.css'
const OverlayEditor = lazy(() => import('./OverlayEditor'))

export type Dashboard = {
  now: number
  seconds: number
  net: number
  hourly: number
  trashHourly: number
  draft: Draft
  clock: GrindClock
  play: () => void
  spot?: Spot
  journal: JournalView
}
function OverlaySetting({
  item,
  index,
  options,
  change,
}: {
  item: Widget
  index: number
  options: OverlaySettings
  change: (v: OverlaySettings) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item })
  const { order, hidden } = options
  const active = !hidden.includes(item)
  const name = widgetNames[item]
  return (
    <div
      ref={setNodeRef}
      className="cr-widget-option"
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 1 }}
    >
      <Button
        size="icon"
        variant="ghost"
        style={{ touchAction: 'none', cursor: 'grab' }}
        {...attributes}
        {...listeners}
        aria-label={'Drag ' + name}
      >
        <GripVertical size={16} />
      </Button>
      <span>{name}</span>
      <Button
        size="icon"
        variant="ghost"
        aria-label={'Move ' + name + ' up'}
        disabled={!index}
        onClick={() => change({ ...options, order: arrayMove(order, index, index - 1) })}
      >
        <ArrowUp size={14} />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label={'Move ' + name + ' down'}
        disabled={index === order.length - 1}
        onClick={() => change({ ...options, order: arrayMove(order, index, index + 1) })}
      >
        <ArrowDown size={14} />
      </Button>
      <Switch
        aria-label={'Show ' + name}
        checked={active}
        disabled={active && hidden.length === order.length - 1}
        onChange={() => change({ ...options, hidden: active ? [...hidden, item] : hidden.filter((h) => h !== item) })}
      />
    </div>
  )
}
export function OverlaySettingsPanel({
  options,
  change,
}: {
  options: OverlaySettings
  change: (v: OverlaySettings) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const { order } = options
  return (
    <div className="cr-widget-options">
      <ToggleGroup.Root
        type="single"
        aria-label="Overlay accent"
        value={options.color ? '' : options.accent}
        onValueChange={(v) => {
          if (v) change({ ...options, color: undefined, accent: v as OverlaySettings['accent'] })
        }}
      >
        {Object.entries(accents).map(([name, value]) => (
          <ToggleGroup.Item key={name} value={name} title={name} aria-label={name} style={{ background: value }}>
            {!options.color && options.accent === name && <Check size={16} />}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => {
          if (over && over.id !== active.id)
            change({
              ...options,
              order: arrayMove(order, order.indexOf(active.id as Widget), order.indexOf(over.id as Widget)),
            })
        }}
      >
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          {order.map((item, index) => (
            <OverlaySetting key={item} item={item} index={index} options={options} change={change} />
          ))}
        </SortableContext>
      </DndContext>
      <div className="cr-widget-option">
        <span>Full silver amounts</span>
        <Switch
          aria-label="Full silver amounts"
          checked={options.fullSilver}
          onChange={(v) => change({ ...options, fullSilver: v })}
        />
      </div>
      <TimerOptions options={options} change={change} />
      <RankOptions options={options} change={change} />
      {!options.hidden.includes('summary') && (
        <>
          <div className="cr-widget-option">
            <span>Summary during play</span>
            <Switch
              aria-label="Summary only during play"
              checked={options.summaryInSession}
              onChange={(v) => change({ ...options, summaryInSession: v })}
            />
          </div>
          <div className="cr-widget-range">
            <span>Summary period</span>
            <ToggleGroup.Root
              type="single"
              value={options.period}
              aria-label="Summary period"
              onValueChange={(v) => {
                if (v)
                  change({
                    ...options,
                    period: v as OverlaySettings['period'],
                    since: options.since || localDay(Date.now()),
                  })
              }}
            >
              {periods.map((p) => (
                <ToggleGroup.Item key={p} value={p}>
                  {p === 'since' ? 'Since' : p + 'd'}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
            {options.period === 'since' && (
              <Input
                aria-label="Summary start"
                type="date"
                max={localDay(Date.now())}
                value={options.since}
                onChange={(e) => {
                  if (e.target.value && e.target.value <= localDay(Date.now()))
                    change({ ...options, since: e.target.value })
                }}
              />
            )}
          </div>
        </>
      )}
      <Button size="sm" variant="ghost" onClick={() => change(defaultOverlay)}>
        Restore defaults
      </Button>
    </div>
  )
}
function Meter({
  name,
  value,
  target,
  kind,
  full,
}: {
  name: string
  value: number
  target: number
  kind: GoalKind
  full: boolean
}) {
  return (
    <div className="cr-meter">
      <div>
        <span>{name}</span>
        <b>
          {goalNumber(kind, value, !full)} / {goalNumber(kind, target, !full)}
        </b>
      </div>
      <Progress.Root
        className="cr-progress"
        value={Math.min(100, Math.max(0, (value / target) * 100))}
        aria-label={name}
      >
        <Progress.Indicator
          style={{ transform: 'translateX(' + Math.min(0, Math.max(-100, (value / target) * 100 - 100)) + '%)' }}
        />
      </Progress.Root>
    </div>
  )
}
function useOverlaySettings() {
  const [saved, save] = useSaved<OverlaySettings>('companion.overlay', defaultOverlay)
  const options = useMemo(() => overlaySchema.safeParse(saved).data ?? defaultOverlay, [saved])
  return { options, save }
}
export function useOverlayWidgets(metrics: Dashboard, options: OverlaySettings, preview = false) {
  const { draft, seconds, now, net, hourly, trashHourly, clock } = metrics
  const bosses = useBossSlots(now, options.followedBosses, !options.hidden.includes('boss'))
  const reminders = clock.reminders
    .filter((b) => b.enabled)
    .map((b) => ({ ...b, ...reminderStatus(b, seconds * 1000) }))
    .sort((a, b) => a.remain - b.remain)
  const used = (draft.supplies ?? [])
    .map((s, i) => ({
      name: buffById.get(s.id)!.name,
      id: 'used-' + i,
      done: false,
      remain: supplyTime(s, seconds).remaining * 1000,
    }))
    .filter((s) => s.remain > 0)
  const timers = [...used, ...reminders].sort((a, b) => a.remain - b.remain)
  const spot = metrics.spot
  const running = clock.startedAt !== null
  const showLeague = !options.hidden.includes('league') && (preview || !options.inSession || running)
  const showChase = !options.hidden.includes('chase') && (preview || !options.chaseInSession || running)
  const league = useRace(showLeague || showChase, options, now, net)
  const stats = combatStats(draft.combat, seconds)
  const progress = goalProgress(metrics)
  const showSummary = !options.hidden.includes('summary') && (preview || !options.summaryInSession || running)
  const summary = showSummary ? summarize({ ...metrics.journal, period: options.period, since: options.since }) : null
  const content: Record<Widget, ReactNode> = {
    world: <GameWidget now={now} format={options.clockFormat} style={options.clockStyle} />,
    combat: (
      <>
        <div className="cr-mini-line">
          <span>
            Level {stats.level} · +{percent(stats.exp)}
          </span>
          <b>{seconds ? percent(stats.rate) + ' / h' : '—'}</b>
        </div>
        <div className="cr-mini-line">
          <span>Next level</span>
          <b>{stats.current >= 100 ? 'Reached' : stats.remaining === null ? '—' : countdown(stats.remaining * 1000)}</b>
        </div>
        <div className="cr-mini-line">
          <span>{silver(stats.kills)} kills</span>
          <b>{seconds ? silver(stats.rateKills) + ' / h' : '—'}</b>
        </div>
      </>
    ),
    summary: summary && (
      <>
        <div className="cr-mini-line">
          <span>
            {summary.period} · {summary.runs} {summary.runs === 1 ? 'run' : 'runs'}
          </span>
          <b>{silver(summary.net, !options.fullSilver)}</b>
        </div>
        <div className="cr-mini-line">
          <span>Session time</span>
          <b>{countdown(summary.seconds * 1000)}</b>
        </div>
        {summary.top.map((row) => (
          <div key={'top' + row.name} className="cr-mini-line">
            <span title={row.name}>{row.name}</span>
            <b>{silver(row.value, !options.fullSilver)}</b>
          </div>
        ))}
        {summary.tracked.map((row) => (
          <div key={'track' + row.name} className="cr-mini-line">
            <span title={row.name}>{row.name}</span>
            <b>×{silver(row.value)}</b>
          </div>
        ))}
      </>
    ),
    league: league.standing ? <RankWidget value={league.standing} options={options} /> : <p>{league.message}</p>,
    chase: league.chase ? (
      <ChaseWidget value={league.chase} options={options} notify={running && !preview} runId={clock.runId} />
    ) : (
      <p>{league.message}</p>
    ),
    earnings: (
      <div className={options.fullSilver ? 'cr-mini-stats full' : 'cr-mini-stats'}>
        <span>
          Net silver<b>{silver(net, !options.fullSilver)}</b>
        </span>
        <span>
          Silver / h<b>{seconds ? silver(hourly, !options.fullSilver) : '—'}</b>
        </span>
        <span>
          Junk / h<b>{seconds ? silver(trashHourly, !options.fullSilver) : '—'}</b>
        </span>
      </div>
    ),
    boss: <BossWidget slots={bosses} now={now} style={options.bossStyle} />,
    loot: (
      <>
        {draft.trash > 0 && (
          <div className="cr-mini-line">
            <span>{spot?.trash?.name || 'Junk loot'}</span>
            <b>{silver(draft.trash)}</b>
          </div>
        )}
        {draft.loot.map((l, i) => (
          <div key={i} className="cr-mini-line">
            <ItemIcon id={l.id} size={22} />
            <span>{l.item}</span>
            <b>×{silver(l.quantity)}</b>
          </div>
        ))}
        {!draft.trash && !draft.loot.length && <p>No loot added</p>}
      </>
    ),
    goals: (
      <>
        {progress.mode === 'group' && <p>{progress.rounds} complete rounds</p>}
        {progress.rows.map((row) => (
          <Meter
            key={row.id}
            name={row.label + (progress.mode === 'individual' ? ' · ×' + row.completed : '')}
            kind={row.kind}
            value={row.value}
            target={row.amount}
            full={options.fullSilver}
          />
        ))}
        {!progress.rows.length && <p>No goals set</p>}
      </>
    ),
    buffs: timers.length ? (
      timers.map((r) => (
        <div key={r.id} className="cr-mini-line">
          <span>{r.name}</span>
          <b>{r.done ? 'Due' : countdown(r.remain, false)}</b>
        </div>
      ))
    ) : (
      <p>No active reminders</p>
    ),
  }
  const items = visibleWidgets(options).filter(
    (item) =>
      (item !== 'league' || showLeague) && (item !== 'chase' || showChase) && (item !== 'summary' || showSummary),
  )
  return { items, content }
}
function Dashboard({ metrics, close }: { metrics: Dashboard; close: () => void }) {
  const { draft, seconds, clock, play } = metrics
  const region = useRegion()
  const running = clock.startedAt !== null
  const { options, save } = useOverlaySettings()
  const [editing, edit] = useState(false)
  const { items, content } = useOverlayWidgets(metrics, options)
  return (
    <div className="cr-mini" style={{ '--gold': overlayAccent(options) } as React.CSSProperties}>
      <header>
        <img src="/crest.svg" alt="" width={24} height={24} />
        <div>
          {draft.spot || 'Grind timer'} <small>· {region}</small>
        </div>
        <Button
          size="icon"
          variant="ghost"
          aria-label={editing ? 'Done editing' : 'Arrange widgets'}
          onClick={() => edit(!editing)}
        >
          {editing ? <Check size={16} /> : <Settings2 size={16} />}
        </Button>
        <Button size="icon" variant="ghost" aria-label="Close overlay" onClick={close}>
          <X size={16} />
        </Button>
      </header>
      <div className="cr-mini-time">
        <strong role="timer">{countdown(seconds * 1000)}</strong>
        <Button size="sm" onClick={play} disabled={!!clock.context?.region && clock.context.region !== region}>
          {running ? (
            <>
              <Pause size={13} />
              Pause
            </>
          ) : (
            <>
              <Play size={13} />
              {clock.context || seconds ? 'Resume' : 'Start'}
            </>
          )}
        </Button>
      </div>
      {editing ? (
        <OverlaySettingsPanel options={options} change={save} />
      ) : (
        <Board options={options} content={content} items={items} />
      )}
      {!editing && options.layout === 'board' && (
        <small className="cr-board-hint">Use a window at least 680 px wide for the board.</small>
      )}
    </div>
  )
}

export function Overlay({ metrics }: { metrics: Dashboard }) {
  const { options, save } = useOverlaySettings()
  const [editing, show] = useState(false)
  const { target, opening, open, close, pip } = useFloatingWindow({
    title: 'Overlay',
    noun: 'overlay',
    bodyClass: 'cr-overlay-body',
  })
  return (
    <>
      <div className="cr-overlay-buttons">
        <Button
          onClick={() => (target ? close() : options.layout === 'board' ? void open(1040, 712) : void open(346, 410))}
          loading={opening}
          title={
            pip
              ? 'Keep a small timer and loot dashboard above other windows'
              : 'Display a small timer and loot dashboard in a separate window'
          }
        >
          {target ? (
            <>
              <PinOff size={16} />
              Close overlay
            </>
          ) : (
            <>
              <Pin size={16} />
              {pip ? 'Pin overlay' : 'Open overlay'}
            </>
          )}
        </Button>
        <Button size="icon" title="Overlay editor" aria-label="Overlay editor" onClick={() => show(true)}>
          <LayoutDashboard size={16} />
        </Button>
      </div>
      {editing && (
        <Modal open title="Overlay editor" className="cr-board-dialog" onOpenChange={show}>
          <Suspense fallback={<p role="status">Opening editor…</p>}>
            <OverlayEditor
              metrics={metrics}
              initial={options}
              cancel={() => show(false)}
              save={(value) => {
                save(value)
                show(false)
              }}
            />
          </Suspense>
        </Modal>
      )}
      {target && createPortal(<Dashboard metrics={metrics} close={close} />, target.document.body)}
    </>
  )
}
