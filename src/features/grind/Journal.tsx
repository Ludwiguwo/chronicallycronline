import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Popover } from 'radix-ui'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ArrowDownUp,
  ArrowRight,
  CalendarRange,
  ChartNoAxesCombined,
  ChevronRight,
  Clock3,
  Coins,
  FileSpreadsheet,
  FolderClock,
  Filter,
  MapPinned,
  Plus,
  Search,
  Timer,
  TrendingUp,
} from 'lucide-react'
import { Button, Empty, Input, ItemIcon, PageTitle, Select, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { useSaved } from '@/lib/state'
import { pendingKey, pendingSchema } from '@/companion/unfinished'
import { activities, itemProceeds, toReport, totals, type Session } from './session'
import { groupStats, localDailyStats, localDay, startOfDays, summarize, timeLabel, type Sample } from './insights'
import { spotIndex } from './catalog'
import { AddSession, Amount, Meter, Period, Portrait, options, tracker, unique } from './common'
import { useGrind } from './state'
import History from './History'
import HistoryFilters from './AdvancedFilters'
import { historyFilters } from './historyFilters'
import { LifeShortcuts } from './LifeSetup'
import CsvDialog from './CsvDialog'
import Nav from './Nav'

const activityOptions = [
  { label: 'All activities', value: 'all' },
  ...Object.entries(activities).map(([value, label]) => ({ value, label })),
]
const metricOptions = [
  { value: 'net', label: 'Net silver' },
  { value: 'hourly', label: 'Silver / hr' },
  { value: 'hours', label: 'Time' },
  { value: 'trash', label: 'Trash' },
]
type Metric = 'net' | 'hourly' | 'hours' | 'trash'
const art: Record<string, string> = {
  life: 'meals',
  scrolls: 'scroll',
  dungeon: 'dungeon',
  bosses: 'dragon',
  pve: 'grind',
  all: 'grind',
}
const starterSpots: Record<string, Array<[string, number, string]>> = {
  pve: [
    ['Blood Wolf Settlement', 12060, 'Potion materials'],
    ['Centaurus Herd', 12229, 'Vendor loot'],
    ['Hystria Ruins', 11629, 'Compass parts'],
  ],
  life: [
    ['Lamb meat', 7902, 'Gathering'],
    ['Wolf blood', 6214, 'Gathering'],
    ['Lumbering', 4605, 'Gathering'],
  ],
  scrolls: [
    ['Ancient Relic Crystal Summon Scroll', 40218, 'Relic shards'],
    ['Cartian Spell', 40220, 'Forbidden books'],
    ['Pila Fe Scroll', 40228, 'Ancient scrolls'],
  ],
  dungeon: [
    ['Atoraxxion · Vahmalkea', 11875, 'Atoraxxion'],
    ['Atoraxxion · Sycrakea', 11875, 'Atoraxxion'],
    ['Atoraxxion · Yolunakea', 11875, 'Atoraxxion'],
  ],
  bosses: [
    ['Garmoth', 44362, 'World boss'],
    ['Kzarka', 16001, 'World boss'],
    ['Vell', 721003, 'World boss'],
  ],
}
function FirstRun({ mode, openCSV }: { mode: string; openCSV: () => void }) {
  const { edit, favorites } = useGrind()
  const actual = mode === 'all' ? 'pve' : (mode as Session['mode'])
  const pinned = actual === 'pve' ? favorites.filter((s) => spotIndex.has(s)).slice(0, 3) : []
  return (
    <div className="gr-first-run">
      <div
        className="panel gr-first-art"
        style={{
          backgroundImage:
            "linear-gradient(90deg, #12151bf7 0%, #13161cdb 33%, #11141a57 70%, #11141a20),url('/images/art/" +
            art[mode] +
            ".webp')",
        }}
      >
        <div>
          <h2>{actual === 'life' ? 'Track your next life skill session' : 'Record your first run'}</h2>
          <p>
            Time a session or enter a past run. See your earnings after fees and compare routes as your journal grows.
          </p>
          <div className="row">
            <Button variant="primary" asChild>
              <Link to={'/grind-timer?mode=' + actual}>
                <Timer size={16} />
                Open timer
              </Link>
            </Button>
            <Button onClick={openCSV}>
              <FileSpreadsheet size={16} />
              Import CSV
            </Button>
          </div>
        </div>
      </div>
      <section className="panel gr-quick-log">
        <div className="gr-between">
          <h3>{pinned.length ? 'Favorite spots' : 'Quick log'}</h3>
          {actual === 'pve' && (
            <Button asChild size="sm" variant="ghost">
              <Link to={tracker + '/best-grind-spots'}>
                Browse spots
                <ArrowRight size={14} />
              </Link>
            </Button>
          )}
        </div>
        {pinned.length > 0
          ? pinned.map((name) => (
              <Button variant="ghost" key={name} onClick={() => edit({ spot: name })}>
                <MapPinned size={20} />
                <span>{name}</span>
                <Plus size={16} />
              </Button>
            ))
          : starterSpots[actual].map(([name, id, note]) => (
              <Button key={name} variant="ghost" onClick={() => edit({ mode: actual, spot: name })}>
                <ItemIcon id={id} size={36} />
                <span>
                  {name}
                  <small>{note}</small>
                </span>
                <Plus size={15} />
              </Button>
            ))}
      </section>
    </div>
  )
}

function SummaryFigures({ samples }: { samples: Sample[] }) {
  const stats = summarize(samples)
  const items = [
    { label: 'Net silver', value: <Amount n={stats.net} highlight />, icon: Coins },
    { label: 'Silver / hr', value: <Amount n={stats.hourly} />, icon: TrendingUp },
    { label: 'Time played', value: timeLabel(stats.seconds), icon: Clock3 },
    { label: 'Sessions', value: silver(stats.count), icon: CalendarRange },
  ]
  return (
    <section aria-label="Session totals" className="panel gr-figures">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label}>
          <span>
            <Icon size={15} />
            {label}
          </span>
          <strong>{value}</strong>
        </div>
      ))}
    </section>
  )
}
function SessionChart({ samples }: { samples: Sample[] }) {
  const [metric, setMetric] = useState<Metric>('net')
  const { groups, current, longest } = useMemo(() => localDailyStats(samples), [samples])
  const data = groups.map((g) => ({ ...g, hours: g.seconds / 3600 }))
  const format = (n: number, compact: boolean) => (metric === 'hours' ? timeLabel(n * 3600) : silver(n, compact))
  const fmtDay = (iso: string) =>
    new Date(iso + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return (
    <section className="panel gr-chart">
      <div className="gr-between">
        <h3>Daily performance</h3>
        <Select
          aria-label="Chart metric"
          value={metric}
          options={metricOptions}
          onChange={(v) => setMetric(v as Metric)}
        />
      </div>
      <div className="gr-chart-box">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={data} margin={{ top: 12, right: 14, left: 0, bottom: 3 }}>
            <defs>
              <linearGradient id="gr-chart-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.26} />
                <stop offset="100%" stopColor="var(--gold)" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="label"
              tickFormatter={fmtDay}
              tick={{ fontSize: 11, fill: 'var(--muted)' }}
              axisLine={false}
              tickLine={false}
              minTickGap={22}
              tickMargin={9}
            />
            <YAxis
              width={65}
              tickFormatter={(n) => format(n, true)}
              tick={{ fontSize: 11, fill: 'var(--muted)' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: 12,
              }}
              labelFormatter={(v) => String(v)}
              formatter={(v) => format(Number(v), false)}
            />
            <Area
              dataKey={metric}
              name={metricOptions.find((o) => o.value === metric)?.label}
              type="linear"
              stroke="var(--gold)"
              strokeWidth={2}
              fill="url(#gr-chart-fill)"
              dot={groups.length < 32 ? { r: 3, fill: 'var(--gold)' } : false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="row gr-caption">
        <span>
          {groups.length} active {groups.length === 1 ? 'day' : 'days'}
        </span>
        <span>Current streak · {current}d</span>
        <span>Longest · {longest}d</span>
      </div>
    </section>
  )
}

function Breakdown({ rows, samples }: { rows: Session[]; samples: Sample[] }) {
  const [dimension, choose] = useState('spots')
  const stats = summarize(samples)
  const group = groupStats(samples, (s) => (dimension === 'classes' ? s.className || 'Unspecified' : s.spot)).sort(
    (a, b) => b.net - a.net,
  )
  const highest = Math.max(1, ...group.map((s) => Math.abs(s.net)))
  const returnValues = rows.map(totals)
  const reduce = (key: 'fees' | 'costs' | 'trashSilver') => returnValues.reduce((a, t) => a + t[key], 0)
  return (
    <section className="panel gr-breakdown">
      <div className="gr-between">
        <h3>Top earners</h3>
        <Select
          aria-label="Group earnings by"
          value={dimension}
          onChange={choose}
          options={[
            { value: 'spots', label: 'Spots' },
            { value: 'classes', label: 'Classes' },
          ]}
        />
      </div>
      <div className="gr-top-list">
        {group.slice(0, 4).map((s) => (
          <div key={s.label}>
            <div className="gr-between">
              <span>
                {dimension === 'classes' && <Portrait name={s.label} size={22} />}
                {s.label}
              </span>
              <b>
                <Amount n={s.net} />
              </b>
            </div>
            <Meter fraction={Math.abs(s.net) / highest} label={s.label + ' share of top net'} />
          </div>
        ))}
      </div>
      <dl className="gr-performance">
        <div>
          <dt>Median / hr</dt>
          <dd>
            <Amount n={stats.median} />
          </dd>
        </div>
        <div>
          <dt>Best / hr</dt>
          <dd>
            <Amount n={stats.best} />
          </dd>
        </div>
        <div>
          <dt>Costs & fees</dt>
          <dd>
            <Amount n={reduce('costs') + reduce('fees')} />
          </dd>
        </div>
      </dl>
    </section>
  )
}

function Comparisons({ rows, samples, groupBy }: { rows: Session[]; samples: Sample[]; groupBy: string }) {
  const [query] = useSearchParams()
  function historyLink(label: string) {
    const params = new URLSearchParams(query)
    params.delete('view')
    params.set(groupBy === 'classes' ? 'class' : 'spot', groupBy === 'classes' && label === 'Unspecified' ? '_' : label)
    return tracker + '/user/sessions?' + params
  }
  const items = new Map<
    string,
    { name: string; id: number; item: string; channel: string; quantity: number; net: number }
  >()
  if (groupBy === 'loot') {
    for (const row of rows)
      for (const l of row.loot) {
        const key = l.item + ' · ' + l.channel
        const item = items.get(key) ?? { name: key, id: l.id, item: l.item, channel: l.channel, quantity: 0, net: 0 }
        item.quantity += l.quantity
        item.net += itemProceeds(l, row.tax)
        items.set(key, item)
      }
    const list = [...items.values()].sort((a, b) => b.net - a.net)
    if (!list.length)
      return (
        <Empty
          className="panel"
          title="No itemized loot"
          description="Add items to a session to see total quantities, sale proceeds and consumable costs here."
        />
      )
    return (
      <section className="panel table-scroll">
        <table className="data-table gr-table">
          <thead>
            <tr>
              <th>Item & treatment</th>
              <th>Quantity</th>
              <th>Net silver</th>
            </tr>
          </thead>
          <tbody>
            {list.map((item) => (
              <tr key={item.name}>
                <td>
                  <Link
                    className="gr-identity"
                    to={
                      tracker +
                      '/user/sessions?' +
                      new URLSearchParams({
                        ...Object.fromEntries(query),
                        view: '',
                        loot: item.id ? String(item.id) : item.item,
                        channel: item.channel,
                      })
                    }
                  >
                    <ItemIcon id={item.id} size={28} />
                    {item.name}
                    <ChevronRight size={13} />
                  </Link>
                </td>
                <td>{silver(item.quantity)}</td>
                <td>
                  <Amount n={item.net} compact={false} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    )
  }
  const byClass = groupBy === 'classes'
  const list = groupStats(samples, (s) => (byClass ? s.className || 'Unspecified' : s.spot)).sort(
    (a, b) => b.hourly - a.hourly,
  )
  return (
    <section className="panel table-scroll">
      <table className="data-table gr-table">
        <thead>
          <tr>
            <th>{byClass ? 'Class' : 'Spot'}</th>
            <th>Sessions</th>
            <th>Time</th>
            <th>Trash / hr</th>
            <th>Median / hr</th>
            <th>Best / hr</th>
            <th>Net silver</th>
            <th>Silver / hr</th>
          </tr>
        </thead>
        <tbody>
          {list.map((g) => (
            <tr key={g.label}>
              <td>
                <Link to={historyLink(g.label)} className="gr-identity">
                  {byClass && <Portrait name={g.label} />}
                  {g.label}
                  <ChevronRight size={13} />
                </Link>
              </td>
              <td>{g.count}</td>
              <td>{timeLabel(g.seconds)}</td>
              <td>{silver(g.trashHourly)}</td>
              <td>
                <Amount n={g.median} />
              </td>
              <td>
                <Amount n={g.best} />
              </td>
              <td>
                <Amount n={g.net} />
              </td>
              <td>
                <Amount n={g.hourly} highlight />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

const sortOptions = [
  { value: 'recent', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'hourly', label: 'Silver / hr' },
  { value: 'net', label: 'Net silver' },
  { value: 'seconds', label: 'Longest first' },
]
function classOptions(values: string[]) {
  return [...options(unique(values), 'All classes'), { value: '_', label: 'Unspecified' }]
}
export default function Journal({ sessionsPage }: { sessionsPage: boolean }) {
  const { regional, region, edit, corrupt, sessions } = useGrind()
  const [unsubmitted] = useSaved<unknown>(pendingKey(region), null)
  const pending = useMemo(() => pendingSchema(region).safeParse(unsubmitted).data?.length ?? 0, [unsubmitted, region])
  const location = useLocation()
  const [query, setQuery] = useSearchParams()
  const [csv, showCsv] = useState(false)
  const set = (changes: Record<string, string>) => {
    const params = new URLSearchParams(query)
    for (const [key, value] of Object.entries(changes))
      if (value) params.set(key, value)
      else params.delete(key)
    setQuery(params, { replace: true })
  }
  const pathMode = location.pathname.split('/')[3]
  const defaultMode = Object.hasOwn(activities, pathMode) ? pathMode : 'all'
  const get = (key: string) => query.get(key) ?? ''
  const mode = activityOptions.some((o) => o.value === get('mode')) ? get('mode') : defaultMode
  const period = ['7', '30', '90'].includes(get('period')) ? get('period') : '0'
  const rangeStart = period === '0' ? 0 : startOfDays(Number(period))
  const order = get('order') || 'recent'
  const dimension = ['spots', 'classes', 'loot'].includes(get('view')) ? get('view') : 'summary'
  const find = get('q').trim().toLowerCase()
  const filterKeys = ['class', 'character', 'spot', 'after', 'before', 'skill', 'scroll', 'agris']
  const advanced = historyFilters(query)
  const count = filterKeys.filter((k) => get(k)).length + advanced.count
  const filter = (s: Session) => {
    if (mode !== 'all' && mode !== s.mode) return false
    if (
      s.date < rangeStart ||
      (get('after') && localDay(s.date) < get('after')) ||
      (get('before') && localDay(s.date) > get('before'))
    )
      return false
    if (get('class') && get('class') !== (s.className || '_')) return false
    if ((get('character') && s.character !== get('character')) || (get('spot') && s.spot !== get('spot'))) return false
    if (get('skill') && (s.mode !== 'life' || s.skill !== get('skill'))) return false
    if (get('scroll') && String(s.scroll) !== get('scroll')) return false
    if (get('agris') && s.agris > 0 !== (get('agris') === 'on')) return false
    if (!advanced.matches(s)) return false
    return (
      !find ||
      [s.spot, s.character, s.className, s.notes, ...s.loot.map((l) => l.item)].some((v) =>
        v.toLowerCase().includes(find),
      )
    )
  }
  const rows = regional.filter(filter)
  if (order === 'oldest') rows.reverse()
  if (order === 'seconds') rows.sort((a, b) => b.seconds - a.seconds)
  if (order === 'hourly' || order === 'net') rows.sort((a, b) => totals(b)[order] - totals(a)[order])
  const samples = rows.map((s) => ({ ...toReport(s), at: s.date }))
  const hasFilters = !!(find || period !== '0' || count || mode !== 'all')
  const reset = () => setQuery({ mode: 'all' }, { replace: true })
  const open = () =>
    edit({ mode: mode === 'all' ? undefined : (mode as Session['mode']), spot: get('spot') || undefined })
  return (
    <>
      <PageTitle
        title={sessionsPage ? 'Grind sessions' : 'Grind tracker'}
        description={
          sessionsPage
            ? 'Review individual runs, costs and loot in ' + region + '.'
            : 'Track your earnings and compare runs in ' + region + '.'
        }
        actions={
          <>
            {pending > 0 && (
              <Button asChild>
                <Link to="/app?unfinished=1">
                  <FolderClock size={16} />
                  Unfinished runs · {pending}
                </Link>
              </Button>
            )}
            <Button onClick={() => showCsv(true)}>
              <FileSpreadsheet size={16} />
              Import / export
            </Button>
            <AddSession onClick={open} />
          </>
        }
      />
      <Nav active={sessionsPage ? 'sessions' : 'summary'} />
      <div className="stack">
        {corrupt && (
          <p role="alert" className="gr-warning">
            Some saved sessions could not be read. Changes are disabled to protect your history. Export a backup from
            Settings.
          </p>
        )}
        <div className="gr-toolbar">
          <Tabs
            aria-label="Activity type"
            options={activityOptions}
            value={mode}
            onChange={(v) => set({ mode: v, skill: '', spot: '', scroll: '' })}
          />
          <div className="row">
            <Period value={period} onChange={(v) => set({ period: v, after: '', before: '' })} />
            <Popover.Root>
              <Popover.Trigger asChild>
                <Button>
                  <Filter size={15} />
                  Filters{count ? ' (' + count + ')' : ''}
                </Button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content align="end" sideOffset={7} collisionPadding={12} className="gr-options gr-filters">
                  <div className="gr-between">
                    <h3>Filter sessions</h3>
                    <Button size="sm" variant="ghost" onClick={reset}>
                      Clear all
                    </Button>
                  </div>
                  <div className="gr-fields gr-two">
                    <Input
                      type="date"
                      label="From"
                      value={get('after')}
                      onChange={(e) => set({ after: e.target.value, period: '' })}
                    />
                    <Input
                      type="date"
                      label="Through"
                      value={get('before')}
                      onChange={(e) => set({ before: e.target.value, period: '' })}
                    />
                    <Select
                      label="Character"
                      value={get('character')}
                      onChange={(v) => set({ character: v })}
                      options={options(unique(regional.map((s) => s.character)), 'All characters')}
                    />
                    <Select
                      label="Class"
                      value={get('class')}
                      onChange={(v) => set({ class: v })}
                      options={classOptions(regional.map((s) => s.className))}
                    />
                    <Select
                      label="Agris"
                      value={get('agris')}
                      onChange={(v) => set({ agris: v })}
                      options={[
                        { value: '', label: 'All' },
                        { value: 'on', label: 'Points used' },
                        { value: 'off', label: 'No points' },
                      ]}
                    />
                    {mode === 'life' ? (
                      <Select
                        label="Skill"
                        value={get('skill')}
                        onChange={(v) => set({ skill: v })}
                        options={options(
                          unique(regional.filter((s) => s.mode === 'life').map((s) => s.skill)),
                          'All skills',
                        )}
                      />
                    ) : (
                      <Select
                        label="Loot scroll"
                        value={get('scroll')}
                        onChange={(v) => set({ scroll: v })}
                        options={[
                          { value: '', label: 'All' },
                          { value: '0', label: 'Off' },
                          { value: '1', label: 'Level 1' },
                          { value: '2', label: 'Level 2' },
                        ]}
                      />
                    )}
                  </div>
                  <Select
                    label="Spot or route"
                    value={get('spot')}
                    onChange={(v) => set({ spot: v })}
                    options={options(unique(regional.map((s) => s.spot)), 'All spots')}
                  />
                  <HistoryFilters get={get} set={set} advanced={advanced} />
                  <Popover.Close asChild>
                    <Button disabled={!!advanced.error} variant="primary">
                      Show {rows.length} sessions
                    </Button>
                  </Popover.Close>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </div>
        {mode === 'life' && <LifeShortcuts />}
        {advanced.error && <p className="gr-warning">{advanced.error} Change or clear your filters.</p>}
        {(sessionsPage || regional.length > 0) && (
          <div className="gr-between">
            {sessionsPage ? (
              <div className="gr-search">
                <Search size={16} />
                <Input
                  aria-label="Search session history"
                  placeholder="Search spots, characters, loot or notes…"
                  value={get('q')}
                  onChange={(e) => set({ q: e.target.value })}
                />
              </div>
            ) : (
              <Tabs
                aria-label="Summary detail"
                value={dimension}
                options={[
                  { value: 'summary', label: 'Overview' },
                  { value: 'spots', label: 'Spots' },
                  { value: 'classes', label: 'Classes' },
                  { value: 'loot', label: 'Items' },
                ]}
                onChange={(v) => set({ view: v })}
              />
            )}
            <div className="row">
              {hasFilters && rows.length > 0 && (
                <Button size="sm" variant="ghost" onClick={reset}>
                  Clear filters
                </Button>
              )}
              {sessionsPage && (
                <>
                  <ArrowDownUp size={14} />
                  <Select
                    aria-label="Sort history"
                    value={order}
                    options={sortOptions}
                    onChange={(v) => set({ order: v })}
                  />
                </>
              )}
            </div>
          </div>
        )}
        {!rows.length ? (
          !regional.length && !sessionsPage ? (
            <>
              <FirstRun mode={mode} openCSV={() => showCsv(true)} />
              {sessions.length > 0 && (
                <p className="gr-caption">
                  Your {sessions.length} saved sessions are in other regions. Switch the app region to see them.
                </p>
              )}
            </>
          ) : (
            <Empty
              className="panel"
              title={regional.length ? 'No matching sessions' : 'No sessions in ' + region}
              description={
                regional.length
                  ? 'Try a wider date range or another activity.'
                  : 'Log a run or import a CSV to start your history.'
              }
            >
              {regional.length ? <Button onClick={reset}>Clear filters</Button> : <AddSession onClick={open} />}
            </Empty>
          )
        ) : (
          <>
            <SummaryFigures samples={samples} />
            {!sessionsPage && dimension === 'summary' && (
              <div className="gr-analysis">
                <SessionChart samples={samples} />
                <Breakdown rows={rows} samples={samples} />
              </div>
            )}
            {!sessionsPage && dimension !== 'summary' ? (
              <Comparisons rows={rows} samples={samples} groupBy={dimension} />
            ) : (
              <History
                key={query.toString()}
                rows={rows}
                preview={!sessionsPage}
                more={tracker + '/user/sessions?' + query}
              />
            )}
            <div className="gr-caption row">
              <ChartNoAxesCombined size={15} />
              Hourly earnings use total net silver divided by total hours. Sessions are grouped by their local start
              date.
            </div>
          </>
        )}
      </div>
      {csv && <CsvDialog visible={rows} close={() => showCsv(false)} />}
    </>
  )
}
