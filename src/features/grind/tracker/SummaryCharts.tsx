import { useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Rectangle,
  type BarShapeProps,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BoxPlots, EfficiencyMap } from './Efficiency'
import { linearTicks } from './chartTicks'
import { Journeys, TopDrops } from './Journeys'
import {
  FaArrowTrendUp,
  FaArrowTrendDown,
  FaTrophy,
  FaBolt,
  FaCalendarDay,
  FaFire,
  FaClock,
  FaChevronLeft,
  FaChevronRight,
} from 'react-icons/fa6'
import { activityBuckets, changeLabel, type ActivityBuckets } from './period'
import { localDay, type Stats } from '../insights'
import { totals, type Session } from '../session'
import { routeFor, spotPath, trackerRoot, type TrackerSpot } from './locations'
import { Action, Choice, ClassArt, Tip } from './controls'
import { abbreviated, number, runTime, share, specShort, weekdayHours, type SummaryStats } from './stats'

export function Panel({
  title,
  description,
  children,
  tools,
  className = '',
}: {
  title: string
  description: string
  children?: ReactNode
  tools?: ReactNode
  className?: string
}) {
  return (
    <section className={'gt-panel ' + className}>
      <header className="gt-panel-head">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        {tools}
      </header>
      <div className="gt-panel-body">{children || <p className="gt-empty">No data</p>}</div>
    </section>
  )
}
export function DailyChart({ days }: { days: ActivityBuckets }) {
  const id = 'silver-' + useId().replaceAll(':', '')
  if (!days.length) return null
  const span = (days.at(-1)!.date - days[0].date) / 86400000
  const fmt = new Intl.DateTimeFormat(
    'en-US',
    span > 90 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' },
  )
  const yesterday = localDay(days[0].date - 86400000)
  const chart =
    days.length > 1
      ? days
      : [
          { ...days[0], date: days[0].date - 86400000, cumulative: 0, net: 0, day: yesterday, until: yesterday },
          days[0],
        ]
  const values = chart.map((d) => d.cumulative)
  const axis = linearTicks(Math.min(...values), Math.max(...values))
  const ticks = chart.filter((_, i) => !(i % Math.max(1, Math.ceil(chart.length / 12)))).map((day) => day.date)
  return (
    <div className="gt-curve" role="img" aria-label="Cumulative silver by date">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={chart} margin={{ top: 12, right: 14, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--mode)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--mode)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#ffffff0e" />
          <XAxis
            type="number"
            domain={['dataMin', 'dataMax']}
            dataKey="date"
            tickLine={false}
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            axisLine={false}
            height={22}
            ticks={ticks}
            tickCount={span <= 50 ? Math.min(12, Math.floor(span) + 1) : 12}
            minTickGap={20}
            tickFormatter={(v) => fmt.format(v)}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={49}
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => abbreviated(v)}
            ticks={axis}
            domain={[axis[0], axis.at(-1)!]}
          />
          <ChartTooltip
            cursor={{ stroke: '#858587', strokeDasharray: '3 4' }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload
              return active && d ? (
                <div className="gt-tip">
                  <strong>
                    {d.day}
                    {d.until !== d.day ? ' – ' + d.until : ''}
                  </strong>
                  <div>Total silver · {number(d.cumulative)}</div>
                  <div>Earned · {number(d.net)}</div>
                </div>
              ) : null
            }}
          />
          <Area
            dataKey="cumulative"
            type="monotone"
            isAnimationActive={false}
            fill={'url(#' + id + ')'}
            stroke="var(--mode)"
            strokeWidth={1.6}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
function Comparison({ delta, full = false }: { delta: string; full?: boolean }) {
  if (!delta) return null
  const down = delta.startsWith('-')
  return (
    <span className="gt-change" title="vs previous period" data-sign={down ? 'loss' : delta === '0%' ? 'even' : 'gain'}>
      {delta !== '0%' && (down ? <FaArrowTrendDown /> : <FaArrowTrendUp />)}
      {delta}
      {full && <span>vs previous period</span>}
    </span>
  )
}
function MiniMetric({
  label,
  metric,
  value,
  series,
  delta = '',
}: {
  label: string
  metric: 'hourly' | 'hours' | 'count' | 'active'
  value: string
  series: ActivityBuckets
  delta?: string
}) {
  const shape = ({ x, y, width, height, index, isActive }: BarShapeProps) => (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      fill={
        index === series.length - 1 || isActive ? 'var(--mode)' : 'color-mix(in srgb, var(--gold) 32%, var(--surface))'
      }
    />
  )
  return (
    <div className="gt-metric">
      <div>
        <small>{label}</small>
        <div>
          <strong>{value}</strong>
          <Comparison delta={delta} />
        </div>
      </div>
      {series.length > 0 && (
        <div className="gt-bars">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={series} margin={{ left: 0, right: 0, bottom: 0, top: 0 }} barCategoryGap="15%">
              <YAxis hide domain={[(n: number) => Math.min(0, n), (n: number) => Math.max(0, n)]} />
              <ChartTooltip
                cursor={{ fill: '#ffffff10' }}
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="gt-tip">
                      {payload[0].payload.day} ·{' '}
                      {metric === 'hourly' ? abbreviated(+payload[0].value!) : number(+payload[0].value!, 1)}
                    </div>
                  ) : null
                }
              />
              <Bar dataKey={metric} fill="#36393f" shape={shape} isAnimationActive={false} activeBar={shape} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
export function Hero({ data }: { data: SummaryStats & { previous?: Stats } }) {
  const { total, days, previous } = data
  const series = useMemo(() => activityBuckets(days), [days])
  return (
    <section className="gt-hero" aria-label="Period totals">
      <div className="gt-earned">
        <div className="gt-earned-copy">
          <div>Total Silver</div>
          <div>
            <strong title={number(total.net)}>{number(total.net)}</strong>
            {Math.abs(total.net) >= 1000 && <span>{abbreviated(total.net)}</span>}
          </div>
          <Comparison delta={changeLabel(total.net, previous?.net)} full />
        </div>
        <DailyChart days={series} />
      </div>
      <div className="gt-metrics">
        <MiniMetric
          series={series}
          label="Silver per hour"
          value={abbreviated(total.hourly)}
          metric="hourly"
          delta={changeLabel(total.hourly, previous?.hourly)}
        />
        <MiniMetric
          series={series}
          label="Hours played"
          value={number(total.seconds / 3600, 1)}
          metric="hours"
          delta={changeLabel(total.seconds, previous?.seconds)}
        />
        <MiniMetric
          series={series}
          label="Sessions"
          value={number(total.count)}
          metric="count"
          delta={changeLabel(total.count, previous?.count)}
        />
        <MiniMetric series={series} label="Active days" value={number(days.length)} metric="active" />
      </div>
    </section>
  )
}
export function rowPath(run: Session, custom: TrackerSpot[]) {
  const spot = routeFor(run, custom)
  return spot
    ? spotPath(spot.id)
    : trackerRoot + '/user/sessions?mode=' + run.mode + '&spot=' + encodeURIComponent(run.spot)
}
export function LocationName({ run, custom }: { run: Session; custom: TrackerSpot[] }) {
  const spot = routeFor(run, custom)
  return (
    <span className="gt-location-name">
      {spot && <img src={spot.image} alt="" width={20} height={20} loading="lazy" />}
      <span>{run.spot}</span>
    </span>
  )
}
function RankRow({
  rank,
  portion,
  value,
  amount,
  children,
}: {
  rank: number
  portion: number
  value: string
  amount: string
  children: ReactNode
}) {
  return (
    <span
      className={'gt-rank' + (rank === 0 ? ' is-leading' : '')}
      style={{ '--share': Math.max(0, Math.min(100, portion * 100)) + '%' } as CSSProperties}
    >
      {children}
      <span className="gt-rank-value">{value}</span>
      <small>{amount}</small>
    </span>
  )
}
function Rankings({
  data,
  custom,
  onTab,
  onClass,
  route = rowPath,
}: {
  route?: typeof rowPath
  data: SummaryStats
  custom: TrackerSpot[]
  onTab: (key: string) => void
  onClass: (name: string, spec: string) => void
}) {
  const { spots, total, classes } = data
  const anyClasses = classes.some((row) => row.className)
  const more = spots.slice(10)
  const classTime = classes.reduce((sum, c) => sum + c.seconds, 0)
  return (
    <div className="gt-third">
      <Panel
        title="Where your silver comes from"
        description="Your spots, ranked by the silver they made you."
        className={anyClasses ? 'gt-span-2' : 'gt-span-3'}
      >
        {spots.length > 0 ? (
          <div className="gt-ranks">
            {spots.slice(0, 10).map((s, i) => (
              <Link to={route(s.first, custom)} key={s.key}>
                <RankRow
                  rank={i}
                  portion={s.net / (spots[0].net || 1)}
                  amount={share(s.net, total.net)}
                  value={abbreviated(s.net)}
                >
                  <LocationName run={s.first} custom={custom} />
                </RankRow>
              </Link>
            ))}
            {more.length > 0 && (
              <button type="button" className="gt-view-more" onClick={() => onTab('spots')}>
                +{more.length} more spots · {abbreviated(more.reduce((sum, s) => sum + s.net, 0))}
              </button>
            )}
          </div>
        ) : null}
      </Panel>
      {anyClasses && (
        <Panel title="Class split" description="Share of your time and silver per hour for each class.">
          <div className="gt-ranks">
            {classes.slice(0, 10).map((row, i) => (
              <button
                type="button"
                key={row.label}
                onClick={() => (row.className ? onClass(row.className, row.spec) : onTab('classes'))}
              >
                <RankRow
                  rank={i}
                  portion={row.seconds / classes[0].seconds}
                  amount={share(row.seconds, classTime)}
                  value={abbreviated(row.hourly) + '/h'}
                >
                  <span className="gt-rank-class">
                    <ClassArt name={row.className} size={20} />
                    <span>
                      {row.className || 'No character'} <small>{specShort(row.spec)}</small>
                    </span>
                  </span>
                </RankRow>
              </button>
            ))}
            {classes.length > 10 && (
              <button type="button" className="gt-view-more" onClick={() => onTab('classes')}>
                +{classes.length - 10} more classes
              </button>
            )}
          </div>
        </Panel>
      )}
    </div>
  )
}
function Efficiency({ data, go }: { data: SummaryStats; go: (s: Session) => void }) {
  return (
    <div className="gt-half">
      <Panel
        title="Efficiency map"
        description="Hours played against median silver per hour. The dashed line is the median of your spots."
      >
        {data.spots.length ? <EfficiencyMap data={data} go={go} /> : null}
      </Panel>
      <Panel
        title="Consistency"
        description="How much your silver per hour moves between sessions. The box holds the middle half of your sessions."
      >
        <BoxPlots data={data} go={go} />
      </Panel>
    </div>
  )
}
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const fullWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const shade = (n: number, max: number) =>
  !n
    ? 'var(--surface-2)'
    : 'color-mix(in srgb,' +
      (n < 0 ? '#cc881d' : 'var(--mode)') +
      ' ' +
      Math.round(20 + (80 * Math.abs(n)) / (max || 1)) +
      '%, var(--dark))'
export function Calendar({
  data,
  select,
  classic = false,
}: {
  data: SummaryStats
  select: (day: string) => void
  classic?: boolean
}) {
  const { days } = data
  const first = Number(days[0]?.day.slice(0, 4) ?? new Date().getFullYear())
  const last = Number(days.at(-1)?.day.slice(0, 4) ?? new Date().getFullYear())
  const [current, year] = useState(last)
  const shown = Math.min(last, Math.max(first, current))
  const startMonth = classic || shown !== first ? 0 : new Date(days[0]?.date ?? Date.now()).getMonth()
  const endMonth = classic || shown !== last ? 11 : new Date(days.at(-1)?.date ?? Date.now()).getMonth()
  const start = new Date(shown, startMonth, 1, 12),
    end = new Date(shown, endMonth + 1, 1, 12)
  const offset = (start.getDay() + 6) % 7
  const records = new Map(days.map((d) => [d.day, d]))
  const values = days.filter((d) => d.day.startsWith(shown + '-'))
  const max = Math.max(0, ...values.map((v) => Math.abs(v.net)))
  const cells = [],
    months = []
  const formatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  for (let day = new Date(start); day < end; day.setDate(day.getDate() + 1)) {
    const key = localDay(+day),
      d = records.get(key)
    if (day.getDate() === 1)
      months.push(
        <span key={key} style={classic ? undefined : { gridColumn: 1 + Math.floor((cells.length + offset) / 7) }}>
          {day.toLocaleDateString('en-US', { month: 'short' })}
        </span>,
      )
    const details = d && (
      <div className="gt-chart-details">
        <strong>{formatter.format(day)}</strong>
        <span>Silver</span>
        <b>{number(d.net)}</b>
        <span>Hours played</span>
        <b>{number(d.seconds / 3600, 1)}</b>
        <span>Sessions</span>
        <b>{d.count}</b>
      </div>
    )
    const cell = (
      <button
        type="button"
        disabled={!d}
        aria-label={key + ' · ' + number(d?.net ?? 0) + ' silver'}
        style={{
          background: classic
            ? d
              ? 'rgba(34, 197, 94, ' + (0.24 + (0.76 * Math.abs(d.net)) / (max || 1)) + ')'
              : 'var(--surface-2)'
            : shade(d?.net ?? 0, max),
        }}
        onClick={() => select(key)}
      />
    )
    cells.push(
      <Tip text={details} key={key}>
        {cell}
      </Tip>,
    )
  }
  const columns = Math.ceil((cells.length + offset) / 7)
  return (
    <div
      className={'gt-calendar' + (classic ? '' : ' gt-range-calendar')}
      style={{ '--weeks': columns } as CSSProperties}
    >
      {classic ? (
        <>
          <div className="gt-classic-weekdays">
            {weekdays.map((label, i) => (
              <span key={label}>{i % 2 ? '' : label}</span>
            ))}
          </div>
          <Choice
            label="Calendar year"
            options={Array.from({ length: last - first + 1 }, (_, i) => String(last - i))}
            value={String(shown)}
            onChange={(v) => year(+v)}
          />
        </>
      ) : (
        first !== last && (
          <div className="gt-calendar-nav">
            <button type="button" onClick={() => year(shown - 1)} aria-label="Previous year" disabled={shown <= first}>
              <FaChevronLeft />
            </button>
            <strong>{shown}</strong>
            <button type="button" onClick={() => year(shown + 1)} aria-label="Next year" disabled={shown >= last}>
              <FaChevronRight />
            </button>
          </div>
        )
      )}
      {!classic && (
        <div className="gt-range-days">
          {weekdays.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      )}
      <div className="gt-matrix-scroll">
        <div className="gt-months">{months}</div>
        <div className="gt-calendar-grid" style={{ gridTemplateColumns: 'repeat(' + columns + ',minmax(0,1fr))' }}>
          {Array.from({ length: offset }, (_, i) => (
            <span key={i} />
          ))}
          {cells}
        </div>
      </div>
    </div>
  )
}
const two = (n: number) => String(n).padStart(2, '0')
function Hourly({ rows }: { rows: Session[] }) {
  const values = useMemo(() => weekdayHours(rows), [rows])
  const max = Math.max(...values.flat())
  const busy = values.flat().indexOf(max)
  return (
    <div className="gt-week-grid">
      {values.map((hours, i) => (
        <div className="gt-week-row" key={i}>
          <span>{weekdays[i]}</span>
          {hours.map((n, j) => (
            <Tip
              key={j}
              text={
                <>
                  <b>{fullWeek[i]}</b>
                  <br />
                  {two(j)}:00–{two((j + 1) % 24)}:00
                  <br />
                  {n.toFixed(1)} h
                </>
              }
            >
              <span
                aria-label={weekdays[i] + ' ' + j + ':00 · ' + number(n, 2) + 'h'}
                style={{ background: shade(n, max) }}
              />
            </Tip>
          ))}
        </div>
      ))}
      <div className="gt-week-row gt-times">
        <span />
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i}>{i % 3 ? '' : two(i)}</span>
        ))}
      </div>
      <small>
        Most active:{' '}
        <b>
          {fullWeek[Math.floor(busy / 24)]}, {two(busy % 24)}:00
        </b>
      </small>
    </div>
  )
}
export function Overview({
  data,
  custom,
  onTab,
  onClass,
  onDate,
  go,
  route,
  extraDrops,
}: {
  route?: typeof rowPath
  extraDrops?: ReactNode
  data: SummaryStats
  custom: TrackerSpot[]
  onTab: (key: string) => void
  onClass: (name: string, spec: string) => void
  onDate: (day: string) => void
  go: (r: Session) => void
}) {
  const { daily, rows } = data,
    any = !!rows.length
  const bestDay = data.days.reduce((a, b) => (a && a.net >= b.net ? a : b), data.days[0])
  const when = (date: number) =>
    new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const best = useMemo(() => {
    if (!rows.length) return []
    const runs = rows.map((s) => ({ s, ...totals(s) }))
    return (['net', 'hourly', 'time'] as const).map((field, i) => {
      const value = (r: (typeof runs)[number]) => (field === 'time' ? r.s.seconds : r[field])
      const row = runs.reduce((a, b) => (value(a) >= value(b) ? a : b))
      return {
        name: ['Best session', 'Best silver per hour', 'Longest session'][i],
        Icon: [FaTrophy, FaBolt, FaClock][i],
        value: field === 'time' ? runTime(value(row)) : abbreviated(value(row)),
        run: row.s,
      }
    })
  }, [rows])
  return (
    <>
      <Rankings data={data} route={route} custom={custom} onTab={onTab} onClass={onClass} />
      <Efficiency data={data} go={go} />
      <Journeys data={data} />
      <div className="gt-third">
        <Panel
          title="Grind calendar"
          className="gt-span-2"
          description="Silver earned per day."
          tools={
            <div className="gt-streaks">
              <span>
                Current streak: <b>{daily.current} days</b>
              </span>
              <span>
                Longest streak: <b>{daily.longest} days</b>
              </span>
            </div>
          }
        >
          {any && <Calendar data={data} select={onDate} />}
        </Panel>
        <Panel title="When you grind" description="Hours played per weekday and hour, in your local time.">
          {any && <Hourly rows={rows} />}
        </Panel>
      </div>
      <Panel title="Records" description="Your personal bests in this period.">
        {any && (
          <div className="gt-records">
            {best.map((b) => (
              <button type="button" key={b.name} onClick={() => go(b.run)}>
                <small>
                  <b.Icon />
                  {b.name}
                </small>
                <strong>{b.value}</strong>
                <LocationName run={b.run} custom={custom} />
                <small>{when(b.run.date)}</small>
              </button>
            ))}
            <button type="button" onClick={() => onDate(bestDay.day)}>
              <small>
                <FaCalendarDay />
                Best day
              </small>
              <strong>{abbreviated(bestDay.net)}</strong>
              <small>{when(bestDay.date)}</small>
            </button>
            <div>
              <small>
                <FaFire />
                Longest streak
              </small>
              <strong>{daily.longest} days</strong>
              <small>Current streak: {daily.current} days</small>
            </div>
          </div>
        )}
      </Panel>
      {any && (extraDrops ?? <TopDrops data={data} custom={custom} />)}
    </>
  )
}
