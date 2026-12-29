import { useId, useState } from 'react'
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Dot,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts'
import { Table2 } from 'lucide-react'
import { Button, Empty, Modal, Select, Tabs } from '@/components/ui'
import { shortDate, silver } from '@/lib/format'
import { SourceNote } from './common'
import { changePct, percent, tone, type ItemResult } from './model'
import { averageLabel, metrics, ranges, type HistoryRow, type HistoryView } from './historyView'

const dates = ranges.map((days) => ({ label: days + 'D', value: String(days) }))
const resolution = [
  { value: 'daily', label: 'Daily' },
  { value: 'hourly', label: 'Hourly readings' },
]
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' })
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const valueLabel = (value: number | null) => (value === null ? '—' : silver(value))
const stockChange = (row: HistoryRow) => {
  if (row.stockDelta === null || row.stockSince === null) return null
  const signed = (row.stockDelta > 0 ? '+' : '') + silver(row.stockDelta)
  return (
    'Stock change ' + signed + (row.stockSince === row.since ? '' : ' since ' + dateTimeFormat.format(row.stockSince))
  )
}
const comparisonNote = (row: HistoryRow, hourly: boolean) => {
  if (row.stockAt === null) return 'No stock reading'
  if (row.reset) return 'Trade counter reset'
  if (row.since === null) return hourly ? 'No prior consecutive hour' : 'No prior consecutive day'
  return 'Since ' + dateTimeFormat.format(row.since)
}

export function HistoryHover({ row, hourly = false }: { row: HistoryRow; hourly?: boolean }) {
  return (
    <div className="mk-history-hover">
      <strong>{hourly ? dateTimeFormat.format(row.at) : shortDate(row.at, true)} · UTC</strong>
      <dl>
        <dt>Daily price</dt>
        <dd className="mk-gold">{valueLabel(row.price)}</dd>
        <dt>Stock</dt>
        <dd className="mk-history-stock">{valueLabel(row.stock)}</dd>
        <dt>Units sold</dt>
        <dd className="mk-up">{valueLabel(row.sales)}</dd>
      </dl>
      {row.priceObservedAt !== null && <small>Price retrieved {dateTimeFormat.format(row.priceObservedAt)}</small>}
      {row.stockAt !== null && <small>Stock read {dateTimeFormat.format(row.stockAt)}</small>}
      {row.stockDelta !== null && <small>{stockChange(row)}</small>}
      <small>{comparisonNote(row, hourly)}</small>
    </div>
  )
}

function HistoryData({ view, close }: { view: HistoryView; close: () => void }) {
  return (
    <Modal
      title={view.hourly ? 'Hourly readings' : 'Daily records'}
      className="mk-dialog mk-history-data"
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={
        'All times in UTC. Dashes mark missing readings or sales without a comparable prior ' +
        (view.hourly ? 'hour.' : 'day.')
      }
    >
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Daily price</th>
              <th>Stock</th>
              <th>Units sold</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.toReversed().map((row) => (
              <tr key={row.at}>
                <td>{view.hourly ? dateTimeFormat.format(row.at) : shortDate(row.at, true)}</td>
                <td>
                  {valueLabel(row.price)}
                  {row.priceObservedAt !== null && (
                    <small>Retrieved {dateTimeFormat.format(row.priceObservedAt)}</small>
                  )}
                </td>
                <td>
                  {valueLabel(row.stock)}
                  {row.stockAt !== null && <small>{timeFormat.format(row.stockAt)}</small>}
                  {row.stockDelta !== null && <small>{stockChange(row)}</small>}
                </td>
                <td>
                  {valueLabel(row.sales)}
                  <small>{comparisonNote(row, view.hourly)}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  )
}

// A real zero is a dot on the baseline. Unobserved dates have no mark.
export function ReadingBar({ x, y, width, height, fill, value }: BarShapeProps) {
  return value === 0 ? (
    <Dot cx={x + width / 2} cy={y} r={2.25} fill={fill} />
  ) : (
    <Rectangle x={x} y={y} width={width} height={height} fill={fill} radius={[2, 2, 0, 0]} />
  )
}

function Plot({ view, label }: { view: HistoryView; label: string }) {
  const id = 'market-fill-' + useId().replace(/:/g, '')
  const { points, metric, hourly } = view
  const price = metric === 'price'
  const color = price ? 'var(--gold)' : metric === 'stock' ? 'var(--blue)' : 'var(--green)'
  const min = view.min ?? 0,
    max = view.max ?? 0
  const padding = Math.max(1, (max - min) * 0.16, max * 0.002)
  const first = points[0].at,
    last = points[points.length - 1].at
  const step = hourly ? 3_600_000 : 86_400_000
  const pad = first === last || !price ? step / 2 : 0
  const series = points.some((point) => point.secondary !== null) ? ['primary', 'secondary'] : ['primary']
  const isolated = points.some((point) => point.isolated)
  const ticks =
    points.length <= 7
      ? points.map((p) => p.at)
      : Array.from({ length: 6 }, (_, i) => points[Math.round(((points.length - 1) * i) / 5)].at)
  return (
    <div className="mk-chart-canvas" aria-label={label + ' history · ' + points.length + ' observations'}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={points} margin={{ top: 8, right: 12, bottom: 3, left: 0 }} accessibilityLayer>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0.015} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 5" />
          <XAxis
            dataKey="at"
            type="number"
            domain={[first - pad, last + pad]}
            ticks={ticks}
            minTickGap={30}
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            tickFormatter={(at) => (hourly && last - first < 86400000 ? timeFormat.format(at) : shortDate(at))}
          />
          <YAxis
            domain={[price ? Math.max(0, Math.floor(min - padding)) : 0, Math.ceil(max + padding)]}
            tickFormatter={(v) => silver(v, true)}
            allowDecimals={false}
            width={66}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={
              price ? { stroke: 'var(--muted)', strokeDasharray: '4 4' } : { fill: 'var(--muted)', fillOpacity: 0.15 }
            }
            content={({ active, payload }) => {
              const row = payload[0]?.payload
              return active && row ? <HistoryHover row={row} hourly={hourly} /> : null
            }}
          />
          {price ? (
            series.map((key) => (
              <Area
                key={key}
                type="linear"
                dataKey={key}
                stroke={color}
                fill={'url(#' + id + ')'}
                strokeWidth={2}
                dot={isolated ? { r: 2.5, fill: color } : false}
                activeDot={{ r: 4 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))
          ) : (
            <Bar dataKey="value" fill={color} maxBarSize={24} shape={ReadingBar} isAnimationActive={false} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export function HistoryPanel({
  result,
  view,
  set,
}: {
  result: ItemResult
  view: HistoryView
  set: (patch: Record<string, string>) => void
}) {
  const [expanded, show] = useState(false)
  const { metric, range, hourly, points, observedDays, average } = view
  const price = metric === 'price'
  const label = metrics.find((m) => m.value === metric)!.label
  const first = points[0],
    last = points.at(-1)
  const change = points.length >= 2 ? changePct(last!.value, first.value) : null
  const coverage =
    observedDays +
    ' of ' +
    range +
    ' days' +
    (hourly ? ' · ' + points.length + (points.length === 1 ? ' reading' : ' readings') : '')
  const note = price
    ? 'Daily prices from Arsha. Gaps mark dates without reported prices.'
    : metric === 'stock'
      ? 'Last stock reading in each observed UTC ' + (hourly ? 'hour.' : 'day.')
      : 'Counter changes between last readings on consecutive UTC ' +
        (hourly ? 'hours.' : 'days.') +
        ' Intervals vary. Gaps and counter resets are excluded.'
  const measured = hourly ? result.samples.at(-1)?.at : (result.daily?.at(-1)?.at ?? result.samples.at(-1)?.at)
  const stale = !result.quotes || result.quotes.stale || result.quotes.asOf !== measured
  return (
    <section className="panel mk-chart">
      <div className="mk-between">
        <h2>Market history</h2>
        <Tabs value={String(range)} onChange={(range) => set({ range })} options={dates} aria-label="Chart range" />
      </div>
      <div className="mk-between mk-metric-select">
        <Tabs value={metric} onChange={(metric) => set({ metric })} options={[...metrics]} aria-label="Chart data" />
        {price ? (
          <SourceNote source={result.history} />
        ) : (
          <Select
            aria-label="Observation interval"
            value={hourly ? 'hourly' : 'daily'}
            options={resolution}
            disabled={!result.daily}
            onChange={(series) => set({ series: series === 'daily' ? '' : series })}
          />
        )}
      </div>
      <div className="mk-between mk-history-period" aria-live="polite">
        <strong className={observedDays < range ? 'mk-warning' : ''}>
          {observedDays < range ? 'Partial · ' : ''}
          {coverage}
        </strong>
        {first && last && (
          <span>
            {first.at !== last.at && (hourly ? dateTimeFormat.format(first.at) : shortDate(first.at, true)) + ' – '}
            {hourly ? dateTimeFormat.format(last.at) : shortDate(last.at, true)} · UTC
          </span>
        )}
      </div>
      {first && last ? (
        <>
          <div className="mk-chart-key">
            <span>
              Low <b>{valueLabel(view.min)}</b>
            </span>
            <span>
              High <b>{valueLabel(view.max)}</b>
            </span>
            <span>
              Average <b>{averageLabel(average)}</b>
            </span>
            <span>
              Change <b className={tone(change)}>{percent(change)}</b>
            </span>
          </div>
          <Plot view={view} label={label} />
        </>
      ) : (
        <Empty
          title={price ? 'No price history for this variant' : 'Waiting for more observations'}
          description={
            price
              ? 'A daily series wasn’t supplied for this item.'
              : metric === 'sales'
                ? 'Sales need comparable readings on consecutive ' + (hourly ? 'hours.' : 'days.')
                : 'Stock is recorded when the market returns a fresh quote for this variant.'
          }
        />
      )}
      <div className="mk-history-notes">
        <div>
          <p className="mk-note">
            {note}
            {!price && points.some((row) => row.value === 0) ? ' Dots mark recorded zeroes.' : ''}
          </p>
          {!price && !!measured && (
            <p className={stale ? 'mk-warning' : 'mk-note'}>
              {stale ? 'Saved reading · ' : 'Last reading · '}
              {dateTimeFormat.format(measured)} UTC
            </p>
          )}
        </div>
        {!!view.rows.length && (
          <Button size="sm" variant="ghost" onClick={() => show(true)}>
            <Table2 size={15} />
            View data
          </Button>
        )}
      </div>
      {expanded && <HistoryData view={view} close={() => show(false)} />}
    </section>
  )
}
