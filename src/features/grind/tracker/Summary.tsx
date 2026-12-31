import Nav from '../Nav'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Tabs } from 'radix-ui'
import {
  FaCaretUp,
  FaCaretDown,
  FaCopy,
  FaPenToSquare,
  FaTrash,
  FaShareNodes,
  FaFileCsv,
  FaVideo,
  FaClockRotateLeft,
} from 'react-icons/fa6'
import { FileSpreadsheet, Filter, Plus, X } from 'lucide-react'
import { Button, Empty, PageTitle } from '@/components/ui'
import FirstRun from '../FirstRun'
import CsvDialog from '../CsvDialog'
import { useGrind } from '../state'
import { dateLabel } from '../common'
import { totals, activeActivity, type Activity, type Session } from '../session'
import { Action, ClassArt, MenuItem, Pager, RowMenu, Tip } from './controls'
import { modePath, routeFor, spotPath, trackerRoot, favoriteKey, spotOrder, type TrackerSpot } from './locations'
import { ModeSelector, PickSpot, useLibrary } from './Navigation'
import {
  abbreviated,
  allRuns,
  hasFilters,
  number,
  runTime,
  specShort,
  type SummaryStats,
  type TrackerFilters,
} from './stats'
import { filteredSummary } from './period'
import Filters, { periodChange } from './Filters'
import { Hero, LocationName, Overview, Panel, rowPath } from './SummaryCharts'

export function SessionDuration({ run, compact = false }: { run: Session; compact?: boolean }) {
  const duration = runTime(run.seconds)
  const label = compact ? duration.replace('h 0', 'h ') : duration
  const pace = (count: number) => number((count * 3600) / run.seconds, 1)
  const { repetitions, encounter } = run.tracker ?? {}
  const details = [
    run.kills ? number(run.kills) + ' monsters killed · ' + pace(run.kills) + '/hr' : '',
    run.exp ? number(run.exp, 4) + '% EXP gained · ' + number((run.exp * 3600) / run.seconds, 4) + '%/hr' : '',
    run.energy ? number(run.energy) + ' energy · ' + pace(run.energy) + '/hr' : '',
    repetitions ? number(repetitions) + ' scrolls · ' + pace(repetitions) + '/hr' : '',
    encounter?.duration && encounter.damage
      ? encounter.target + ' · ' + number(encounter.damage / encounter.duration) + ' DPS'
      : '',
  ].filter(Boolean)
  if (!details.length) return label
  return (
    <Tip
      text={
        <>
          {details.map((detail) => (
            <div key={detail}>{detail}</div>
          ))}
        </>
      }
    >
      <span tabIndex={0} aria-label={[duration, ...details].join(', ')}>
        {label}
      </span>
    </Tip>
  )
}
export function SessionMenu({ run, custom }: { run: Session; custom: TrackerSpot[] }) {
  const { edit, remove, publish } = useGrind()
  const id = routeFor(run, custom)?.id
  return (
    <RowMenu label={'Actions for ' + run.spot + ' · ' + dateLabel(run.date, true)}>
      <MenuItem onSelect={() => edit({ session: run, trackerSpot: id })}>
        <FaPenToSquare /> Edit Session
      </MenuItem>
      <MenuItem onSelect={() => edit({ session: run, duplicate: true, trackerSpot: id })}>
        <FaCopy /> Duplicate
      </MenuItem>
      {run.tracker?.video && (
        <MenuItem asChild>
          <a href={run.tracker.video} target="_blank" rel="noopener noreferrer">
            <FaVideo /> Video link
          </a>
        </MenuItem>
      )}
      {!activeActivity(run.mode) && (
        <MenuItem onSelect={() => publish(run)}>
          <FaShareNodes /> Share to league
        </MenuItem>
      )}
      <MenuItem className="gt-danger" onSelect={() => remove(run)}>
        <FaTrash /> Delete
      </MenuItem>
    </RowMenu>
  )
}
export function PeriodButtons({
  filter,
  apply,
  children,
}: {
  filter: TrackerFilters
  apply: (f: TrackerFilters) => void
  children?: ReactNode
}) {
  return (
    <div className="gt-period-buttons">
      {(
        [
          ['All', 0],
          ['Past 7 Days', 7],
          ['Past 30 Days', 30],
          ['Past 90 Days', 90],
        ] as const
      ).map(([label, days]) => (
        <Action
          key={label}
          aria-label={label}
          aria-pressed={filter.days === days}
          small
          onClick={() => apply({ ...filter, ...periodChange(days) })}
        >
          <span className="gt-period-full">{label}</span>
          <span className="gt-period-short">{days ? days + 'd' : label}</span>
        </Action>
      ))}
      {children}
    </div>
  )
}
export function AddButton({ mode, rows }: { mode: Activity; rows: Session[] }) {
  const [picking, setPicking] = useState(false)
  const navigate = useNavigate()
  return (
    <>
      <Button variant="primary" title="Add session" onClick={() => setPicking(true)}>
        <Plus size={16} />
        Add
      </Button>
      {picking && (
        <PickSpot
          mode={mode}
          rows={rows}
          close={() => setPicking(false)}
          choose={(s) => {
            setPicking(false)
            navigate(spotPath(s.id) + '?add=1')
          }}
        />
      )}
    </>
  )
}
type Column<T> = { label: string; sort?: (row: T) => string | number; content: (row: T) => ReactNode }
const batchSize = 50
export function RankingsTable<T>({
  rows,
  columns,
  kind,
  initial,
  keyFor,
  open,
}: {
  rows: T[]
  columns: Column<T>[]
  kind: keyof typeof descriptions
  initial: number
  keyFor: (v: T) => string
  open: (v: T) => void
}) {
  const [{ column, dir }, setSort] = useState({ column: initial, dir: -1 })
  const [shown, show] = useState(batchSize)
  const sort = columns[column]?.sort
  const ordered = useMemo(
    () =>
      sort
        ? [...rows].sort((a, b) => {
            const first = sort(a),
              second = sort(b)
            return dir * (typeof first === 'string' ? first.localeCompare(String(second)) : first - Number(second))
          })
        : rows,
    [rows, sort, dir],
  )
  const bars = kind !== 'sessions' && sort
  const maximum = bars ? Math.max(1, ...rows.map((row) => Number(bars(row)))) : 1
  const visible = kind === 'sessions' ? ordered.slice(0, shown) : ordered
  const remaining = ordered.length - visible.length
  return (
    <>
      <div className="gt-table-scroll">
        <table className="gt-data-table gt-ranking-table" data-kind={kind}>
          <thead>
            <tr>
              <th>#</th>
              {columns.map(({ label, sort }, i) => (
                <th key={label} aria-sort={column === i ? (dir === 1 ? 'ascending' : 'descending') : undefined}>
                  {sort ? (
                    <button type="button" onClick={() => setSort({ column: i, dir: column === i ? -dir : -1 })}>
                      {label}
                      {column === i && dir > 0 ? <FaCaretUp /> : <FaCaretDown />}
                    </button>
                  ) : (
                    label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, idx) => (
              <tr
                key={keyFor(row)}
                onClick={(e) => {
                  if (!(e.target as Element).closest('button,a')) open(row)
                }}
              >
                <td>{idx + 1}</td>
                {columns.map(({ label, content, sort }, i) => (
                  <td
                    key={label}
                    data-focused={i === column}
                    title={
                      sort && (label.toLowerCase().includes('silver') || label === 'Best session' || label === 'Median')
                        ? number(Number(sort(row)))
                        : undefined
                    }
                  >
                    {i === 0 ? (
                      <>
                        <div className="gt-ranking-name">{content(row)}</div>
                        {bars && (
                          <div className="gt-ranking-bar" aria-hidden="true">
                            <div style={{ width: Math.max(2, (Number(bars(row)) * 100) / maximum) + '%' }} />
                          </div>
                        )}
                      </>
                    ) : (
                      content(row)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {remaining > 0 && (
        <Action small className="gt-show-more" onClick={() => show((n) => n + batchSize)}>
          Show more ({number(remaining)})
        </Action>
      )}
    </>
  )
}
const descriptions = {
  spots: 'Every spot in this period. Click a column to rank by it.',
  classes: 'Every class and spec in this period. Click a column to rank by it.',
  sessions: 'Every session in this period. Click a column to sort.',
}
const prettyDate = (at: number) =>
  new Date(at).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
export function SummaryRows({
  tab,
  data,
  custom,
  onClass,
  route = rowPath,
  sessionRoute = route,
}: {
  route?: typeof rowPath
  sessionRoute?: typeof rowPath
  tab: keyof typeof descriptions
  data: SummaryStats
  custom: TrackerSpot[]
  onClass: (name: string, spec: string) => void
}) {
  const groups = tab === 'classes' ? data.classes : data.spots
  const navigate = useNavigate()
  const net = (s: Session) => totals(s).net
  const label = tab[0].toUpperCase() + tab.slice(1)
  type Group = SummaryStats['classes'][number] | SummaryStats['spots'][number]
  const columns: Column<Group>[] = [
    {
      label: tab === 'spots' ? 'Spot' : 'Class',
      content: (r) =>
        'first' in r ? (
          <Link to={route(r.first, custom)}>
            <LocationName run={r.first} custom={custom} />
          </Link>
        ) : (
          <button className="gt-inline" type="button" onClick={() => onClass(r.className, r.spec)}>
            <ClassArt name={r.className} size={24} />
            {r.className} <small>{specShort(r.spec)}</small>
          </button>
        ),
    },
    { label: 'Sessions', sort: (r) => r.count, content: (r) => number(r.count) },
    { label: 'Hours played', sort: (r) => r.seconds, content: (r) => number(r.seconds / 3600, 1) + 'h' },
    { label: 'Total silver', sort: (r) => r.net, content: (r) => abbreviated(r.net) },
    { label: 'Silver per hour', sort: (r) => r.hourly, content: (r) => abbreviated(r.hourly) },
  ]
  if (tab === 'spots')
    columns.push(
      { label: 'Median', sort: (r) => r.median, content: (r) => abbreviated(r.median) },
      {
        label: 'Best session',
        sort: (r) => ('bestSession' in r ? r.bestSession : 0),
        content: (r) => ('bestSession' in r ? abbreviated(r.bestSession) : '—'),
      },
    )
  return (
    <Panel title={label} description={descriptions[tab]}>
      {!data.rows.length ? null : tab === 'sessions' ? (
        <RankingsTable
          rows={data.rows}
          keyFor={(r) => r.id}
          kind="sessions"
          initial={1}
          open={(r) => navigate(sessionRoute(r, custom))}
          columns={[
            {
              label: 'Spot',
              content: (r) => (
                <Link className="gt-inline" to={sessionRoute(r, custom)}>
                  <LocationName run={r} custom={custom} />
                  {r.className && (
                    <Tip text={r.className + ' ' + specShort(r.spec)}>
                      <span>
                        <ClassArt name={r.className} size={20} />
                      </span>
                    </Tip>
                  )}
                </Link>
              ),
            },
            { label: 'Date', sort: (r) => r.date, content: (r) => prettyDate(r.date) },
            { label: 'Duration', sort: (r) => r.seconds, content: (r) => <SessionDuration run={r} compact /> },
            { label: 'Total silver', sort: net, content: (r) => abbreviated(net(r)) },
            {
              label: 'Silver per hour',
              sort: (r) => net(r) / r.seconds,
              content: (r) => abbreviated(totals(r).hourly),
            },
          ]}
        />
      ) : groups.length ? (
        <RankingsTable<Group>
          rows={groups}
          keyFor={(r) => ('key' in r ? r.key : r.label)}
          kind={tab}
          initial={tab === 'classes' ? 2 : 3}
          columns={columns}
          open={(r) => ('first' in r ? navigate(route(r.first, custom)) : onClass(r.className, r.spec))}
        />
      ) : null}
    </Panel>
  )
}
// Use a real spot for each shortcut so the session opens with the correct loot and prices.
const quickSpots: Record<Activity, string[]> = {
  pve: ['22', '90', '3'],
  life: ['54', '46', '140'],
  scrolls: ['125', '126', '127'],
  dungeon: ['130', '133', '139'],
  bosses: ['231', '241', '243'],
}
function QuickLog({ mode, custom, openCSV }: { mode: Activity; custom: TrackerSpot[]; openCSV: () => void }) {
  const { favorites } = useGrind()
  const spots = [...custom.filter((s) => s.mode === mode), ...spotOrder[mode]]
  const pinned = favorites.flatMap((id) => spots.filter((s) => favoriteKey(s) === id)).slice(0, 3)
  const choices = pinned.length ? pinned : quickSpots[mode].flatMap((id) => spots.filter((s) => s.id === id))
  return (
    <FirstRun mode={mode} pinned={!!pinned.length} openCSV={openCSV}>
      {choices.map((spot) => (
        <Button key={spot.id} variant="ghost" asChild>
          <Link to={spotPath(spot.id) + '?add=1'}>
            <img src={spot.icon} alt="" width={36} height={36} />
            <span>
              {spot.name}
              <small>{spot.ap ? spot.ap + ' AP · ' + spot.dr + ' DR' : spot.group}</small>
            </span>
            <Plus size={15} />
          </Link>
        </Button>
      ))}
    </FirstRun>
  )
}
const tabs = ['overview', 'spots', 'classes', 'sessions']
export default function Summary({ mode }: { mode: Activity }) {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'overview',
    active = tabs.includes(tab) ? tab : 'overview'
  const [filter, apply] = useState(allRuns),
    [filters, setFilters] = useState(false)
  const { regional, corrupt, region } = useGrind()
  const [csv, showCSV] = useState(false)
  const rows = useMemo(() => regional.filter((row) => row.mode === mode), [regional, mode])
  const custom = useLibrary()
  const data = useMemo(() => filteredSummary(rows, filter), [rows, filter])
  const navigate = useNavigate()
  function choose(value: string) {
    const next = new URLSearchParams(params)
    if (value === 'overview') next.delete('tab')
    else next.set('tab', value)
    setParams(next)
  }
  function onClass(name: string, spec: string) {
    apply({ ...filter, classes: name ? [name] : [], spec })
    choose('sessions')
  }
  return (
    <div className="gt-page gt-summary">
      <PageTitle title="Grind Tracker" description={'Compare runs and earnings in ' + region + '.'}>
        {rows.length > 0 && (
          <Button
            className="gt-import"
            aria-label="Import / export"
            title="Import / export"
            onClick={() => showCSV(true)}
          >
            <FileSpreadsheet size={16} />
            <span>Import / export</span>
          </Button>
        )}
        <AddButton mode={mode} rows={rows} />
      </PageTitle>
      <Nav active="summary" />
      {corrupt && (
        <p className="gt-bad" role="alert">
          Some sessions could not be read. Back up your journal in Settings before making changes.
        </p>
      )}
      <div className="gr-toolbar">
        <ModeSelector mode={mode} />
        {rows.length > 0 && (
          <PeriodButtons filter={filter} apply={apply}>
            <Action small onClick={() => setFilters(true)}>
              <Filter size={15} />
              Filters
            </Action>
            {hasFilters(filter) && data.rows.length > 0 && (
              <Action small tone="quiet" onClick={() => apply(allRuns())}>
                <X size={15} />
                Clear filters
              </Action>
            )}
          </PeriodButtons>
        )}
      </div>
      {!rows.length ? (
        <QuickLog mode={mode} custom={custom} openCSV={() => showCSV(true)} />
      ) : !data.rows.length ? (
        <Empty
          className="panel"
          title="No matching sessions"
          description="Try a different date range or clear your filters."
        >
          <Button onClick={() => apply(allRuns())}>Clear filters</Button>
        </Empty>
      ) : (
        <Tabs.Root value={active} onValueChange={choose} className="gt-summary-tabs">
          <Tabs.List className="gt-tabs" aria-label="Summary tabs">
            {tabs.map((key) => (
              <Tabs.Trigger key={key} value={key}>
                {key[0].toUpperCase() + key.slice(1)}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Hero data={data} />
          {tabs.map((key) => (
            <Tabs.Content className="gt-summary-body" key={key} value={key}>
              {key === 'overview' ? (
                <Overview
                  data={data}
                  custom={custom}
                  onTab={choose}
                  onDate={(day) => {
                    apply({ ...filter, days: 'custom', from: day, until: day })
                    choose('sessions')
                  }}
                  onClass={onClass}
                  go={(run) => navigate(rowPath(run, custom))}
                />
              ) : (
                <SummaryRows tab={key as keyof typeof descriptions} data={data} custom={custom} onClass={onClass} />
              )}
            </Tabs.Content>
          ))}
        </Tabs.Root>
      )}
      <Link className="gt-old-link" to={modePath(mode) + '/old'}>
        Classic summary
      </Link>
      {csv && <CsvDialog visible={data.rows} close={() => showCSV(false)} />}
      {filters && <Filters value={filter} apply={apply} close={() => setFilters(false)} />}
    </div>
  )
}
