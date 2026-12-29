import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Clock, Scale, TrendingUp } from 'lucide-react'
import { silver } from '@/lib/format'
import { Amount, dateLabel, Meter, percent } from './common'
import { distribution, type InsightOrder, type InsightRow, type InsightView } from './comparisons'
import { summarize, timeLabel, type Sample } from './insights'
import { activities } from './session'

const axis = { tick: { fontSize: 11, fill: 'var(--muted)' }, axisLine: false, tickLine: false }
const tooltip = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }
const compact = (v: number) => silver(v, true)
const units: Record<InsightOrder, string> = {
  hourly: 'Silver / hr',
  median: 'Median silver / hr',
  delta: 'Vs. peers / hr',
  seconds: 'Hours',
  trashHourly: 'Trash / hr',
  latest: 'Recent',
  net: 'Net silver',
}

function RankingChart({ rows, order }: { rows: InsightRow[]; order: InsightOrder }) {
  const shown = rows.filter((row) => row[order] !== null).slice(0, 7)
  const data = shown.map((r, i) => ({
    name: r.label + (r.detail ? ' · ' + r.detail : r.mode ? ' · ' + activities[r.sample.mode] : ''),
    amount: order === 'seconds' ? r.seconds / 3600 : r[order],
    key: i,
  }))
  if (!data.length)
    return (
      <p className="gr-caption">
        Peer comparisons need matching runs from at least two groups. Select another metric or widen your filters.
      </p>
    )
  return (
    <div className="gr-chart-box" style={{ height: Math.max(112, 38 * data.length + 32) }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart layout="vertical" data={data} margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" horizontal={false} strokeDasharray="3 4" />
          <YAxis
            {...axis}
            type="category"
            dataKey="key"
            width={105}
            interval={0}
            tickFormatter={(v) => {
              const s = data[Number(v)]?.name ?? ''
              return s.length > 16 ? s.slice(0, 15) + '…' : s
            }}
          />
          <XAxis {...axis} type="number" tickFormatter={compact} minTickGap={20} />
          <Tooltip
            cursor={{ fill: 'var(--surface-2)' }}
            contentStyle={tooltip}
            labelFormatter={(v) => data[Number(v)]?.name ?? ''}
            formatter={(v) => (order === 'seconds' ? timeLabel(Number(v) * 3600) : silver(Number(v)))}
          />
          <ReferenceLine x={0} stroke="var(--muted)" strokeOpacity={0.6} />
          <Bar
            name={units[order]}
            dataKey="amount"
            fill="var(--gold)"
            radius={3}
            maxBarSize={17}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function SessionScatter({ samples, baseline }: { samples: Sample[]; baseline: number }) {
  const data = samples.map((s) => ({ hours: s.seconds / 3600, hourly: (s.net * 3600) / s.seconds, s }))
  return (
    <div className="gr-chart-box">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ScatterChart margin={{ left: 0, right: 18, top: 10, bottom: 4 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis
            {...axis}
            type="number"
            dataKey="hours"
            name="Hours"
            minTickGap={22}
            tickFormatter={(v) => timeLabel(Number(v) * 3600)}
          />
          <YAxis {...axis} type="number" dataKey="hourly" name="Silver / hr" width={65} tickFormatter={compact} />
          <Tooltip
            cursor={{ stroke: 'var(--muted)', strokeDasharray: '4 4' }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof data)[number] | undefined
              return active && row?.s ? (
                <div className="gr-scatter-tip" style={tooltip}>
                  <strong>{row.s.spot}</strong>
                  <span>
                    {dateLabel(row.s.at)} · {timeLabel(row.s.seconds, true)}
                  </span>
                  <b className="gr-gold">{silver(row.hourly)} silver / hr</b>
                </div>
              ) : null
            }}
          />
          <ReferenceLine y={baseline} stroke="var(--blue)" strokeDasharray="5 6" ifOverflow="extendDomain" />
          <Scatter name="Sessions" data={data} fill="var(--gold)" fillOpacity={0.74} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function InsightChart({
  rows,
  view,
  order,
  samples,
}: {
  rows: InsightRow[]
  view: InsightView
  order: InsightOrder
  samples: Sample[]
}) {
  const summary = summarize(samples)
  const ranges = distribution(samples)
  const sessions = view === 'sessions'
  const matched = rows.reduce((n, r) => n + r.matchedCount, 0)
  return (
    <>
      <section className="panel gr-figures" aria-label="Insights sample">
        <div>
          <span>
            <Clock size={15} />
            Time played
          </span>
          <strong>{timeLabel(summary.seconds)}</strong>
        </div>
        <div>
          <span>
            <TrendingUp size={15} />
            Silver / hr
          </span>
          <strong>
            <Amount n={summary.hourly} highlight />
          </strong>
        </div>
        <div>
          <span>
            <Scale size={15} />
            Median / hr
          </span>
          <strong>
            <Amount n={summary.median} />
          </strong>
        </div>
        <div>
          <span>Positive runs</span>
          <strong>
            {ranges.profitable} <small>of {summary.count}</small>
          </strong>
        </div>
      </section>
      <div className="gr-analysis gr-insight-visuals">
        <section className="panel gr-chart">
          <div className="gr-between">
            <h2>
              {sessions
                ? 'Duration and earnings'
                : (view === 'spots' ? 'Spots' : 'Classes') + ' by ' + units[order].toLowerCase()}
            </h2>
            <span className="gr-caption">{sessions ? 'Each point is a run' : 'Up to 7 leading groups'}</span>
          </div>
          {sessions ? (
            <SessionScatter samples={samples} baseline={summary.hourly} />
          ) : (
            <RankingChart rows={rows} order={order} />
          )}
          <p className="gr-caption">
            {sessions
              ? 'The dashed line is total net silver divided by total hours. Overlapping points can represent several sessions.'
              : 'The chart follows the table sort. Adjust the minimum time to leave out short samples.'}
          </p>
        </section>
        <section className="panel gr-breakdown">
          <h2>Session spread</h2>
          <div className="gr-spread">
            {summary.count > 1 ? (
              <>
                <strong>
                  <Amount n={ranges.low!} /> – <Amount n={ranges.high!} />
                </strong>
                <span className="gr-caption">Middle 50% of hourly rates · {summary.count} runs</span>
              </>
            ) : (
              <span className="gr-caption">A second run will reveal how much hourly earnings vary.</span>
            )}
          </div>
          <div className="gr-field-note">
            <div className="gr-between gr-caption">
              <span>Comparable runs</span>
              <b>
                {matched} of {summary.count}
              </b>
            </div>
            <Meter fraction={matched / summary.count} label="Comparable share" />
          </div>
          <dl className="gr-performance">
            <div>
              <dt>Losses</dt>
              <dd>{ranges.loss}</dd>
            </div>
            <div>
              <dt>Under 15 min</dt>
              <dd>{ranges.short}</dd>
            </div>
            <div>
              <dt>Profitable</dt>
              <dd>{percent((ranges.profitable * 100) / summary.count, 1)}</dd>
            </div>
          </dl>
          <p className="gr-caption">
            The median treats each run equally. A short run with one rare drop can have a very high hourly rate.
          </p>
        </section>
      </div>
    </>
  )
}
