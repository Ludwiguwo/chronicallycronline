import Nav from '../Nav'
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { RadioGroup } from 'radix-ui'
import {
  PiQuestionBold,
  PiTrophyBold,
  PiMonitorBold,
  PiFlagBold,
  PiCalendarBold,
  PiClockBold,
  PiShieldCheckBold,
  PiArrowsDownUpBold,
  PiEraserBold,
  PiCoinsBold,
  PiSwordBold,
  PiArrowClockwiseBold,
  PiArrowSquareOutBold,
  PiArrowRightBold,
} from 'react-icons/pi'
import { FaSackDollar, FaXmark } from 'react-icons/fa6'
import { useProfile, useSaved } from '@/lib/state'
import { Auth } from '@/components/Auth'
import { Button, PageTitle } from '@/components/ui'
import { useDifference } from '@/lib/siteClock'
import { useNow } from '@/lib/time'
import { useGrind } from '../state'
import { PickSession } from '../LeagueShare'
import { round, weekMs, duringGrace, type Round, type Cycle } from '../rounds'
import { trackerRoot } from './locations'
import { useLeagueFeed } from './leagueFeed'
import { movesPer50, datedRows, standings, seasonHistory, tierNames, type Result } from './competition'
import { LeagueBackground, Ladder, Emblem, Podium, Race, StandingsList, tierStyle, amount } from './LeagueGraphics'
import { Profile, PublicJournal } from './LeagueProfile'
import { Sheet, Action, Choice, Tip } from './controls'
import { number } from './stats'
import './competition.css'

const rules = [
  [
    PiMonitorBold,
    'Submit a ranked combat or life skill report to enter a weekly group of up to 50 players in your tier. Groups change every week.',
  ],
  [
    PiCoinsBold,
    'Grind silver counts listed drops from your spot at EU prices with Value Pack tax. Net journal earnings stay separate.',
  ],
  [
    PiEraserBold,
    'A drop worth over 200M silver per item earns no points. Your score is fixed when you publish. Editing a private session leaves it unchanged.',
  ],
  [
    PiArrowsDownUpBold,
    'The week resets on Thursday at 13:00 UTC. You can submit a run from the previous week until 15:00 UTC. The green zone moves up a tier and the red zone moves down.',
  ],
  [
    PiTrophyBold,
    'As you climb, fewer players move up and more move down. The top three in Radiant win the Champion’s Cup.',
  ],
  [PiShieldCheckBold, 'After a promotion, a shield protects you from moving down the following week.'],
  [
    PiClockBold,
    'Your computer clock must be within three minutes of the server. You can still publish unranked reports if your clock is off.',
  ],
  [PiCalendarBold, 'Seasons last eight weeks. Everyone drops two tiers when a season starts.'],
  [
    PiFlagBold,
    'You start in Beginner. After two inactive weeks you leave the group and drop one tier each week until you return.',
  ],
] as const
const stageLinks = [
  ['My league', '/league'],
  ['Season', '/league/season'],
  ['Grind Leaderboard', '/leaderboard'],
]
const cycles = ['week', 'month', 'season'] as const
const dayName = (at: number) =>
  new Date(at).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const range = (period: Round) => dayName(period.start) + ' – ' + dayName(period.end - 1)
function remaining(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60000)),
    hours = Math.floor(minutes / 60)
  return hours >= 24 ? Math.floor(hours / 24) + 'd ' + (hours % 24) + 'h' : hours + 'h ' + (minutes % 60) + 'm'
}
function Guide({ close }: { close: () => void }) {
  return (
    <Sheet title="How it works" close={close} className="gt-league-rules">
      <p>
        Compete each week with players at your level. Standings use reports shared on ChronicallyCronline for your
        region.
      </p>
      <ol>
        {rules.map(([Icon, text]) => (
          <li key={text}>
            <Icon />
            {text}
          </li>
        ))}
      </ol>
      <details>
        <summary>Regional promotion and scoring details</summary>
        <p>
          Garmoth doesn’t display its exact cutoffs to guests. These are the local places per 50 players, scaled for
          smaller groups. Ties share a rank.
        </p>
        <table>
          <thead>
            <tr>
              <th>Tier</th>
              <th>Up</th>
              <th>Down</th>
            </tr>
          </thead>
          <tbody>
            {tierNames.map((name, i) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{movesPer50[i][0]}</td>
                <td>{movesPer50[i][1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Players submit their own scores. Older public reports without an item breakdown can contribute their recorded
          trash quantity at the listed EU price. Withdrawn reports leave the standings.
        </p>
      </details>
    </Sheet>
  )
}
function HeadsUp() {
  const [seen, mark] = useSaved('grind.league.priceNotice', false)
  if (seen) return null
  return (
    <div className="gt-score-notice">
      <FaSackDollar />
      <div>
        <strong>Only drops from your grind spot count</strong>
        <p>
          Only items in the drop list of your session’s grind spot count toward your score. Items above 200M silver do
          not count.
        </p>
      </div>
      <button aria-label="Dismiss scoring notice" onClick={() => mark(true)}>
        <FaXmark />
      </button>
    </div>
  )
}
function Start({ share, login, signed }: { share: () => void; login: () => void; signed: boolean }) {
  return (
    <div className="gt-league-intro">
      <div>
        <h2>Your name could be on this board</h2>
        <p>Grind with the Companion and climb from Beginner to Radiant.</p>
        <ol>
          {['Open the Companion', 'Grind or gather', 'Submit the session'].map((step, i) => (
            <li key={step}>
              <span>{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
        <div>
          <Link to="/app" className="gt-join">
            <PiMonitorBold />
            Open the Companion
          </Link>
          <button onClick={signed ? share : login}>{signed ? 'Share a session' : 'Login'}</button>
        </div>
        <p>
          {!signed
            ? 'Sign in and submit a session to join a league.'
            : 'Publish a ranked combat or life skill report to join a league.'}
        </p>
      </div>
      <Ladder />
    </div>
  )
}
function RegionalWeek({
  week,
  group,
  own,
  share,
  open,
}: {
  week: Round
  group: Result[]
  own: Result
  share: () => void
  open: (r: Result) => void
}) {
  return (
    <div className="gt-league-active">
      <div>
        <div>
          <h2>{tierNames[own.tier]}</h2>
          <p>
            {range(week)} · Group {own.group} · {group.length} players
          </p>
          <strong>
            #{own.rank} · {amount(own.total)} Grind silver
          </strong>
          <p>
            {own.shield
              ? 'Promotion shield active'
              : own.cup
                ? 'Champion’s Cup position'
                : own.change === 1
                  ? 'Promotion zone'
                  : own.change === -1
                    ? 'Demotion zone'
                    : 'Holding your tier'}
          </p>
          <button className="gt-join" onClick={share}>
            Share a session <PiArrowRightBold />
          </button>
        </div>
        <Ladder own={own.tier} />
      </div>
      <Race players={group} open={open} />
      <StandingsList players={group} view={open} own={own.id} weekly />
    </div>
  )
}
function Pager({ page, count, select }: { page: number; count: number; select: (p: number) => void }) {
  const last = Math.ceil(count / 50)
  const pages = [
    ...new Set([
      1,
      ...Array.from({ length: 5 }, (_, i) => Math.min(Math.max(1, page - 2), Math.max(last - 4, 1)) + i).filter(
        (p) => p <= last,
      ),
      last,
    ]),
  ]
  return (
    <nav className="gt-standing-pages" aria-label="Standings pages">
      <span>
        Showing {number((page - 1) * 50 + 1)} - {number(Math.min(page * 50, count))} of {number(count)}
      </span>
      {pages.map((n, i) => (
        <span key={n}>
          {i > 0 && n > pages[i - 1] + 1 ? '… ' : ''}
          <Action
            small
            aria-current={page === n ? 'page' : undefined}
            tone={page === n ? 'red' : 'quiet'}
            onClick={() => select(n)}
          >
            {n}
          </Action>
        </span>
      ))}
    </nav>
  )
}
type SeasonProps = {
  user: string
  season: Round
  weeks: ReturnType<typeof seasonHistory>['history']
  now: number
  select: (week: number) => void
}
function Season({ user, season, weeks, now, select }: SeasonProps) {
  return (
    <div className="gt-league-active">
      <h2>Season</h2>
      <p>
        {range(season)} · Ends in {remaining(season.end - now)}
      </p>
      <div className="gt-season-grid">
        {Array.from({ length: 8 }, (_, i) => {
          const start = season.start + i * weekMs,
            week = round('week', start)
          const result = weeks
            .find((w) => w.start === start)
            ?.groups.flat()
            .find((r) => r.id === user)
          const current = start <= now && week.end > now
          return (
            <button key={i} data-current={current} disabled={!result} onClick={() => select(start)}>
              <small>
                Week {i + 1} · {range(week)}
              </small>
              {result ? (
                <>
                  <Emblem level={result.tier} />
                  <b>{tierNames[result.tier]}</b>
                  <p>
                    #{result.rank} · {amount(result.total)}
                  </p>
                  <small>
                    {current
                      ? 'In progress'
                      : result.cup
                        ? 'Champion’s Cup'
                        : result.change === 1
                          ? 'Promoted'
                          : result.change === -1
                            ? 'Demoted'
                            : result.shield
                              ? 'Protected'
                              : 'No change'}
                  </small>
                </>
              ) : (
                <span>{start > now ? 'Upcoming' : current ? 'Join this week' : 'No rank'}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function GrindLeague({ publicId }: { publicId?: string }) {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const activePath = pathname.replace(/\/$/, '')
  const leaderboard = activePath === trackerRoot + '/leaderboard'
  const seasonPage = activePath.endsWith('/season')
  const profile = useProfile(),
    { region } = useGrind()
  const { results, refresh, omitted, error, loading, updated } = useLeagueFeed()
  const delta = useDifference((s) => s.delta ?? 0)
  const time = Math.max(useNow(15000), updated ?? 0),
    now = time - delta
  const [mode, pick] = useState<Cycle>('week')
  const [source, select] = useState<'sample' | 'region'>()
  const [modal, open] = useState<'guide' | 'login' | 'pick'>()
  const [selection, show] = useState<{ player: Result; period: Round }>()
  const [page, setPage] = useState(1)
  const { history, tiers } = useMemo(() => seasonHistory(results, now), [results, now])
  const actual = round('week', now),
    season = round('season', now)
  const requested = Number(params.get('week'))
  const week = history.find((w) => w.start === requested) ?? history.at(-1)!
  const group = week.groups.find((g) => g.some((p) => p.id === profile?.id))
  const own = group?.find((p) => p.id === profile?.id)
  const hasSeason = history.some(
    (w) => w.start >= season.start && w.groups.some((g) => g.some((p) => p.id === profile?.id)),
  )
  const period = round(mode, now)
  const regional = useMemo(() => {
    const rank = standings(results, round(mode, now), now, tiers)
    const past = new Map(standings(results, round(mode, now), now - 24 * 3600000, tiers).map((p) => [p.id, p.rank]))
    return rank.map((p) => ({ ...p, delta: (past.get(p.id) ?? p.rank) - p.rank }))
  }, [results, mode, now, tiers])
  const sample = source === 'sample' || (!source && !regional.length)
  const players = sample ? datedRows(mode) : regional
  const current = Math.min(Math.max(1, Math.ceil(players.length / 50)), page)
  const chunk = players.slice(current === 1 ? 3 : (current - 1) * 50, current * 50)
  const share = () => open(profile ? 'pick' : 'login')
  const me = regional.find((r) => r.id === profile?.id)
  const rank = own?.tier ?? 0
  const realWeek = round('week', week.start)
  const inspect = (player: Result) => show({ player, period: leaderboard ? period : realWeek })
  if (publicId)
    return (
      <>
        {error && (
          <p role="alert">
            {error} <button onClick={refresh}>Retry</button>
          </p>
        )}
        <PublicJournal user={publicId} records={results} loading={loading} />
      </>
    )
  return (
    <div className="gt-tournament">
      <PageTitle title="Grind League" description="Follow your weekly group and compare scores across the season.">
        <Button onClick={() => open('guide')}>
          <PiQuestionBold />
          How it works
        </Button>
      </PageTitle>
      <Nav active="league" />
      <nav className="gt-mode-switch gt-league-switch" aria-label="League">
        {stageLinks.map(([label, path]) => (
          <Link
            className="gt-mode"
            aria-current={activePath === trackerRoot + path ? 'page' : undefined}
            key={path}
            to={trackerRoot + path}
          >
            {label}
          </Link>
        ))}
      </nav>
      <header className="gt-stage" style={tierStyle(rank)}>
        <LeagueBackground gold={leaderboard} />
        <div className="gt-league-wrap">
          {leaderboard ? (
            <div className="gt-ranking-hero">
              <div>
                <h2>Grind Leaderboard</h2>
                <RadioGroup.Root
                  className="gt-cycle"
                  value={mode}
                  onValueChange={(v) => {
                    pick(v as Cycle)
                    setPage(1)
                  }}
                  aria-label="Date range"
                >
                  {cycles.map((c) => (
                    <RadioGroup.Item key={c} value={c}>
                      This {c}
                    </RadioGroup.Item>
                  ))}
                </RadioGroup.Root>
                <div className="gt-league-dates">
                  <strong>
                    {sample ? region + ' · ' : ''}
                    {mode === 'season' ? 'Ends' : 'Resets'} in {remaining(period.end - now)}
                  </strong>
                  {sample ? (
                    <span>Garmoth snapshot · 30 Dec 2026</span>
                  ) : (
                    <span>
                      Last updated:{' '}
                      {updated
                        ? time - updated < 60000
                          ? 'now'
                          : Math.floor((time - updated) / 60000) + ' min ago'
                        : '—'}
                    </span>
                  )}
                </div>
                <div className="gt-board-intro">
                  <h3>{me && !sample ? 'You’re #' + me.rank + ' this ' + mode : 'Your name could be on this board'}</h3>
                  <p>
                    {sample
                      ? 'These are the top 50 anonymous scores from the public leaderboard. Share a session to enter the ' +
                        region +
                        ' standings.'
                      : 'The board starts at zero every week and every month. Share a ranked session and your position updates within a minute.'}
                  </p>
                  <button className="gt-join" onClick={share}>
                    <PiSwordBold />
                    {profile ? 'Share a session' : 'Sign in to compete'}
                  </button>
                  <Choice
                    label="Leaderboard source"
                    className="gt-ranking-source"
                    value={sample ? 'sample' : 'region'}
                    onChange={(v) => {
                      select(v as 'sample' | 'region')
                      setPage(1)
                    }}
                    options={[
                      { value: 'region', label: region + ' standings' },
                      { value: 'sample', label: 'Garmoth sample' },
                    ]}
                  />
                </div>
              </div>
              <Podium results={players.slice(0, 3)} open={inspect} />
            </div>
          ) : seasonPage && hasSeason ? (
            <Season
              now={now}
              user={profile!.id}
              season={season}
              weeks={history}
              select={(week) => navigate(trackerRoot + '/league?week=' + week)}
            />
          ) : !seasonPage && own && group ? (
            <RegionalWeek week={realWeek} group={group} own={own} share={share} open={inspect} />
          ) : (
            <Start signed={!!profile} share={share} login={() => open('login')} />
          )}
        </div>
      </header>
      <div className="gt-league-wrap gt-league-lower">
        <HeadsUp />
        {duringGrace(now) && (
          <div className="gt-clock-rail">
            Submit last week’s sessions by 15:00 UTC. The group standings can still change.
          </div>
        )}
        {!seasonPage && !leaderboard && requested !== 0 && requested !== actual.start && (
          <Link className="gt-old-link" to={trackerRoot + '/league'}>
            Back to this week
          </Link>
        )}
        {error && (
          <div className="gt-clock-rail" role="alert">
            {error}
            <Action small onClick={refresh}>
              Retry
            </Action>
          </div>
        )}
        {!!omitted && <p className="gt-bad">{number(omitted)} reports could not be read.</p>}
        {leaderboard && (
          <>
            <Race players={players} open={inspect} />
            {players.length ? (
              <>
                <section className="gt-top-players">
                  <h2>Top this {mode}</h2>
                  {!!chunk.length && <StandingsList players={chunk} view={inspect} own={profile?.id} />}
                </section>
                <Pager
                  page={current}
                  count={players.length}
                  select={(p) => {
                    setPage(p)
                    document.querySelector('.gt-top-players')?.scrollIntoView({ block: 'start' })
                  }}
                />
              </>
            ) : (
              <p className="gt-empty" role="status">
                {loading ? 'Loading standings…' : 'No ranked combat or life skill reports for this period.'}
              </p>
            )}
            {sample && (
              <a
                target="_blank"
                rel="noopener noreferrer"
                className="gt-old-link"
                href="https://garmoth.com/grind-tracker/leaderboard"
              >
                See all ranks on Garmoth <PiArrowSquareOutBold />
              </a>
            )}
          </>
        )}
        <div className="gt-league-tools">
          <Tip text="Refresh standings">
            <Action small square onClick={refresh} aria-label="Refresh standings" disabled={loading}>
              <PiArrowClockwiseBold />
            </Action>
          </Tip>
          <Action small onClick={share}>
            Share a session
          </Action>
          <Link to={trackerRoot + '/league?view=reports'}>Reports</Link>
          <Link to={trackerRoot + '/league?view=mine'}>My reports</Link>
          <Link to={trackerRoot + '/league?view=following'}>Following</Link>
          <Link to={trackerRoot + '/league?view=standings'}>Net silver standings</Link>
        </div>
      </div>
      {modal === 'guide' && <Guide close={() => open(undefined)} />}
      {modal === 'login' && (
        <Auth
          open
          onOpenChange={(state) => {
            if (!state) open(undefined)
          }}
        />
      )}
      {modal === 'pick' && <PickSession close={() => open(undefined)} />}
      {selection && <Profile {...selection} close={() => show(undefined)} />}
    </div>
  )
}
