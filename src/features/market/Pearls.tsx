import { useMemo } from 'react'
import { Gem } from 'lucide-react'
import { Button, Select, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { classNames } from '@/lib/classes'
import { Finder, ItemLink, MarketLoading, Stat, useFilters, useMarket, useMarketRequest } from './common'
import { matches, pearlClass, pearlGroups, timestamp, type Activity } from './model'
import { priceSorting, QuoteGrid, rank, stockOk, stockOptions, useSort } from './QuoteGrid'

const periods = [
  { value: 'all', label: 'All time' },
  ...[3, 12, 24, 72, 168, 336].map((v) => ({
    value: String(v),
    label: v <= 24 ? v + ' hours' : v === 72 ? '3 days' : v === 168 ? '1 week' : '2 weeks',
  })),
]
const groups = ['All', ...Object.keys(pearlGroups)].map((value) => ({ value, label: value }))
const classes = [{ value: 'all', label: 'All classes' }, ...classNames.map((value) => ({ value, label: value }))]

export default function Pearls() {
  const { items, refresh } = useMarket()
  const { params, set, clear } = useFilters()
  const option = (options: { value: string }[], key: string) =>
    options.find((v) => v.value === params.get(key))?.value ?? options[0].value
  const period = option(periods, 'period'),
    group = option(groups, 'group')
  const supportsClasses = ['All', 'Sets', 'Pieces'].includes(group)
  const character = supportsClasses ? option(classes, 'class') : 'all'
  const stock = option(stockOptions, 'stock'),
    query = params.get('q') ?? ''
  const limited = period !== 'all'
  const sortOptions = limited
    ? [
        { value: 'metric:desc', label: 'Most in period' },
        { value: 'metric:asc', label: 'Least in period' },
        ...priceSorting,
      ]
    : priceSorting
  const sort = useSort(sortOptions)
  const activity = useMarketRequest<Activity>(limited ? 'activity?hours=' + period : null, refresh)
  const periodsAvailable = !!activity.data?.since
  const rows = useMemo(() => {
    return rank(
      items
        .filter(
          (v) =>
            v.mainCategory === 55 &&
            (group === 'All' || pearlGroups[group]?.includes(v.subCategory)) &&
            (character === 'all' || pearlClass(v).toLowerCase() === character.toLowerCase()) &&
            stockOk(v, stock) &&
            matches(v, query),
        )
        .map((v) => ({
          ...v,
          note: Object.keys(pearlGroups).find((k) => pearlGroups[k].includes(v.subCategory)) ?? 'Pearl item',
          metric: activity.data?.trades[v.id],
        })),
      sort.sort,
    )
  }, [items, group, character, stock, query, activity.data, sort.sort])
  const changePeriod = (v: string) => set({ period: v, sort: '' })
  const leaderboard = rows[0]
  const measured = rows.filter((v) => v.metric !== undefined).length
  const sales = rows.reduce((n, v) => n + (limited ? (v.metric ?? 0) : v.totalTrades), 0)
  return (
    <>
      <div className="panel mk-pearl-summary">
        <div className="mk-leader">
          <Gem size={20} />
          <div>
            <small>{limited ? 'Activity ranking' : 'Pearl ranking'}</small>
            {leaderboard && (!limited || periodsAvailable) ? (
              <ItemLink item={leaderboard} size={38} />
            ) : (
              <strong>Awaiting observations</strong>
            )}
          </div>
        </div>
        <Stat label="Matching items">{silver(rows.length)}</Stat>
        <Stat label="Available now">{silver(rows.filter((v) => v.currentStock > 0).length)}</Stat>
        <Stat label={limited ? 'Observed sales' : 'Total sold'}>{limited && !measured ? '—' : silver(sales)}</Stat>
      </div>
      <div className="panel mk-results">
        <div className="mk-between mk-pearl-tabs">
          <Tabs
            value={group}
            onChange={(v) => set({ group: v, class: ['All', 'Sets', 'Pieces'].includes(v) ? character : '' })}
            options={groups}
            aria-label="Pearl item type"
          />
          <Select aria-label="Sales period" value={period} onChange={changePeriod} options={periods} />
        </div>
        <div className="mk-filters">
          <Finder query={query} onChange={(q) => set({ q })} shortcut />
          <Select
            aria-label="Class"
            options={classes}
            value={character}
            disabled={!supportsClasses}
            onChange={(v) => set({ class: v })}
          />
          <Select aria-label="Availability" options={stockOptions} value={stock} onChange={(v) => set({ stock: v })} />
          <Select aria-label="Ranking" {...sort.select} />
        </div>
        <p className="mk-note mk-inset">
          {limited
            ? activity.data?.since
              ? 'Measured ' +
                timestamp(activity.data.since) +
                ' – ' +
                timestamp(activity.data.asOf) +
                ' · ' +
                silver(measured) +
                ' items with comparable readings. The observed window may be shorter than selected.'
              : activity.loading
                ? 'Checking regional sales…'
                : 'No earlier readings in this period. Choose all time for cumulative totals.'
            : 'Ranked by cumulative units sold. Shorter periods use measured changes between catalog readings.'}
        </p>
        {limited && activity.loading && !activity.data ? (
          <MarketLoading />
        ) : limited && !periodsAvailable ? (
          <div className="mk-inset">
            <Button onClick={() => changePeriod('all')}>Show all-time ranking</Button>
          </div>
        ) : (
          <QuoteGrid
            reset={period + group + character + stock + query}
            rows={rows}
            sorting={sort}
            numbered
            metric={limited ? 'In period' : undefined}
            action={<Button onClick={clear}>Reset filters</Button>}
          />
        )}
      </div>
    </>
  )
}
