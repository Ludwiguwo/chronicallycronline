import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, Calculator, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button, PageTitle } from '@/components/ui'
import { useItemDirectory, type ItemIdentity } from '@/lib/marketDirectory'
import { useLabeledItems } from '@/lib/itemLabels'
import { useRegion, useSaved } from '@/lib/state'
import { MarketContext, MarketLoading, SourceNote, Unavailable, useMarketRequest, type TaxSeed } from './common'
import { isWatch, keyFor, type Listing, type Source, type WatchItem } from './model'
import { Alerts, AlertEditor, useMarketAlerts, type AlertSeed } from './alerts'
import Catalog from './Catalog'
import './market.css'

const Directory = lazy(() => import('./Directory'))
const Detail = lazy(() => import('./Detail'))
const Pearls = lazy(() => import('./Pearls'))
const Imperial = lazy(() => import('./Imperial'))
const Exchanges = lazy(() => import('./Exchanges'))
const Tax = lazy(() => import('./Tax'))
const empty: Listing[] = []
const none: WatchItem[] = []
const sections = [
  ['/market', 'Central Market'],
  ['/pearl-items', 'Pearl Items'],
  ['/imperial-crates', 'Imperial Delivery'],
  ['/exchanges', 'Exchanges'],
  ['/market-alerts', 'Market Alerts'],
]

function MarketSuite({ region }: { region: string }) {
  const { pathname } = useLocation()
  const path = pathname.replace(/\/$/, '')
  const directory = path === '/market/directory'
  const item = path.match(/^\/market\/(?:item\/)?([1-9]\d{0,8})(?:\/(\d{1,2}))?$/)
  const section = path === '/market/alerts' ? sections[4] : (sections.find(([route]) => route === path) ?? sections[0])
  const [refresh, increment] = useState(0)
  const [tax, setTax] = useState<TaxSeed>()
  const [dialog, openAlert] = useState<AlertSeed>()
  const [saved, save] = useSaved<WatchItem[]>('market.favorites', none)
  const favorites = useMemo(() => (Array.isArray(saved) ? saved.filter(isWatch).slice(0, 40) : []), [saved])
  const starred = useMemo(() => new Set(favorites.map(keyFor)), [favorites])
  const manager = useMarketAlerts(region, refresh)
  const watching = useMemo(() => new Set(manager.active.map(keyFor)), [manager.rules])
  const catalog = useMarketRequest<Source<Listing[]>>(directory ? null : 'catalog', refresh, 10 * 60000)
  const { items, unavailable: translationsUnavailable } = useLabeledItems(catalog.data?.data ?? empty)
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])
  const planning = path === '/imperial-crates' || path === '/exchanges'
  const fallback = useItemDirectory(!catalog.data && (planning || !!catalog.error || !!dialog))
  const { items: references } = useLabeledItems(fallback.items)
  // Quotes come exclusively from byId. Manual planning also accepts identities
  // with no regional price or stock when a catalog cannot be loaded.
  const identities = useMemo<ReadonlyMap<number, ItemIdentity>>(
    () => (catalog.data ? byId : new Map(references.map((v) => [v.id, v]))),
    [byId, catalog.data, references],
  )
  const referencePlan = planning && !catalog.data && !!catalog.error && !!fallback.data
  const toggle = (v: WatchItem) => {
    const key = keyFor(v)
    const display = byId.get(v.id)?.localName ?? v.name
    if (starred.has(key)) {
      save(favorites.filter((f) => keyFor(f) !== key))
      toast('Removed ' + display + ' from favorites')
    } else if (favorites.length >= 40) toast.error('Your 40 favorite slots are full. Remove one to add another.')
    else {
      save([v, ...favorites])
      toast.success('Added ' + display + ' to favorites')
    }
  }
  const alertPage = section[0] === '/market-alerts'
  const independent =
    item ||
    alertPage ||
    ['/market/movers', '/market/in-registration-queue', '/market/favorites', '/market/most-recent-items'].includes(path)
  return (
    <MarketContext.Provider
      value={{
        region,
        catalog: catalog.data,
        byId,
        identities,
        items,
        refresh,
        favorites,
        starred,
        watching,
        toggle,
        alert: (item, edit, kind) => openAlert({ item, edit, kind }),
        tax: setTax,
      }}
    >
      <div className="mk-root">
        <PageTitle
          title={section[1]}
          description={
            <div className="row">
              <span>PC · {region}</span>
              {translationsUnavailable && <span className="mk-warning">Using English item names</span>}
              {directory ? (
                <span>Cross-region reference</span>
              ) : catalog.error ? (
                <span className="mk-warning">Catalog update unavailable</span>
              ) : (
                <SourceNote source={catalog.data} />
              )}
            </div>
          }
          actions={
            <>
              {!directory && (
                <Button
                  size="icon"
                  title="Refresh market"
                  aria-label="Refresh market"
                  loading={catalog.loading}
                  onClick={() => increment((v) => v + 1)}
                >
                  {!catalog.loading && <RefreshCw size={16} />}
                </Button>
              )}
              <Button onClick={() => setTax({ price: 0 })}>
                <Calculator size={16} /> Tax calculator
              </Button>
              {!alertPage && (
                <Button asChild>
                  <Link to="/market-alerts">
                    <Bell size={16} /> Alerts{manager.active.length ? ' (' + manager.active.length + ')' : ''}
                  </Link>
                </Button>
              )}
            </>
          }
        />
        <div className="stack">
          <nav className="mk-links" aria-label="Market tools">
            {sections
              .filter(([route]) => route !== '/market-alerts')
              .map(([route, label]) => (
                <Button key={route} asChild size="sm" variant="ghost">
                  <Link to={route} aria-current={!directory && section[0] === route ? 'page' : undefined}>
                    {label}
                  </Link>
                </Button>
              ))}
            <Button asChild size="sm" variant="ghost">
              <Link to="/market/directory" aria-current={directory ? 'page' : undefined}>
                Item directory
              </Link>
            </Button>
          </nav>
          {referencePlan && (
            <div className="mk-warning mk-banner mk-between" role="status">
              <span>
                PC {region} prices and stock are unavailable. Plan with reference quantities and enter costs from the
                game.
              </span>
              <Button size="sm" loading={catalog.loading} onClick={catalog.reload}>
                Retry PC {region}
              </Button>
            </div>
          )}
          {catalog.data?.stale && (
            <div className="mk-warning mk-banner" role="status">
              Arsha is unavailable. Showing saved {region} prices from{' '}
              {new Date(catalog.data.asOf).toLocaleDateString('en-GB')}. Confirm stock in game before trading.
            </div>
          )}
          <Suspense fallback={<MarketLoading />}>
            {directory ? (
              <Directory />
            ) : !catalog.data && !independent && !referencePlan ? (
              catalog.loading || (planning && fallback.loading) ? (
                <MarketLoading label={'Loading ' + region + ' market…'} />
              ) : ['/market', '/pearl-items'].includes(path) ? (
                <Directory retry={catalog.reload} pearls={path === '/pearl-items'} />
              ) : (
                <Unavailable
                  {...catalog}
                  reload={() => {
                    if (fallback.failed) fallback.reload()
                    catalog.reload()
                  }}
                />
              )
            ) : item ? (
              <Detail id={Number(item[1])} sid={Number(item[2] ?? 0)} />
            ) : alertPage ? (
              <Alerts manager={manager} add={() => openAlert({})} />
            ) : section[0] === '/pearl-items' ? (
              <Pearls />
            ) : section[0] === '/imperial-crates' ? (
              <Imperial />
            ) : section[0] === '/exchanges' ? (
              <Exchanges />
            ) : (
              <Catalog />
            )}
          </Suspense>
        </div>
        {dialog && <AlertEditor seed={dialog} manager={manager} close={() => openAlert(undefined)} />}
        {tax && (
          <Suspense fallback={<MarketLoading label="Loading calculator…" />}>
            <Tax seed={tax} close={() => setTax(undefined)} />
          </Suspense>
        )}
      </div>
    </MarketContext.Provider>
  )
}
export default function Market() {
  const region = useRegion()
  return <MarketSuite key={region} region={region} />
}
