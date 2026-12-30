import { purchasePath } from '@/features/enhance/lab/bridge'
import { useEffect, useMemo } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BellPlus, Calculator, CalendarClock, Link2, RefreshCw, Star } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Empty, ItemIcon, Select } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { MarketLoading, SourceNote, Stat, Unavailable, useMarket, useMarketRequest } from './common'
import { HistoryPanel } from './HistoryPanel'
import { historyView, averageLabel } from './historyView'
import {
  categories,
  changePct,
  enhance,
  gradeNames,
  itemPath,
  keyFor,
  orderSummary,
  registrationPath,
  percent,
  timestamp,
  tone,
  variantName,
  type ItemResult,
  type WatchItem,
} from './model'

const noRecents: WatchItem[] = []

function OrderBook({ orders, name }: { orders: ItemResult['orders']; name: string }) {
  const { tax } = useMarket()
  const { bid, ask, buyers, sellers, largest, spread } = orderSummary(orders?.data ?? [])
  return (
    <section className="panel mk-orders">
      <div className="mk-between">
        <h2>Order book</h2>
        <SourceNote source={orders} />
      </div>
      {!orders?.data.length ? (
        <Empty
          title={orders ? 'No open orders' : 'Order book unavailable'}
          description="Buy and sell offers appear here when the source reports them."
        />
      ) : (
        <>
          <div className="mk-order-summary">
            <div>
              <small>Lowest ask</small>
              <strong className="mk-down">{ask === null ? '—' : silver(ask)}</strong>
            </div>
            <div>
              <small>Highest bid</small>
              <strong className="mk-up">{bid === null ? '—' : silver(bid)}</strong>
            </div>
          </div>
          <div className="mk-order-title">
            <span>
              Sellers<small>{silver(sellers)}</small>
            </span>
            <span>Price</span>
            <span>
              Buyers<small>{silver(buyers)}</small>
            </span>
          </div>
          <div className="mk-ladder">
            {orders.data.map((v, i) => (
              <Button
                variant="ghost"
                key={v.price + ':' + i}
                title="Use this price in the calculator"
                onClick={() => tax({ name, price: v.price })}
              >
                <span className={v.sellers ? 'mk-down' : 'muted'}>
                  {!!v.sellers && <i aria-hidden style={{ width: (100 * v.sellers) / largest + '%' }} />}
                  {v.sellers ? silver(v.sellers) : '—'}
                </span>
                <strong>{silver(v.price)}</strong>
                <span className={v.buyers ? 'mk-up' : 'muted'}>
                  {!!v.buyers && <i aria-hidden style={{ width: (100 * v.buyers) / largest + '%' }} />}
                  {v.buyers ? silver(v.buyers) : '—'}
                </span>
              </Button>
            ))}
          </div>
          <p className="mk-note">
            {spread !== null ? 'Spread · ' + silver(spread) + ' silver. ' : ''}Select a price to calculate payout.
            Confirm availability in game.
          </p>
        </>
      )}
    </section>
  )
}

export default function Detail({ id, sid }: { id: number; sid: number }) {
  const { refresh } = useMarket()
  const request = useMarketRequest<ItemResult>('item/' + id + '?sid=' + sid, refresh, 5 * 60000)
  return <ItemDetails id={id} sid={sid} request={request} />
}

export function ItemDetails({
  id,
  sid,
  request,
}: {
  id: number
  sid: number
  request: Pick<ReturnType<typeof useMarketRequest<ItemResult>>, 'loading' | 'data' | 'error' | 'reload'>
}) {
  const { byId, starred, watching, toggle, alert, tax } = useMarket()
  const location = useLocation(),
    navigate = useNavigate()
  const [, setRecent] = useSaved<WatchItem[]>('market.viewed', noRecents)
  const base = byId.get(id)
  const details = request.data
  const [params, update] = useSearchParams()
  function chartOptions(patch: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    update(next, { replace: true, preventScrollReset: true, state: location.state })
  }
  const view = useMemo(() => (details ? historyView(details, params) : null), [details, params])
  const variants = details?.quotes?.data ?? []
  const selected = variants.find((v) => v.sid === sid)
  const quote = selected ?? (!sid ? base : undefined)
  const name = quote?.name ?? base?.name ?? variants[0]?.name
  const path = typeof location.state?.back === 'string' ? location.state.back : ''
  const back = /^\/(?:market(?:\/[-\w]+)*|pearl-items|exchanges|imperial-crates|market-alerts)(?:\?.*)?$/.test(path)
    ? path
    : '/market'
  const changeVariant = (value: string) =>
    navigate(itemPath(id, Number(value)) + location.search, { replace: true, state: { back } })
  useEffect(() => {
    if (!name || !quote) return
    const saved = { id, sid, name }
    setRecent((previous) => {
      const list = Array.isArray(previous) ? previous : noRecents
      if (list[0] && keyFor(list[0]) === keyFor(saved)) return list
      return [saved, ...list.filter((v) => v && keyFor(v) !== keyFor(saved))].slice(0, 40)
    })
  }, [id, sid, name, !!quote, setRecent])
  const backLink = (
    <Button variant="ghost" size="sm" asChild>
      <Link to={back}>
        <ArrowLeft size={16} /> Back to listings
      </Link>
    </Button>
  )
  const header = (
    <div className="mk-between">
      {backLink}
      <Button
        size="sm"
        variant="ghost"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href)
            toast.success('Item link copied')
          } catch {
            toast.error('Copy the address from your browser to share this item.')
          }
        }}
      >
        <Link2 size={16} /> Copy link
      </Button>
    </div>
  )
  if (!details && request.loading)
    return (
      <>
        {header}
        <MarketLoading label="Loading market details…" />
      </>
    )
  if (!quote && details && view && (details.history?.data.length || details.daily?.length || details.samples.length)) {
    return (
      <>
        {header}
        <section className="panel mk-detail-head">
          <div className="mk-sensitive">
            <ItemIcon id={id} size={52} />
            <div>
              <small>
                #{id} · {enhance(sid, base?.mainCategory, name)}
              </small>
              <h2>{base?.localName ?? name ?? 'Item #' + id}</h2>
              {base?.localName && <small lang="en">{name}</small>}
            </div>
            <Button size="sm" onClick={request.reload} loading={request.loading}>
              <RefreshCw size={15} /> Retry
            </Button>
          </div>
          <div className="mk-between mk-note">
            <span className="mk-warning">Quote unavailable for this variant. Showing recorded history.</span>
            {!!variants.length && (
              <Button size="sm" onClick={() => changeVariant(String(variants[0].sid))}>
                Open first available variant
              </Button>
            )}
          </div>
        </section>
        <div className="mk-detail-grid">
          <HistoryPanel result={details} view={view} set={chartOptions} />
          <OrderBook orders={details.orders} name={name ?? 'Item #' + id} />
        </div>
      </>
    )
  }
  if (!quote || !name)
    return (
      <>
        {header}
        {request.error ? (
          <>
            <Unavailable {...request} />
            <Button asChild>
              <Link to={'/market/directory?q=' + id}>Look up #{id} in the item directory</Link>
            </Button>
          </>
        ) : (
          <Empty
            className="panel"
            title={name ? 'This variant is unavailable' : 'Item not listed'}
            description={name ?? 'The regional market did not return this item.'}
          >
            {variants.length > 0 && (
              <Button onClick={() => changeVariant(String(variants[0].sid))}>Open first available variant</Button>
            )}
          </Empty>
        )}
      </>
    )
  const item = { id, sid, name },
    star = starred.has(keyFor(item))
  const compare = purchasePath(id, selected?.minEnhance ?? sid, selected?.maxEnhance ?? sid, sid)
  const price = quote.basePrice
  const last = details?.history?.data.at(-1)
  const weekly = last && view?.previousWeek ? changePct(last.price, view.previousWeek) : null
  return (
    <>
      {header}
      <section className="panel mk-detail-head">
        <div className="mk-sensitive">
          <ItemIcon id={id} size={62} />
          <div>
            <small>
              {base ? (categories[base.mainCategory] ?? 'Category ' + base.mainCategory) + ' · ' : ''}
              {base?.grade !== undefined ? gradeNames[base.grade] + ' grade · ' : ''}#{id}
            </small>
            <h2>{base?.localName ?? name}</h2>
            {base?.localName && <small lang="en">{name} · </small>}
            <SourceNote source={selected ? details?.quotes : undefined} />
          </div>
          <div className="row">
            {variants.length > 1 && (
              <Select
                aria-label="Enhancement"
                value={String(sid)}
                options={variants.map((v) => ({
                  value: String(v.sid),
                  label: variantName(v, base?.mainCategory),
                }))}
                onChange={changeVariant}
              />
            )}
            {variants.length < 2 && !!sid && <strong>{enhance(sid, base?.mainCategory, name)}</strong>}
            <Button
              size="icon"
              aria-label={star ? 'Remove favorite' : 'Add favorite'}
              aria-pressed={star}
              onClick={() => toggle(item)}
            >
              <Star size={17} fill={star ? 'currentColor' : 'none'} />
            </Button>
            <Button onClick={() => alert(item, undefined, quote.currentStock === 0 ? 'restock' : undefined)}>
              <BellPlus size={16} /> {quote.currentStock === 0 ? 'Restock alert' : 'Alert'}
            </Button>
            {compare && (
              <Button asChild>
                <Link to={compare.url}>{compare.label}</Link>
              </Button>
            )}
            <Button variant="primary" onClick={() => tax({ price, name })}>
              <Calculator size={16} /> Calculate profit
            </Button>
          </div>
        </div>
        <div className="mk-stats">
          <Stat label="Base price" className="mk-gold">
            {silver(price)}
          </Stat>
          <Stat label="In stock">{silver(quote.currentStock)}</Stat>
          <Stat label="7-day price" className={tone(weekly)}>
            {percent(weekly)}
          </Stat>
          <Stat
            label="Avg. daily sales"
            note={
              view?.saleCount ? (
                <span title="Mean of differences between the last readings on consecutive UTC dates in the selected range. Interval lengths vary.">
                  {view.saleCount + (view.saleCount === 1 ? ' comparison' : ' comparisons')}
                </span>
              ) : (
                'No comparable days'
              )
            }
          >
            {averageLabel(view?.averageSold ?? null)}
          </Stat>
          <Stat label="Total sold">{silver(quote.totalTrades)}</Stat>
          <Stat label="Last sale" note={selected?.lastSoldTime ? timestamp(selected.lastSoldTime) : undefined}>
            {selected?.lastSoldPrice ? silver(selected.lastSoldPrice) : '—'}
          </Stat>
        </div>
        <div className="mk-note mk-between">
          {selected?.priceMin && selected.priceMax ? (
            <span>
              Market limits · {silver(selected.priceMin)} – {silver(selected.priceMax)} silver
            </span>
          ) : null}
          <div className="row">
            {watching.has(keyFor(item)) && (
              <Button asChild size="sm" variant="ghost">
                <Link to={'/market-alerts?q=' + id}>Manage alerts</Link>
              </Button>
            )}
            <Button asChild size="sm" variant="ghost">
              <Link to={registrationPath(id, sid)}>
                <CalendarClock size={15} /> Registration queue
              </Link>
            </Button>
          </div>
        </div>
      </section>
      {(request.error || !selected) && (
        <div className="mk-between mk-warning panel mk-pad">
          {request.error ?? 'Showing the catalog quote. Enhancement details are unavailable.'}
          <Button size="sm" onClick={request.reload}>
            <RefreshCw size={15} /> Retry
          </Button>
        </div>
      )}
      {details && view && (
        <div className="mk-detail-grid">
          <HistoryPanel result={details} view={view} set={chartOptions} />
          <OrderBook orders={details.orders} name={name} />
        </div>
      )}
      {variants.length > 1 && (
        <section className="panel mk-variants">
          <h2>Enhancement prices</h2>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Variant</th>
                  <th>Base price</th>
                  <th>Stock</th>
                  <th>Sold</th>
                  <th>Last sale</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => (
                  <tr key={v.sid} className={v.sid === sid ? 'mk-current' : undefined}>
                    <td>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-pressed={sid === v.sid}
                        onClick={() => changeVariant(String(v.sid))}
                      >
                        {variantName(v, base?.mainCategory)}
                      </Button>
                    </td>
                    <td>{silver(v.basePrice)}</td>
                    <td>{silver(v.currentStock)}</td>
                    <td>{silver(v.totalTrades)}</td>
                    <td>{v.lastSoldTime ? timestamp(v.lastSoldTime) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
