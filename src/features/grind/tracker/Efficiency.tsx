import type { CSSProperties } from 'react'
import {
  CartesianGrid,
  Dot,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  type ScatterShapeProps,
} from 'recharts'
import { Tip } from './controls'
import { type Session } from '../session'
import { number, abbreviated, type SummaryStats } from './stats'
import { hourTicks, linearTicks } from './chartTicks'
type Zone = SummaryStats['spots'][number]
const ticks = { fontSize: 11, fill: '#86888c' }
const domain = (tick: number[]) => [tick[0], tick.at(-1)!] as [number, number]
function Details({ row, box = false }: { row: Zone; box?: boolean }) {
  return (
    <div className="gt-chart-details">
      <strong>{row.label}</strong>
      {!box && (
        <>
          <span>Total Silver</span>
          <b>{number(row.net)}</b>
          <span>Hours played</span>
          <b>{number(row.seconds / 3600, 1)}h</b>
        </>
      )}
      <span>Sessions</span>
      <b>{box ? row.paceCount : row.count}</b>
      <small>Silver per hour</small>
      <span>Median</span>
      <b>{abbreviated(row.median)}</b>
      <span>Middle 50%</span>
      <b>
        {abbreviated(row.q1)} – {abbreviated(row.q3)}
      </b>
      {box && (
        <>
          <span>10th to 90th percentile</span>
          <b>
            {abbreviated(row.p10)} – {abbreviated(row.p90)}
          </b>
          <span>Best silver per hour</span>
          <b>{abbreviated(row.max)}</b>
        </>
      )}
    </div>
  )
}
export function EfficiencyMap({ data, go }: { data: SummaryStats; go: (s: Session) => void }) {
  const dots = data.spots.map((s, i) => ({ ...s, hours: s.seconds / 3600, lead: i === 0 }))
  if (!dots.length) return null
  const x = hourTicks(dots.map((d) => d.hours))
  const y = linearTicks(Math.min(...dots.map((d) => d.median)), Math.max(...dots.map((d) => d.median)) * 1.12, 6)
  const marker = ({ cx, cy, payload }: ScatterShapeProps) => {
    const lead = payload.lead
    const right = payload.hours / x.ticks.at(-1)! > 0.73
    return (
      <g>
        <Dot cx={cx} cy={cy} r={lead ? 6 : 5} fill={lead ? 'var(--mode)' : '#54575a'} stroke="var(--surface)" />
        {lead && (
          <text
            x={Number(cx) + (right ? -12 : 12)}
            y={Number(cy) + 4}
            fontSize={11}
            textAnchor={right ? 'end' : 'start'}
            fill="var(--ink)"
          >
            {payload.label}
          </text>
        )}
      </g>
    )
  }
  return (
    <div className="gt-scatter" role="img" aria-label="Hours played and median silver per hour by spot">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ScatterChart margin={{ left: 0, right: 24, top: 15, bottom: 0 }}>
          <CartesianGrid stroke="#ffffff0f" />
          <XAxis
            dataKey="hours"
            type="number"
            name="Hours"
            scale={x.scale}
            domain={domain(x.ticks)}
            ticks={x.ticks}
            tickFormatter={(v) => number(v, v < 0.1 ? 3 : 1) + 'h'}
            axisLine={false}
            tickLine={false}
            tick={ticks}
          />
          <YAxis
            dataKey="median"
            type="number"
            name="Median"
            tickFormatter={(n) => abbreviated(n)}
            domain={domain(y)}
            ticks={y}
            width={44}
            axisLine={false}
            tickLine={false}
            tick={ticks}
          />
          <ReferenceLine
            y={data.medianOfSpots}
            label={{
              position: 'insideTopRight',
              value: 'p50 ' + abbreviated(data.medianOfSpots),
              fill: '#86888c',
              fontSize: 10,
            }}
            stroke="#86888c"
            strokeDasharray="3 4"
          />
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="gt-tip">
                  <Details row={payload[0].payload} />
                </div>
              ) : null
            }
          />
          <Scatter
            data={dots}
            fill="var(--mode)"
            cursor="pointer"
            shape={marker}
            isAnimationActive={false}
            onClick={(dot) => go(dot.payload.first)}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

export function BoxPlots({ data, go }: { data: SummaryStats; go: (s: Session) => void }) {
  const rows = data.spots.filter((s) => s.paceCount >= 3).slice(0, 8)
  if (!rows.length) return <p className="gt-empty">No data</p>
  const axis = linearTicks(Math.min(...rows.map((s) => s.p10)), Math.max(...rows.map((s) => s.p90)), 4)
  const [min, max] = domain(axis)
  const share = (n: number) => ((n - min) * 100) / (max - min) + '%'
  return (
    <div
      className="gt-whiskers"
      style={{ '--plot-height': Math.max(220, rows.length * 38 + 40) + 'px' } as CSSProperties}
    >
      <div className="gt-box-ticks" aria-hidden>
        {axis.map((n) => (
          <span key={n} style={{ left: share(n) }}>
            <span>{abbreviated(n)}</span>
          </span>
        ))}
      </div>
      {rows.map((zone, i) => (
        <Tip key={zone.key} text={<Details row={zone} box />}>
          <button
            onClick={() => go(zone.first)}
            type="button"
            className="gt-whisker"
            data-leading={i === 0}
            aria-label={
              zone.label +
              ' · Median ' +
              number(zone.median) +
              ' · Middle 50% ' +
              number(zone.q1) +
              ' to ' +
              number(zone.q3)
            }
          >
            <span>{zone.label}</span>
            <span className="gt-box-axis">
              <i style={{ left: share(zone.p10), right: 'calc(100% - ' + share(zone.p90) + ')' }} />
              <b style={{ left: share(zone.q1), right: 'calc(100% - ' + share(zone.q3) + ')' }} />
              <em style={{ left: share(zone.median) }} />
            </span>
          </button>
        </Tip>
      ))}
    </div>
  )
}
