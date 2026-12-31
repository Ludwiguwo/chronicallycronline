import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, ChevronLeft, ChevronRight, CircleHelp, SlidersHorizontal } from 'lucide-react'
import { Button, Empty, Modal, PageTitle, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import {
  AddSession,
  Amount,
  dateLabel,
  options,
  Period,
  Portrait,
  SourceChoice,
  SourceNote,
  tracker,
  unique,
} from './common'
import { compareGroups, orderGroups, type InsightOrder, type InsightRow, type InsightView } from './comparisons'
import InsightChart from './InsightChart'
import { SessionDetails } from './History'
import { startOfDays, timeLabel, type Sample } from './insights'
import { activities, activeActivity, trackerChoice, specializations, type Session } from './session'
import { useGrind, useSamples } from './state'
import Nav from './Nav'

const views = [
  { value: 'spots', label: 'Spots' },
  { value: 'classes', label: 'Classes' },
  { value: 'sessions', label: 'Sessions' },
]
const modes = [
  { value: '', label: 'All activities' },
  ...Object.entries(activities).map(([value, label]) => ({ value, label })),
]
const orders = [
  { value: 'hourly', label: 'Silver / hr' },
  { value: 'median', label: 'Median / hr' },
  { value: 'net', label: 'Total net silver' },
  { value: 'trashHourly', label: 'Trash / hr' },
  { value: 'seconds', label: 'Time played' },
  { value: 'delta', label: 'Vs. peers / hr' },
  { value: 'latest', label: 'Newest first' },
]
const minimum = [
  { value: '0', label: 'Any sample size' },
  ...[1, 5, 10, 25].map((h) => ({ value: String(h), label: 'At least ' + h + (h === 1 ? ' hour' : ' hours') })),
]
const peers = {
  spots: 'Other spots with the same activity, class and specialization.',
  classes: 'Other classes or class builds doing the same activity at the same spot.',
  sessions: 'Other runs with the same activity, spot, class and specialization.',
}

function PeerDetail({ row, view, close }: { row: InsightRow; view: InsightView; close: () => void }) {
  return (
    <Modal
      open
      onOpenChange={(state) => !state && close()}
      title="Peer comparison"
      className="gr-dialog gr-detail"
      description={peers[view]}
    >
      <div className="stack">
        <h3>
          {row.label}
          {row.detail ? ' · ' + row.detail : ''}
        </h3>
        <dl className="gr-stat-grid">
          <div>
            <dt>Comparable runs</dt>
            <dd>
              {row.matchedCount} of {row.count}
            </dd>
          </div>
          <div>
            <dt>Comparable time</dt>
            <dd>{timeLabel(row.matchedSeconds, true)}</dd>
          </div>
          <div>
            <dt>Other runs</dt>
            <dd>
              {row.peerCount} · {timeLabel(row.peerTime)}
            </dd>
          </div>
          <div>
            <dt>Matched silver / hr</dt>
            <dd>{row.matched === null ? '—' : <Amount n={row.matched} compact={false} />}</dd>
          </div>
          <div>
            <dt>Peer silver / hr</dt>
            <dd>{row.baseline === null ? '—' : <Amount n={row.baseline} compact={false} />}</dd>
          </div>
          <div>
            <dt>Difference / hr</dt>
            <dd>{row.delta === null ? '—' : <Amount n={row.delta} compact={false} highlight />}</dd>
          </div>
        </dl>
        <p className="gr-caption">
          Within each matching set, the peer rate uses other runs’ total net divided by their total hours. We weight
          those rates by the time this selection spent in each set. Runs without a match or a recorded class drop out of
          both sides.
        </p>
        <p className="gr-caption">
          The peer pool uses all filtered runs, including groups below the table’s minimum time. Peers can be runs by
          the same player. Gear, party size, buffs and luck are uncontrolled.
        </p>
        <Button onClick={close}>Close comparison</Button>
      </div>
    </Modal>
  )
}

function InsightTable({
  view,
  rows,
  order,
  setOrder,
  open,
  league,
}: {
  view: InsightView
  rows: InsightRow[]
  order: InsightOrder
  setOrder: (value: string) => void
  open: (row: InsightRow) => void
  league: boolean
}) {
  const [offset, setOffset] = useState(0)
  const [detail, setDetail] = useState<InsightRow>()
  const size = 20
  const last = Math.max(0, Math.ceil(rows.length / size) - 1)
  const page = Math.min(last, offset)
  const individual = view === 'sessions'
  const groupTitle = view === 'classes' ? 'Class' : individual ? 'Session' : 'Spot or route'
  return (
    <section className="panel gr-insight-table">
      <div className="gr-panel-head stack">
        <div className="gr-between">
          <h2>
            {individual ? 'Session results' : view === 'classes' ? 'Class comparison' : 'Spot comparison'}{' '}
            <span className="gr-count">{rows.length}</span>
          </h2>
          <Select
            aria-label="Sort insights"
            value={order}
            onChange={setOrder}
            options={orders.filter((o) => (individual ? o.value !== 'median' : o.value !== 'latest'))}
          />
        </div>
        <span className="gr-caption">Peer group · {peers[view]} Select a difference to see the calculation.</span>
      </div>
      <div className="table-scroll">
        <table className="data-table gr-table">
          <thead>
            <tr>
              <th>{groupTitle}</th>
              <th>{individual ? 'Class' : 'Runs'}</th>
              <th>Time</th>
              <th>Net silver</th>
              <th>Trash / hr</th>
              {!individual && <th>Median / hr</th>}
              <th>Silver / hr</th>
              <th>Vs. peers / hr</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * size, (page + 1) * size).map((row) => (
              <tr key={row.key}>
                <td>
                  <div className="gr-identity">
                    {view === 'classes' && <Portrait name={row.sample.className} />}
                    <div>
                      <Button variant="ghost" className="gr-text-button" onClick={() => open(row)}>
                        {row.label}
                        {individual && league ? <ArrowUpRight size={14} /> : <ChevronRight size={14} />}
                      </Button>
                      <small>
                        {view === 'classes'
                          ? row.detail || (row.spec === '_' ? 'Unspecified specialization' : 'All specializations')
                          : activities[row.sample.mode]}
                        {individual ? ' · ' + dateLabel(row.latest, true) : ''}
                      </small>
                    </div>
                  </div>
                </td>
                <td>
                  {individual ? (
                    <>
                      {row.sample.className || '—'}
                      <small>{row.sample.spec}</small>
                    </>
                  ) : (
                    row.count
                  )}
                </td>
                <td>{timeLabel(row.seconds)}</td>
                <td>
                  <Amount n={row.net} />
                </td>
                <td>{silver(row.trashHourly)}</td>
                {!individual && (
                  <td>
                    <Amount n={row.median} />
                  </td>
                )}
                <td>
                  <Amount n={row.hourly} highlight />
                </td>
                <td>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gr-peer-value"
                    onClick={() => setDetail(row)}
                    aria-label={'Compare ' + row.label + ' with peers'}
                  >
                    {row.delta === null ? (
                      '—'
                    ) : (
                      <span className={row.delta > 0 ? 'gr-green' : row.delta < 0 ? 'gr-loss' : ''}>
                        {row.delta >= 0.5 ? '+' : ''}
                        {silver(Math.round(row.delta) || 0, true)}
                      </span>
                    )}
                    <CircleHelp size={13} />
                  </Button>
                  <small>{row.matchedCount ? row.matchedCount + '/' + row.count + ' matched' : 'No match'}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="gr-between gr-pagination">
        <span className="gr-caption">
          {individual
            ? league
              ? 'Select a run to see its player’s public reports.'
              : 'Select a run to review the saved session.'
            : 'Select a group to review its sessions.'}
        </span>
        {last > 0 && (
          <div className="row">
            <Button size="sm" disabled={!page} onClick={() => setOffset(page - 1)}>
              <ChevronLeft size={14} />
              Previous
            </Button>
            <span className="gr-caption">
              {page + 1} / {last + 1}
            </span>
            <Button size="sm" disabled={page === last} onClick={() => setOffset(page + 1)}>
              Next
              <ChevronRight size={14} />
            </Button>
          </div>
        )}
      </div>
      {detail && <PeerDetail row={detail} view={view} close={() => setDetail(undefined)} />}
    </section>
  )
}

export default function InsightsPage() {
  const [query] = useSearchParams()
  const source = query.get('source') === 'league' ? 'league' : 'personal'
  return <Insights key={source} initial={source} />
}

function Insights({ initial }: { initial: 'league' | 'personal' }) {
  const { regional, region } = useGrind()
  const navigate = useNavigate()
  const [query, setQuery] = useSearchParams()
  const get = (key: string) => query.get(key) ?? ''
  const data = useSamples(initial)
  const [session, setSession] = useState<Session>()
  const view = (views.some((t) => t.value === get('view')) ? get('view') : 'spots') as InsightView
  const mode = Object.hasOwn(activities, get('mode')) ? get('mode') : ''
  const period = ['7', '30', '90'].includes(get('period')) ? get('period') : '0'
  const start = period === '0' ? 0 : startOfDays(Number(period))
  const spot = get('spot'),
    className = get('class'),
    spec = get('spec')
  const split = get('split') === '1'
  const hours = view !== 'sessions' && minimum.some((o) => o.value === get('hours')) ? get('hours') : '0'
  const order = (orders.find(
    (o) => o.value === get('order') && (view === 'sessions' ? o.value !== 'median' : o.value !== 'latest'),
  )?.value ?? (view === 'sessions' ? 'latest' : 'hourly')) as InsightOrder
  const league = data.dataSource === 'league'
  const filters = !!(spot || className || spec || mode || period !== '0' || hours !== '0')
  function set(changes: Record<string, string>) {
    const params = new URLSearchParams(query)
    for (const [k, v] of Object.entries(changes))
      if (v) params.set(k, v)
      else params.delete(k)
    setQuery(params, { replace: true })
  }
  const reset = () => set({ mode: '', spot: '', class: '', spec: '', period: '', hours: '' })
  const filtered = useMemo(
    () =>
      data.samples.filter(
        (s) =>
          s.at >= start &&
          (mode ? s.mode === mode : activeActivity(s.mode)) &&
          (!spot || s.spot === spot) &&
          (!className || (s.className || '_') === className) &&
          (!spec || (s.spec || '_') === spec),
      ),
    [data.samples, start, mode, spot, className, spec],
  )
  const grouped = useMemo(() => compareGroups(filtered, view, split), [filtered, view, split])
  const rows = useMemo(() => orderGroups(grouped, order, Number(hours)), [grouped, order, hours])
  const shown = hours === '0' ? filtered : rows.flatMap((row) => row.samples)
  const spots = unique(data.samples.map((s) => s.spot))
  const classes = unique(data.samples.map((s) => s.className))
  const publicId = (sample: Sample) => data.board.entries[data.samples.indexOf(sample)]?.userId
  function select(row: InsightRow) {
    if (view === 'sessions') {
      if (league) {
        const id = publicId(row.sample)
        if (id) navigate(tracker + '/league?view=reports&player=' + encodeURIComponent(id))
      } else setSession(regional.find((s) => s.id === row.sample.key))
    } else if (view === 'spots') set({ view: 'sessions', spot: row.spot, mode: row.mode, order: '', hours: '' })
    else set({ view: 'sessions', class: row.className, spec: split ? row.spec : spec, order: '', hours: '' })
  }
  return (
    <>
      <PageTitle
        title="Grind insights"
        description={
          'Compare earnings and consistency across your ' + region + (league ? ' league reports.' : ' runs.')
        }
      >
        <AddSession />
      </PageTitle>
      <Nav active="insights" />
      <div className="stack">
        <div className="gr-toolbar">
          <Tabs
            aria-label="Insight type"
            value={view}
            onChange={(v) => set({ view: v, order: '', hours: '' })}
            options={views}
          />
          {league && (
            <SourceChoice
              query={{
                ...data,
                setDataSource: (value) => {
                  const next = typeof value === 'function' ? value(data.dataSource) : value
                  set({ source: next === 'league' ? 'league' : '', spot: '', class: '', spec: '' })
                },
              }}
            />
          )}
        </div>
        <div className="gr-toolbar gr-insight-filters">
          <div className="row">
            <SlidersHorizontal size={15} className="muted" />
            <Select
              aria-label="Activity"
              options={modes.filter(trackerChoice(mode))}
              value={mode}
              onChange={(mode) => set({ mode, spot: '' })}
            />
            <Period value={period} onChange={(period) => set({ period })} />
            <Select
              aria-label="Spot or route"
              value={spot}
              options={options(spot && !spots.includes(spot) ? [spot, ...spots] : spots, 'All spots')}
              onChange={(spot) => set({ spot })}
            />
            <Select
              aria-label="Class"
              value={className}
              options={[...options(classes, 'All classes'), { value: '_', label: 'Unspecified' }]}
              onChange={(v) => set({ class: v, spec: '' })}
            />
            {className && className !== '_' && (
              <Select
                aria-label="Specialization"
                value={spec}
                options={[
                  ...options(specializations.slice(1), 'All specializations'),
                  { value: '_', label: 'Unspecified' },
                ]}
                onChange={(spec) => set({ spec })}
              />
            )}
            {view !== 'sessions' && (
              <Select
                aria-label="Minimum group time"
                options={minimum}
                value={hours}
                onChange={(hours) => set({ hours })}
              />
            )}
            {view === 'classes' && (
              <Switch label="Split by specialization" checked={split} onChange={(v) => set({ split: v ? '1' : '' })} />
            )}
          </div>
          {filters && (
            <Button size="sm" variant="ghost" onClick={reset}>
              Clear filters
            </Button>
          )}
        </div>
        <SourceNote query={data} />
        {rows.length ? (
          <>
            <InsightChart view={view} rows={rows} order={order} samples={shown} />
            <InsightTable
              key={query.toString()}
              view={view}
              rows={rows}
              order={order}
              setOrder={(order) => set({ order })}
              open={select}
              league={league}
            />
            <p className="gr-caption">
              Rates use recorded net after fees and costs.{' '}
              {league
                ? 'League results are self-reported and grouped by publication date.'
                : 'Unpriced sales and costs count as zero. Check the original session for details.'}{' '}
              A difference may reflect time, gear, buffs or luck.
            </p>
          </>
        ) : (
          !data.board.loading &&
          !data.board.error && (
            <Empty
              className="panel gr-empty-art"
              title={filters ? 'No matching runs' : league ? 'No regional reports yet' : 'No session data yet'}
              description={
                filters
                  ? 'Widen the date range or lower the minimum time.'
                  : league
                    ? 'Insights use public sessions shared with this regional league.'
                    : 'Log a session or import your history to start a comparison.'
              }
            >
              {filters ? (
                <Button onClick={reset}>Clear filters</Button>
              ) : league ? (
                <Button asChild>
                  <Link to={tracker + '/league'}>Open league</Link>
                </Button>
              ) : (
                <Button asChild>
                  <Link to={tracker + '/user/sessions'}>Open journal</Link>
                </Button>
              )}
            </Empty>
          )
        )}
      </div>
      {session && <SessionDetails session={session} close={() => setSession(undefined)} />}
    </>
  )
}
