import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso'
import { ArrowDown, ArrowUp, ArrowUpDown, Calculator } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty } from '@/components/ui'
import { silver } from '@/lib/format'
import { ItemLink, Markers, useFilters, useMarket } from './common'
import { keyFor, tone, type Quote } from './model'

export type Column = 'name' | 'basePrice' | 'currentStock' | 'totalTrades' | 'metric'
export type Sort = { column: Column | 'recent'; desc: boolean }
export type Row = Quote & { sid?: number; metric?: number; note?: ReactNode }
export function rank(rows: Row[], sort: Sort) {
  const { column, desc } = sort
  if (column === 'recent') return rows
  return rows.sort((a, b) => {
    const x = a[column],
      y = b[column]
    if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1
    const order =
      column === 'name' ? (a.localName ?? a.name).localeCompare(b.localName ?? b.name) : Number(x) - Number(y)
    return (desc ? -order : order) || a.id - b.id || (a.sid ?? 0) - (b.sid ?? 0)
  })
}
export function useSort(options = priceSorting) {
  const { params, set } = useFilters()
  const value = options.find((v) => v.value === params.get('sort'))?.value ?? options[0].value
  const sort = useMemo<Sort>(
    () => ({ column: value.split(':')[0] as Sort['column'], desc: value.endsWith(':desc') }),
    [value],
  )
  const onChange = (v: string) => set({ sort: v })
  const change = (column: Column) => {
    const desc = sort.column === column ? !sort.desc : column !== 'name'
    onChange(column + ':' + (desc ? 'desc' : 'asc'))
  }
  return { sort, change, select: { value, options, onChange } }
}
export function QuoteGrid({
  rows,
  sorting,
  metric,
  reset,
  numbered = false,
  empty,
  action,
}: {
  rows: Row[]
  sorting: ReturnType<typeof useSort>
  metric?: string
  reset: string
  numbered?: boolean
  empty?: string
  action?: ReactNode
}) {
  const ref = useRef<VirtuosoHandle>(null)
  const { tax } = useMarket()
  const { sort, change } = sorting
  useEffect(() => {
    ref.current?.scrollToIndex({ index: 0, align: 'start' })
  }, [reset, sort])
  function sortHeading(column: Column, label: string) {
    const active = sort.column === column
    const Icon = !active ? ArrowUpDown : sort.desc ? ArrowDown : ArrowUp
    return (
      <Button
        size="sm"
        variant="ghost"
        aria-pressed={active}
        onClick={() => change(column)}
        title={active ? (sort.desc ? 'Sorted descending' : 'Sorted ascending') : 'Sort by ' + label}
      >
        {label}
        <Icon size={13} />
      </Button>
    )
  }
  const renderRow = (index: number, v: Row) => (
    <div className="mk-grid-row" key={keyFor(v)}>
      <div className="mk-grid-item">
        {numbered && <span className="mk-rank">{index + 1}</span>}
        <ItemLink item={v} sub={v.note ?? '#' + v.id} />
      </div>
      <Button
        size="sm"
        variant="ghost"
        className="mk-price"
        onClick={() => tax({ name: v.localName ?? v.name, price: v.basePrice })}
        title="Calculate profit at this price"
      >
        <Calculator size={13} />
        <span>{silver(v.basePrice)}</span>
      </Button>
      <div className={clsx('mk-stock', !v.currentStock && 'muted')}>
        <small>Stock </small>
        {silver(v.currentStock)}
      </div>
      <div className="mk-trades">
        <small>Sold </small>
        {silver(v.totalTrades)}
      </div>
      {metric && (
        <div className={clsx('mk-metric', metric === 'Change' && tone(v.metric ?? null))}>
          <small>{metric} </small>
          {v.metric === undefined
            ? '—'
            : metric === 'Change'
              ? (v.metric > 0 ? '+' : '') + v.metric.toFixed(1) + '%'
              : silver(v.metric)}
        </div>
      )}
      <Markers item={v} />
    </div>
  )
  if (!rows.length)
    return (
      <Empty
        title={empty ?? 'No matching items'}
        description={empty ? undefined : 'Try another name, category or stock filter.'}
      >
        {action}
      </Empty>
    )
  return (
    <section className={clsx('mk-grid', !!metric && 'mk-extra')} aria-label="Market listings">
      <div className="mk-grid-head">
        {sortHeading('name', 'Item')}
        {sortHeading('basePrice', 'Base price')}
        {sortHeading('currentStock', 'In stock')}
        {sortHeading('totalTrades', 'Total sold')}
        {metric && sortHeading('metric', metric)}
        <span className="sr-only">Actions</span>
      </div>
      {rows.length <= 8 ? (
        rows.map((v, i) => renderRow(i, v))
      ) : (
        <Virtuoso
          className="mk-virtual"
          style={{ height: 'max(390px, 64vh)' }}
          ref={ref}
          data={rows}
          computeItemKey={(_, v) => keyFor(v)}
          increaseViewportBy={100}
          initialItemCount={10}
          itemContent={renderRow}
        />
      )}
    </section>
  )
}

export const priceSorting = [
  { label: 'Most sold', value: 'totalTrades:desc' },
  { label: 'Least sold', value: 'totalTrades:asc' },
  { label: 'Highest price', value: 'basePrice:desc' },
  { label: 'Lowest price', value: 'basePrice:asc' },
  { label: 'Most stock', value: 'currentStock:desc' },
  { label: 'Least stock', value: 'currentStock:asc' },
  { label: 'Name A–Z', value: 'name:asc' },
  { label: 'Name Z–A', value: 'name:desc' },
]
export const stockOptions = [
  { label: 'Any stock', value: 'all' },
  { label: 'In stock', value: 'in' },
  { label: 'Sold out', value: 'out' },
]
export const stockOk = (v: Quote, stock: string) =>
  stock === 'in' ? v.currentStock > 0 : stock === 'out' ? v.currentStock === 0 : true
