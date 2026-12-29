import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Crown, Leaf, Moon, Plus, Sun } from 'lucide-react'
import { Progress } from 'radix-ui'
import clsx from 'clsx'
import { toast } from 'sonner'
import { Button, Empty, Input, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { useBoard } from './board'
import EdanaRulers from './EdanaRulers'
import { buffLocation, domainOptions } from './edana'
import { ReportingAlerts } from './AlarmControls'
import { activeBuffs, buffData, buffNames, buffs, shrineBosses, placeKey, type Buff } from './reports'
import { minute } from './schedule'
import { age, BoardStatusLine, countdown, ReportActions, SignIn, Source, useClock, useNow, wiki } from './ui'

const moonSources = new Intl.ListFormat('en', { type: 'disjunction' }).format(shrineBosses.moon ?? [])
const icons = { earth: Leaf, sun: Sun, moon: Moon, bell: Bell, edana: Crown }
const buffOptions = buffNames.map((key) => ({ label: buffs[key].name + ' · ' + buffs[key].effect, value: key }))
function BuffIcon({ type }: { type: Buff }) {
  const Icon = icons[type]
  return (
    <span aria-hidden className={'bo-buff-icon bo-buff-' + type}>
      <Icon size={20} />
    </span>
  )
}

function SubmitBuff({
  feed,
  initial,
  close,
}: {
  feed: ReturnType<typeof useBoard<'server-buffs'>>
  initial: Buff
  close: () => void
}) {
  const [type, setType] = useState<Buff>(initial)
  const [channel, setChannel] = useState('')
  const [domain, setDomain] = useState('')
  const [source, setSource] = useState('')
  const [usesLeft, setUsesLeft] = useState('')
  const [duration, setDuration] = useState(String(buffs[initial].minutes))
  const isDomain = type === 'edana'
  const details = buffs[type]
  function choose(value: string) {
    const next = value as Buff
    setType(next)
    setSource('')
    setUsesLeft('')
    setDuration(String(buffs[next].minutes))
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    const result = buffData.safeParse({
      buff: type,
      place: isDomain ? domain : channel,
      remaining: Number(duration),
      source: source || undefined,
      usesLeft: isDomain && usesLeft !== '' ? Number(usesLeft) : undefined,
    })
    if (!result.success) {
      toast.error(
        isDomain
          ? 'Select a domain and check the remaining minutes.'
          : 'Enter a channel name and check the remaining minutes.',
      )
      return
    }
    if (await feed.add(result.data)) close()
  }
  return (
    <Modal
      title="Report a buff"
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={
        'Post the time shown in game. Your name and report will appear on the public ' + feed.region + ' board.'
      }
    >
      {!feed.signedIn ? (
        <SignIn action="report active buffs" />
      ) : (
        <form className="stack" onSubmit={submit}>
          <Select label="Buff" value={type} onChange={choose} options={buffOptions} />
          {isDomain ? (
            <Select
              label="Edana’s domain"
              value={domain}
              onChange={setDomain}
              placeholder="Choose a domain"
              options={domainOptions}
            />
          ) : (
            <Input
              label="Server channel"
              placeholder="Balenos-1"
              value={channel}
              minLength={2}
              maxLength={40}
              onChange={(e) => setChannel(e.target.value)}
              required
            />
          )}
          {shrineBosses[type] && (
            <Select
              label="Black Shrine boss · optional"
              value={source}
              onChange={setSource}
              options={[
                { value: '', label: 'Unknown' },
                ...shrineBosses[type].map((name) => ({ value: name, label: name })),
              ]}
            />
          )}
          {isDomain && (
            <Input
              label="Activations left after this use · optional"
              min={0}
              max={9}
              step={1}
              type="number"
              placeholder="Leave blank if unknown"
              value={usesLeft}
              onChange={(e) => setUsesLeft(e.target.value)}
            />
          )}
          <Input
            label={'Minutes remaining · 1–' + details.minutes}
            min={1}
            max={details.minutes}
            step={1}
            type="number"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            required
          />
          <div className="bo-line bo-note">
            <BuffIcon type={type} />
            {details.effect} · {isDomain ? 'One domain across all channels' : 'One channel'}
          </div>
          <div className="bo-end row">
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" loading={feed.busy}>
              Post report
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default function BuffsPage() {
  const feed = useBoard('server-buffs')
  const { region, entries } = feed
  const clock = useClock()
  const now = useNow()
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('active')
  const [posting, setPosting] = useState<Buff | null>(null)
  const [limit, setLimit] = useState(15)
  const current = activeBuffs(entries, now)
  const prepared = useMemo(
    () => entries.map((row) => ({ ...row, end: row.createdAt + row.data.remaining * minute })),
    [entries],
  )
  const activeIds = new Set(current.map((row) => row.id))
  const history = mode === 'history'
  const visible = (history ? prepared : current).filter(
    ({ data }) =>
      (filter === 'all' || data.buff === filter) &&
      [buffLocation(data), buffs[data.buff].effect, data.source ?? ''].some((value) =>
        placeKey(value).includes(placeKey(query)),
      ),
  )
  const filtered = !!query || filter !== 'all'
  const startReport = () => setPosting(filter === 'all' ? 'earth' : (filter as Buff))
  return (
    <>
      <PageTitle
        title="Server Buffs"
        description={'PC ' + region + ' · Timers from player reports by channel and Edana domain.'}
        actions={
          <>
            <ReportingAlerts kind="buff" />
            <Button asChild>
              <Link to="#edana-rulers">
                <Crown size={16} />
                Edana rulers
              </Link>
            </Button>
            <Button variant="primary" onClick={startReport}>
              <Plus size={16} />
              Report buff
            </Button>
          </>
        }
      />
      <div className="bo-reports-layout">
        <section className="panel bo-block">
          <div className="bo-between bo-buff-controls">
            <Tabs
              value={mode}
              onChange={(v) => {
                setMode(v)
                setLimit(15)
              }}
              aria-label="Buff history"
              className="bo-segment"
              options={[
                { value: 'active', label: 'Active' + (feed.checked ? ' · ' + current.length : '') },
                { value: 'history', label: 'History' },
              ]}
            />
            <div className="row bo-filters">
              <Select
                value={filter}
                aria-label="Filter by buff"
                onChange={(v) => {
                  setFilter(v)
                  setLimit(15)
                }}
                options={[
                  { label: 'All buffs', value: 'all' },
                  ...buffNames.map((key) => ({
                    label: buffs[key].short + ' · ' + buffs[key].effect,
                    value: key,
                  })),
                ]}
              />
              <Input
                placeholder="Channel or domain"
                aria-label="Filter by channel or domain"
                value={query}
                type="search"
                maxLength={40}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setLimit(15)
                }}
              />
            </div>
          </div>
          <BoardStatusLine now={now} feed={feed} />
          {!visible.length ? (
            <Empty
              title={
                !feed.checked && feed.loading
                  ? 'Checking reports…'
                  : !feed.checked && feed.error
                    ? 'Reports unavailable'
                    : filtered
                      ? 'No matching buffs'
                      : history
                        ? 'No reports yet'
                        : 'No active buffs reported'
              }
              description={
                filtered
                  ? 'Try another buff or channel.'
                  : 'Players on ' + region + ' can share the remaining time shown on their in-game buff icon.'
              }
            >
              {filtered ? (
                <Button
                  onClick={() => {
                    setFilter('all')
                    setQuery('')
                  }}
                >
                  Clear filters
                </Button>
              ) : feed.signedIn ? (
                <Button onClick={startReport}>Report a buff</Button>
              ) : (
                <SignIn action="post a buff" />
              )}
            </Empty>
          ) : (
            <>
              <div className="bo-report-list">
                {visible.slice(0, limit).map((row) => {
                  const { buff, source, usesLeft } = row.data
                  const definition = buffs[buff]
                  const active = activeIds.has(row.id)
                  const percent = Math.max(0, Math.min(100, ((row.end - now) / (definition.minutes * minute)) * 100))
                  return (
                    <article className="bo-buff-report" key={row.id}>
                      <div className="bo-log">
                        <BuffIcon type={buff} />
                        <div className="bo-grow">
                          <strong>{definition.short}</strong>
                          <small>{definition.effect}</small>
                          {source && <small>{source}</small>}
                          {usesLeft !== undefined && <small>{usesLeft} uses left at report</small>}
                        </div>
                        <span className="bo-buff-place">
                          {buffLocation(row.data)}
                          <small>{buff === 'edana' ? 'Domain' : 'Channel'}</small>
                        </span>
                        <span className="bo-align-end">
                          <strong className={clsx(active ? 'bo-positive' : 'muted')}>
                            {active ? countdown(row.end - now) : row.end <= now ? 'Expired' : 'Updated'}
                          </strong>
                          <small>{active ? 'Until ' + clock.time(row.end) : clock.stamp(row.createdAt)}</small>
                        </span>
                      </div>
                      {active && (
                        <Progress.Root
                          className="bo-progress"
                          aria-label={definition.name + ' time remaining'}
                          value={percent}
                        >
                          <Progress.Indicator style={{ width: percent + '%' }} />
                        </Progress.Root>
                      )}
                      <div className="bo-between">
                        <span className="bo-muted-note bo-author">
                          {row.author} · {age(row.createdAt, now)}
                        </span>
                        <ReportActions feed={feed} row={row} />
                      </div>
                    </article>
                  )
                })}
              </div>
              {visible.length > limit && (
                <Button className="bo-load" onClick={() => setLimit((n) => n + 15)}>
                  Show more buffs
                </Button>
              )}
            </>
          )}
          <div className="bo-muted-note bo-report-note">
            Times in {clock.zone.replaceAll('_', ' ')}. The newest report for each buff and location sets its countdown.
          </div>
        </section>
        <aside className="panel bo-block bo-report-rail">
          <h2>Buff effects</h2>
          {buffNames.map((buff) => {
            const item = buffs[buff]
            return (
              <div key={buff} className="bo-line bo-buff-help">
                <BuffIcon type={buff} />
                <div className="bo-grow">
                  <strong>{item.name}</strong>
                  <small>
                    {item.effect} · Up to {item.minutes} min
                  </small>
                </div>
              </div>
            )
          })}
          <hr />
          <p>Calamity 5 or higher grants a blessing on that channel. All three can overlap.</p>
          <p>
            <strong>DP +1</strong> comes from {moonSources}.
          </p>
          <Source url={wiki(339)}>Black Shrine rewards</Source>
          <p>Edana’s Blessing affects one domain. Its ruler can activate it up to ten times per term.</p>
          <Link className="bo-source" to="#edana-ledger">
            Edana tax ledger
          </Link>
          <Source url={wiki(457)}>Throne of Edana guide</Source>
        </aside>
      </div>
      <EdanaRulers now={now} clock={clock} buffs={current} />
      {posting && <SubmitBuff feed={feed} initial={posting} close={() => setPosting(null)} />}
    </>
  )
}
