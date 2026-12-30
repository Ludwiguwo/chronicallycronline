import Nav from '../Nav'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LabelList,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  ResponsiveContainer,
} from 'recharts'
import { FaClock, FaClockRotateLeft, FaCoins, FaFilter, FaInbox, FaMoneyBillTrendUp } from 'react-icons/fa6'
import { useGrind } from '../state'
import { dateLabel } from '../common'
import { totals, type Activity } from '../session'
import { timeLabel } from '../insights'
import { useLibrary } from './Navigation'
import { modePath, routeFor } from './locations'
import { PeriodButtons, AddButton } from './Summary'
import { Action } from './controls'
import { Calendar, rowPath } from './SummaryCharts'
import { Journeys } from './Journeys'
import Filters from './Filters'
import {
  ago,
  allRuns,
  filterRuns,
  hasFilters,
  number,
  abbreviated,
  runTime,
  summaryStats,
  type SummaryStats,
} from './stats'
import './classic.css'

const palette = [
  '#f87171',
  '#60a5fa',
  '#4ade80',
  '#fbbf24',
  '#c084fc',
  '#22d3ee',
  '#a3e635',
  '#fb923c',
  '#f472b6',
  '#818cf8',
]
const classPalette = ['#f9fafb', '#0ab8ef', '#fbbf24', '#ff6f72', '#eab5fa', '#5eead4', '#fb923c', '#a3e635']
type Row = { id: string; label: string; seconds: number; hourly: number; net: number; fill: string }
function Card({
  label,
  value,
  extra,
  points,
  color,
}: {
  label: string
  value: string
  extra?: string
  points?: { day: string; n: number }[]
  color?: string
}) {
  const key = 'classic-' + useId().replaceAll(':', '')
  return (
    <div className="gt-run-card">
      <div>
        <p>{label}</p>
        <b data-empty={value === '—'}>{value}</b>
        {extra && <small>{extra}</small>}
      </div>
      {points && points.length > 1 && (
        <div className="gt-run-trend">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={points} margin={{ top: 5, left: 0, right: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={key} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={color} stopOpacity={0.38} />
                  <stop offset="1" stopColor={color} stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="gt-tip">
                      {payload[0].payload.day}
                      <br />
                      {label} · {number(payload[0].payload.n, 2)}
                    </div>
                  ) : null
                }
              />
              <Area
                type="monotone"
                dataKey="n"
                dot={false}
                stroke={color}
                strokeWidth={2}
                fill={'url(#' + key + ')'}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
function Totals({ data, classes }: { data: SummaryStats; classes: boolean }) {
  const rows = classes ? data.classes : data.days
  const { total } = data
  const best = [...data.classes].sort((a, b) => b.hourly - a.hourly)[0]
  const popular = data.classes[0]
  const points = (key: 'hours' | 'hourly' | 'net') =>
    rows.map((d) => ({
      day: d.label,
      n: key === 'hours' ? d.seconds / 3600 : key === 'net' && 'cumulative' in d ? d.cumulative : d[key],
    }))
  const any = !!data.rows.length
  return (
    <>
      <div className="gt-room-summary">
        <Card
          label="Total Silver Earned"
          value={any ? number(total.net) : '—'}
          points={points('net')}
          color="#facc15"
        />
        <Card
          label="Average Silver an Hour"
          value={any ? number(total.hourly) : '—'}
          points={points('hourly')}
          color="#4299e1"
        />
        <Card
          label="Total Hours Grinded"
          value={any ? number(Math.floor(total.seconds / 3600)) + 'h' : '—'}
          points={points('hours')}
          color="#a0aec0"
        />
      </div>
      {classes && (
        <div className="gt-room-summary gt-classic-extras">
          <Card label="Best Class" value={best ? number(best.hourly) : '—'} extra={best?.label} />
          <Card
            label="Most Played Class"
            value={popular ? number(Math.floor(popular.seconds / 3600)) + 'h' : '—'}
            extra={popular?.label}
          />
          <Card label="Classes Used" value={String(rows.length)} />
        </div>
      )}
    </>
  )
}
function Frame({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="gt-panel gt-classic-frame">
      <h3>
        {icon}
        {title}
      </h3>
      <div>{children}</div>
    </section>
  )
}
function Hours({ rows }: { rows: Row[] }) {
  const [hidden, setHidden] = useState<string[]>([])
  const included = rows.filter((v) => !hidden.includes(v.id))
  const data = included.length ? included : [{ seconds: 1, fill: '#cfcfd0', label: '', id: 'empty' }]
  return (
    <Frame title="Total Hours" icon={<FaClock color="var(--muted)" />}>
      <div className="gt-classic-hours">
        <div>
          {rows.map((row) => (
            <button
              type="button"
              key={row.id}
              aria-pressed={!hidden.includes(row.id)}
              onClick={() =>
                setHidden((old) => (old.includes(row.id) ? old.filter((key) => key !== row.id) : [...old, row.id]))
              }
            >
              <i style={{ background: row.fill }} />
              {row.label}
            </button>
          ))}
        </div>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie
              data={data}
              dataKey="seconds"
              nameKey="label"
              innerRadius="36%"
              outerRadius="73%"
              stroke={data.length > 1 ? 'var(--surface)' : 'none'}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            />
            {!!included.length && (
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="gt-tip">
                      {payload[0].name} · {runTime(+payload[0].value!)}
                    </div>
                  ) : null
                }
              />
            )}
          </PieChart>
        </ResponsiveContainer>
      </div>
    </Frame>
  )
}
function Earnings({ rows, hourly = false }: { rows: Row[]; hourly?: boolean }) {
  const metric = hourly ? 'hourly' : 'net'
  const list = [...rows].sort((a, b) => b[metric] - a[metric])
  const width = Math.min(175, Math.max(92, ...list.map((t) => t.label.length * 7 + 18)))
  return (
    <Frame
      title={hourly ? 'Silver an Hour' : 'Total Silver'}
      icon={hourly ? <FaMoneyBillTrendUp color="var(--blue)" /> : <FaCoins color="var(--yellow)" />}
    >
      <div className="gt-classic-earnings" style={{ height: Math.max(176, 42 * list.length) }}>
        {!!list.length && (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={list}
              layout="vertical"
              margin={{ left: 0, right: 76, top: 8, bottom: 8 }}
              barCategoryGap="18%"
            >
              <YAxis
                dataKey="label"
                type="category"
                width={width}
                tickFormatter={(v) => (v.length > 21 ? v.slice(0, 20) + '…' : v)}
                tick={{ fontSize: 12, fill: '#e5e7eb' }}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <XAxis type="number" hide />
              <Tooltip
                cursor={{ fill: '#ffffff05' }}
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="gt-tip">
                      {payload[0].payload.label} · {number(+payload[0].value!)}
                    </div>
                  ) : null
                }
              />
              <Bar dataKey={metric} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                <LabelList
                  dataKey={metric}
                  position="right"
                  fill="#b5b5b9"
                  fontSize={11}
                  formatter={(value) => abbreviated(Number(value), 2, true)}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Frame>
  )
}
function Recent({ data }: { data: SummaryStats }) {
  const custom = useLibrary()
  return (
    <Frame title="Recent Sessions" icon={<FaClockRotateLeft color="var(--muted)" />}>
      {data.rows.length ? (
        <div className="gt-old-runs">
          {data.rows.slice(0, 10).map((r) => {
            const spot = routeFor(r, custom),
              values = totals(r)
            return (
              <Link key={r.id} to={rowPath(r, custom)} title={dateLabel(r.date, true)}>
                {spot && <img src={spot.image} alt="" width={32} height={32} />}
                <div>
                  <p>{r.spot}</p>
                  <small>
                    {abbreviated(values.hourly, 2, true)}/hr · {timeLabel(r.seconds)}
                  </small>
                </div>
                <div>
                  <p>{abbreviated(values.net, 2, true)}</p>
                  <small>{ago(r.date)}</small>
                </div>
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="gt-old-empty">
          <FaInbox size={28} />
          No sessions recorded yet
        </div>
      )}
    </Frame>
  )
}
function Overtime({ data, select }: { data: SummaryStats; select: (day: string) => void }) {
  const { days, daily, total } = data
  return (
    <>
      <div className="gt-room-summary gt-classic-extras">
        <Card label="Days Active" value={number(days.length)} />
        <Card label="Current Streak" value={number(daily.current)} extra="days in a row" />
        <Card label="Longest Streak" value={number(daily.longest)} extra="days in a row" />
        <Card label="Total Hours Grinded" value={number(Math.floor(total.seconds / 3600)) + 'h'} />
      </div>
      <section className="gt-panel gt-old-year">
        <h3>Activity Calendar</h3>
        <Calendar data={data} select={select} classic />
      </section>
    </>
  )
}
export default function ClassicSummary({ mode }: { mode: Activity }) {
  const { pathname } = useLocation()
  const root = modePath(mode) + '/old'
  const classes = pathname === root + '/class',
    overtime = pathname === root + '/overtime'
  const { regional } = useGrind()
  const [filter, apply] = useState(allRuns),
    [open, show] = useState(false)
  const rows = useMemo(
    () => regional.filter((row) => row.mode === mode && (!classes || row.className)),
    [regional, mode, classes],
  )
  const data = useMemo(() => summaryStats(filterRuns(rows, filter)), [rows, filter])
  const series: Row[] = classes
    ? data.classes.map((c, i) => ({
        ...c,
        id: c.className + '|' + c.spec,
        fill: classPalette[i % classPalette.length],
      }))
    : data.spots.map((s, i) => ({ ...s, id: s.key, fill: palette[i % palette.length] }))
  return (
    <div className="gt-page gt-classic">
      <header className="gt-summary-title">
        <div>
          <h1>Summary</h1>
          <p>Analyze your grinding performance across spots and classes</p>
        </div>
        <nav className="gt-classic-nav" aria-label="Summary reports">
          {['Spot', 'Class', 'Overtime'].map((title, i) => {
            const path = root + (i ? '/' + title.toLowerCase() : '')
            return (
              <Link key={title} aria-current={pathname === path ? 'page' : undefined} to={path}>
                {title}
              </Link>
            )
          })}
        </nav>
        <div className="gt-inline">
          <Action square aria-label="Filters" tone={hasFilters(filter) ? 'blue' : undefined} onClick={() => show(true)}>
            <FaFilter />
          </Action>
          <AddButton mode={mode} rows={rows} />
        </div>
      </header>
      <Nav active="summary" />
      <PeriodButtons filter={filter} apply={apply} />
      {overtime ? (
        <Overtime data={data} select={(day) => apply({ ...filter, days: 'custom', from: day, until: day })} />
      ) : (
        <>
          <Totals data={data} classes={classes} />
          {!classes && <Journeys data={data} experienceOnly />}
          <div className="gt-half">
            <div className="gt-stack">
              <Hours rows={series} />
              <Earnings rows={series} hourly />
            </div>
            <div className="gt-stack">
              <Earnings rows={series} />
              {!classes && <Recent data={data} />}
            </div>
          </div>
        </>
      )}
      {open && <Filters value={filter} apply={apply} close={() => show(false)} />}
    </div>
  )
}
