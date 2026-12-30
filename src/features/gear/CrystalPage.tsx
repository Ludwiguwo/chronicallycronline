import { useCallback, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useDragReady } from './usePlannerDrag'
import { CrystalPreview } from './LoadoutPreview'
import { crystalReferenceLabel, regionalCrystalPrices } from './crystalPrices'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import clsx from 'clsx'
import { Archive, ChevronDown, ChevronRight, LockKeyhole, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Empty, Modal, Select, Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import { useSaved } from '@/lib/state'
import { compactSilver } from './railSilver'
import {
  activeCrystals,
  awakeningHeartSlots,
  numberDawnSlots,
  crystalPositions,
  crystalBonuses,
  crystalById,
  crystalError,
  duplicateCrystalSlot,
  crystalPresets,
  crystalRarity,
  crystalSlotLabel,
  crystalType,
  crystals,
  fitsCrystal,
  lockReason,
  swapCrystals,
  type Crystal,
} from './crystals'
import { describe, matches } from './stats'
import { bill, subtotal } from './pricing'
import { usePrices } from './usePrices'
import { Hint, PriceNote, SearchBox, Source, Tip, TitleRow, route, usePlanner } from './shared'
import { partPaths } from './build'
import { CrystalIcon, Usage } from './LoadoutIcons'
import { crystalList, crystalDescription, crystalHeading, crystalShare } from './crystalPicker'
import { LoadoutPanel, LoadoutStats, LoadoutTotals, PresetCost } from './LoadoutPanel'

const priceIds = crystals
  .filter((c) => c.id > 0)
  .map((c) => c.id)
  .sort((a, b) => a - b)
  .join(',')
const detail = (c: Crystal) =>
  crystalDescription(c.id) || [describe(c.stats), c.detail].filter(Boolean).join(' · ') || 'Set bonus only'

function useCrystals(standalone = false) {
  const { b, change } = usePlanner()
  const [selected, setSelected] = useState(0)
  const [query, search] = useState('')
  const [group, filter] = useState('')
  const [sort, setSort] = useState('')
  const [advance, setAdvance] = useState(standalone)
  const [hideFull, setHideFull] = useState(!standalone)
  const [showLocked, setShowLocked] = useState(true)
  const [animation, setAnimation] = useSaved('gear.crystals.animation', true)
  const [confirm, setConfirm] = useState(false)
  const prices = usePrices({ basic: priceIds, variants: '' })
  const quotes = regionalCrystalPrices(prices.book.prices, prices.region)
  const active = activeCrystals(b.crystals, b.gear, b.unlocks)
  const blocked = b.crystals.filter((id, i) => id && !active[i]).length
  const reason = (i: number) => lockReason(i, b.gear, b.unlocks)
  const type = crystalType(selected)
  const pick = (i: number) => {
    if (crystalType(i) !== type) {
      search('')
      filter('')
    }
    setSelected(i)
  }
  const edit = (id: number, index = selected) => {
    const repeat = id !== 0 && id === b.crystals[index]
    if (repeat) {
      const empty = duplicateCrystalSlot(b.crystals, index, b.gear, b.unlocks)
      if (empty === undefined) return
      index = empty
    }
    const error = crystalError(b.crystals, index, id)
    if (error) {
      toast.error(error)
      return
    }
    const next = b.crystals.toSpliced(index, 1, id)
    if (!change({ crystals: next })) return
    if (repeat) pick(index)
    else if (advance && id) {
      const indices = next
        .map((_, i) => (i + index + 1) % next.length)
        .filter((i) => !next[i] && crystalType(i) === type)
      const available = indices.find((i) => !reason(i)) ?? (reason(index) ? indices[0] : undefined)
      if (available !== undefined) pick(available)
    }
  }
  const preset = (n: number) => {
    const next = [...crystalPresets[n].ids, ...Array<number>(5).fill(0), ...b.crystals.slice(17)]
    change({ crystals: next }, crystalPresets[n].name + ' crystals loaded')
    pick(0)
  }
  return {
    selected,
    pick,
    edit,
    preset,
    query,
    search,
    group,
    filter,
    sort,
    setSort,
    advance,
    setAdvance,
    hideFull,
    setHideFull,
    showLocked,
    setShowLocked,
    animation,
    setAnimation,
    confirm,
    setConfirm,
    prices,
    quotes,
    active,
    blocked,
    reason,
    type,
    current: crystalById.get(b.crystals[selected]),
  }
}
type Plan = ReturnType<typeof useCrystals>

type BoardProps = { plan: Plan; mini?: boolean; open?: () => void }
function CrystalSocket({ plan, mini, open, i, x, y }: BoardProps & { i: number; x?: number; y?: number }) {
  const { b } = usePlanner()
  const { selected, pick, edit, reason, active, quotes } = plan
  const c = crystalById.get(b.crystals[i])
  const locked = reason(i)
  const name = crystalSlotLabel(i, b.unlocks)
  const input = { id: name, data: { index: i } }
  const movable = !!c && !locked && i !== 16
  const {
    setNodeRef: drag,
    attributes,
    listeners,
    transform,
    isDragging,
    active: source,
  } = useDraggable({ ...input, disabled: !movable })
  const from = source?.data.current?.index
  const compatible = from === undefined || crystalType(from) === crystalType(i)
  const { setNodeRef: drop, isOver } = useDroppable({ ...input, disabled: !!locked || i === 16 || !compatible })
  const connect = useCallback(
    (el: HTMLButtonElement | null) => {
      drag(el)
      drop(el)
    },
    [drag, drop],
  )
  const moving = useDragReady(isDragging)
  if (!plan.showLocked && locked && !c && selected !== i) return null
  const target = isOver && from !== i && from !== undefined && compatible
  const label = [name, c?.name ?? 'Empty', locked].filter(Boolean).join(' · ')
  const tip = c ? <CrystalPreview item={c} active={active} price={quotes[c.id]} reason={locked} /> : label
  return (
    <Tip item={!!c} text={tip}>
      <Button
        ref={connect}
        data-dragging={isDragging || undefined}
        {...(movable ? attributes : {})}
        {...listeners}
        variant="ghost"
        className={clsx(
          'gl-socket',
          i >= 12 && i <= 16 && 'is-special',
          locked && 'is-locked',
          c && 'has-crystal',
          movable && 'can-move',
          moving && 'is-dragging',
          target && 'is-target',
        )}
        style={{
          gridColumn: x ?? (i >= 17 ? i - 16 : undefined),
          gridRow: y,
          transform: CSS.Translate.toString(transform),
        }}
        aria-label={label}
        aria-pressed={moving || (i === selected && !open)}
        aria-haspopup={open ? 'dialog' : undefined}
        aria-keyshortcuts={movable ? 'Space Delete' : c ? 'Delete' : undefined}
        onClick={() => {
          pick(i)
          open?.()
        }}
        onContextMenu={(e) => {
          if (c) {
            e.preventDefault()
            edit(0, i)
          }
        }}
        onKeyDown={(e) => {
          if (!isDragging && c && (e.key === 'Delete' || e.key === 'Backspace')) {
            e.preventDefault()
            edit(0, i)
          } else listeners?.onKeyDown?.(e)
        }}
      >
        {!mini && i >= 12 && i <= 16 && (
          <span className="gl-setting" aria-hidden="true">
            {[18, 36, 54, 72, 0].map((degrees) => (
              <span key={degrees} style={{ rotate: degrees + 'deg' }} />
            ))}
          </span>
        )}
        {c ? (
          <CrystalIcon item={c} size={mini ? 28 : 40} />
        ) : (
          <img src="/gear/skills/blackspirit.png" className="gl-placeholder" alt="" />
        )}
        {locked && <LockKeyhole className="gl-lock" size={11} />}
      </Button>
    </Tip>
  )
}
function SocketBoard({ plan, mini = false, open }: BoardProps) {
  const { b, change } = usePlanner()
  const { animation, setAnimation } = plan
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], end: ['Space', 'Enter'], cancel: ['Escape'] },
    }),
  )
  const move = ({ active, over }: DragEndEvent) => {
    if (!over) return
    const to = over.data.current?.index
    const next = swapCrystals(b.crystals, active.data.current?.index, to, b.gear, b.unlocks)
    if (next !== b.crystals && change({ crystals: next })) plan.pick(to)
  }
  const socket = (i: number, x?: number, y?: number) => (
    <CrystalSocket key={i} i={i} x={x} y={y} plan={plan} mini={mini} open={open} />
  )
  return (
    <DndContext
      sensors={sensors}
      onDragEnd={move}
      collisionDetection={(args) => (args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args))}
    >
      <div className={clsx('gl-board', mini && 'gl-mini-board')}>
        <section className="gl-box">
          <div className="gl-bar">
            <span>Crystal slots</span>
            <span className="gl-counter">{b.crystals.slice(0, 17).filter(Boolean).length} / 17</span>
            {!mini && <Switch label="Animation" checked={animation} onChange={setAnimation} />}
          </div>
          <div className="gl-diagram">
            {!mini && (
              <svg viewBox="0 0 420 420" aria-hidden="true" className={animation ? 'gl-orbit' : undefined}>
                {[49.35, 69.3, 98.7, 138.6, 195.3].map((r, n) => (
                  <g key={r}>
                    <circle cx={210} cy={210} r={r} opacity={Math.max(0.1, n * 0.2)} />
                    <g transform={n % 2 ? 'rotate(45 210 210)' : undefined}>
                      <rect
                        x={210 - r}
                        y={210 - r}
                        width={2 * r}
                        height={2 * r}
                        rx={n === 4 ? 0 : 3}
                        opacity={0.1 + n * 0.2}
                        className={n < 4 ? 'gl-orbit-square' : undefined}
                        style={{
                          animationDuration: 30 * 2 ** n + 's',
                          animationDirection: n % 2 ? 'normal' : 'reverse',
                        }}
                      />
                    </g>
                  </g>
                ))}
              </svg>
            )}
            {crystalPositions.map(([i, x, y]) => socket(i, x, y))}
          </div>
        </section>
        <section className="gl-box">
          <div className="gl-bar">
            <span>Kharazad crystals</span>
            <span className="gl-counter">{b.crystals.slice(17).filter(Boolean).length} / 6</span>
          </div>
          <div className="gl-dawn">{Array.from({ length: 6 }, (_, n) => socket(17 + n))}</div>
        </section>
      </div>
    </DndContext>
  )
}

function CrystalControls({ plan }: { plan: Plan }) {
  const { b, change } = usePlanner()
  const { unlocks } = b
  const automatic = awakeningHeartSlots(b.gear.awake)
  const labels = ['Use weapon · ' + automatic, 'Heart of Karanda · 1', 'Garmoth’s Heart · 2']
  const update = (patch: Partial<typeof unlocks>) => change({ unlocks: { ...unlocks, ...patch } })
  return (
    <>
      <div className="gl-between">
        <Select
          aria-label="Apply crystal preset"
          placeholder="Load example…"
          value=""
          onChange={(v) => plan.preset(+v)}
          options={crystalPresets.map((c, i) => ({ value: String(i), label: c.name }))}
        />
        <Button variant="ghost" size="sm" onClick={() => plan.setConfirm(true)} disabled={!b.crystals.some(Boolean)}>
          Clear all
        </Button>
      </div>
      <Collapsible.Root className="gl-unlocks" defaultOpen={!!plan.blocked}>
        <Collapsible.Trigger asChild>
          <Button variant="ghost" className="gl-between">
            Socket unlocks{' '}
            <span>
              {plan.active.filter(Boolean).length} active {plan.blocked > 0 && ' · ' + plan.blocked + ' inactive'}
            </span>
            <ChevronDown size={15} />
          </Button>
        </Collapsible.Trigger>
        <Collapsible.Content className="gl-unlock-body">
          <div className="gear-fields">
            <Select
              label="Battle Fortune"
              value={String(unlocks.quest)}
              onChange={(v) => update({ quest: +v })}
              options={['None', '1 unlocked', '2 unlocked'].map((label, i) => ({ label, value: String(i) }))}
            />
            <Select
              label="Minimum Heart slots"
              value={String(unlocks.heart)}
              onChange={(v) => update({ heart: +v as 0 | 1 | 2 })}
              options={labels.map((label, i) => ({ label, value: String(i) }))}
            />
          </div>
          <div className="gl-between">
            <Check checked={unlocks.outfit} onChange={(outfit) => update({ outfit })} label="Socketed outfit" />
            <Switch checked={plan.showLocked} onChange={plan.setShowLocked} label="Show locked" />
          </div>
          <small className="muted">
            <Source id={10989}>Olvia Academy</Source> awards two Vials of Battle Fortune, formerly Kkebiwater. A Fiery
            awakening weapon opens both Heart sockets. Storm Devoured opens the left one. To plan a reform, set a
            minimum with an awakening weapon equipped. The center slot takes an Ancient Spirit crystal. Each{' '}
            <Link className="gear-source" to={partPaths.build} target="_blank" rel="noopener noreferrer">
              Kharazad, Ekleta or Apeiron accessory
            </Link>{' '}
            opens one Dawn socket.{' '}
            {unlocks.numberedDawn
              ? 'Slots unlock from left to right.'
              : 'This older preset assigns each crystal to one accessory.'}
          </small>
          {!unlocks.numberedDawn && (
            <Button
              size="sm"
              onClick={() =>
                change({
                  crystals: numberDawnSlots(b.crystals, b.gear, unlocks),
                  unlocks: { ...unlocks, numberedDawn: true },
                })
              }
            >
              Use numbered sockets
            </Button>
          )}
        </Collapsible.Content>
      </Collapsible.Root>
      {plan.blocked > 0 && <Hint>{plan.blocked} locked crystals are planned but inactive. Pricing includes them.</Hint>}
      <Modal
        open={plan.confirm}
        onOpenChange={plan.setConfirm}
        title="Clear this crystal preset?"
        description="All standard, outfit and Dawn slots will be emptied. Your unlocks stay the same."
      >
        <div className="gear-actions">
          <Button onClick={() => plan.setConfirm(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              change({ crystals: b.crystals.map(() => 0) })
              plan.setConfirm(false)
            }}
          >
            Clear all
          </Button>
        </div>
      </Modal>
    </>
  )
}

function CrystalCatalog({ plan, compact = false }: { plan: Plan; compact?: boolean }) {
  const { b } = usePlanner()
  const { selected, edit, current, quotes, group, query, search, sort, filter, setSort, hideFull, setHideFull } = plan
  const valid = crystalList.filter((c) => fitsCrystal(selected, c))
  const groups = [...new Set(valid.map(crystalHeading))]
  const shown = valid.filter(
    (c) =>
      (!group || crystalHeading(c) === group) &&
      matches(query, c.name, c.group, crystalHeading(c), detail(c), describe(c.stats)) &&
      (!hideFull || !crystalError(b.crystals, selected, c.id)),
  )
  if (sort === 'price') shown.sort((a, b) => (quotes[a.id] ?? Infinity) - (quotes[b.id] ?? Infinity))
  if (sort === 'ap')
    shown.sort((a, b) => (b.stats.ap ?? 0) + (b.stats.monster ?? 0) - (a.stats.ap ?? 0) - (a.stats.monster ?? 0))
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name))
  const sections = sort ? [''] : groups
  const locked = plan.reason(selected)
  const choice = (c: Crystal) => {
    const error = crystalError(b.crystals, selected, c.id)
    const price = quotes[c.id]
    return (
      <Tip
        item
        key={c.id}
        text={<CrystalPreview item={c} active={plan.active} slot={selected} price={price} reason={error || locked} />}
      >
        <Button
          variant="ghost"
          disabled={!!error}
          aria-pressed={c.id === current?.id}
          aria-label={c.name}
          className={'gl-cr-choice gl-rarity-' + crystalRarity(c.id)}
          onClick={() => edit(c.id)}
        >
          <CrystalIcon item={c} size={34} />
          <span className="gl-choice-title">
            <strong>{c.name}</strong>
            <small>{detail(c)}</small>
          </span>
          {compact && !error && sort !== 'price' ? (
            <Usage value={crystalShare(c.id)} />
          ) : (
            <span className={clsx('gl-quote', error && 'gear-negative')}>
              {error ? 'Group full' : price !== undefined ? silver(price, true) : '—'}
            </span>
          )}
        </Button>
      </Tip>
    )
  }
  return (
    <div className={clsx('gl-cr-catalog', compact && 'is-compact')}>
      <SearchBox placeholder="Find by name, group or effect" label="Search crystals" value={query} onChange={search} />
      <Collapsible.Root className="gl-cr-filters" defaultOpen={!compact}>
        <Collapsible.Trigger asChild>
          <Button size="sm" variant="ghost" aria-label="Filter and sort crystals">
            {group || sort ? 'Filters active' : 'Filters'}
            <ChevronDown size={13} />
          </Button>
        </Collapsible.Trigger>
        <Collapsible.Content className="gl-cols">
          <Select
            aria-label="Crystal group"
            value={group}
            onChange={filter}
            options={[{ value: '', label: 'All groups' }, ...groups.map((v) => ({ value: v, label: v }))]}
          />
          <Select
            aria-label="Sort crystals"
            value={sort}
            onChange={setSort}
            options={[
              { value: '', label: 'Default order' },
              { value: 'name', label: 'Name' },
              { value: 'price', label: 'Silver' },
              { value: 'ap', label: 'Monster AP' },
            ]}
          />
        </Collapsible.Content>
      </Collapsible.Root>
      {locked && <small className="gl-warning">{locked}. You can still plan a future crystal here.</small>}
      <div className="gl-cr-results" key={plan.type + group + query + sort}>
        {sections.map((g) => {
          const items = shown.filter((c) => !g || crystalHeading(c) === g)
          if (!items.length) return null
          return (
            <section className="gl-box" key={g}>
              {g && (
                <div className="gl-bar">
                  <span>{g}</span>
                  <span className="gl-counter">
                    {
                      b.crystals.filter((id) => {
                        const c = crystalById.get(id)
                        return c && crystalHeading(c) === g
                      }).length
                    }{' '}
                    / {items[0].max >= 17 ? '∞' : items[0].max}
                  </span>
                </div>
              )}
              {items.map(choice)}
            </section>
          )
        })}
        {!shown.length && (
          <Empty title="No compatible crystals" description="Try a different group or socket.">
            <Button
              size="sm"
              onClick={() => {
                search('')
                filter('')
                setHideFull(false)
              }}
            >
              Reset filters
            </Button>
          </Empty>
        )}
      </div>
      <div className="gl-between gl-cr-actions">
        <div className="gl-toggles">
          <Switch label="Hide unavailable crystals" checked={hideFull} onChange={setHideFull} />
          <Switch label="Advance to next empty slot" checked={plan.advance} onChange={plan.setAdvance} />
        </div>
        <Button size="sm" variant="ghost" className="gear-negative" disabled={!current} onClick={() => edit(0)}>
          <Trash2 size={15} />
          Remove
        </Button>
      </div>
    </div>
  )
}

function Cost({ plan }: { plan: Plan }) {
  const { b } = usePlanner()
  const rows = bill(b, plan.prices.book).filter((r) => r.part === 'Crystals')
  const total = subtotal(rows)
  const pending = plan.prices.loading && b.crystals.some((id) => id > 0 && plan.prices.book.prices[id] === undefined)
  const value = pending
    ? '…'
    : (!total.count ? '0' : total.count > total.missing ? compactSilver(total.value) : '—') +
      (total.missing > 0 && total.count > total.missing ? '*' : '')
  return (
    <PresetCost label="Silver cost" value={value} missing={total.missing} count={total.count} pending={pending}>
      <div className="gl-cost-items">
        {rows.map((row) => {
          const index = Number(row.key.slice(7)),
            crystal = crystalById.get(b.crystals[index])
          return (
            <div key={row.key}>
              {crystal && <CrystalIcon item={crystal} size={24} />}
              <span>
                {row.name}
                {row.source === crystalReferenceLabel ? ' · REF' : ''}
              </span>
              <b>{row.price === undefined ? '—' : silver(row.price, true)}</b>
            </div>
          )
        })}
      </div>
      {rows.some((row) => row.source === crystalReferenceLabel) && <small>REF · {crystalReferenceLabel}</small>}
      <PriceNote prices={plan.prices} />
    </PresetCost>
  )
}
function Bonuses({ plan }: { plan: Plan }) {
  return (
    <>
      {crystalBonuses(plan.active).map((s) => (
        <small className="gear-highlight" key={s.count + s.group}>
          {s.group} ×{s.count} · {describe(s.stats)}
        </small>
      ))}
    </>
  )
}
function Current({ plan }: { plan: Plan }) {
  const { b } = usePlanner()
  return (
    <div
      className={clsx('gl-selected-slot', plan.current && 'gl-rarity-' + crystalRarity(plan.current.id))}
      aria-live="polite"
    >
      <span className="gl-caption">
        Selected slot
        <span className="gl-sr-only">
          {' '}
          · {crystalSlotLabel(plan.selected, b.unlocks)} · {plan.type}
        </span>
      </span>
      <strong>{plan.current?.name ?? 'None'}</strong>
      {plan.current && <small>{detail(plan.current)}</small>}
    </div>
  )
}
export function CrystalEditor() {
  const plan = useCrystals()
  const [picker, show] = useState(false)
  return (
    <div className="gl-split">
      <div className="gl-stack">
        <SocketBoard plan={plan} open={() => show(true)} />
        <CrystalControls plan={plan} />
      </div>
      <LoadoutStats kind="crystals" quotes={plan.quotes} loading={plan.prices.loading}>
        <Cost plan={plan} />
        <Bonuses plan={plan} />
      </LoadoutStats>
      <Modal open={picker} onOpenChange={show} title="Crystal slots" className="gl-cr-picker">
        <div className="gl-cr-pick-grid">
          <aside>
            <SocketBoard plan={plan} mini />
            <Current plan={plan} />
          </aside>
          <CrystalCatalog plan={plan} compact />
        </div>
      </Modal>
    </div>
  )
}
export function CrystalPanel() {
  return <LoadoutPanel kind="crystals" editor={CrystalEditor} />
}

export default function CrystalPage() {
  const { open, library } = usePlanner()
  const plan = useCrystals(true)
  return (
    <div className="gear-layout gear-layout-crystals">
      <aside className="stack">
        <section className="panel gear-block">
          <TitleRow right={<LoadoutPanel kind="crystals" editor={CrystalEditor} toolbar />}>Crystal slots</TitleRow>
          <SocketBoard plan={plan} />
          <CrystalControls plan={plan} />
          <Button size="sm" disabled={library.builds.length < 2} onClick={() => open('apply')}>
            <Archive size={15} />
            Load saved
          </Button>
        </section>
        <section className="panel gear-block">
          <TitleRow right={<small className="muted">{plan.active.filter(Boolean).length} crystals</small>}>
            Active effects
          </TitleRow>
          <Bonuses plan={plan} />
          <LoadoutTotals kind="crystals" />
          <Cost plan={plan} />
          <Button asChild size="sm">
            <Link to={route('compare/stats')}>
              Compare presets
              <ChevronRight size={15} />
            </Link>
          </Button>
        </section>
      </aside>
      <section className="panel gear-block">
        <Current plan={plan} />
        <CrystalCatalog plan={plan} />
        <small className="muted">
          Selected tooltip effects. Group limits apply across the entire preset.{' '}
          <Source id={319}>Publisher’s crystal guide</Source> · <Source id={8972}>HAN Dawn</Source> ·{' '}
          <Source id={10451}>Wandering Origin</Source>
        </small>
      </section>
    </div>
  )
}
