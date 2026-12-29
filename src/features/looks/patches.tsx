import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Accordion } from 'radix-ui'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ExternalLink,
  Images,
  ListOrdered,
  MapPin,
  RotateCw,
  Shirt,
  Users,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button, Check, Empty, Input, PageTitle, Select, Tabs } from '@/components/ui'
import { api, errorMessage } from '@/lib/api'
import { classImage } from '@/lib/classes'
import {
  filterPatches,
  noticeLink,
  officialUpdates,
  patches,
  patchNames,
  patchQuery,
  patchParams,
  slug,
  type Patch,
} from './patchData'
import { dateLabel, options } from './common'
import { CopyLink } from './sharing'
import './patches.css'

type FeedItem = { title: string; url: string; date: string }
function isNotice(item: FeedItem) {
  if (typeof item?.title !== 'string' || typeof item.url !== 'string' || typeof item.date !== 'string') return false
  try {
    const url = new URL(item.url)
    return (
      url.protocol === 'https:' &&
      (url.hostname.endsWith('.playblackdesert.com') || url.hostname === 'playblackdesert.com')
    )
  } catch {
    return false
  }
}

function OfficialFeed() {
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [request, reload] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setMessage('')
    api<{ items: FeedItem[]; stale?: boolean; asOf?: number }>('/api/feed?type=patch', {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(16000)]),
    })
      .then(({ items, stale, asOf }) => {
        if (controller.signal.aborted) return
        const safe = items.filter(isNotice)
        setFeed(safe)
        if (!safe.length) setMessage('No updates available in the feed.')
        else if (stale) setMessage('Showing saved notices' + (asOf ? ' from ' + dateLabel(asOf) : '') + '.')
      })
      .catch((e) => {
        if (!controller.signal.aborted) setMessage(errorMessage(e))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [request])
  return (
    <section className="panel lk-feed">
      <div className="row lk-between">
        <h2>Latest official notices</h2>
        <Button size="sm" variant="ghost" loading={loading} onClick={() => reload((v) => v + 1)}>
          <RotateCw />
          Refresh
        </Button>
      </div>
      {message && (
        <div className="muted" role="status">
          {message}
        </div>
      )}
      {feed.map((item, i) => (
        <a key={i} href={item.url} rel="noreferrer" target="_blank">
          <time dateTime={item.date}>{Number.isFinite(Date.parse(item.date)) ? dateLabel(item.date) : item.date}</time>
          <span>{item.title}</span>
          <ArrowUpRight size={17} />
        </a>
      ))}
      <p className="muted">
        Pearl Abyss PC NA/EU · The feed includes full updates. Class filters apply to the selected changes above.
      </p>
    </section>
  )
}

function Notes({ results }: { results: Patch[] }) {
  const [opened, setOpen] = useState([results[0]?.date])
  const all = opened.length === results.length
  const chart = [...results].reverse().map(({ date, changes }) => ({
    date,
    label: dateLabel(date, false),
    count: changes.length,
  }))
  const openDate = (date: string) => {
    setOpen((now) => [...new Set([...now, date])])
    requestAnimationFrame(() => document.getElementById('lk-date-' + date)?.scrollIntoView({ block: 'nearest' }))
  }
  return (
    <>
      {chart.length > 1 && (
        <div className="panel lk-chart">
          <div className="row lk-between">
            <h3>Changes per update</h3>
            <span className="muted">Select a bar to open that date</span>
          </div>
          <ResponsiveContainer width="100%" height={128} minWidth={0}>
            <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                tickLine={false}
                axisLine={false}
                dataKey="label"
                fontSize={11}
                minTickGap={24}
                stroke="var(--muted)"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                tickCount={4}
                width={30}
                fontSize={11}
                stroke="var(--muted)"
              />
              <Tooltip
                cursor={{ fill: 'var(--surface-2)' }}
                contentStyle={{ background: 'var(--surface)', borderColor: 'var(--border)', borderRadius: 8 }}
              />
              <Bar
                dataKey="count"
                name="Changes"
                fill="var(--gold)"
                radius={[4, 4, 0, 0]}
                maxBarSize={38}
                cursor="pointer"
                isAnimationActive={false}
                onClick={(_, index) => openDate(chart[index].date)}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="row lk-between">
        <span className="muted" role="status">
          {chart.reduce((s, d) => s + d.count, 0)} changes across {results.length}{' '}
          {results.length === 1 ? 'update' : 'updates'}
        </span>
        <Button variant="ghost" size="sm" onClick={() => setOpen(all ? [] : results.map((p) => p.date))}>
          {all ? 'Collapse all' : 'Expand all'}
        </Button>
      </div>
      <Accordion.Root className="lk-changes" type="multiple" value={opened} onValueChange={setOpen}>
        {results.map(({ date, id, changes }) => (
          <Accordion.Item id={'lk-date-' + date} className="panel" key={date} value={date}>
            <Accordion.Header>
              <Accordion.Trigger className="lk-date">
                <time dateTime={date}>{dateLabel(date)}</time>
                <span className="muted">{[...new Set(changes.map((c) => c.target))].join(', ')}</span>
                <span className="lk-mini">{changes.length}</span>
                <ChevronDown size={18} />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content>
              {changes.map(({ target, title, detail, mode, values, spot }, i) => (
                <article className="lk-note" key={i}>
                  {spot ? (
                    <MapPin className="lk-note-glyph" aria-hidden />
                  ) : target === 'All classes' ? (
                    <Users className="lk-note-glyph" aria-hidden />
                  ) : (
                    <Link to={'/patch-notes/' + slug(target)} aria-label={'Filter for ' + target}>
                      <img className="lk-avatar" src={classImage(target)} alt="" loading="lazy" />
                    </Link>
                  )}
                  <div>
                    <div className="row">
                      <strong className="lk-gold">{target}</strong>
                      {mode !== 'General' && <span className="lk-mini">{mode}</span>}
                    </div>
                    <h4>{title}</h4>
                    <div className="muted">{detail}</div>
                  </div>
                  {values && (
                    <div className="lk-delta">
                      <span className="muted">
                        <span className="sr-only">Before </span>
                        {values[0]}
                      </span>
                      <ArrowRight aria-hidden size={15} />
                      <strong>
                        <span className="sr-only">After </span>
                        {values[1]}
                      </strong>
                    </div>
                  )}
                </article>
              ))}
              <div className="lk-source">
                <Button asChild size="sm" variant="ghost">
                  <a href={noticeLink(id)} rel="noreferrer" target="_blank">
                    Full Pearl Abyss notes <ArrowUpRight />
                  </a>
                </Button>
              </div>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </>
  )
}

export default function Patches() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [, section, sub] = pathname.split('/').filter(Boolean)
  const spots = section === 'spots'
  const route = spots ? sub : section
  const names = patchNames(spots)
  const target = names.find((n) => slug(n) === route) || ''
  const [search, setSearch] = useState('')
  const [params, setParams] = useSearchParams()
  const selected = patchQuery(params, spots)
  const { query, mode, valuesOnly, update } = selected
  const filters = { spots, target, ...selected }
  const change = (next: Partial<typeof selected>) =>
    setParams(patchParams({ ...selected, ...next }), { replace: true, preventScrollReset: true })
  const suffix = patchParams(selected).toString()
  const dates = patches.filter(
    (p) =>
      p.changes.some((c) => !!c.spot === spots && (!target || c.target === target || c.target === 'All classes')) ||
      p.date === update,
  )
  const results = filterPatches(filters)
  const root = spots ? '/patch-notes/spots' : '/patch-notes'
  const all = spots ? 'All monster zones' : 'All classes'
  const reset = () => {
    setSearch('')
    setParams({}, { replace: true, preventScrollReset: true })
  }
  const path = (n: string) => root + (n ? '/' + slug(n) : '') + (suffix ? '?' + suffix : '')
  const visible = names.filter((name) => slug(name).includes(slug(search)))
  return (
    <div className="stack lk-page">
      <PageTitle
        title="Patch notes"
        description="Selected PC NA/EU changes from Pearl Abyss. Each update links to the full notes."
        actions={
          <>
            <CopyLink path={path(target)} label="Copy filtered link" />
            <Button asChild>
              <a href={officialUpdates} rel="noreferrer" target="_blank">
                <ExternalLink />
                Official archive
              </a>
            </Button>
          </>
        }
      />
      <div className="lk-patches">
        <aside className="lk-index panel stack">
          <Tabs
            value={spots ? 'spots' : 'classes'}
            onChange={(v) => {
              setSearch('')
              navigate(v === 'spots' ? '/patch-notes/spots' : '/patch-notes')
            }}
            options={[
              { value: 'classes', label: 'Classes' },
              { value: 'spots', label: 'Grind spots' },
            ]}
            aria-label="Patch section"
          />
          <div className="lk-index-wide stack">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={'Find ' + (spots ? 'monster zone' : 'class')}
              placeholder={spots ? 'Find a zone' : 'Find a class'}
            />
            <nav aria-label="Patch filters">
              {['', ...visible].map((name) => {
                const date = patches.find((p) =>
                  p.changes.some((c) => !!c.spot === spots && (!name || c.target === name)),
                )?.date
                return (
                  <Button key={name} asChild variant="ghost" className="lk-class-link">
                    <Link aria-current={name === target ? 'page' : undefined} to={path(name)}>
                      {name && !spots ? (
                        <img className="lk-avatar" src={classImage(name)} alt="" loading="lazy" />
                      ) : spots ? (
                        <MapPin />
                      ) : (
                        <Users />
                      )}
                      <span>{name || all}</span>
                      {date && <time dateTime={date}>{dateLabel(date, false)}</time>}
                    </Link>
                  </Button>
                )
              })}
              {!visible.length && <p className="muted">No matching {spots ? 'zones' : 'classes'}.</p>}
            </nav>
          </div>
          <div className="lk-index-small">
            <Select
              aria-label="Filter changes"
              value={target}
              onChange={(name) => navigate(path(name))}
              options={options(names, all)}
            />
          </div>
        </aside>
        <section className="stack lk-patch-body">
          <div className="row lk-between">
            <h2>{target || all}</h2>
            <span className="muted">
              Selected updates · {dateLabel(patches.at(-1)!.date)} – {dateLabel(patches[0].date)}
            </span>
          </div>
          {route && !target && (
            <div role="status" className="muted">
              No match for this link. Showing all {spots ? 'zones' : 'classes'}.
            </div>
          )}
          {!spots && target && (
            <div className="row lk-discover">
              <Button asChild size="sm">
                <Link to={'/tier-list?class=' + slug(target)}>
                  <ListOrdered />
                  Rankings with {target}
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to={'/beauty-album/presets?class=' + slug(target)}>
                  <Images />
                  {target} looks
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to={'/dressing-room/create?class=' + slug(target)}>
                  <Shirt />
                  Dressing room
                </Link>
              </Button>
            </div>
          )}
          <div className="row lk-tools">
            <Input
              type="search"
              aria-label="Search changes"
              placeholder={spots ? 'Search zone, loot or AP' : 'Search skill, effect or date'}
              value={query}
              maxLength={160}
              onChange={(e) => change({ query: e.target.value })}
            />
            <Select
              aria-label="Update date"
              value={update}
              onChange={(update) => change({ update })}
              options={[
                { value: '', label: 'All updates' },
                ...dates.map((p) => ({ value: p.date, label: dateLabel(p.date) })),
              ]}
            />
            {!spots && (
              <Tabs
                value={mode || 'all'}
                aria-label="Combat mode"
                onChange={(v) => change({ mode: v === 'all' ? '' : v })}
                options={[{ value: 'all', label: 'All' }, ...options(['PvE', 'PvP'])]}
              />
            )}
            <Check checked={valuesOnly} onChange={(valuesOnly) => change({ valuesOnly })} label="Before & after" />
            {suffix && !!results.length && (
              <Button size="sm" variant="ghost" onClick={reset}>
                Clear filters
              </Button>
            )}
          </div>
          {results.length ? (
            <Notes key={JSON.stringify(filters)} results={results} />
          ) : (
            <Empty
              className="panel"
              title="No indexed changes match"
              description="Try another search or check the full updates below."
            >
              <Button onClick={reset}>Clear filters</Button>
            </Empty>
          )}
          <OfficialFeed />
        </section>
      </div>
    </div>
  )
}
