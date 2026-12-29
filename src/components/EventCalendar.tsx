import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, CalendarArrowDown, CalendarDays, ChevronLeft, ChevronRight, List, Star } from 'lucide-react'
import { Tooltip } from 'radix-ui'
import clsx from 'clsx'
import { toast } from 'sonner'
import { Button, Empty, PageTitle, Select, Tabs } from './ui'
import { FilterInput } from './FilterInput'
import { FeedImage } from './FeedImage'
import { PublisherLanguage } from './PublisherLanguage'
import { useFeed, type FeedItem } from '@/lib/feeds'
import { startOfDay, dayMs, eventOverlap, beginsAt, endsAt, noteFor, calendarFile } from '@/lib/calendar'
import { useSaved } from '@/lib/state'
import { download } from '@/lib/download'
import { duration, shortDate } from '@/lib/format'
import { useNow } from '@/lib/time'

const blank: string[] = []
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' })
const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })
const eventId = (item: FeedItem) => new URL(item.url).searchParams.get('groupContentNo') ?? item.url
const range = (item: FeedItem) => {
  const start = shortDate(item.start || item.date, true)
  return [start, item.end ? (item.approximate ? 'Around ' : '') + shortDate(item.end, true) : 'Open end']
    .filter(Boolean)
    .join(' – ')
}
function deadline(item: FeedItem, now: number) {
  const end = endsAt(item)
  if (!Number.isFinite(end)) return 'See details'
  if (end < now) return 'Ended'
  if (item.beforeMaintenance || item.approximate) {
    const days = Math.ceil((startOfDay(end) - startOfDay(now)) / dayMs)
    return (item.approximate ? '≈ ' : '') + (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days + ' days')
  }
  return duration(end - now) + ' left'
}
type EventProps = { items: FeedItem[]; now: number; stars: string[]; toggle: (item: FeedItem) => void }
function Pin({ item, stars, toggle }: { item: FeedItem } & Pick<EventProps, 'stars' | 'toggle'>) {
  const chosen = stars.includes(eventId(item))
  return (
    <button
      type="button"
      className="ev-pin"
      aria-label={(chosen ? 'Unsave ' : 'Save ') + item.title}
      aria-pressed={chosen}
      onClick={() => toggle(item)}
    >
      <Star size={16} fill={chosen ? 'currentColor' : 'none'} />
    </button>
  )
}
function EventRows({ items, now, stars, toggle }: EventProps) {
  return (
    <div className="ev-list">
      {items.map((item, i) => (
        <div className="ev-line" key={item.url}>
          <Pin item={item} stars={stars} toggle={toggle} />
          <a href={item.url} rel="noreferrer" target="_blank">
            <FeedImage item={item} index={i} />
            <span>
              <strong>{item.title}</strong>
              <small>
                {range(item)}
                {item.end ? ' · ' + noteFor(item) : ''}
              </small>
            </span>
            <b className={clsx({ soon: endsAt(item) > now && endsAt(item) - now < dayMs * 7 })}>
              {deadline(item, now)}
            </b>
            <ArrowUpRight size={16} />
          </a>
        </div>
      ))}
    </div>
  )
}
function Timeline({ items, now, stars, toggle }: EventProps) {
  const [days, setDays] = useState(28)
  const [offset, setOffset] = useState(0)
  const today = startOfDay(now)
  const start = today + (offset - Math.floor(days * 0.4)) * dayMs
  const dates = Array.from({ length: days }, (_, i) => new Date(start + i * dayMs))
  const bars = items.flatMap((item) => {
    const overlap = eventOverlap(item, start, days)
    return overlap ? [{ item, ...overlap }] : []
  })
  const extra = items.filter((item) => !Number.isFinite(beginsAt(item)))
  const marker = (now - start) / (days * dayMs)
  return (
    <>
      <div className="ev-timeline panel">
        <div className="ev-controls">
          <div className="row">
            <Button size="icon" variant="ghost" aria-label="Previous week" onClick={() => setOffset((v) => v - 7)}>
              <ChevronLeft size={17} />
            </Button>
            <h2>
              {shortDate(start)} – {shortDate(dates[days - 1], true)}
            </h2>
            <Button size="icon" variant="ghost" aria-label="Next week" onClick={() => setOffset((v) => v + 7)}>
              <ChevronRight size={17} />
            </Button>
            <Button size="sm" onClick={() => setOffset(0)}>
              Today
            </Button>
          </div>
          <div className="row">
            <small className="muted">{new Date(now).toISOString().slice(11, 16)} UTC</small>
            <Select
              value={String(days)}
              aria-label="Date range"
              onChange={(v) => setDays(Number(v))}
              options={[
                { value: '14', label: '2 weeks' },
                { value: '28', label: '4 weeks' },
                { value: '42', label: '6 weeks' },
              ]}
            />
          </div>
        </div>
        <div className="ev-scroll table-scroll">
          <div className="ev-body" style={{ '--ev-days': days, '--ev-min': days * 26 + 'px' } as CSSProperties}>
            <div className="ev-aside">
              <div>{bars.length} events</div>
              {bars.map(({ item }) => (
                <div key={item.url}>
                  <Pin item={item} stars={stars} toggle={toggle} />
                  <a href={item.url} target="_blank" rel="noreferrer" title={item.title}>
                    {item.title}
                  </a>
                </div>
              ))}
            </div>
            <div className="ev-plot">
              <div className="ev-ticks">
                {dates.map((d, i) => (
                  <div
                    key={+d}
                    className={clsx({ today: d.getTime() === today, weekend: [0, 6].includes(d.getUTCDay()) })}
                  >
                    <span>{d.getUTCDate() === 1 || !i ? month.format(d) : weekday.format(d).slice(0, 2)}</span>
                    <b>{d.getUTCDate()}</b>
                  </div>
                ))}
              </div>
              {marker >= 0 && marker <= 1 && <div className="ev-now" style={{ left: marker * 100 + '%' }} />}
              {bars.map(({ item, left, width, earlier, later }, i) => (
                <div className="ev-chart-row" key={item.url}>
                  <Tooltip.Root delayDuration={100}>
                    <Tooltip.Trigger asChild>
                      <a
                        className={clsx('ev-bar', 'ev-hue-' + (i % 6), { earlier, later })}
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={item.title + ' · ' + range(item)}
                        style={{ left: left * 100 + '%', width: width * 100 + '%' }}
                      >
                        {width * days > 4 && <span>{deadline(item, now)}</span>}
                        {width * days > 6 && <FeedImage item={item} index={i} />}
                      </a>
                    </Tooltip.Trigger>
                    <Tooltip.Portal>
                      <Tooltip.Content className="cc-hint ev-tip" sideOffset={7}>
                        <strong>{item.title}</strong>
                        <span>{range(item)}</span>
                        {noteFor(item)}
                        <Tooltip.Arrow />
                      </Tooltip.Content>
                    </Tooltip.Portal>
                  </Tooltip.Root>
                </div>
              ))}
            </div>
          </div>
        </div>
        {!bars.length && (
          <Empty title="No events in this date range">
            <Button onClick={() => setOffset(0)}>Return to this week</Button>
          </Empty>
        )}
        <div className="ev-key">
          <span>
            <i />
            Current time
          </span>
          <span>Hover for dates or open the announcement for exact times.</span>
        </div>
      </div>
      {extra.length > 0 && (
        <section className="ev-extra">
          <h2>Other announcements</h2>
          <EventRows items={extra} stars={stars} toggle={toggle} now={now} />
        </section>
      )}
    </>
  )
}
export function Events() {
  const now = useNow(30_000)
  const first = useFeed('events')
  const more = useFeed('events', 2)
  const [stars, save] = useSaved('events.saved', blank)
  const [mode, setMode] = useSaved('events.view', 'timeline')
  const [filter, setFilter] = useState('running')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('newest')
  const all = new Map<string, FeedItem>()
  for (const item of [...(first.feed?.items ?? []), ...(more.feed?.items ?? [])]) all.set(eventId(item), item)
  const items = Array.from(all.values()).filter((item) => {
    if (filter === 'running' && endsAt(item) < now) return false
    if (filter === 'soon' && (!(endsAt(item) > now) || endsAt(item) > now + 7 * dayMs)) return false
    if (filter === 'saved' && !stars.includes(eventId(item))) return false
    return item.title.toLowerCase().includes(q.trim().toLowerCase())
  })
  if (sort === 'end') items.sort((a, b) => endsAt(a) - endsAt(b))
  if (sort === 'alpha') items.sort((a, b) => a.title.localeCompare(b.title))
  const toggle = (item: FeedItem) => {
    const key = eventId(item)
    save((list) => (list.includes(key) ? list.filter((v) => v !== key) : [...list, key]))
    toast.success(stars.includes(key) ? 'Event removed from saved' : 'Event saved')
  }
  const exportCalendar = () => {
    const result = calendarFile(items, now)
    if (!result.count) {
      toast.info('No known end dates in this selection.')
      return
    }
    download('cronline-events.ics', result.content, 'text/calendar;charset=utf-8')
    toast.success('Exported ' + result.count + ' event deadlines')
  }
  const shared = { items, stars, toggle, now }
  return (
    <>
      <PageTitle
        title="Events"
        description="PC NA/EU · Calendar dates use UTC. Check each notice for maintenance deadlines."
      >
        <PublisherLanguage onChange={() => setQ('')} />
        <Button
          onClick={exportCalendar}
          disabled={!items.some((i) => i.end)}
          title="Export deadlines for the filtered events"
        >
          <CalendarArrowDown size={16} />
          Export calendar
        </Button>
        <Button asChild>
          <a
            href={
              first.feed?.source ?? 'https://www.naeu.playblackdesert.com/' + first.locale + '/News/Notice?boardType=3'
            }
            target="_blank"
            rel="noreferrer"
          >
            Official events
            <ArrowUpRight size={15} />
          </a>
        </Button>
      </PageTitle>
      <div className="cc-toolbar ev-toolbar">
        <Tabs
          value={mode}
          onChange={setMode}
          aria-label="Event view"
          options={[
            {
              label: (
                <>
                  <CalendarDays size={16} />
                  Timeline
                </>
              ),
              value: 'timeline',
            },
            {
              label: (
                <>
                  <List size={16} />
                  List
                </>
              ),
              value: 'list',
            },
          ]}
        />
        <div className="row">
          <FilterInput label="Search events" value={q} onChange={setQ} />
          <Select
            aria-label="Event filter"
            options={[
              { value: 'running', label: 'Current & upcoming' },
              { value: 'soon', label: 'Ending this week' },
              { value: 'saved', label: 'Saved events' },
              { value: 'all', label: 'All events' },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <Select
            aria-label="Sort events"
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'end', label: 'Ending first' },
              { value: 'alpha', label: 'A to Z' },
            ]}
            value={sort}
            onChange={setSort}
          />
        </div>
      </div>
      {first.failed && !first.feed ? (
        <Empty title="Event feed unavailable">
          <Button onClick={first.reload}>Try again</Button>
        </Empty>
      ) : !first.feed ? (
        <div className="cc-loading" role="status">
          <span />
          <span />
        </div>
      ) : !items.length ? (
        <Empty
          title={filter === 'saved' ? 'No matching saved events' : 'No matching events'}
          description="Use the star to save events and find them later."
        >
          <Button
            onClick={() => {
              setFilter('all')
              setQ('')
            }}
          >
            All events
          </Button>
        </Empty>
      ) : mode === 'list' ? (
        <div className="panel ev-list-panel">
          <EventRows {...shared} />
        </div>
      ) : (
        <Timeline {...shared} />
      )}
      <div className="ev-meta cc-note">
        {first.feed?.stale ? 'Saved ' + shortDate(first.feed.asOf, true) + ' · ' : ''}Estimated dates use the
        publisher’s remaining day count. Calendar exports use all-day entries for maintenance dates.
        {more.failed && (
          <Button size="sm" variant="ghost" onClick={more.reload}>
            Retry older events
          </Button>
        )}
      </div>
    </>
  )
}
