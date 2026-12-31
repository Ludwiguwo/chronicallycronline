import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { BookOpen, ChevronRight, Compass, MapPin, Plus, Search, Star, UsersRound } from 'lucide-react'
import { Button, Check, Empty, Input, ItemIcon, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { AddSession, Amount, Field, Reference, SourceChoice, SourceNote, options, tracker, unique } from './common'
import { useGrind, useSamples } from './state'
import { source, spots, spotIndex, type Spot } from './catalog'
import { dropIcons } from './dropIcons'
import { startOfDays, timeLabel, type Stats } from './insights'
import { agrisGuides } from './agrisData'
import { AgrisPlanner, ZoneLoot } from './ZoneTools'
import { useDropPrices } from './dropPrices'
import { spotTiers, zoneStats } from './zonePlanning'
import Nav from './Nav'

const territories = options(unique(spots.map((s) => s.region)), 'All territories')
const types = [
  { value: '', label: 'All types' },
  { value: 'solo', label: 'Solo' },
  { value: 'party', label: 'Party' },
  { value: 'dehkia', label: 'Dehkia’s Lantern' },
  { value: 'elvia', label: 'Elvia realm' },
  { value: 'marni', label: 'Marni’s Realm' },
  { value: 'treasure', label: 'Treasure hunt' },
  { value: 'priced', label: 'Published trash price' },
  { value: 'caps', label: 'Published AP limit' },
  { value: 'agris', label: 'Agris costs' },
  { value: 'total', label: 'Total AP and DP listed' },
]
const sorts = [
  { value: 'hourly', label: 'Silver / hr' },
  { value: 'trashHourly', label: 'Trash / hr' },
  { value: 'seconds', label: 'Hours played' },
  { value: 'asc', label: 'Lowest AP' },
  { value: 'desc', label: 'Highest AP' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'unit', label: 'Trash price' },
  { value: 'limit', label: 'Highest AP limit' },
]
const category = (spot: Spot) =>
  spot.name.startsWith('[Elvia]') ? 'elvia' : spot.name.startsWith('[Dehkia') ? 'dehkia' : 'regular'
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/['’]/g, '')
    .toLowerCase()
function matchesType(spot: Spot, type: string) {
  switch (type) {
    case 'marni':
      return spot.marni
    case 'treasure':
      return !!spot.goal
    case 'party':
      return !!spot.party
    case 'solo':
      return !spot.party
    case 'dehkia':
    case 'elvia':
      return category(spot) === type
    case 'priced':
      return !!spot.trash
    case 'agris':
      return !!agrisGuides[spot.name]
    case 'total':
      return !!spot.evidence?.total
    case 'caps':
      return !!spot.cap
    default:
      return true
  }
}
function Favorite({ name }: { name: string }) {
  const { favorites, toggleFavorite } = useGrind()
  const active = favorites.includes(name)
  return (
    <Button
      size="icon"
      aria-label={(active ? 'Unfavorite ' : 'Favorite ') + name}
      aria-pressed={active}
      variant="ghost"
      className="gr-favorite"
      onClick={() => toggleFavorite(name)}
    >
      <Star size={16} fill={active ? 'currentColor' : 'none'} />
    </Button>
  )
}
function SpotDetails({
  spot,
  stats,
  close,
  community,
}: {
  spot: Spot
  stats?: Stats
  close: () => void
  community: boolean
}) {
  const { edit, regional, region } = useGrind()
  const { lookup } = useDropPrices(region)
  const custom = spot.trash ? lookup(0, spot.trash.name) : undefined
  const [params, setParams] = useSearchParams()
  const view = params.get('view')
  const archived = useLocation().pathname.replace(/\/+$/, '').endsWith('monster-ap-caps')
  const tab = view === 'agris' || (view === 'loot' && (spot.drops.length || spot.trash)) ? view : 'overview'
  function changeView(next: string) {
    const search = new URLSearchParams(params)
    if (next === 'overview') search.delete('view')
    else search.set('view', next)
    setParams(search, { replace: true })
  }
  const last = regional.find((r) => r.mode === 'pve' && r.spot === spot.name && r.price > 0)
  const [price, setPrice] = useState(custom?.price ?? last?.price ?? spot.trash?.price ?? 0)
  const [quantity, setQuantity] = useState(Math.round(stats?.trashHourly ?? 0))
  const result =
    quantity > 0 &&
    price > 0 &&
    quantity <= 1e8 &&
    price <= 1e13 &&
    Number.isSafeInteger(quantity) &&
    Number.isSafeInteger(price) &&
    Number.isSafeInteger(quantity * price)
      ? quantity * price
      : 0
  return (
    <Modal
      open
      onOpenChange={(state) => !state && close()}
      className="gr-dialog gr-detail gr-zone-detail"
      title={spot.name}
      description={
        spot.region +
        (spot.level ? ' · Lv. ' + spot.level + '+' : '') +
        ' · ' +
        (spot.party ? 'Party of ' + spot.party : 'Solo') +
        (spot.marni ? ' · Marni’s Realm listed' : '')
      }
    >
      <div className="stack">
        <Tabs
          aria-label="Zone details"
          value={tab}
          onChange={changeView}
          options={[
            { label: 'Overview', value: 'overview' },
            ...(spot.drops.length || spot.trash ? [{ label: 'Loot & prices', value: 'loot' }] : []),
            { label: 'Agris Fever', value: 'agris' },
          ]}
        />
        <div hidden={tab !== 'agris'}>
          <AgrisPlanner spot={spot} price={price} onPrice={setPrice} />
        </div>
        {tab === 'loot' && <ZoneLoot spot={spot} archived={archived} />}
        {tab === 'overview' && (
          <>
            <dl className="gr-stat-grid">
              <div>
                <dt>Sheet AP</dt>
                <dd>{spot.ap ?? '—'}</dd>
              </div>
              <div>
                <dt>Sheet DP</dt>
                <dd>{spot.dp ?? '—'}</dd>
              </div>
              <div>
                <dt>Total AP limit</dt>
                <dd>{spot.cap ?? '—'}</dd>
              </div>
              <div>
                <dt>{community ? 'League' : 'Your'} runs</dt>
                <dd>{stats?.count ?? 0}</dd>
              </div>
              <div>
                <dt>Silver / hr</dt>
                <dd>{stats ? <Amount n={stats.hourly} highlight /> : '—'}</dd>
              </div>
              <div>
                <dt>Trash / hr</dt>
                <dd>{stats ? silver(stats.trashHourly) : '—'}</dd>
              </div>
            </dl>
            {(spot.evidence?.total || spot.evidence?.cc || spot.previousDp) && (
              <div className="stack gr-zone-evidence">
                {spot.evidence?.total && (
                  <p>
                    <strong>Recommended totals</strong> · {silver(spot.evidence.total[0])} AP /{' '}
                    {silver(spot.evidence.total[1])} DP
                  </p>
                )}
                {spot.evidence?.cc && (
                  <p>
                    <strong>Enemy effects</strong> · {spot.evidence.cc.join(' and ')}
                  </p>
                )}
                {spot.previousDp && (
                  <p className="gr-caption">
                    The older guide lists {spot.previousDp} DP. The December rebalance gives no new DP recommendation.
                    Check Monster Zone Info in game.
                  </p>
                )}
              </div>
            )}
            <div className="row gr-caption">
              <Reference citation={spot.source} />
              {spot.evidence && spot.source !== spot.evidence.source && spot.capRef !== spot.evidence.source && (
                <Reference citation={spot.evidence.source}>Zone update · {source(spot.evidence.source).date}</Reference>
              )}
              {spot.adjusted && spot.source !== 10989 && spot.capRef !== 10989 && (
                <Reference citation={10989}>AP · Dec 2026</Reference>
              )}
              {spot.capRef && <Reference citation={spot.capRef}>AP limit · {source(spot.capRef).date}</Reference>}
              {spot.marni && <Reference citation={253}>Marni list</Reference>}
            </div>
            {spot.ap && (
              <div className="row">
                <Button size="sm" asChild>
                  <Link to={'/character/default/pve/caps?zone=' + encodeURIComponent(spot.name)}>
                    Check my gear <ChevronRight size={14} />
                  </Link>
                </Button>
                {!!spot.drops.length && (
                  <Button size="sm" variant="ghost" onClick={() => changeView('loot')}>
                    {spot.drops.length} notable {spot.drops.length === 1 ? 'drop' : 'drops'} <ChevronRight size={14} />
                  </Button>
                )}
              </div>
            )}
            {spot.goal && (
              <p className="gr-caption">
                Treasure goal · {spot.goal} <Reference citation={159}>How to collect</Reference>
              </p>
            )}
            <hr />
            <h3>Vendor loot estimate</h3>
            <div className="gr-caption">
              {spot.trash ? (
                <>
                  {spot.trash.name} · {silver(spot.trash.price)} each <Reference citation={spot.trash.source} />
                </>
              ) : (
                'No verified unit price in this guide. Enter the in-game vendor value.'
              )}
              {custom ? (
                <p>Your saved price is {silver(custom.price)}.</p>
              ) : (
                last && <p>Your last recorded price was {silver(last.price)}.</p>
              )}
            </div>
            <div className="gr-fields gr-two">
              <Field label="Trash per hour" value={quantity} max={1e8} onChange={setQuantity} />
              <Field label="Silver per unit" value={price} max={1e13} onChange={setPrice} />
            </div>
            <p className="gr-caption">
              Trash only ·{' '}
              {result ? (
                <b className="gr-gold">{silver(result)} silver / hr</b>
              ) : (
                'Enter both values to estimate hourly silver.'
              )}{' '}
              Market sales and costs are excluded.
            </p>
          </>
        )}
        <div className="row gr-zone-actions">
          <AddSession
            onClick={() => {
              close()
              edit({ spot: spot.name })
            }}
          />
          <Button asChild variant="ghost">
            <Link to={tracker + '/user/sessions?mode=pve&spot=' + encodeURIComponent(spot.name)}>
              History
              <ChevronRight size={14} />
            </Link>
          </Button>
          <Favorite name={spot.name} />
        </div>
      </div>
    </Modal>
  )
}
export default function SpotBrowser() {
  const { favorites, edit } = useGrind()
  const data = useSamples()
  const [params, setParams] = useSearchParams()
  const selected = spotIndex.get(params.get('spot') ?? '')
  const caps = useLocation().pathname.replace(/\/+$/, '').endsWith('monster-ap-caps')
  function chooseSpot(name?: string) {
    const search = new URLSearchParams(params)
    if (name) search.set('spot', name)
    else search.delete('spot')
    search.set('view', 'zones')
    setParams(search, { replace: !name })
  }
  const [find, setFind] = useState('')
  const [ap, setAp] = useState(0),
    [dp, setDp] = useState(0)
  const [territory, setTerritory] = useState('')
  const [type, setType] = useState(caps ? 'caps' : '')
  const [filter, setFilter] = useState('all')
  const [order, setOrder] = useState(caps ? 'limit' : 'hourly')
  const [knownOnly, setKnownOnly] = useState(false)
  const [tier, setTier] = useState('all')
  const [period, setPeriod] = useState('all')
  const since = period === 'all' ? 0 : startOfDays(Number(period))
  const stats = useMemo(() => zoneStats(data.samples, tier, since), [data.samples, tier, since])
  const minimum = spotTiers.find((t) => t.value === tier)!.fraction
  const q = normalize(find.trim())
  const rows = spots.filter((s) => {
    if ((territory && s.region !== territory) || !matchesType(s, type)) return false
    if ((filter === 'favorites' && !favorites.includes(s.name)) || (filter === 'visited' && !stats.has(s.name)))
      return false
    if ((ap > 0 && (s.ap === null || s.ap > ap)) || (dp > 0 && (s.dp === null || s.dp > dp))) return false
    if (knownOnly && (!s.dp || !s.ap)) return false
    return (
      !q ||
      normalize(
        [
          s.name,
          s.region,
          s.trash?.name,
          s.alt?.name,
          s.goal,
          ...s.drops,
          ...(s.evidence?.cc ?? []),
          ...(agrisGuides[s.name]?.groups.flatMap(([, ...monsters]) => monsters) ?? []),
        ].join(' '),
      ).includes(q)
    )
  })
  rows.sort((a, b) => {
    if (order === 'name') return a.name.localeCompare(b.name)
    if (order === 'asc') return (a.ap ?? Infinity) - (b.ap ?? Infinity) || a.name.localeCompare(b.name)
    if (order === 'limit') return (b.cap ?? 0) - (a.cap ?? 0) || a.name.localeCompare(b.name)
    if (order === 'unit') return (b.trash?.price ?? 0) - (a.trash?.price ?? 0) || a.name.localeCompare(b.name)
    if (order === 'hourly' || order === 'trashHourly' || order === 'seconds') {
      const metric = (stats.get(b.name)?.[order] ?? -Infinity) - (stats.get(a.name)?.[order] ?? -Infinity)
      if (metric) return metric
    }
    return (b.ap ?? 0) - (a.ap ?? 0) || a.name.localeCompare(b.name)
  })
  function reset() {
    setFind('')
    setAp(0)
    setDp(0)
    setTerritory('')
    setType(caps ? 'caps' : '')
    setTier('all')
    setPeriod('all')
    setFilter('all')
    setKnownOnly(false)
    setOrder(caps ? 'limit' : 'hourly')
  }
  return (
    <>
      <PageTitle
        title={caps ? 'Monster zone AP limits' : 'Best grind spots'}
        description={
          caps
            ? 'Explore monster zones and compare actual returns from your runs or opt-in league reports.'
            : 'Explore monster zones and compare returns from your sessions.'
        }
        actions={
          <>
            <Button asChild>
              <Link to={tracker + '/discover'}>
                <Compass size={15} />
                Custom spots
              </Link>
            </Button>
            <AddSession />
          </>
        }
      />
      <Nav active="spots" />
      <div className="stack">
        <div className="gr-toolbar">
          <Tabs
            aria-label="Spot list"
            value={filter}
            onChange={setFilter}
            options={[
              { label: 'All spots', value: 'all' },
              { label: 'Favorites', value: 'favorites' },
              { label: 'With sessions', value: 'visited' },
            ]}
          />
          <div className="row">
            <Select
              aria-label="Time range for zone results"
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'all', label: 'All time' },
                { value: '7', label: 'Last 7 days' },
                { value: '30', label: 'Last 30 days' },
                { value: '90', label: 'Last 90 days' },
              ]}
            />
            {caps && <SourceChoice query={data} />}
          </div>
        </div>
        <section className="panel gr-spot-filters">
          <div className="gr-search">
            <Search size={16} />
            <Input
              placeholder="Search spots, items or treasures…"
              aria-label="Search spots, items or treasures"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </div>
          <Select aria-label="Territory" value={territory} options={territories} onChange={setTerritory} />
          <Select aria-label="Spot type" value={type} options={types} onChange={setType} />
          <Field value={ap} placeholder="Max AP" aria="Maximum recommended sheet AP" max={9999} onChange={setAp} />
          <Field value={dp} placeholder="Max DP" aria="Maximum recommended sheet DP" max={9999} onChange={setDp} />
          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
          <div className="gr-spot-filter-end">
            <Check checked={knownOnly} label="Require listed AP and DP" onChange={setKnownOnly} />
            <SourceNote query={data} />
          </div>
        </section>
        <section className="panel gr-spots">
          <div className="gr-between gr-panel-head">
            <div className="gr-zone-heading">
              <h2>
                {rows.length} {rows.length === 1 ? 'zone' : 'zones'}
              </h2>
              <span className="gr-caption">
                {minimum > 1
                  ? 'Ranked by net silver per hour. At least ' + minimum + ' runs per zone, including ties.'
                  : stats.size
                    ? 'Rates are weighted by time played.'
                    : 'Rates appear after a run is logged or shared.'}{' '}
                Select a zone for loot, prices and Agris Fever.
              </span>
            </div>
            <div className="row">
              <Tabs aria-label="Session tier" value={tier} onChange={setTier} options={[...spotTiers]} />
              <span className="gr-caption">Sort by</span>
              <Select aria-label="Sort zones by" value={order} options={sorts} onChange={setOrder} />
            </div>
          </div>
          {rows.length ? (
            <div className="table-scroll">
              <table className="data-table gr-table gr-spot-table">
                <thead>
                  <tr>
                    <th>Monster zone</th>
                    <th>Type</th>
                    <th>Sheet AP / DP</th>
                    <th>Total AP limit</th>
                    <th>Trash price</th>
                    <th>Time</th>
                    <th>Trash / hr</th>
                    <th>Silver / hr</th>
                    <th>
                      <span className="sr-only">Log</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => {
                    const record = stats.get(s.name)
                    const icon = s.drops.find((d) => dropIcons[d])
                    return (
                      <tr key={s.name}>
                        <td>
                          <div className="gr-spot-title">
                            <Favorite name={s.name} />
                            {icon ? (
                              <ItemIcon id={dropIcons[icon]} size={32} name={icon} />
                            ) : (
                              <span className="gr-zone-icon">
                                <MapPin size={16} />
                              </span>
                            )}
                            <div>
                              <Button variant="ghost" className="gr-text-button" onClick={() => chooseSpot(s.name)}>
                                {s.name}
                              </Button>
                              <small>
                                {s.region}
                                {s.level ? ' · Lv. ' + s.level : ''}
                                {s.goal ? ' · Treasure' : ''}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          {s.party ? (
                            <span className="gr-party">
                              <UsersRound size={14} /> {s.party}
                            </span>
                          ) : (
                            'Solo'
                          )}
                          {s.marni && <small>Marni</small>}
                        </td>
                        <td>
                          {s.ap ?? '—'} / {s.dp ?? '—'}
                          {s.evidence?.total && (
                            <small>
                              Total {silver(s.evidence.total[0])} / {silver(s.evidence.total[1])}
                            </small>
                          )}
                        </td>
                        <td>{s.cap ? silver(s.cap) : '—'}</td>
                        <td>
                          {s.trash ? (
                            <span title={s.trash.name + ' · ' + source(s.trash.source).date}>
                              {silver(s.trash.price)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          {record ? (
                            <>
                              {timeLabel(record.seconds)}
                              <small>
                                {record.count}
                                {minimum > 1 ? ' of ' + record.available : ''} {record.available === 1 ? 'run' : 'runs'}
                              </small>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{record ? silver(record.trashHourly) : '—'}</td>
                        <td>{record ? <Amount n={record.hourly} highlight /> : '—'}</td>
                        <td>
                          <Button size="icon" aria-label={'Log ' + s.name} onClick={() => edit({ spot: s.name })}>
                            <Plus size={16} />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title={filter === 'favorites' ? 'No favorite zones match' : 'No zones match'}
              description="Adjust the filters or choose All spots to review the full guide."
            >
              <Button onClick={reset}>Clear filters</Button>
            </Empty>
          )}
        </section>
        <p className="gr-caption">
          <BookOpen size={15} /> PC NA/EU guides and updates through December 2026. A dash means no sourced value or no
          runs. Zone details include the original dates. Check current recommendations in{' '}
          <Reference citation={327}>Monster Zone Info</Reference>.
        </p>
      </div>
      {selected && (
        <SpotDetails
          community={data.dataSource === 'league'}
          close={() => chooseSpot()}
          key={selected.name}
          spot={selected}
          stats={stats.get(selected.name)}
        />
      )}
    </>
  )
}
