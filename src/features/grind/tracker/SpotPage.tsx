import Nav from '../Nav'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ContextMenu, Popover } from 'radix-ui'
import { FaChevronRight, FaChevronLeft, FaPenToSquare } from 'react-icons/fa6'
import {
  FaArrowDown,
  FaBoxOpen,
  FaArrowUp,
  FaChartPie,
  FaClock,
  FaCoins,
  FaDesktop,
  FaFileCsv,
  FaFilter,
  FaList,
  FaPlus,
  FaStar,
  FaRegStar,
  FaTrash,
  FaVideo,
  FaNoteSticky,
  FaXmark,
} from 'react-icons/fa6'
import { Line, LineChart, Tooltip as ChartTip, ResponsiveContainer } from 'recharts'
import { toast } from 'sonner'
import { download } from '@/lib/download'
import { useGrind } from '../state'
import { dateLabel } from '../common'
import { activeActivity, exportCSV, type Session } from '../session'
import { averageDrop } from './analytics'
import { Action, ClassArt, ItemArt, Pager, Sheet, Tick, Tip } from './controls'
import { abbreviated, activeBuffs, ago, allRuns, filterRuns, hasFilters, number, runTime, specShort } from './stats'
import {
  bySpotId,
  belongsTo,
  favoriteKey,
  icons,
  modePath,
  trackerRoot,
  type TrackerSpot,
  type TrackerDrop,
} from './locations'
import { useLibrary } from './Navigation'
import { useTrackerPrices } from './usePrices'
import { rowTotals, type HistoryDrop } from './entry'
import { bonusSamples, sharedTable, type SharedBreakdowns } from './sharedSpot'
import { SessionDuration, SessionMenu } from './Summary'
import { BuffIcon } from './BuffGrid'
import { activeEffects, type DropBuff } from './rate'
import { PriceDialog } from './PriceDialog'
import Filters from './Filters'
import SpotAnalytics from './SpotAnalytics'
import './spot.css'

function RunCard({ title, value, points }: { title: string; value: number; points: { at: number; value: number }[] }) {
  return (
    <div className="gt-run-card">
      <div>
        <p>{title}</p>
        <b data-empty={!points.length}>{points.length ? number(value) : '—'}</b>
      </div>
      {points.length > 1 && (
        <div className="gt-run-trend">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={points} margin={{ top: 4, left: 0, right: 0, bottom: 3 }}>
              <Line
                dataKey="value"
                type="monotone"
                stroke="var(--mode)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 3 }}
                isAnimationActive={false}
              />
              <ChartTip
                content={({ active, payload }) => {
                  const d = payload?.[0]?.payload
                  return active && d ? (
                    <div className="gt-tip">
                      {dateLabel(d.at, true)}
                      <br />
                      {title} · {number(d.value)}
                    </div>
                  ) : null
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
function effects(row: Session) {
  const keys = activeBuffs(row)
  return activeEffects(row.tracker ?? {}).filter((b) => keys.has(b.id))
}
function RunBuffs({ row }: { row: Session }) {
  const active = effects(row)
  return (
    <div className="gt-run-effects">
      <Tip
        text={
          <>
            Drop Rate {number(row.dropRate, 3)}%<br />
            {row.tracker?.amount !== undefined && <>Drop Amount {number(row.tracker.amount, 2)}%</>}
            {row.tracker?.crystalName && <div>{row.tracker.crystalName}</div>}
          </>
        }
      >
        <div className="gt-session-rate">
          <div>
            <span>R:</span> {number(row.dropRate, 2)}%
          </div>
          {!!row.tracker?.additionalAmount && (
            <div>
              <span>A:</span> {number(row.tracker.additionalAmount, 2)}%
            </div>
          )}
        </div>
      </Tip>
      {active.slice(0, 4).map((b) => (
        <BuffIcon key={b.id} buff={b} />
      ))}
      {active.length > 4 && (
        <Tip
          text={active.slice(4).map((b) => (
            <div key={b.id}>{b.name}</div>
          ))}
        >
          <small>+{active.length - 4}</small>
        </Tip>
      )}
    </div>
  )
}
function OtherItems({ rows }: { rows: HistoryDrop[] }) {
  const [pinned, pin] = useState(false)
  const amount = rows.reduce((v, r) => v + r.value, 0)
  const detail = (
    <div className="gt-extra-loot">
      <b>Removed and extra items</b>
      <p>These items are outside the current drop list. They still count in the session total.</p>
      <ul>
        {rows.map(({ drop, quantity, value }) => (
          <li key={drop.key}>
            <ItemArt item={drop} size={26} tip={false} />
            <span>
              {drop.name}
              {pinned && <small>{number(value)} silver</small>}
            </span>
            <b>{number(quantity)}</b>
          </li>
        ))}
      </ul>
      <footer>
        Silver <b>{abbreviated(amount, 2, true)}</b>
      </footer>
    </div>
  )
  return (
    <Popover.Root open={pinned} onOpenChange={pin}>
      <Tip text={detail}>
        <Popover.Trigger
          className="gt-extra-count"
          aria-label={'See ' + rows.length + ' removed or extra item' + (rows.length === 1 ? '' : 's')}
        >
          <FaBoxOpen />+{rows.length}
        </Popover.Trigger>
      </Tip>
      <Popover.Portal>
        <Popover.Content
          className="gt-skin gt-extra-detail"
          aria-label="Removed and extra items"
          align="end"
          side="top"
          sideOffset={7}
          collisionPadding={8}
        >
          <Popover.Close aria-label="Close">
            <FaXmark />
          </Popover.Close>
          {detail}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
type SessionRow = ReturnType<typeof rowTotals>['entries'][number]
const sortable: Record<string, (r: SessionRow) => number> = {
  'Time ago': (r) => r.run.date,
  Time: (r) => r.run.seconds,
  Agris: (r) => r.run.agris,
  Mastery: (r) => r.run.mastery,
  Energy: (r) => r.run.energy,
  'Silver/hr': (r) => r.summary.hourly,
  'Total Cost': (r) => r.summary.net,
  'EXP gained': (r) => r.run.exp,
}
export default function SpotPage({ id }: { id: string }) {
  const custom = useLibrary()
  const spot = bySpotId.get(id) ?? custom.find((s) => s.id === id)
  return spot ? (
    <PrivateRoom key={spot.id} spot={spot} custom={custom} />
  ) : (
    <div className="gt-page">
      <h1>Spot unavailable</h1>
      <Nav active="sessions" />
      <p>This spot isn’t in your current region or library.</p>
      <Action asChild>
        <Link to={modePath('pve')}>Summary</Link>
      </Action>
    </div>
  )
}
function PrivateRoom({ spot, custom }: { spot: TrackerSpot; custom: TrackerSpot[] }) {
  const { edit, regional, region, favorites, toggleFavorite, save } = useGrind()
  const prices = useTrackerPrices(region)
  const history = useMemo(() => regional.filter((row) => belongsTo(row, spot)), [regional, spot])
  return (
    <SpotRoom
      key={region}
      spot={spot}
      history={history}
      personal={{ edit, save, prices, custom, favorites, toggleFavorite }}
    />
  )
}

type PersonalAccess = Pick<ReturnType<typeof useGrind>, 'edit' | 'save' | 'favorites' | 'toggleFavorite'> & {
  prices: ReturnType<typeof useTrackerPrices>
  custom: TrackerSpot[]
}
type SharedAccess = {
  name: string
  back: string
  open: (id: string) => void
  breakdowns: SharedBreakdowns
}
type RoomProps = { spot: TrackerSpot; history: Session[] } & (
  { personal: PersonalAccess; shared?: never } | { personal?: never; shared: SharedAccess }
)
// Only the private wrapper supplies mutation handlers or personal market data.
export function SpotRoom({ spot, history, personal, shared }: RoomProps) {
  const [params, setParams] = useSearchParams()
  const [season, setSeason] = useState(false),
    [current, setCurrent] = useState(false)
  const [filtering, setFiltering] = useState(false),
    [filter, setFilter] = useState(allRuns),
    [analytics, setAnalytics] = useState(false)
  const [price, setPrice] = useState<TrackerDrop>()
  const [expanded, expand] = useState(false)
  const [page, setPage] = useState(1),
    [limit, setLimit] = useState(15)
  const [{ key, dir }, sort] = useState({ key: '', dir: -1 })
  const [selected, select] = useState<Set<string>>(new Set())
  const [removing, remove] = useState(false)
  const prices = personal?.prices
  const pve = spot.mode === 'pve',
    life = spot.mode === 'life',
    agris = pve || life
  const star = favoriteKey(spot),
    favorite = personal?.favorites.includes(star)
  const add = () => personal?.edit({ trackerSpot: spot.id, mode: spot.mode, spot: spot.name, season })
  const launched = useRef(false)
  useEffect(() => {
    if (!personal || !params.has('add')) {
      launched.current = false
      return
    }
    if (launched.current) return
    launched.current = true
    add()
    const next = new URLSearchParams(params)
    next.delete('add')
    setParams(next, { replace: true })
  }, [params])
  const hasBonuses = !!personal || history.some((row) => row.tracker?.buffs !== undefined)
  const original = useMemo(
    () => filterRuns(personal ? history : bonusSamples(history, filter), filter),
    [history, filter, !!personal],
  )
  const byId = useMemo(() => new Map(original.map((r) => [r.id, r])), [original])
  const runs = useMemo(
    () => (prices && current ? original.map((row) => prices.book.current(row, spot)) : original),
    [current, prices?.book, original, spot],
  )
  const breakdowns = shared?.breakdowns
  const [showExtra, setExtra] = useState(false)
  const table = useMemo<ReturnType<typeof sharedTable> | ReturnType<typeof rowTotals>>(
    () => (breakdowns ? sharedTable(spot, runs, breakdowns) : rowTotals(runs, spot, season, expanded)),
    [runs, spot, season, expanded, breakdowns],
  )
  const { columns, entries } = table
  const other = 'extras' in table && table.extraKeys.size ? table : undefined
  const visibleColumns = other && !showExtra ? columns.filter((d) => !other.extraKeys.has(d.key)) : columns
  const buffs = useMemo(
    () =>
      [...new Map(history.flatMap((row) => effects(row).map((b) => [b.id, b] as const))).values()].map(
        (b: DropBuff) => ({ key: b.id, name: b.name, icon: <BuffIcon buff={b} size={38} tip={false} /> }),
      ),
    [history],
  )
  const stats = useMemo(() => {
    let net = 0,
      seconds = 0,
      trash = 0
    const amounts = new Map<string, number>()
    const values = [...entries].reverse().map(({ summary, run, quantities }) => {
      for (const [key, n] of quantities) if (n) amounts.set(key, (amounts.get(key) ?? 0) + n)
      net += summary.net
      seconds += run.seconds
      trash += run.trash
      return { at: run.date, net, rate: summary.hourly, trash: summary.trashHourly }
    })
    return { net, seconds, trash, values, amounts }
  }, [entries])
  const sortBy = sortable[key] ?? ((row: SessionRow) => row.quantities.get(key) ?? 0)
  const sorted = key ? [...entries].sort((a, b) => dir * (sortBy(a) - sortBy(b))) : entries
  const active = Math.max(1, Math.min(page, Math.ceil(entries.length / limit)))
  const shown = sorted.slice((active - 1) * limit, active * limit)
  const visible = shown.map((r) => r.run.id)
  const count = visible.filter((id) => selected.has(id)).length
  const checked = original.filter((row) => selected.has(row.id))
  const hasExp = original.some((r) => r.exp)
  const info = original.some((r) => r.tracker?.origin === 'app' || r.notes || r.tracker?.video)
  function mark(keys: string[], v: boolean) {
    select((old) => {
      const next = new Set(old)
      for (const id of keys)
        if (v) next.add(id)
        else next.delete(id)
      return next
    })
  }
  function heading(name: string, children?: ReactNode, title = name, width?: number, item?: TrackerDrop) {
    const arrow = key === name
    const sortButton = (
      <button
        type="button"
        aria-label={'Sort by ' + title}
        onClick={() => {
          sort({ key: name, dir: arrow ? -dir : -1 })
          setPage(1)
        }}
      >
        {children ?? name}
        {arrow && <span className="gt-order">{dir === 1 ? <FaArrowUp /> : <FaArrowDown />}</span>}
      </button>
    )
    const qty = stats.amounts.get(name) ?? 0
    const quote = item && prices?.book.priceFor(item)
    return (
      <th
        key={name}
        style={width ? { width, minWidth: width } : undefined}
        aria-sort={arrow ? (dir === 1 ? 'ascending' : 'descending') : undefined}
      >
        {item && quote ? (
          <ContextMenu.Root>
            <Tip
              text={
                <>
                  <b>{title}</b>
                  {!!stats.seconds && (
                    <>
                      <div>Average {averageDrop((qty * 3600) / stats.seconds)}</div>
                      <div>Total {number(qty)}</div>
                    </>
                  )}
                  <div>Price {quote.source === 'Unpriced' ? '—' : number(quote.price)}</div>
                  <small>Right-click or hold for custom price</small>
                </>
              }
            >
              <ContextMenu.Trigger asChild>{sortButton}</ContextMenu.Trigger>
            </Tip>
            <ContextMenu.Portal>
              <ContextMenu.Content className="gt-skin gt-menu">
                <ContextMenu.Item onSelect={() => setPrice(item)}>
                  <FaPenToSquare />
                  Custom price
                </ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        ) : item && shared ? (
          <Tip
            text={
              <>
                <b>{title}</b>
                <div>{number(qty)} shared in matching reports</div>
              </>
            }
          >
            {sortButton}
          </Tip>
        ) : (
          sortButton
        )}
      </th>
    )
  }
  const list = [
    ['Total Silver Earned', stats.net, 'net'],
    ['Average Silver an Hour', stats.seconds ? (stats.net * 3600) / stats.seconds : 0, 'rate'],
    ['Trash an Hour', stats.seconds ? (stats.trash * 3600) / stats.seconds : 0, 'trash'],
  ] as const
  const filteringOn = filter.on && hasFilters(filter)
  return (
    <div className="gt-page gt-spot-page">
      <div className="gt-room-head">
        <div className="gt-room-title">
          {shared ? (
            <Action square asChild>
              <Link to={shared.back} aria-label="Back to player summary">
                <FaChevronLeft />
              </Link>
            </Action>
          ) : (
            <button
              type="button"
              aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={favorite}
              onClick={() => personal.toggleFavorite(star)}
            >
              {favorite ? <FaStar /> : <FaRegStar />}
            </button>
          )}
          <h1>{spot.name}</h1>
          {shared && (
            <Link className="gt-public-player" to={shared.back}>
              {shared.name} · Public reports
            </Link>
          )}
        </div>
        <div className="gt-room-toolbar">
          <div className="gt-room-badges">
            {shared || activeActivity(spot.mode) ? (
              <span>
                <FaClock />
                {runTime(stats.seconds)}
              </span>
            ) : (
              <Tip text={runTime(stats.seconds) + ' · Open Grind Timer'}>
                <Link
                  aria-label={'Open Grind Timer for ' + spot.name}
                  to={'/grind-timer?location=' + encodeURIComponent(spot.id)}
                >
                  <FaClock />
                  {runTime(stats.seconds)}
                </Link>
              </Tip>
            )}
            <span>
              <FaList />
              {runs.length} {runs.length === 1 ? 'session' : 'sessions'}
            </span>
            {spot.species && (
              <Tip text="Monster type">
                <img src={spot.species} alt="" />
              </Tip>
            )}
            {!!(spot.ap || spot.dr) && (
              <span>
                {spot.ap} AP <i>|</i> {spot.dr} DR
              </span>
            )}
          </div>
          <div className="gt-room-controls">
            {personal && pve && (
              <Tip text="Show season items">
                <Action
                  square
                  aria-label="Show season items"
                  aria-pressed={season}
                  tone={season ? 'green' : undefined}
                  onClick={() => setSeason((v) => !v)}
                >
                  <img alt="" src={icons['season.png']} />
                </Action>
              </Tip>
            )}
            {personal && (
              <Tip
                text={
                  'Swap between current item prices and your own old logged prices. Using ' +
                  (current ? 'current prices.' : 'saved prices.')
                }
              >
                <Action
                  square
                  aria-label="Use current prices"
                  aria-pressed={current}
                  onClick={() => setCurrent((v) => !v)}
                >
                  <FaCoins />
                </Action>
              </Tip>
            )}
            <Tip text="Filter Sessions">
              <Action
                square
                tone={filteringOn ? 'blue' : undefined}
                aria-pressed={filteringOn}
                onClick={() => setFiltering(true)}
                aria-label="Filter Sessions"
              >
                <FaFilter />
              </Action>
            </Tip>
            <Tip text="Analytics">
              <Action square aria-label="Analytics" onClick={() => setAnalytics(true)}>
                <FaChartPie />
              </Action>
            </Tip>
            {personal && (
              <Action title="Add session" tone="green" onClick={add}>
                <FaPlus />
                Add
              </Action>
            )}
          </div>
        </div>
      </div>
      <Nav active={shared ? 'league' : 'sessions'} />
      <div className="gt-room-summary">
        {list.map(([name, value, field]) => (
          <RunCard
            title={name}
            value={value}
            key={field}
            points={stats.values.map((t) => ({ at: t.at, value: t[field] }))}
          />
        ))}
      </div>
      {shared && (
        <p className="gt-public-context">
          Sessions use the posting date and reported net silver. Item columns show published quantities only. Select a
          date to inspect a report.
        </p>
      )}
      {personal && !!checked.length && (
        <div className="gt-room-checked">
          <b>{checked.length} selected</b>
          <Action
            small
            onClick={() =>
              mark(
                original.map((r) => r.id),
                true,
              )
            }
          >
            Select all
          </Action>
          <Action small onClick={() => download('grind-sessions.csv', exportCSV(checked), 'text/csv;charset=utf-8')}>
            <FaFileCsv />
            Export
          </Action>
          <Action small tone="red" onClick={() => remove(true)}>
            <FaTrash />
            Delete
          </Action>
          <Action small square aria-label="Clear selection" onClick={() => select(new Set())}>
            <FaXmark />
          </Action>
        </div>
      )}
      <div className="gt-table-scroll gt-spot-scroll">
        <table className="gt-run-table" aria-label={spot.name + ' sessions'}>
          <thead>
            <tr>
              {personal && (
                <th className="gt-run-select">
                  <Tick
                    label="Select page"
                    disabled={!shown.length}
                    value={count && count < shown.length ? 'indeterminate' : !!count}
                    onChange={(v) => mark(visible, v)}
                  />
                </th>
              )}
              <th aria-label="Class" />
              {heading('Time ago')}
              <th className="gt-run-meta" />
              {hasBonuses && <th>Buffs</th>}
              {heading('Time')}
              {hasBonuses && agris && heading('Agris')}
              {personal && life && (
                <>
                  {heading('Mastery')}
                  {heading('Energy')}
                </>
              )}
              {heading('Silver/hr')}
              {heading(
                'Total Cost',
                <>
                  Total
                  <br />
                  Cost
                </>,
              )}
              {hasExp &&
                heading(
                  'EXP gained',
                  <>
                    EXP
                    <br />
                    gained
                  </>,
                )}
              {visibleColumns.map((d) =>
                heading(d.key, <ItemArt item={d} size={40} round tip={false} />, d.name, 52, d),
              )}
              {other && (
                <th className="gt-run-other">
                  <Tip text={showExtra ? 'Hide extra item columns' : 'Show extra item columns'}>
                    <button
                      type="button"
                      aria-label={showExtra ? 'Hide extra item columns' : 'Show extra item columns'}
                      aria-pressed={showExtra}
                      onClick={() => {
                        if (showExtra && other.extraKeys.has(key)) sort({ key: '', dir: -1 })
                        setExtra(!showExtra)
                      }}
                    >
                      <FaBoxOpen />
                    </button>
                  </Tip>
                </th>
              )}
              {personal && (
                <th className="gt-run-actions" aria-label="Actions">
                  {spot.drops.length !== spot.expanded.length && (
                    <Action
                      small
                      square
                      aria-label={expanded ? 'Hide enhanced items' : 'Show enhanced items'}
                      onClick={() => expand((v) => !v)}
                    >
                      {expanded ? <FaChevronLeft /> : <FaChevronRight />}
                    </Action>
                  )}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map(({ run, summary, quantities }) => {
              const saved = byId.get(run.id)!
              const additional = other?.extras.get(run.id)
              const name = run.className ? run.className + ' ' + specShort(run.spec) : 'No character'
              return (
                <tr key={run.id} data-selected={selected.has(run.id)}>
                  {personal && (
                    <td className="gt-run-select">
                      <Tick
                        value={selected.has(run.id)}
                        label={'Select session ' + dateLabel(run.date, true)}
                        onChange={(v) => mark([run.id], v)}
                      />
                    </td>
                  )}
                  <td className="gt-run-class">
                    <Tip
                      text={
                        <>
                          {run.character && <div>{run.character}</div>}
                          {name} {run.ap ? number(run.ap) + ' AP' : ''} {run.dp ? number(run.dp) + ' DP' : ''}
                          <div>{run.tracker?.gearName}</div>
                        </>
                      }
                    >
                      <span>
                        <ClassArt name={run.className} size={32} />
                      </span>
                    </Tip>
                  </td>
                  <td className="gt-run-date">
                    <Tip text={dateLabel(run.date, true)}>
                      <button
                        type="button"
                        onClick={() =>
                          shared ? shared.open(run.id) : personal.edit({ session: saved, trackerSpot: spot.id })
                        }
                      >
                        {ago(run.date)}
                      </button>
                    </Tip>
                  </td>
                  <td className="gt-run-meta">
                    {info && (
                      <span className="gt-inline">
                        {run.tracker?.origin === 'app' && (
                          <Tip text="Companion">
                            <span>
                              <FaDesktop color="var(--blue)" />
                            </span>
                          </Tip>
                        )}
                        {run.notes && (
                          <Tip text={run.notes}>
                            <span>
                              <FaNoteSticky color="var(--yellow)" />
                            </span>
                          </Tip>
                        )}
                        {run.tracker?.video && (
                          <a
                            aria-label="Session video"
                            href={run.tracker.video}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <FaVideo />
                          </a>
                        )}
                      </span>
                    )}
                  </td>
                  {hasBonuses && (
                    <td>
                      {personal || run.tracker?.buffs !== undefined ? <RunBuffs row={run} /> : <small>Private</small>}
                    </td>
                  )}
                  <td className="gt-run-duration">
                    <SessionDuration run={run} />
                  </td>
                  {hasBonuses && agris && (
                    <td className="gt-run-subtle">
                      {shared && run.tracker?.buffs === undefined
                        ? 'Private'
                        : run.agris
                          ? number(run.agris)
                          : run.tracker?.agrisOn
                            ? 'On'
                            : '—'}
                    </td>
                  )}
                  {personal && life && (
                    <>
                      <td>{run.mastery || '—'}</td>
                      <td>{run.energy || '—'}</td>
                    </>
                  )}
                  <td>
                    <Tip text={number(summary.hourly)}>
                      <b>{abbreviated(summary.hourly, 2, true)}</b>
                    </Tip>
                  </td>
                  <td className="gt-run-money">
                    <Tip
                      text={
                        shared ? (
                          number(summary.net) + ' reported net silver'
                        ) : (
                          <>
                            {number(summary.net)} silver after taxes
                            <br />
                            {number(summary.fees)} tax · {number(summary.costs)} costs
                          </>
                        )
                      }
                    >
                      <b>{abbreviated(summary.net, 2, true)}</b>
                    </Tip>
                  </td>
                  {hasExp && <td className="gt-run-subtle">{run.exp ? run.exp.toFixed(3) + '%' : '—'}</td>}
                  {visibleColumns.map((d) => {
                    const qty = quantities.get(d.key)
                    return (
                      <td key={d.key} className="gt-run-qty">
                        {qty ? (
                          <Tip text={d.name + ' · ' + number((qty * 3600) / run.seconds, 3) + '/hr'}>
                            <span>{qty}</span>
                          </Tip>
                        ) : (
                          '—'
                        )}
                      </td>
                    )
                  })}
                  {other && <td className="gt-run-other">{additional && <OtherItems rows={additional} />}</td>}
                  {personal && (
                    <td className="gt-run-actions">
                      <SessionMenu run={saved} custom={personal.custom} />
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {entries.length ? (
        <Pager
          page={page}
          count={entries.length}
          limit={limit}
          onPage={setPage}
          onLimit={(v) => {
            setLimit(v)
            setPage(1)
          }}
        />
      ) : filteringOn ? (
        <button type="button" className="gt-room-empty" onClick={() => setFilter(allRuns())}>
          No matching sessions. Reset filters
        </button>
      ) : shared ? (
        <p className="gt-public-context">No reports shared at this spot.</p>
      ) : (
        <button type="button" className="gt-room-empty" onClick={add}>
          Add your first grind session
        </button>
      )}
      {filtering && (
        <Filters
          spot={hasBonuses}
          shared={!!shared}
          value={filter}
          played={history.map((s) => s.className)}
          buffs={buffs}
          close={() => setFiltering(false)}
          apply={(v) => {
            setFilter(v)
            setPage(1)
            select(new Set())
          }}
        />
      )}
      {analytics && (
        <SpotAnalytics
          shared={breakdowns}
          rows={runs}
          spot={spot}
          columns={columns}
          close={() => setAnalytics(false)}
        />
      )}
      {prices && price && <PriceDialog drop={price} prices={prices} close={() => setPrice(undefined)} />}
      {personal && removing && (
        <Sheet title="Delete selected sessions?" close={() => remove(false)}>
          <div className="gt-sheet-inner">
            This permanently removes {checked.length} private sessions from this spot. Shared reports stay public until
            withdrawn.
          </div>
          <div className="gt-sheet-actions">
            <Action onClick={() => remove(false)}>Cancel</Action>
            <Action
              tone="red"
              onClick={() => {
                if (
                  personal.save(
                    [],
                    checked.map((r) => r.id),
                  )
                ) {
                  select(new Set())
                  remove(false)
                  toast.success('Sessions deleted.')
                }
              }}
            >
              Delete selected
            </Action>
          </div>
        </Sheet>
      )}
    </div>
  )
}
