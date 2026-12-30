import RailFlyout, { type RailPosition } from './RailFlyout'
import { FaBook } from 'react-icons/fa6'
import { Fragment, useMemo, useState, type PointerEvent } from 'react'
import { Tabs, ToggleGroup, Tooltip } from 'radix-ui'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { usePlannerSortable } from './usePlannerDrag'
import { ArrowUpToLine, ChartNoAxesColumnIncreasing, Coins, GripVertical, Star } from 'lucide-react'
import { Button, ItemIcon } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { SearchBox, usePlanner } from './shared'
import { favoriteOrder, filterStats, formatStat, railStats, statRowKey, statTooltip, type StatRow } from './railModel'
import { railCaps, type Tier, type WarMode } from './railCaps'
import RailMasteryMenu from './RailMasteryMenu'
import RailSilver from './RailSilverPanel'
import './stats-rail.css'

function Breakdown({
  row,
  tip: { parts, value, minimum },
  position,
}: {
  row: StatRow
  tip: ReturnType<typeof statTooltip>
  position?: RailPosition
}) {
  return (
    <RailFlyout position={position}>
      <header>
        <span>{row.name}</span>
        <strong>{formatStat(value, row.unit)}</strong>
      </header>
      <div className="gear-rail-parts" data-wide={parts.length > 14 || undefined}>
        {parts.map((part) => (
          <div key={part.name} data-grade={part.grade}>
            <span className="gear-rail-symbol" data-art={!!(part.icon || part.image) || undefined} aria-hidden>
              {part.icon ? (
                <ItemIcon id={part.icon} size={16} />
              ) : part.image ? (
                <img width={16} height={16} alt="" src={part.image} />
              ) : (
                part.name === 'Journals & Quests' && <FaBook size={11} />
              )}
            </span>
            <span className="gear-rail-source" title={part.name}>
              {part.name}
            </span>
            {part.detail && <span className="gear-rail-sr"> ({part.detail})</span>}
            {part.count > 1 && <small>×{part.count}</small>}
            <b data-negative={part.value < 0 || undefined}>{formatStat(part.value, row.unit)}</b>
          </div>
        ))}
      </div>
      {minimum !== undefined && (
        <footer>
          Minimum gathering time<strong>{formatStat(minimum, row.unit)}</strong>
        </footer>
      )}
    </RailFlyout>
  )
}

// Keep the breakdown beside the pointer when it fits. The normal Radix
// side placement leaves a direct route into long, scrollable panels.
function statPosition(event: PointerEvent<HTMLButtonElement>, count: number): RailPosition | undefined {
  const { clientX: x, clientY: y, currentTarget, pointerType } = event
  if (pointerType !== 'mouse') return
  const columns = count > 14 && window.innerWidth >= 485 ? 2 : 1
  const width = 220 * columns
  const right = x + width + 20 <= window.innerWidth
  if (!right && x < width + 15) return
  const height = 30 + 25 * Math.ceil(count / columns)
  const bottom = y + height + 20 <= window.innerHeight
  if (!bottom && y - height < 15) return
  const rect = currentTarget.getBoundingClientRect()
  return {
    side: bottom ? 'bottom' : 'top',
    sideOffset: bottom ? y + 10 - rect.bottom : rect.top - y + 5,
    alignOffset: rect.right - (right ? x + 10 + width : x - 5),
  }
}

type ToggleFavorite = (name: string) => void
function StatButton({ row, favorite, toggle }: { row: StatRow; favorite: boolean; toggle: ToggleFavorite }) {
  const [position, setPosition] = useState<RailPosition>()
  const tip = useMemo(() => statTooltip(row), [row])
  return (
    <Tooltip.Root disableHoverableContent={!!position}>
      <Tooltip.Trigger asChild>
        <Button
          variant="ghost"
          className="gear-rail-stat"
          aria-pressed={favorite}
          onPointerMove={(e) => setPosition(statPosition(e, tip.parts.length + (tip.minimum !== undefined ? 2 : 0)))}
          onFocus={() => setPosition(undefined)}
          onClick={() => toggle(statRowKey(row))}
        >
          <span>{row.name}</span>
          <Star size={14} fill={favorite ? 'currentColor' : 'none'} aria-hidden />
          <b>{formatStat(row.value, row.unit)}</b>
        </Button>
      </Tooltip.Trigger>
      <Breakdown row={row} tip={tip} position={position} />
    </Tooltip.Root>
  )
}

function FavoriteRow({ row, toggle }: { row: StatRow; toggle: ToggleFavorite }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    usePlannerSortable({
      id: statRowKey(row),
    })
  return (
    <div
      ref={setNodeRef}
      className="gear-rail-favorite"
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 1 : undefined }}
    >
      <Button
        ref={setActivatorNodeRef}
        variant="ghost"
        size="icon"
        {...attributes}
        {...listeners}
        aria-label={'Move ' + row.name}
      >
        <GripVertical size={15} aria-hidden />
      </Button>
      <StatButton row={row} favorite toggle={toggle} />
    </div>
  )
}

const emptyFavorites: string[] = []
export function RailStatList() {
  const { b, summary } = usePlanner()
  const [query, search] = useState('')
  const [saved, save] = useSaved<string[]>('gear.rail.favorites', emptyFavorites)
  const favorites = favoriteOrder(saved)
  const groups = useMemo(() => railStats(b, summary), [b, summary])
  const { visible, pinned } = filterStats(groups, query, favorites)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const toggle: ToggleFavorite = (name) =>
    save(favorites.includes(name) ? favorites.filter((n) => n !== name) : [...favorites, name])
  function move({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = favorites.indexOf(String(active.id)),
      to = favorites.indexOf(String(over.id))
    if (from >= 0 && to >= 0) save(arrayMove(favorites, from, to))
  }
  return (
    <>
      <div className="gear-rail-card gear-rail-tools">
        <RailMasteryMenu />
        <SearchBox placeholder="Search for Stats" value={query} onChange={search} />
      </div>
      {!!pinned.length && (
        <section className="gear-rail-card" aria-label="Favorites">
          <h3 className="gear-rail-label">Favorites</h3>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
            <SortableContext items={pinned.map(statRowKey)} strategy={verticalListSortingStrategy}>
              {pinned.map((row) => (
                <FavoriteRow key={statRowKey(row)} row={row} toggle={toggle} />
              ))}
            </SortableContext>
          </DndContext>
        </section>
      )}
      {visible.map((group) => (
        <section className="gear-rail-card" key={group.name} aria-label={group.name}>
          <h3 className="gear-rail-label">{group.name}</h3>
          {group.rows.map((row) => (
            <StatButton
              key={statRowKey(row)}
              row={row}
              favorite={favorites.includes(statRowKey(row))}
              toggle={toggle}
            />
          ))}
        </section>
      ))}
      {!visible.length && (
        <span className="gear-rail-sr" role="status">
          No matching stats
        </span>
      )}
    </>
  )
}

type Limits = { mode: WarMode; tier: Tier }
export function RailLimits({ limits, change }: { limits: Limits; change: (v: Limits) => void }) {
  const { b, summary } = usePlanner()
  const { mode, tier } = limits
  const { rows, extraPvp, met } = railCaps(b, summary, mode, tier)
  return (
    <>
      <div className="gear-rail-card gear-rail-tools">
        <ToggleGroup.Root
          type="single"
          className="gear-rail-toggle"
          value={mode}
          aria-label="War type"
          onValueChange={(value) => {
            if (value) change({ mode: value as WarMode, tier: 'Tier 1' })
          }}
        >
          {['Nodewar', 'Siege'].map((name) => (
            <ToggleGroup.Item key={name} value={name}>
              {name}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        <ToggleGroup.Root
          type="single"
          className="gear-rail-toggle"
          value={tier}
          aria-label="Tier"
          onValueChange={(value) => {
            if (value) change({ mode, tier: value as Tier })
          }}
        >
          {['Tier 1', 'Tier 2'].map((name) => (
            <ToggleGroup.Item key={name} value={name}>
              {name}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>
      <section className="gear-rail-card" aria-label="Stat Limits">
        <h3 className="gear-rail-label">
          Stat Limits{' '}
          <span aria-live="polite">
            {met} / {rows.length} met
          </span>
        </h3>
        <table className="gear-rail-limits" aria-label={mode + ' ' + tier + ' stat limits'}>
          <thead>
            <tr>
              <th scope="col">
                <span className="gear-rail-sr">Stat</span>
              </th>
              <th scope="col">Required</th>
              <th scope="col">Yours</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <Fragment key={row.label + (row.type ?? '')}>
                <tr>
                  <th scope="row">
                    {row.label}
                    {row.type && <small>{row.type}</small>}
                  </th>
                  <td>{formatStat(row.required, row.unit)}</td>
                  <td>
                    <span data-met={row.yours >= row.required}>{formatStat(row.yours, row.unit)}</span>
                  </td>
                </tr>
                {i === 1 && (
                  <tr className="gear-rail-pvp">
                    <th colSpan={2} scope="row">
                      + Extra AP Against Adventurers
                    </th>
                    <td>{formatStat(extraPvp)}</td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}

const tabs = [
  ['Stats', ChartNoAxesColumnIncreasing],
  ['Silver', Coins],
  ['Caps', ArrowUpToLine],
] as const

export default function StatsRail() {
  const { b } = usePlanner()
  const life = b.kind === 'life'
  const [limits, change] = useState<Limits>({ mode: 'Nodewar', tier: 'Tier 1' })
  const [tab, setTab] = useState('Stats')
  // Silver stays selected between combat and life builds. Leaving Caps
  // for a life build resets the tab on both sides of that transition.
  if (life && tab === 'Caps') setTab('Stats')
  return (
    <Tooltip.Provider delayDuration={100} skipDelayDuration={0}>
      <Tabs.Root value={tab} onValueChange={setTab} className="gear-rail">
        <Tabs.List className="gear-rail-tabs" aria-label="Build details">
          {tabs
            .filter(([name]) => !life || name !== 'Caps')
            .map(([name, Icon]) => (
              <Tabs.Trigger key={name} value={name}>
                <Icon size={16} aria-hidden />
                {name}
              </Tabs.Trigger>
            ))}
        </Tabs.List>
        <Tabs.Content className="gear-rail-panel" value="Stats">
          <RailStatList />
        </Tabs.Content>
        <Tabs.Content className="gear-rail-panel" value="Silver">
          <RailSilver />
        </Tabs.Content>
        {!life && (
          <Tabs.Content className="gear-rail-panel" value="Caps">
            <RailLimits limits={limits} change={change} />
          </Tabs.Content>
        )}
      </Tabs.Root>
    </Tooltip.Provider>
  )
}
