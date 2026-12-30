import Nav from '../Nav'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Tabs, ToggleGroup } from 'radix-ui'
import { PiArrowRightBold, PiArrowLeftBold, PiArrowSquareOutBold, PiFunnelFill, PiXBold } from 'react-icons/pi'
import { type Round } from '../rounds'
import { perHour, type Session, type BoardEntry } from '../session'
import { useGrind } from '../state'
import { SpotRoom } from './SpotPage'
import { sharedHistory, sharedLocation, sharedRow } from './sharedSpot'
import { BonusDetails, CreatorLink } from '../LeagueShare'
import { trackerRoot, dropForKey, trackerClasses, bySpotId } from './locations'
import { amount, LeagueBackground, PlayerPortrait, tierStyle } from './LeagueGraphics'
import { legacySilver, splitProfile, tierNames, type Result, type LeagueDrop } from './competition'
import { Sheet, Action, ClassArt, ItemArt, Tip, Choice } from './controls'
import { filteredSummary } from './period'
import { allRuns, number, runTime, hasFilters } from './stats'
import { PeriodButtons, SummaryRows } from './Summary'
import { Hero, Overview } from './SummaryCharts'
const profilePath = (id: string) => trackerRoot + '/leaderboard/player/' + encodeURIComponent(id)
const stamp = (time: number) =>
  new Date(time).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const shortTime = (s: number) => (!s ? '0m' : s < 60 ? '<1m' : runTime(s - (s % 60)))
function LootShares({ drops }: { drops: LeagueDrop[] }) {
  return (
    <ul className="gt-share-drops">
      {drops.map((d) => {
        const item = dropForKey(d.key)
        return item ? (
          <li key={d.key}>
            <ItemArt item={item} size={56} />
            <div>{item.name}</div>
            <div>
              <small>×{number(d.quantity)}</small>
              <b>{amount(d.value)}</b>
            </div>
          </li>
        ) : null
      })}
    </ul>
  )
}
export function Profile({ player, period, close }: { player: Result; period: Round; close: () => void }) {
  const { days, classes, spots, drops } = splitProfile(player, period)
  const peak = Math.max(1, ...days.map((d) => d.seconds))
  const few = days.length === 7
  const channel = player.scores.find((r) => r.data.creator)?.data.creator
  const top = spots.slice(0, 8)
  const [more, setMore] = useState(false)
  return (
    <Sheet
      title={player.name + ' · Grind League'}
      hideTitle
      close={close}
      className="gt-competitor"
      overlay="gt-league-overlay"
    >
      <div className="gt-contender" style={tierStyle(player.tier)}>
        <header>
          <LeagueBackground />
          <div>
            <PlayerPortrait result={player} />
            <div>
              <h2>{player.name}</h2>
              <strong>{tierNames[player.tier]}</strong>
              <p>
                This {period.cycle}
                {player.archive ? ' · 30 Dec 2026' : ' · ' + stamp(period.start) + ' – ' + stamp(period.end - 1)}
              </p>
            </div>
            <b>#{player.rank}</b>
          </div>
          <dl>
            {[
              ['Grind silver', amount(player.total)],
              ['Grind silver / hr', amount(player.hourly)],
              ['Hours played', player.archive ? '—' : shortTime(player.seconds)],
              ['Sessions', player.archive ? '—' : player.scores.length],
            ].map(([label, v]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </header>
        <div>
          {channel && <CreatorLink value={channel} />}
          {player.archive ? (
            <section className="gt-archive-profile">
              <h3>Garmoth snapshot</h3>
              <p>
                This anonymous rank shows the class, tier and public scores recorded on 30 December 2026. Individual
                session details are available on Garmoth.
              </p>
            </section>
          ) : (
            <>
              <section>
                <div className="gt-competition-hours">
                  <h3>Hours played</h3>
                  <div>
                    {classes.map(([name, seconds]) => (
                      <span key={name}>
                        <ClassArt name={name} size={20} />
                        {shortTime(seconds)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="gt-day-peaks">
                  {days.map((d, i) => {
                    const label = new Date(d.day).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short' })
                    const height = (110 * d.seconds) / peak
                    return (
                      <Tip
                        key={d.day}
                        text={label + ', ' + stamp(d.day) + ' · ' + shortTime(d.seconds) + ' · ' + amount(d.silver)}
                      >
                        <button
                          type="button"
                          aria-label={stamp(d.day) + ' · ' + runTime(d.seconds || 0)}
                          style={{ height: Math.max(1, height) }}
                          data-full={d.seconds === peak}
                        >
                          {few && !!d.seconds && <small>{Math.round(d.seconds / 3600)}h</small>}
                          <i />
                          <span>{few ? label : i % 7 === 0 ? stamp(d.day) : ''}</span>
                        </button>
                      </Tip>
                    )
                  })}
                </div>
              </section>
              {!!spots.length && (
                <section>
                  <h3>Spots</h3>
                  <ol className="gt-profile-zones">
                    {(more ? spots : top).map((spot) => (
                      <li key={spot.name}>
                        <Link
                          to={profilePath(player.id) + '?tab=sessions&spot=' + encodeURIComponent(spot.name)}
                          onClick={close}
                        >
                          <i style={{ width: (100 * spot.silver) / (spots[0].silver || 1) + '%' }} />
                          {spot.icon && <img src={spot.icon} alt="" width="42" height="42" />}
                          <span>
                            <b>{spot.name}</b>
                            <small>
                              {shortTime(spot.seconds)} · Sessions: {spot.runs}
                            </small>
                          </span>
                          <span>
                            <b>{amount(spot.silver)}</b>
                            <small>{amount(perHour(spot.silver, spot.seconds))}/hr</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                  {spots.length > top.length && (
                    <Action small tone="quiet" onClick={() => setMore(!more)}>
                      {more ? 'Show less' : 'Show all spots'}
                    </Action>
                  )}
                </section>
              )}
              {drops.length > 0 && (
                <section>
                  <h3>Top drops</h3>
                  <LootShares drops={drops.slice(0, 8)} />
                </section>
              )}
            </>
          )}
        </div>
      </div>
      <footer>
        <small>{player.archive ? 'Public leaderboard sample' : 'Only submitted, ranked sessions count here.'}</small>
        {player.archive ? (
          <Action tone="red" asChild>
            <a href="https://garmoth.com/grind-tracker/leaderboard" target="_blank" rel="noopener noreferrer">
              Open Garmoth leaderboard <PiArrowSquareOutBold />
            </a>
          </Action>
        ) : (
          <Action tone="red" asChild>
            <Link to={profilePath(player.id)} onClick={close}>
              Open the full grind tracker <PiArrowRightBold />
            </Link>
          </Action>
        )}
      </footer>
    </Sheet>
  )
}

const logTabs = ['Overview', 'Spots', 'Classes', 'Sessions']
export function PublicJournal({ user, records, loading }: { user: string; records: BoardEntry[]; loading: boolean }) {
  const [params, change] = useSearchParams()
  const navigate = useNavigate()
  const [filter, apply] = useState(allRuns),
    [filters, open] = useState(false)
  const { region } = useGrind()
  const posts = useMemo(
    () => records.filter((r) => r.userId === user && r.region === region && !r.data.unranked),
    [records, user, region],
  )
  const byId = useMemo(() => new Map(posts.map((p) => [p.id, p])), [posts])
  const spot = params.get('spot') || '',
    mode = params.get('mode') || 'all'
  const tab = logTabs.find((a) => a.toLowerCase() === params.get('tab')) ?? 'Overview'
  const active = tab.toLowerCase()
  const data = useMemo(
    () =>
      filteredSummary(
        posts.filter((p) => (!spot || spot === p.data.spot) && (mode === 'all' || mode === p.data.mode)).map(sharedRow),
        filter,
      ),
    [posts, mode, spot, filter],
  )
  const loot = useMemo(() => {
    const totals = new Map<string, LeagueDrop>()
    for (const r of data.rows)
      for (const d of byId.get(r.id)?.data.league?.drops ?? []) {
        const entry = totals.get(d.key) ?? { key: d.key, quantity: 0, value: 0 }
        entry.quantity += d.quantity
        entry.value += d.value
        totals.set(d.key, entry)
      }
    return [...totals.values()].sort((a, b) => b.value - a.value)
  }, [data, byId])
  function withParam(key: string, value = '', nextTab?: string) {
    const q = new URLSearchParams(params)
    if (value) q.set(key, value)
    else q.delete(key)
    if (nextTab) q.set('tab', nextTab)
    return q
  }
  const choose = (tab: string) => change(withParam('tab', tab))
  const onClass = (name: string, spec: string) => {
    apply({ ...filter, classes: name ? [name] : [], spec })
    choose('sessions')
  }
  function route(row: Session) {
    const place = sharedLocation(row)
    const target = place ? withParam('location', place.id) : withParam('spot', row.spot, 'sessions')
    target.delete('entry')
    return profilePath(user) + '?' + target
  }
  const sessionRoute = (row: Session) =>
    sharedLocation(row) ? route(row) : profilePath(user) + '?' + withParam('entry', row.id, 'sessions')
  const location = bySpotId.get(params.get('location') ?? '')
  const shared = useMemo(
    () => (location ? sharedHistory(posts, user, region, location) : undefined),
    [posts, user, region, location],
  )
  const requested = byId.get(params.get('entry') ?? '')
  const post = location && requested && sharedLocation(requested.data)?.id !== location.id ? undefined : requested
  const detail = post && (
    <Sheet
      title={post.data.spot}
      close={() => change(withParam('entry'), { replace: true })}
      className="gt-shared-entry"
    >
      <div className="gt-sheet-inner">
        <p>
          {stamp(post.createdAt)} · {runTime(post.data.seconds)} · {post.data.className} {post.data.spec}
        </p>
        <p>
          Net silver <b>{number(post.data.net)}</b>
        </p>
        <p>
          Grind silver <b>{number(legacySilver(post.data))}</b>
        </p>
        <p>
          Trash <b>{number(post.data.trash)}</b> · Kills <b>{number(post.data.kills)}</b>
        </p>
        <BonusDetails league={post.data.league} />
        <CreatorLink value={post.data.creator} />
        {post.data.league?.drops && <LootShares drops={post.data.league.drops} />}
      </div>
    </Sheet>
  )
  if (location && shared) {
    const back = withParam('location')
    back.delete('entry')
    back.delete('add')
    const summary = profilePath(user) + (back.size ? '?' + back : '')
    if (!shared.history.length)
      return (
        <div className="gt-page">
          <Action asChild>
            <Link to={summary}>
              <PiArrowLeftBold />
              Back to player summary
            </Link>
          </Action>
          <p role="status">
            {loading ? 'Loading public reports…' : 'No public ranked reports for this spot in this region.'}
          </p>
        </div>
      )
    return (
      <>
        <SpotRoom
          key={user + '-' + region + '-' + location.id}
          spot={location}
          history={shared.history}
          shared={{
            breakdowns: shared.breakdowns,
            name: posts[0]?.author || 'Player',
            back: summary,
            open: (id) => change(withParam('entry', id)),
          }}
        />
        {detail}
      </>
    )
  }
  return (
    <div className="gt-page gt-summary">
      <header className="gt-summary-title">
        <div>
          <h1>{posts[0]?.author || 'Player'} · Summary</h1>
          <p>Public reports by posting date. Silver totals use the reported net earnings.</p>
        </div>
        <div>
          <ToggleGroup.Root
            type="single"
            className="gt-cycle"
            value={mode}
            onValueChange={(v) => {
              if (v) {
                const next = withParam('mode', v)
                next.delete('spot')
                change(next)
              }
            }}
          >
            <ToggleGroup.Item value="all">All</ToggleGroup.Item>
            <ToggleGroup.Item value="pve">Grinding</ToggleGroup.Item>
            <ToggleGroup.Item value="life">Lifeskill</ToggleGroup.Item>
          </ToggleGroup.Root>
          <Action asChild small>
            <Link to={trackerRoot + '/leaderboard'}>
              <PiArrowLeftBold />
              Leaderboard
            </Link>
          </Action>
        </div>
      </header>
      <Nav active="league" />
      {!posts.length ? (
        <p role="status">{loading ? 'Loading public reports…' : 'No public ranked reports in this region.'}</p>
      ) : (
        <Tabs.Root className="gt-summary-tabs" value={active} onValueChange={choose}>
          <Tabs.List className="gt-tabs" aria-label="Public summary tabs">
            {logTabs.map((title) => (
              <Tabs.Trigger key={title} value={title.toLowerCase()}>
                {title}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <PeriodButtons filter={filter} apply={apply}>
            <Action small onClick={() => open(!filters)} aria-expanded={filters}>
              <PiFunnelFill />
              Filters
            </Action>
            {spot && (
              <Action small tone="light" onClick={() => change(withParam('spot'))}>
                {spot}
                <PiXBold />
              </Action>
            )}
            {hasFilters(filter) && (
              <Action small tone="quiet" onClick={() => apply(allRuns())}>
                Clear filters
              </Action>
            )}
          </PeriodButtons>
          {filters && (
            <div className="gt-clock-rail">
              <Choice
                label="Class"
                options={[{ value: '', label: 'All classes' }, ...trackerClasses]}
                value={filter.classes[0] ?? ''}
                onChange={(v) => apply({ ...filter, classes: v ? [v] : [] })}
              />
              <Choice
                label="Specialization"
                options={[{ value: '', label: 'All specializations' }, 'Succession', 'Awakening', 'Ascension']}
                value={filter.spec}
                onChange={(v) => apply({ ...filter, spec: v })}
              />
              <Choice
                label="Spot"
                options={[{ value: '', label: 'All spots' }, ...new Set(posts.map((r) => r.data.spot))]}
                value={spot}
                onChange={(v) => change(withParam('spot', v))}
              />
            </div>
          )}
          <Hero data={data} />
          <Tabs.Content className="gt-summary-body" value={active} key={active}>
            {active === 'overview' ? (
              <Overview
                data={data}
                custom={[]}
                route={route}
                onClass={onClass}
                onTab={choose}
                go={(r) => navigate(route(r))}
                extraDrops={
                  loot.length ? (
                    <section className="gt-panel">
                      <h3>Top shared drops</h3>
                      <LootShares drops={loot.slice(0, 24)} />
                    </section>
                  ) : (
                    false
                  )
                }
                onDate={(d) => {
                  apply({ ...filter, days: 'custom', until: d, from: d })
                  choose('sessions')
                }}
              />
            ) : (
              <SummaryRows
                tab={active as 'sessions' | 'classes' | 'spots'}
                data={data}
                route={route}
                sessionRoute={sessionRoute}
                custom={[]}
                onClass={onClass}
              />
            )}
          </Tabs.Content>
        </Tabs.Root>
      )}
      {detail}
    </div>
  )
}
