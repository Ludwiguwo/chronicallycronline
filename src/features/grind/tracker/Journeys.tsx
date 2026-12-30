import { useMemo, useState } from 'react'
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  LineChart,
  Scatter,
  Tooltip,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts'
import { ToggleGroup } from 'radix-ui'
import { FaArrowTrendUp } from 'react-icons/fa6'
import { ItemArt, Tip } from './controls'
import { dateLabel } from '../common'
import { useGrind } from '../state'
import { useTrackerPrices } from './usePrices'
import { type TrackerSpot } from './locations'
import { type SummaryStats, number, abbreviated } from './stats'
import { expJourney, topDrops, trends, levelFigures } from './journey'
import type { CSSProperties } from 'react'
const lineColor = (index: number) => (index ? '#5b5e62' : 'var(--mode)')
const tick = { fontSize: 11, fill: '#888a8e' }
const fmt = (n: number) => abbreviated(n)
const pct = (n: number) => number(n, 2) + '%'
const time = (v: number) => new Date(v).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
const axes = (showPercent = false) => (
  <>
    <CartesianGrid vertical={false} stroke="#ffffff0e" />
    <XAxis
      type="number"
      domain={['dataMin', 'dataMax']}
      dataKey="at"
      axisLine={false}
      tickLine={false}
      tick={tick}
      tickFormatter={time}
      minTickGap={45}
      tickCount={12}
    />
    <YAxis
      width={48}
      domain={['auto', 'auto']}
      tickLine={false}
      axisLine={false}
      tick={tick}
      tickFormatter={showPercent ? pct : fmt}
    />
  </>
)
export function Journeys({ data, experienceOnly = false }: { data: SummaryStats; experienceOnly?: boolean }) {
  const [hidden, hide] = useState<string[]>([])
  const [unit, setUnit] = useState('exp')
  const showPercent = unit === 'percent' || !data.rows.some((row) => row.exp && levelFigures.has(row.level))
  const lines = useMemo(() => trends(data), [data])
  const series = useMemo(() => expJourney(data.rows, showPercent), [data.rows, showPercent])
  return (
    <>
      {!experienceOnly && !!lines.length && (
        <section className="gt-panel">
          <header className="gt-panel-head">
            <div>
              <h3>Getting better?</h3>
              <p>Rolling median of your last 5 sessions per spot.</p>
            </div>
          </header>
          <div className="gt-panel-body">
            <div className="gt-trend">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
                  {axes()}
                  <Tooltip
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <div className="gt-tip">
                          {dateLabel(payload[0].payload.at, true)}
                          {payload.map((t) => (
                            <div key={String(t.name)}>
                              {t.name} · {number(Number(t.value))}/h
                            </div>
                          ))}
                        </div>
                      ) : null
                    }
                  />
                  {lines.map((l, i) => (
                    <Line
                      key={l.id}
                      name={l.title}
                      data={l.series}
                      hide={hidden.includes(l.id)}
                      type="monotone"
                      stroke={lineColor(i)}
                      strokeWidth={i ? 1.2 : 2.2}
                      dot={false}
                      isAnimationActive={false}
                      connectNulls
                      dataKey="silver"
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="gt-trend-legend">
              {lines.map(({ id, title, change }, i) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={!hidden.includes(id)}
                  onClick={() => hide((prior) => (prior.includes(id) ? prior.filter((v) => v !== id) : [...prior, id]))}
                >
                  <i style={{ background: lineColor(i) }} />
                  {title}
                  {change !== null && (
                    <b style={{ color: change >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {change > 0 ? '+' : ''}
                      {number(change)}%
                    </b>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
      {!!series.length && (
        <section className="gt-panel">
          <header className="gt-panel-head">
            <h3 className="gt-inline">
              <FaArrowTrendUp color="var(--green)" />
              EXP per hour journey
            </h3>
            <ToggleGroup.Root
              type="single"
              className="gt-chart-units"
              aria-label="Experience unit"
              value={showPercent ? 'percent' : 'exp'}
              onValueChange={(v) => v && setUnit(v)}
            >
              <ToggleGroup.Item value="exp" disabled={!data.rows.some((row) => row.exp && levelFigures.has(row.level))}>
                EXP/h
              </ToggleGroup.Item>
              <ToggleGroup.Item value="percent">%/h</ToggleGroup.Item>
            </ToggleGroup.Root>
          </header>
          <div className="gt-panel-body">
            <div className="gt-trend">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={series} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
                  {axes(showPercent)}
                  <Tooltip
                    content={({ active, payload }) => {
                      const d = payload?.[0]?.payload
                      return active && d ? (
                        <div className="gt-tip">
                          {d.title} · Lv. {d.level}
                          <br />
                          {dateLabel(d.at, true)}
                          <br />
                          {showPercent ? pct(d.value) : number(d.value)} /h · Median{' '}
                          {showPercent ? pct(d.median) : number(d.median)}
                        </div>
                      ) : null
                    }}
                  />
                  <Area
                    dataKey="median"
                    type="monotone"
                    fill="#48bb78"
                    fillOpacity={0.08}
                    stroke="#37c580"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Scatter dataKey="value" fill="#4299e1" fillOpacity={0.7} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}
    </>
  )
}
export function TopDrops({ data, custom }: { data: SummaryStats; custom: TrackerSpot[] }) {
  const { region } = useGrind()
  const { book } = useTrackerPrices(region)
  const rows = useMemo(() => topDrops(data.rows, custom, book), [data.rows, custom, book])
  if (!rows.length) return null
  return (
    <section className="gt-panel">
      <header className="gt-panel-head">
        <div>
          <h3>Top drops</h3>
          <p>
            Your most valuable loot, at current market prices before tax.
            {rows.some((v) => v.fallback) ? ' Saved prices fill missing quotes.' : ''}
          </p>
        </div>
      </header>
      <div className="gt-panel-body gt-top-drops">
        {rows.map((entry, i) => (
          <Tip
            key={entry.drop.key + '-' + i}
            text={
              entry.drop.name +
              ' · ' +
              number(entry.price) +
              ' × ' +
              number(entry.quantity) +
              ' = ' +
              number(entry.total)
            }
          >
            <div tabIndex={0} style={{ '--share': (entry.total * 100) / rows[0].total + '%' } as CSSProperties}>
              <small>{i + 1}</small>
              <ItemArt item={entry.drop} tip={false} size={36} />
              <div>
                <span>{entry.drop.name}</span>
                <small>×{number(entry.quantity)}</small>
              </div>
              <b>{abbreviated(entry.total)}</b>
            </div>
          </Tip>
        ))}
      </div>
    </section>
  )
}
