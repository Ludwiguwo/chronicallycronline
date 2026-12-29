import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Boxes,
  BellPlus,
  CalendarClock,
  Clock3,
  Flame,
  LayoutList,
  PackageOpen,
  SlidersHorizontal,
  Star,
  TrendingUp,
} from 'lucide-react'
import { Button, Check, Empty, ItemIcon, Select, Tabs } from '@/components/ui'
import { countdown, silver } from '@/lib/format'
import { useSaved } from '@/lib/state'
import {
  Amount,
  Finder,
  ItemLink,
  Markers,
  MarketLoading,
  SourceNote,
  Unavailable,
  useFilters,
  useMarket,
  useMarketRequest,
} from './common'
import {
  categories,
  changePct,
  gradeNames,
  enhance,
  isWatch,
  keyFor,
  levels,
  matches,
  timestamp,
  type Activity,
  type Listing,
  type Movement,
  type Registration,
  type Source,
  type Variant,
  type WatchItem,
} from './model'
import { priceSorting, QuoteGrid, rank, stockOk, stockOptions, useSort, type Row } from './QuoteGrid'

const noRecent: WatchItem[] = []
const gradeOptions = [
  { value: 'all', label: 'All grades' },
  ...gradeNames.map((label, i) => ({ label: label + ' grade', value: String(i) })),
]
const formatDetails = (v: Listing) => (categories[v.mainCategory] ?? 'Category ' + v.mainCategory) + ' · #' + v.id
function Summary() {
  const { items } = useMarket()
  const main = useMemo(() => {
    const standard = items.filter((v) => v.mainCategory !== 55)
    return {
      total: standard.length,
      available: standard.filter((v) => v.currentStock > 0).length,
      traded: standard.reduce<Listing | undefined>(
        (best, v) => (!best || v.totalTrades > best.totalTrades ? v : best),
        undefined,
      ),
      pearl: items.length - standard.length,
    }
  }, [items])
  return (
    <section className="panel mk-summary" aria-label="Regional market overview">
      <div>
        <Boxes size={22} />
        <div>
          <small>Non-Pearl items</small>
          <strong>{silver(main.total)}</strong>
        </div>
      </div>
      <div>
        <PackageOpen size={22} />
        <div>
          <small>In stock</small>
          <strong>{silver(main.available)}</strong>
        </div>
      </div>
      {main.traded && (
        <div>
          <TrendingUp size={22} />
          <div>
            <small>Most sold · {silver(main.traded.totalTrades, true)}</small>
            <Link to={'/market/item/' + main.traded.id + '/0'}>
              <ItemIcon id={main.traded.id} size={25} />
              {main.traded.localName ?? main.traded.name}
            </Link>
          </div>
        </div>
      )}
      <div>
        <Flame size={22} />
        <div>
          <small>Pearl listings</small>
          <Link to="/pearl-items">
            {silver(main.pearl)} <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  )
}

function Browse() {
  const { items } = useMarket()
  const { params, set, clear } = useFilters()
  const category = Number(params.get('category')) || 0,
    sub = Number(params.get('sub')) || 0
  const query = params.get('q') ?? '',
    stock = params.get('stock') ?? 'all'
  const grade = gradeOptions.find((v) => v.value === params.get('grade'))?.value ?? 'all'
  const min = Number(params.get('min')) || 0,
    max = Number(params.get('max')) || 0
  const [pricing, showPricing] = useState(!!(min || max))
  const sort = useSort()
  const groupCounts = useMemo(() => {
    const counts = new Map<number, number>()
    for (const v of items) counts.set(v.mainCategory, (counts.get(v.mainCategory) ?? 0) + 1)
    return counts
  }, [items])
  const categoriesList = useMemo(
    () => [
      { value: '0', label: 'All categories' },
      ...Array.from(groupCounts.keys())
        .sort((a, b) => a - b)
        .map((k) => ({ value: String(k), label: categories[k] ?? 'Category ' + k })),
    ],
    [groupCounts],
  )
  const subs = useMemo(() => levels(items, category), [items, category])
  const rows = useMemo(
    () =>
      rank(
        items
          .filter(
            (v) =>
              (!category || v.mainCategory === category) &&
              (!sub || v.subCategory === sub) &&
              (grade === 'all' || v.grade === Number(grade)) &&
              v.basePrice >= min &&
              (!max || v.basePrice <= max) &&
              stockOk(v, stock) &&
              matches(v, query),
          )
          .map((v) => ({ ...v, note: formatDetails(v) })),
        sort.sort,
      ),
    [items, category, sub, grade, query, min, max, stock, sort.sort],
  )
  const choose = (value: string) => set({ category: value === '0' ? '' : value, sub: '' })
  const reset = () => {
    clear()
    showPricing(false)
  }
  return (
    <>
      <Summary />
      <div className="mk-browser">
        <aside className="panel mk-categories" aria-label="Item categories">
          {categoriesList.map(({ value, label }) => (
            <Button key={value} aria-pressed={category === Number(value)} variant="ghost" onClick={() => choose(value)}>
              <span>{label}</span>
              <small>{silver(value === '0' ? items.length : (groupCounts.get(Number(value)) ?? 0))}</small>
            </Button>
          ))}
        </aside>
        <section className="panel mk-results">
          <div className="mk-filters">
            <Finder query={query} onChange={(q) => set({ q })} shortcut />
            <Select
              aria-label="Category"
              className="mk-mobile-category"
              value={String(category)}
              onChange={choose}
              options={categoriesList}
            />
            <Select
              aria-label="Item grade"
              value={grade}
              options={gradeOptions}
              onChange={(v) => set({ grade: v === 'all' ? '' : v })}
            />
            <Select
              aria-label="Stock availability"
              value={stock}
              options={stockOptions}
              onChange={(v) => set({ stock: v === 'all' ? '' : v })}
            />
            <Select aria-label="Sort items" {...sort.select} />
            <Button
              aria-label="Filter by price"
              size="icon"
              aria-expanded={pricing}
              aria-pressed={!!(min || max) || pricing}
              onClick={() => showPricing((v) => !v)}
            >
              <SlidersHorizontal size={17} />
            </Button>
          </div>
          {pricing && (
            <div className="mk-price-filters">
              <Amount
                label="Minimum price"
                value={min || undefined}
                onChange={(n) => set({ min: n ? String(n) : '' })}
                placeholder="No minimum"
                max={1e13}
              />
              <Amount
                label="Maximum price"
                value={max || undefined}
                onChange={(n) => set({ max: n ? String(n) : '' })}
                placeholder="No maximum"
                max={1e13}
              />
              <Button size="sm" onClick={() => set({ min: '', max: '' })}>
                Clear prices
              </Button>
            </div>
          )}
          <div className="mk-results-info">
            <div className="row">
              {!!subs.length && (
                <Select
                  aria-label="Subcategory"
                  value={String(sub)}
                  options={[{ value: '0', label: 'All ' + (categories[category] ?? 'items').toLowerCase() }, ...subs]}
                  onChange={(v) => set({ sub: v === '0' ? '' : v })}
                />
              )}
              <span aria-live="polite">
                {silver(rows.length)} {rows.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            {params.size > 0 ? (
              <Button size="sm" variant="ghost" onClick={reset}>
                Reset filters
              </Button>
            ) : (
              <span>Prices in silver</span>
            )}
          </div>
          <QuoteGrid
            rows={rows}
            reset={params.toString()}
            sorting={sort}
            action={<Button onClick={reset}>Clear filters</Button>}
          />
        </section>
      </div>
    </>
  )
}

function Saved({ recent = false }: { recent?: boolean }) {
  const { favorites, byId, refresh } = useMarket()
  const [viewed, save] = useSaved<WatchItem[]>('market.viewed', noRecent)
  const { params, set } = useFilters()
  const query = params.get('q') ?? ''
  const list = recent ? (Array.isArray(viewed) ? viewed.filter(isWatch).slice(0, 40) : []) : favorites
  const ids = [...new Set(list.map((v) => v.id))].sort((a, b) => a - b)
  const quotes = useMarketRequest<Source<Variant[]>>(ids.length ? 'variants?ids=' + ids.join(',') : null, refresh)
  const activity = useMarketRequest<Activity>(recent ? 'activity' : null, refresh)
  const sort = useSort([{ value: 'recent', label: recent ? 'Recently viewed' : 'Recently saved' }, ...priceSorting])
  const values = new Map(quotes.data?.data.map((v) => [keyFor(v), v]))
  const rows: Row[] = [],
    unavailable: WatchItem[] = []
  for (const entry of list) {
    const base = byId.get(entry.id)
    if (!matches(base ?? entry, query)) continue
    const v = values.get(keyFor(entry)) ?? (!entry.sid ? base : undefined)
    if (v)
      rows.push({ ...v, localName: base?.localName, sid: entry.sid, note: base ? formatDetails(base) : '#' + entry.id })
    else unavailable.push(entry)
  }
  const additions = activity.data?.newIds.flatMap((id) => byId.get(id) ?? []) ?? []
  return (
    <div className="stack">
      {recent && !!additions.length && (
        <div className="panel mk-pad">
          <h2>New to this catalog</h2>
          <p className="mk-note">
            Added since {activity.data?.firstAt ? timestamp(activity.data.firstAt) : 'the first snapshot'}. Exact
            listing dates are unavailable.
          </p>
          <div className="mk-new-list">
            {additions.map((item) => (
              <ItemLink key={item.id} item={item} sub={silver(item.basePrice) + ' silver'} />
            ))}
          </div>
        </div>
      )}
      <div className="panel mk-results">
        {!list.length ? (
          <Empty
            title={recent ? 'No recently viewed items' : 'No favorites yet'}
            description={
              recent ? 'Items you open will appear here.' : 'Use the star on any item to pin its price and stock here.'
            }
          >
            <Button asChild>
              <Link to="/market">Browse items</Link>
            </Button>
          </Empty>
        ) : (
          <>
            <div className="mk-filters">
              <Finder query={query} onChange={(q) => set({ q })} shortcut />
              <Select aria-label="Sort saved items" {...sort.select} />
              <SourceNote source={quotes.data} />
              {recent && (
                <Button variant="ghost" onClick={() => save([])}>
                  Clear history
                </Button>
              )}
            </div>
            {quotes.error && <p className="mk-warning mk-inset">Some enhancement prices are unavailable.</p>}
            {quotes.loading && !rows.length ? (
              <MarketLoading />
            ) : !rows.length && unavailable.length ? null : (
              <QuoteGrid rows={rank(rows, sort.sort)} reset={query} sorting={sort} />
            )}
            {!quotes.loading &&
              unavailable.map((v) => (
                <div className="mk-unavailable" key={keyFor(v)}>
                  <ItemLink item={v} />
                  <span>Quote unavailable</span>
                  <Markers item={v} />
                </div>
              ))}
          </>
        )}
      </div>
    </div>
  )
}
function Movers() {
  const { refresh, byId } = useMarket()
  const hot = useMarketRequest<Source<Movement[]>>('hot', refresh)
  const { params, set } = useFilters()
  const query = params.get('q') ?? ''
  const direction = params.get('direction') ?? 'all'
  const moves = [
    { value: 'metric:desc', label: 'Largest gains' },
    { value: 'metric:asc', label: 'Largest drops' },
  ]
  const sort = useSort([...(direction === 'down' ? moves.reverse() : moves), ...priceSorting])
  if (!hot.data) return hot.loading ? <MarketLoading /> : <Unavailable {...hot} />
  const rows = rank(
    hot.data.data
      .filter(
        (v) =>
          matches(byId.get(v.id) ?? v, query) &&
          (direction === 'all' || (direction === 'up' ? v.change > 0 : v.change < 0)),
      )
      .map((v) => ({
        ...v,
        localName: byId.get(v.id)?.localName,
        note: categories[byId.get(v.id)?.mainCategory ?? 0] ?? '#' + v.id,
        metric: changePct(v.basePrice, v.basePrice - v.change) ?? undefined,
      })),
    sort.sort,
  )
  return (
    <section className="panel mk-results">
      <div className="mk-filters">
        <Finder query={query} onChange={(q) => set({ q })} shortcut />
        <Select
          aria-label="Direction"
          value={direction}
          onChange={(v) => set({ direction: v, sort: '' })}
          options={[
            { value: 'all', label: 'All moves' },
            { value: 'up', label: 'Gainers' },
            { value: 'down', label: 'Decliners' },
          ]}
        />
        <Select aria-label="Sort price movers" {...sort.select} />
        <SourceNote source={hot.data} />
      </div>
      <p className="mk-note mk-inset">
        Base-price changes on Arsha’s hot list. The source doesn’t specify a fixed lookback period.
      </p>
      <QuoteGrid rows={rows} sorting={sort} reset={direction + query} metric="Change" />
    </section>
  )
}
const queueSort = [
  { value: 'soonest', label: 'Soonest first' },
  { value: 'latest', label: 'Latest first' },
  { value: 'low', label: 'Lowest price' },
  { value: 'high', label: 'Highest price' },
]
function Queue() {
  const { refresh } = useMarket()
  const queue = useMarketRequest<Source<Registration[]>>('queue', refresh, 60000)
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (!queue.data) return queue.loading ? <MarketLoading /> : <Unavailable {...queue} />
  return (
    <QueueList source={queue.data} now={now} loading={queue.loading} reload={queue.reload} failed={!!queue.error} />
  )
}

export function QueueList({
  source,
  now,
  loading,
  reload,
  failed,
}: {
  source: Source<Registration[]>
  now: number
  loading: boolean
  reload: () => void
  failed?: boolean
}) {
  const { tax, starred, byId, alert } = useMarket()
  const { params, set, clear } = useFilters()
  const query = params.get('q') ?? ''
  const expired = params.get('elapsed') === '1'
  const favorite = params.get('favorites') === '1'
  const sort = queueSort.find((v) => v.value === params.get('sort'))?.value ?? 'soonest'
  const itemId = params.get('item') ?? ''
  const sid = /^\d{1,2}$/.test(params.get('sid') ?? '') ? Number(params.get('sid')) : 0
  const restricted = /^[1-9]\d{0,8}$/.test(itemId)
  const base = restricted ? byId.get(Number(itemId)) : undefined
  const entries = source.data
    .filter(
      (v) =>
        matches(byId.get(v.id) ?? v, query) &&
        (expired || v.liveAt > now) &&
        (!favorite || starred.has(keyFor(v))) &&
        (!restricted || (v.id === Number(itemId) && v.sid === sid)),
    )
    .sort(
      (a, b) =>
        (sort === 'low'
          ? a.price - b.price
          : sort === 'high'
            ? b.price - a.price
            : sort === 'latest'
              ? b.liveAt - a.liveAt
              : 0) ||
        a.liveAt - b.liveAt ||
        a.id - b.id ||
        a.sid - b.sid,
    )
  return (
    <section className="panel mk-results">
      <div className="mk-filters">
        <Finder query={query} onChange={(q) => set({ q })} shortcut />
        <Select
          aria-label="Sort registrations"
          options={queueSort}
          value={sort}
          onChange={(v) => set({ sort: v === 'soonest' ? '' : v })}
        />
        <Check label="Favorites only" checked={favorite} onChange={(v) => set({ favorites: v ? '1' : '' })} />
        <Check label="Include elapsed" checked={expired} onChange={(v) => set({ elapsed: v ? '1' : '' })} />
        <SourceNote source={source} />
      </div>
      {restricted && (
        <div className="mk-between mk-inset">
          <strong>
            {base?.localName ?? base?.name ?? '#' + itemId} · {enhance(sid, base?.mainCategory, base?.name)}
          </strong>
          <div className="row">
            {base && (
              <Button size="sm" onClick={() => alert({ id: base.id, name: base.name, sid }, undefined, 'queue')}>
                <BellPlus size={15} /> Registration alert
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => set({ item: '', sid: '' })}>
              Show all items
            </Button>
          </div>
        </div>
      )}
      <div className="mk-between mk-inset">
        <p className="mk-note">
          {entries.length} {entries.length === 1 ? 'listing' : 'listings'} · Times are local. Only published
          registrations appear here.
        </p>
        {!!params.size && (
          <Button size="sm" variant="ghost" onClick={clear}>
            Reset filters
          </Button>
        )}
      </div>
      {(failed || source.stale) && (
        <p role="status" className="mk-warning mk-inset">
          The queue could not be refreshed. These listings may have sold.
        </p>
      )}
      {!entries.length ? (
        <Empty
          title="No upcoming listings found"
          description={
            favorite ? 'Only your pinned enhancement levels are shown.' : 'This feed refreshes every minute.'
          }
        >
          <Button loading={loading} onClick={reload}>
            Refresh queue
          </Button>
        </Empty>
      ) : (
        entries.map((item, i) => (
          <div className="mk-queue-row" key={keyFor(item) + ':' + item.liveAt + ':' + i}>
            <ItemLink item={item} sub={'#' + item.id} />
            <Button
              size="sm"
              variant="ghost"
              className="mk-price"
              title="Calculate payout at this price"
              onClick={() => tax({ name: item.name, price: item.price })}
            >
              {silver(item.price)}
            </Button>
            <div>
              <strong className={item.liveAt > now ? 'mk-gold' : 'muted'}>
                {item.liveAt > now ? countdown(item.liveAt - now) : 'Elapsed'}
              </strong>
              <small>
                <time dateTime={new Date(item.liveAt).toISOString()} title={timestamp(item.liveAt)}>
                  {new Date(item.liveAt).toLocaleTimeString()}
                </time>
              </small>
            </div>
            <Markers item={item} kind="queue" />
          </div>
        ))
      )}
    </section>
  )
}

export default function Catalog() {
  const path = useLocation().pathname.replace(/\/$/, '')
  const { favorites } = useMarket()
  const navigate = useNavigate()
  const sections = [
    {
      value: '/market',
      label: (
        <>
          <LayoutList size={16} /> Browse
        </>
      ),
    },
    {
      value: '/market/favorites',
      label: (
        <>
          <Star size={16} /> Favorites{favorites.length ? ' (' + favorites.length + ')' : ''}
        </>
      ),
    },
    {
      value: '/market/movers',
      label: (
        <>
          <TrendingUp size={16} /> Price movers
        </>
      ),
    },
    {
      value: '/market/in-registration-queue',
      label: (
        <>
          <CalendarClock size={16} /> Registration queue
        </>
      ),
    },
    {
      value: '/market/most-recent-items',
      label: (
        <>
          <Clock3 size={16} /> Recent
        </>
      ),
    },
  ]
  const value = sections.find((v) => v.value === path)?.value ?? '/market'
  return (
    <>
      <Tabs
        className="mk-tabs"
        aria-label="Market lists"
        options={sections}
        value={value}
        onChange={(v) => navigate(v)}
      />
      {value === '/market/favorites' ? (
        <Saved />
      ) : value === '/market/movers' ? (
        <Movers />
      ) : value === '/market/in-registration-queue' ? (
        <Queue />
      ) : value === '/market/most-recent-items' ? (
        <Saved recent />
      ) : (
        <Browse />
      )}
    </>
  )
}
