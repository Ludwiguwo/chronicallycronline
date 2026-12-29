import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartSpline, Info, Medal } from 'lucide-react'
import { Button, Empty, PageTitle, Select, Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import { FromPerformance, GrindLibrary } from '@/features/looks/GrindRanking'
import {
  AddSession,
  Amount,
  Meter,
  Period,
  Portrait,
  SourceChoice,
  SourceNote,
  options,
  percent,
  tracker,
  unique,
} from './common'
import { classStats, localDay, startOfDays, tiers, timeLabel, type Sample, type TierMetric } from './insights'
import { useSamples } from './state'
import Nav from './Nav'

type Classes = ReturnType<typeof classStats>
const colors = ['var(--gold)', 'var(--blue)', 'var(--green)', '#c197e7', '#ed9091']

function Trend({ samples, bySpec, ranking }: { samples: Sample[]; bySpec: boolean; ranking: Classes }) {
  const cutoff = startOfDays(7 * 52)
  const recent = samples.filter((s) => s.at >= cutoff)
  const tracked = ranking.slice(0, 5).map((g) => g.label)
  const weeks = new Map<string, { day: string; total: number; values: number[] }>()
  for (const s of recent) {
    const d = new Date(s.at)
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    const day = localDay(d.getTime())
    const week = weeks.get(day) ?? { day, total: 0, values: tracked.map(() => 0) }
    const label = s.className + (bySpec && s.spec ? ' · ' + s.spec : '')
    const i = tracked.indexOf(label)
    if (i >= 0) week.values[i] += s.seconds
    week.total += s.seconds
    weeks.set(day, week)
  }
  if (weeks.size < 2) return null
  const data = Array.from(weeks.values())
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((w) => ({ day: w.day, ...Object.fromEntries(w.values.map((n, i) => ['value' + i, (n / w.total) * 100])) }))
  return (
    <section className="panel gr-padded stack">
      <h3>Weekly share of playtime</h3>
      <div className="row gr-caption">
        {tracked.map((label, i) => (
          <span className="gr-line-key" key={label} style={{ color: colors[i] }}>
            {label}
          </span>
        ))}
      </div>
      <div className="gr-chart-box">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={data} margin={{ top: 8, right: 10, bottom: 3, left: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
            <XAxis
              dataKey="day"
              tickFormatter={(v) => String(v).slice(5)}
              tick={{ fontSize: 11, fill: 'var(--muted)' }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              width={48}
              unit="%"
              domain={[0, 100]}
              tick={{ fontSize: 11, fill: 'var(--muted)' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: 12,
              }}
              labelFormatter={(v) => 'Week of ' + v}
              formatter={(v) => percent(Number(v))}
            />
            {tracked.map((label, i) => (
              <Line
                key={label}
                dataKey={'value' + i}
                name={label}
                stroke={colors[i]}
                strokeWidth={2}
                dot={{ r: 2 }}
                type="linear"
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <span className="gr-caption">
        Top five in the selected window. Weeks begin Monday, and only active weeks from the last year are shown.
      </span>
    </section>
  )
}

function Rankings({
  classes,
  previous,
  metric,
  showTier,
}: {
  classes: Classes
  previous: Classes
  metric: TierMetric
  showTier: boolean
}) {
  return (
    <section className="panel">
      <div className="gr-between gr-panel-head">
        <h2>{showTier ? 'Performance by class' : 'Playtime by class'}</h2>
        <span className="gr-caption">{classes.length} groups</span>
      </div>
      <div className="table-scroll">
        <table className="data-table gr-table gr-class-table">
          <thead>
            <tr>
              <th>Class</th>
              <th>{showTier ? 'Tier' : 'Playtime share'}</th>
              {!!previous.length && !showTier && <th>Change</th>}
              <th>Runs</th>
              <th>Time</th>
              <th>Trash / hr</th>
              <th>Median / hr</th>
              <th>Silver / hr</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((g, index) => {
              const before = previous.find((row) => row.label === g.label)
              const change = (g.share - (before?.share ?? 0)) * 100
              return (
                <tr key={g.label}>
                  <td>
                    <div className="gr-identity">
                      <span className="gr-rank">{index + 1}</span>
                      <Portrait name={g.character} size={36} />
                      <div>
                        <b>{g.character}</b>
                        {g.spec && <small>{g.spec}</small>}
                      </div>
                    </div>
                  </td>
                  <td>
                    {showTier ? (
                      <strong className="gr-tier-code" data-tier={g.tier}>
                        {g.tier ?? '—'}
                      </strong>
                    ) : (
                      <div className="gr-class-meter">
                        <Meter fraction={g.share} label={g.label + ' share'} />
                        {percent(g.share * 100, 1)}
                      </div>
                    )}
                  </td>
                  {!!previous.length && !showTier && (
                    <td className={change > 0 ? 'gr-green' : change < 0 ? 'gr-loss' : ''}>
                      {!before ? 'New' : (change > 0 ? '+' : '') + change.toFixed(1) + ' pp'}
                    </td>
                  )}
                  <td>{g.count}</td>
                  <td>{timeLabel(g.seconds)}</td>
                  <td className={showTier && metric === 'trashHourly' ? 'gr-gold' : ''}>{silver(g.trashHourly)}</td>
                  <td>
                    <Amount n={g.median} highlight={showTier && metric === 'median'} />
                  </td>
                  <td>
                    <Amount n={g.hourly} highlight={showTier && metric === 'hourly'} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
export default function ClassesPage({ tier }: { tier: boolean }) {
  const data = useSamples()
  const [bySpec, setBySpec] = useState(true)
  const [spot, setSpot] = useState('')
  const [metric, setMetric] = useState<TierMetric>('hourly')
  const [hours, setHours] = useState('1')
  const [period, setPeriod] = useState('0')
  const days = Number(period)
  const start = days ? startOfDays(days) : 0
  const prior = days ? startOfDays(2 * days) : 0
  const records = data.samples.filter((s) => s.mode === 'pve' && s.className)
  const selected = records.filter((s) => !spot || s.spot === spot)
  const samples = selected.filter((s) => s.at >= start)
  const classes = classStats(samples, bySpec, metric, Number(hours)).sort((a, b) =>
    tier ? b[metric] - a[metric] : b.seconds - a.seconds,
  )
  const previous = classStats(
    selected.filter((s) => s.at >= prior && s.at < start),
    bySpec,
    metric,
    Number(hours),
  )
  const hasTiers = classes.some((g) => g.tier)
  const units = metric === 'trashHourly' ? 'trash items / hr' : 'silver / hr'
  return (
    <>
      <PageTitle
        title={tier ? 'Grind tiers' : 'Class popularity'}
        description={
          tier
            ? 'Browse player PvE rankings or compare class results by hourly earnings, median pace or trash collected.'
            : 'Compare the share of recorded grinding time by class and specialization.'
        }
        actions={
          <>
            <Button asChild>
              <Link to={tracker + (tier ? '/class-popularity' : '/tier-list')}>
                {tier ? (
                  <>
                    <ChartSpline size={15} />
                    Class popularity
                  </>
                ) : (
                  <>
                    <Medal size={15} />
                    Grind tiers
                  </>
                )}
              </Link>
            </Button>
            <AddSession />
          </>
        }
      />
      <Nav active={tier ? 'tiers' : 'classes'} />
      {tier && <GrindLibrary />}
      <div className="stack">
        {tier && (
          <div className="gr-between lk-grind-performance" id="grind-performance">
            <h2>Session performance</h2>
            <FromPerformance
              samples={samples}
              bySpec={bySpec}
              metric={metric}
              hours={Number(hours)}
              days={days}
              source={data.dataSource}
              spot={spot}
              enabled={hasTiers && !data.board.loading && !data.board.error}
            />
          </div>
        )}
        <div className="gr-toolbar">
          <SourceChoice query={data} />
          <div className="row">
            <Select
              aria-label="Filter classes by spot"
              value={spot}
              options={options(unique(records.map((r) => r.spot)), 'All spots')}
              onChange={setSpot}
            />
            <Period value={period} onChange={setPeriod} />
            <Switch label="Split by specialization" checked={bySpec} onChange={setBySpec} />
          </div>
        </div>
        {tier && (
          <div className="row">
            <Select
              aria-label="Tier metric"
              value={metric}
              onChange={(v) => setMetric(v as TierMetric)}
              options={[
                { value: 'hourly', label: 'Silver / hr' },
                { value: 'median', label: 'Median silver / hr' },
                { value: 'trashHourly', label: 'Trash / hr' },
              ]}
            />
            <Select
              aria-label="Minimum hours"
              value={hours}
              onChange={setHours}
              options={[
                { value: '0', label: 'Any sample size' },
                { value: '1', label: 'At least 1 hour' },
                { value: '5', label: 'At least 5 hours' },
                { value: '10', label: 'At least 10 hours' },
              ]}
            />
          </div>
        )}
        <SourceNote query={data} />
        {!data.board.loading && !classes.length && !data.board.error ? (
          <Empty
            className="panel gr-empty-art"
            title={spot ? 'No matching classes' : 'No class samples yet'}
            description={
              data.dataSource === 'personal'
                ? 'Select a class when logging a grinding session. Your journal will populate this view automatically.'
                : 'Choose a different spot or time range, or share a class-tagged run in the league.'
            }
          >
            {data.dataSource === 'personal' ? (
              <AddSession />
            ) : (
              <Button asChild>
                <Link to={tracker + '/league'}>Open league</Link>
              </Button>
            )}
          </Empty>
        ) : (
          !!classes.length && (
            <>
              {tier ? (
                hasTiers ? (
                  <section className="panel gr-tier-list">
                    {tiers.map((rank) => {
                      const group = classes.filter((g) => g.tier === rank)
                      return (
                        <div key={rank} className="gr-tier-row">
                          <div className="gr-tier-code" data-tier={rank}>
                            {rank}
                          </div>
                          <div className="row">
                            {group.length ? (
                              group.map((g) => (
                                <div key={g.label} className="gr-tier-member">
                                  <Portrait name={g.character} size={40} />
                                  <div>
                                    <b>{g.label}</b>
                                    <small>
                                      {silver(g[metric], true)} {units}
                                    </small>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <span className="gr-caption">No qualifying groups</span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </section>
                ) : (
                  <div role="status" className="gr-warning row">
                    <Info size={15} />
                    Tiers require two qualifying groups and a positive leading result. Adjust the minimum hours or log
                    more runs.
                  </div>
                )
              ) : (
                <Trend samples={samples} bySpec={bySpec} ranking={classes} />
              )}
              <Rankings showTier={tier} classes={classes} metric={metric} previous={previous} />
            </>
          )
        )}
        <p className="gr-caption">
          {tier
            ? 'Each tier compares the selected metric with the leading eligible group. S starts at 95%, A at 85%, B at 70%, C at 55%, and D covers lower results. A dash means unranked. Gear, buffs and zone choice affect the result.'
            : 'Only grinding runs with a recorded class count. Shares use time played. Change is in percentage points versus the preceding period when earlier sessions exist.'}
        </p>
      </div>
    </>
  )
}
