import Nav from '../Nav'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Dialog, ToggleGroup } from 'radix-ui'
import {
  FaChartColumn,
  FaChartLine,
  FaHandFist,
  FaListOl,
  FaScaleBalanced,
  FaShieldHalved,
  FaUpRightAndDownLeftFromCenter,
  FaUserShield,
  FaXmark,
} from 'react-icons/fa6'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button } from '@/components/ui'
import { ClassArt, Tip } from './controls'
import { trackerRoot } from './locations'
import { number } from './stats'
import {
  popularity,
  popularityAsOf,
  popularityRate,
  series,
  trendWeeks,
  type WindowSize,
  type Popularity,
  type PopularityRow,
} from './popularity'
import './popularity.css'

function Heading({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <header className="gt-pop-heading">
      <span>{icon}</span>
      <h2>{title}</h2>
      {children}
    </header>
  )
}
function Spec({ row }: { row: PopularityRow }) {
  return (
    <span className="gt-spec-badge" style={{ background: row.fill }}>
      {row.awak ? 'Awak' : 'Succ'}
    </span>
  )
}
function Delta({ row: { delta } }: { row: PopularityRow }) {
  return (
    <span
      className="gt-rate-change"
      data-change={delta === null ? 'new' : delta >= 5 ? 'up' : delta <= -5 ? 'down' : 'stable'}
    >
      {delta === null
        ? 'new'
        : (delta > 0 ? '+' : '') + delta.toFixed(1) + '% ' + (delta < 0 ? '▼' : delta > 0 ? '▲' : '')}
    </span>
  )
}

function Distribution({ data }: { data: Popularity }) {
  const max = data.ranked[0].fraction > 10 ? 15 : 10
  return (
    <section>
      <Heading icon={<FaChartColumn />} title="Full class distribution" />
      <div className="gt-pop-dist" role="region" tabIndex={0} aria-label="Class share by specialization">
        <ResponsiveContainer width="100%" minWidth={0} height={data.ranked.length * 24 + 60}>
          <BarChart
            data={data.ranked}
            layout="vertical"
            margin={{ left: 0, top: 10, right: 34, bottom: 22 }}
            barCategoryGap="16%"
          >
            <XAxis type="number" domain={[0, max]} hide />
            <YAxis
              type="category"
              dataKey="label"
              axisLine={false}
              width={140}
              interval={0}
              tickLine={false}
              tick={{ fontSize: 12, fill: '#c8c8ca' }}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={{ fill: '#e5ecff20' }}
              content={({ active, payload }) => {
                const r = payload?.[0]?.payload as PopularityRow | undefined
                return active && r ? (
                  <div className="gt-pop-hover">
                    {r.label}
                    <br />
                    {r.rate} ({number(r.count)} sessions)
                  </div>
                ) : null
              }}
            />
            <Bar dataKey="fraction" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {data.ranked.map((r) => (
                <Cell key={r.key} fill={r.fill} />
              ))}
              <LabelList dataKey="rate" position="right" fill="#d7d7d9" fontSize={12} offset={4} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

const allSeries = series.map((s) => s.key)
const dotSize = { r: 3, strokeWidth: 1 }
function TrendChart({ values }: { values: string[] }) {
  const enabled = series.filter((s) => values.includes(s.key))
  // Use a stable 52-week axis. An unavailable reading is a gap and not a zero.
  return (
    <div className="gt-pop-graph">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
        <LineChart data={trendWeeks} margin={{ top: 18, right: 16, bottom: 3, left: 0 }}>
          <XAxis
            dataKey="week"
            tick={{ fill: '#929599', fontSize: 11 }}
            minTickGap={27}
            tickLine={false}
            height={26}
            axisLine={{ stroke: '#373a40' }}
            tickMargin={8}
          />
          {enabled.length > 0 && (
            <YAxis
              unit="%"
              width={40}
              domain={[0, 'auto']}
              tick={{ fill: '#929599', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickCount={7}
            />
          )}
          {enabled.length > 0 && <CartesianGrid vertical={false} stroke="#ffffff0b" />}
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: '#afb0b2', strokeDasharray: '4 4' }}
            wrapperStyle={{ zIndex: 3, pointerEvents: 'none' }}
            content={({ active, label, payload }) =>
              active && payload?.length ? (
                <div className="gt-pop-hover gt-pop-hover-many">
                  <strong>{label}</strong>
                  <div>
                    {payload.map((item) => (
                      <div key={item.dataKey as string}>
                        <i style={{ background: item.color }} />
                        {item.name}
                        <b>{popularityRate(Number(item.value))}</b>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null
            }
          />
          {enabled.map((s) => (
            <Line
              key={s.key}
              isAnimationActive={false}
              dataKey={s.key}
              name={s.label}
              type="monotoneX"
              stroke={s.color}
              strokeDasharray={s.awak ? '6 4' : undefined}
              strokeWidth={2}
              dot={false}
              activeDot={dotSize}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function Trend() {
  const [active, select] = useState(allSeries.slice(0, 15))
  const [expanded, expand] = useState(false)
  function draw(full: boolean) {
    return (
      <>
        <Heading icon={<FaChartLine />} title="Popularity trend">
          <nav aria-label="Trend controls">
            <small>Last 52 weeks</small>
            <Button variant="ghost" onClick={() => select(allSeries)}>
              Show all
            </Button>
            <Button variant="ghost" onClick={() => select([])}>
              Hide all
            </Button>
            {full ? (
              <Dialog.Close className="gt-pop-close" title="Close" aria-label="Close">
                <FaXmark />
              </Dialog.Close>
            ) : (
              <Dialog.Trigger asChild>
                <Button variant="ghost" title="Expand">
                  <FaUpRightAndDownLeftFromCenter />
                  Expand
                </Button>
              </Dialog.Trigger>
            )}
          </nav>
        </Heading>
        <ToggleGroup.Root
          type="multiple"
          className="gt-pop-legend"
          aria-label="Visible classes"
          value={active}
          onValueChange={select}
        >
          {series.map((s) => (
            <ToggleGroup.Item key={s.key} value={s.key}>
              <span style={{ background: s.color, opacity: s.awak ? 0.6 : 1 }} />
              {s.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        <TrendChart values={active} />
      </>
    )
  }
  return (
    <Dialog.Root open={expanded} onOpenChange={expand}>
      <section className="gt-pop-trend">{draw(false)}</section>
      <Dialog.Portal>
        <Dialog.Overlay className="gt-pop-dim" />
        <Dialog.Content className="gt-skin gt-pop-max gt-pop-trend" aria-describedby={undefined}>
          <Dialog.Title className="gt-sr">Popularity trend</Dialog.Title>
          {draw(true)}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
function SplitBar({ succ, awak, overall = false }: { succ: number; awak: number; overall?: boolean }) {
  return (
    <div className="gt-split-bar" data-overall={overall}>
      {(
        [
          ['Succession', 'Succ', succ],
          ['Awakening', 'Awak', awak],
        ] as const
      ).map(([label, short, count]) => {
        const portion = (count * 100) / (succ + awak)
        const title = short + ': ' + number(count)
        return (
          <Tip key={label} text={title}>
            <span tabIndex={0} style={{ width: portion + '%' }} aria-label={title + ' (' + Math.round(portion) + '%)'}>
              {overall && label + ' '}
              {(overall || portion >= 12) && Math.round(portion) + '%'}
            </span>
          </Tip>
        )
      })}
    </div>
  )
}
function Specializations({ data }: { data: Popularity }) {
  const leading = data.succ > data.awak ? 'Succession' : 'Awakening'
  return (
    <section className="gt-pop-split">
      <Heading icon={<FaScaleBalanced />} title="Succession vs Awakening" />
      <p>
        Overall, <b style={{ color: data.succ > data.awak ? 'var(--blue)' : 'var(--red)' }}>{leading}</b> is the more
        played spec right now.
      </p>
      <SplitBar {...data} overall />
      <small>How players split between the two specs of each class.</small>
      {data.splits.map((pair) => (
        <div key={pair.name} className="gt-spec-line">
          <span>
            <ClassArt name={pair.name} size={20} />
            {pair.name}
          </span>
          <SplitBar {...pair} />
        </div>
      ))}
      <footer>
        <span>Succession</span>
        <span>Awakening</span>
      </footer>
    </section>
  )
}

function PlayerGear({ data: d }: { data: Popularity }) {
  return (
    <section>
      <Heading icon={<FaUserShield />} title="Average player gear">
        <small>
          {number(d.samples)} sessions · Across {d.weeks} completed weeks of data.
        </small>
      </Heading>
      <div className="gt-pop-equipment">
        <div>
          <span>
            <FaHandFist />
          </span>
          <div>
            <small>Median AP</small>
            <b>{d.medianAP}</b>
            <small>avg {d.meanAP}</small>
          </div>
        </div>
        <div>
          <span>
            <FaShieldHalved />
          </span>
          <div>
            <small>Median DP</small>
            <b>{d.medianDP}</b>
            <small>avg {d.meanDP}</small>
          </div>
        </div>
      </div>
    </section>
  )
}
function FullTable({ data }: { data: Popularity }) {
  return (
    <section>
      <Heading icon={<FaListOl />} title="Full rankings" />
      <div className="gt-pop-table" role="region" aria-label="All class rankings" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Class</th>
              <th>Spec</th>
              <th>Rate %</th>
              <th>Δ %</th>
              <th>Rank Δ</th>
            </tr>
          </thead>
          <tbody>
            {data.ranked.map((r) => (
              <tr key={r.key}>
                <td>{r.rank}</td>
                <td>
                  <span>
                    <ClassArt name={r.name} size={24} />
                    {r.name}
                  </span>
                </td>
                <td>
                  <Spec row={r} />
                </td>
                <td>
                  <Tip text={number(r.count) + ' sessions'}>
                    <div tabIndex={0}>
                      {r.rate}
                      <div>
                        <i style={{ width: r.fraction * 5 + '%', background: r.fill }} />
                      </div>
                    </div>
                  </Tip>
                </td>
                <td>
                  <Delta row={r} />
                </td>
                <td>{r.move ? (r.move > 0 ? '↑ ' : '↓ ') + Math.abs(r.move) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
export default function ClassPopularity() {
  const [choice, choose] = useState<WindowSize>('month')
  const data = popularity[choice]
  return (
    <div className="gt-page gt-pop">
      <div className="gt-pop-title">
        <div>
          <FaChartLine />
          <h1>Class Popularity</h1>
        </div>
        <div>
          <small>{data.weeks} wk(s) in window</small>
          <ToggleGroup.Root
            type="single"
            value={choice}
            onValueChange={(v) => v && choose(v as WindowSize)}
            aria-label="Popularity window"
          >
            <ToggleGroup.Item value="week">Week</ToggleGroup.Item>
            <ToggleGroup.Item value="month">Month</ToggleGroup.Item>
          </ToggleGroup.Root>
        </div>
      </div>
      <Nav active="classes" />
      <section className="gt-pop-five" aria-label="Top five">
        {data.ranked.slice(0, 5).map((r) => (
          <article key={r.key}>
            <ClassArt name={r.name} size={40} />
            <div>
              <b>{r.name}</b>
              <Spec row={r} />
            </div>
            <div>
              <strong style={{ color: r.fill }}>{r.rate}</strong>
              <Delta row={r} />
            </div>
          </article>
        ))}
      </section>
      <Distribution data={data} />
      <Trend />
      <Specializations data={data} />
      <PlayerGear data={data} />
      <FullTable data={data} />
      <footer className="gt-pop-source">
        <span>
          <a href="https://garmoth.com/grind-tracker/class-popularity" target="_blank" rel="noopener noreferrer">
            Garmoth class statistics
          </a>{' '}
          · {popularityAsOf} · {number(data.total)} sessions with a known specialization
        </span>
        <Link to={trackerRoot + '/class-popularity?view=reports'}>Compare my sessions and regional reports</Link>
      </footer>
    </div>
  )
}
