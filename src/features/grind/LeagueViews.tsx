import { useMemo, useState } from 'react'
import { ArrowRight, BookOpen, CalendarDays, Crown, Flag, UserCheck, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Modal, Select, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { useProfile, useRegion, useSaved } from '@/lib/state'
import { Amount, Meter, Portrait, dateLabel } from './common'
import { rivalsKey, rivalsSchema, type Rival } from './community'
import { groupStats, timeLabel } from './insights'
import {
  divisionAt,
  divisions,
  rangeLabel,
  rankEntries,
  standingFor,
  weeklyBreakdown,
  type LeagueMetric,
  type LeagueRange,
  type Score,
} from './leagueModel'
import { CreatorLink } from './LeagueShare'
import { LeagueCardButton } from './CardReview'
import type { RankingScope } from './cards'
import { activities, type BoardEntry } from './session'
import { useBoard } from './state'

const empty: Rival[] = []
export function useRivals() {
  const region = useRegion()
  const profile = useProfile()
  const [raw, setSaved] = useSaved(rivalsKey, empty)
  const saved = useMemo(() => rivalsSchema.safeParse(raw).data, [raw])
  const list = (saved ?? empty).filter((row) => row.region === region && row.userId !== profile?.id)
  function toggle(rival: Pick<Rival, 'userId' | 'author'>) {
    if (!saved) {
      toast.error('Rivals could not be read. Back up your data before changing this list.')
      return
    }
    const { userId, author } = rival
    if (profile?.id === userId) return
    const followed = list.some((row) => row.userId === userId)
    const next = followed
      ? saved.filter((row) => row.region !== region || row.userId !== userId)
      : [...saved, { region, userId, author }]
    const result = rivalsSchema.safeParse(next)
    if (!result.success) {
      toast.error('Follow up to 200 players across all regions.')
      return
    }
    setSaved(result.data)
    toast.success(followed ? 'Stopped following ' + author + '.' : 'Following ' + author + ' privately.')
  }
  return { list, toggle, has: (id: string) => list.some((r) => r.userId === id) }
}

type Following = ReturnType<typeof useRivals>
type OpenPlayer = (id: string) => void

export function Follow({
  rival,
  following,
  compact,
}: {
  rival: Pick<Rival, 'userId' | 'author'>
  following: Following
  compact?: boolean
}) {
  const active = following.has(rival.userId)
  const Icon = active ? UserCheck : UserPlus
  const label = active ? 'Unfollow' : 'Follow'
  return (
    <Button
      variant={compact ? 'ghost' : 'secondary'}
      size={compact ? 'icon' : 'sm'}
      aria-pressed={active}
      aria-label={label + ' ' + rival.author}
      title={label + ' ' + rival.author}
      onClick={() => following.toggle(rival)}
    >
      <Icon size={16} className={active ? 'gr-gold' : ''} />
      {!compact && label}
    </Button>
  )
}

export function LeagueRules({ close }: { close: () => void }) {
  return (
    <Modal
      open
      onOpenChange={(state) => !state && close()}
      title="How the league works"
      className="gr-dialog gr-detail"
    >
      <div className="stack">
        <p>
          These are ChronicallyCronline’s own comparison rules. Every result is player-reported and unverified. No game
          rewards are attached.
        </p>
        <section className="gr-field-note">
          <h3>
            <CalendarDays size={16} />
            Periods
          </h3>
          <p>
            Seasons are calendar quarters. Weeks start on Monday at 00:00 UTC. Your posting time determines what counts.
            Older periods can be incomplete because the board returns the latest 500 reports per region.
          </p>
          <p>
            Ranked reports require a device clock within three minutes of the site server at publication. You can share
            a run as unranked or save it privately for later. Unranked runs appear in Reports, outside the standings and
            comparisons. A clock check cannot verify a session’s duration or rewards.
          </p>
        </section>
        <section className="gr-field-note">
          <h3>
            <Crown size={16} />
            Standings
          </h3>
          <p>
            Season and weekly ranks use total reported net silver across all activities. Equal results share their place
            and the next place skips tied players. Your target is the nearest strictly higher score. A positive gap is
            silver needed to tie.
          </p>
          <p>
            Use Standings for filters and other rankings. Silver per hour divides total net by total hours. The newest
            report in a ranking controls its creator link. Links are supplied by players and channel ownership is
            unverified.
          </p>
        </section>
        <section className="gr-field-note">
          <h3>
            <Flag size={16} />
            Season divisions
          </h3>
          <p>
            Start in Bronze with your first report. The season total includes losses. Withdrawals and new reports can
            change your division.
          </p>
          <dl className="gr-divisions">
            {divisions.map((d, i) => (
              <div key={d.name}>
                <dt>{d.name}</dt>
                <dd>{i ? silver(d.minimum, true) + ' net' : 'Entry'}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </Modal>
  )
}

export function PeriodSummary({
  viewerId,
  scores,
  range,
  season,
  openPlayer,
  rules,
  following,
}: {
  viewerId?: string
  scores: Score[]
  range: LeagueRange
  season: boolean
  openPlayer: OpenPlayer
  rules: () => void
  following: Following
}) {
  const standing = viewerId ? standingFor(scores, viewerId) : null
  const own = scores.find((s) => s.userId === viewerId)
  const division = standing && divisionAt(standing.net)
  const target = standing?.rival
  const players = scores.length
  const count = scores.reduce((sum, s) => sum + s.count, 0)
  const hours = scores.reduce((sum, s) => sum + s.seconds, 0)
  const net = scores.reduce((sum, s) => sum + s.net, 0)
  return (
    <section className="panel gr-season">
      <div className="gr-season-main">
        <div className="gr-between">
          <div className="gr-field-note">
            <h2>
              {season ? 'Season ' : ''}
              {range.label}
            </h2>
            <span className="gr-caption">{rangeLabel(range)}</span>
          </div>
          <div className="row">
            {own && (
              <LeagueCardButton
                score={own}
                scope={{ metric: 'net', players, period: { kind: season ? 'season' : 'weekly', start: range.start } }}
              />
            )}
            <Button size="sm" onClick={rules}>
              <BookOpen size={15} />
              League rules
            </Button>
          </div>
        </div>
        <dl className="gr-stat-grid gr-board-totals">
          <div>
            <dt>Players</dt>
            <dd>{silver(players)}</dd>
          </div>
          <div>
            <dt>Reports</dt>
            <dd>{silver(count)}</dd>
          </div>
          <div>
            <dt>Time played</dt>
            <dd>{timeLabel(hours)}</dd>
          </div>
          <div>
            <dt>Net silver</dt>
            <dd>
              <Amount n={net} highlight />
            </dd>
          </div>
        </dl>
      </div>
      <div className="gr-personal">
        {standing && division ? (
          <>
            <div className="gr-between">
              <h3>
                <Crown size={17} />
                You rank #{standing.rank} of {standing.players}
              </h3>
              {season && <strong className="gr-gold">{division.name}</strong>}
            </div>
            {season && (
              <>
                <Meter fraction={division.progress} label="Division progress" />
                <span className="gr-caption">
                  {division.next
                    ? silver(division.gap) + ' net silver to ' + division.next
                    : 'Highest division reached'}
                </span>
              </>
            )}
            {target ? (
              <div className="gr-between gr-rival">
                <div className="gr-field-note">
                  <Button className="gr-text-button" variant="ghost" onClick={() => openPlayer(target.userId)}>
                    Next rival · #{target.rank} {target.author}
                    <ArrowRight size={14} />
                  </Button>
                  <span className="gr-caption">{silver(target.gap)} silver to tie</span>
                </div>
                <Follow rival={target} following={following} />
              </div>
            ) : (
              <span className="gr-green">You share or hold the lead with {silver(standing.net)} net silver.</span>
            )}
          </>
        ) : (
          <>
            <h3>
              <Flag size={16} />
              {viewerId ? 'Unranked' : 'Join the league'}
            </h3>
            <p className="gr-caption">
              {viewerId
                ? 'No reports from your account appear in this period. Publish a run to enter the current rankings.'
                : 'Sign in and share a session to see your rank and compare your results with the next rival.'}
            </p>
          </>
        )}
      </div>
    </section>
  )
}

const metrics: { value: LeagueMetric; label: string }[] = [
  { value: 'net', label: 'Total net silver' },
  { value: 'hourly', label: 'Silver / hr' },
  { value: 'seconds', label: 'Time played' },
]
export function ScoreTable({
  scores,
  season,
  order,
  setOrder,
  following,
  openPlayer,
  onlyFollowing = false,
}: {
  scores: Score[]
  season: boolean
  order: LeagueMetric
  setOrder?: (metric: LeagueMetric) => void
  following: Following
  openPlayer: OpenPlayer
  onlyFollowing?: boolean
}) {
  const me = scores.find((s) => s.mine)
  const rows = onlyFollowing ? scores.filter((s) => s.mine || following.has(s.userId)) : scores
  if (!rows.length) return null
  return (
    <>
      {!onlyFollowing && (
        <section className="panel gr-leaders" aria-label="Leading players">
          {scores.slice(0, 3).map((s) => (
            <div key={s.userId} className="gr-leader" data-rank={s.rank}>
              <div className="gr-podium-rank">{s.rank}</div>
              <div className="gr-field-note">
                <Button className="gr-text-button" variant="ghost" onClick={() => openPlayer(s.userId)}>
                  {s.author}
                  {s.mine && ' · You'}
                </Button>
                <span className="gr-caption">
                  {s.count} {s.count === 1 ? 'run' : 'runs'} · {timeLabel(s.seconds)}
                </span>
                <CreatorLink value={s.creator} />
              </div>
              <strong>{order === 'seconds' ? timeLabel(s.seconds) : <Amount n={s[order]} highlight />}</strong>
            </div>
          ))}
        </section>
      )}
      <section className="panel">
        <div className="gr-between gr-panel-head">
          <h2>
            {onlyFollowing ? 'Your rivals' : rows.length + (rows.length === 1 ? ' player' : ' players')}
            {me && <span className="gr-count">You rank #{me.rank}</span>}
          </h2>
          {setOrder ? (
            <Select
              value={order}
              onChange={(v) => setOrder(v as LeagueMetric)}
              aria-label="Rank players by"
              options={metrics}
            />
          ) : (
            <span className="gr-caption">Ranked by total net silver</span>
          )}
        </div>
        <div className="table-scroll">
          <table className="data-table gr-table gr-score-table">
            <thead>
              <tr>
                <th>Family</th>
                {season && <th>Division</th>}
                <th>Sessions</th>
                <th>Time</th>
                <th>Trash / hr</th>
                <th>Silver / hr</th>
                <th>Net silver</th>
                {onlyFollowing && <th>Vs. you</th>}
                <th>Follow</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.userId} className={s.mine ? 'gr-mine' : undefined}>
                  <td>
                    <div className="gr-identity">
                      <span className="gr-rank">#{s.rank}</span>
                      <Portrait name={s.reports[0].data.className} />
                      <div className="gr-field-note">
                        <Button className="gr-text-button" variant="ghost" onClick={() => openPlayer(s.userId)}>
                          {s.author}
                          {s.mine && ' · You'}
                        </Button>
                        <CreatorLink value={s.creator} />
                      </div>
                    </div>
                  </td>
                  {season && <td>{divisionAt(s.net).name}</td>}
                  <td>{s.count}</td>
                  <td>{timeLabel(s.seconds)}</td>
                  <td>{silver(s.trashHourly)}</td>
                  <td>
                    <Amount n={s.hourly} highlight={order === 'hourly'} />
                  </td>
                  <td>
                    <Amount n={s.net} highlight={order === 'net'} />
                  </td>
                  {onlyFollowing && (
                    <td>
                      {me && !s.mine ? (
                        <>
                          {s.net > me.net ? '+' : ''}
                          <Amount n={Number(s.exactNet - me.exactNet)} />
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  <td>{s.mine ? '—' : <Follow rival={s} following={following} compact />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

export function WeeklyPanel({
  entries,
  week,
  choose,
}: {
  entries: BoardEntry[]
  week: number
  choose: (start: number) => void
}) {
  const profile = useProfile()
  const weeks = weeklyBreakdown(entries, week, profile?.id)
  return (
    <section className="panel">
      <div className="gr-panel-head gr-between">
        <h2>Six weeks at a glance</h2>
        <span className="gr-caption">Mondays · UTC · available reports only</span>
      </div>
      <div className="table-scroll">
        <table className="data-table gr-table">
          <thead>
            <tr>
              <th>Week</th>
              <th>Players</th>
              <th>Reports</th>
              <th>Time</th>
              <th>Net silver</th>
              <th>Leader</th>
              <th>Your rank</th>
              <th>Your net</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.range.start}>
                <td>
                  <Button
                    variant="ghost"
                    className="gr-text-button"
                    disabled={!w.count || w.range.start === week}
                    onClick={() => choose(w.range.start)}
                  >
                    {w.range.label}
                  </Button>
                </td>
                <td>{w.players || '—'}</td>
                <td>{w.count || '—'}</td>
                <td>{w.count ? timeLabel(w.seconds) : '—'}</td>
                <td>{w.count ? <Amount n={w.net} /> : '—'}</td>
                <td>{w.top ? w.top.author + (w.tied ? ' (tied)' : '') : '—'}</td>
                <td>{w.me ? '#' + w.me.rank : '—'}</td>
                <td>{w.me ? <Amount n={w.me.net} /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function PlayerDialog({
  userId,
  player: ranked,
  cardScope,
  me,
  context,
  season,
  following,
  close,
}: {
  userId: string
  player?: Score
  cardScope?: RankingScope
  me?: Score
  context: string
  season: boolean
  following: Following
  close: () => void
}) {
  const [history, setHistory] = useState(!ranked)
  const archive = useBoard(history && /^[\w-]{1,64}$/.test(userId), userId)
  const player = history ? rankEntries(archive.entries)[0] : ranked
  const region = useRegion()
  return (
    <Modal
      open
      onOpenChange={(state) => !state && close()}
      title={player?.author ?? ranked?.author ?? 'Player history'}
      className="gr-dialog gr-player"
      description={
        history
          ? 'Up to 500 latest ranked reports by this player on ' +
            region +
            '. This history is separate from the regional rankings.'
          : context + ' · Player-reported results'
      }
    >
      <div className="stack">
        {ranked && (
          <Tabs
            value={history ? 'archive' : 'selection'}
            onChange={(v) => setHistory(v === 'archive')}
            aria-label="Player results"
            options={[
              { value: 'selection', label: 'Current ranking' },
              { value: 'archive', label: 'Player history' },
            ]}
          />
        )}
        {archive.loading ? (
          <p role="status">Loading player reports…</p>
        ) : archive.error ? (
          <div className="gr-warning row">
            {archive.error}
            <Button onClick={archive.refresh}>Retry</Button>
          </div>
        ) : !player ? (
          <p>This player has no available ranked reports. Check the region, period and filters.</p>
        ) : (
          <PlayerResults
            player={player}
            cardScope={history ? undefined : cardScope}
            me={history ? undefined : me}
            history={history}
            season={season}
            following={following}
          />
        )}
      </div>
    </Modal>
  )
}

function PlayerResults({
  player,
  cardScope,
  me,
  history,
  season,
  following,
}: {
  player: Score
  cardScope?: RankingScope
  me?: Score
  history: boolean
  season: boolean
  following: Following
}) {
  const rows = player.reports.map((r) => ({ ...r.data, at: r.createdAt }))
  const spots = groupStats(rows, (r) => r.spot).sort((a, b) => b.seconds - a.seconds)
  const classes = groupStats(rows, (r) => [r.className, r.spec].filter(Boolean).join(' · ') || 'No class').sort(
    (a, b) => b.seconds - a.seconds,
  )
  const diff = me && !player.mine ? Number(player.exactNet - me.exactNet) : undefined
  return (
    <>
      <div className="gr-between">
        <div className="gr-identity">
          <Portrait name={player.reports[0].data.className} size={44} />
          <div className="gr-field-note">
            <h3>
              {history
                ? 'Latest public reports'
                : 'Rank #' + player.rank + (season ? ' · ' + divisionAt(player.net).name : '')}
            </h3>
            <CreatorLink value={player.creator} />
          </div>
        </div>
        <div className="row">
          {cardScope && <LeagueCardButton score={player} scope={cardScope} />}
          {!player.mine && <Follow rival={player} following={following} />}
        </div>
      </div>
      <dl className="gr-stat-grid">
        <div>
          <dt>Net silver</dt>
          <dd>
            <Amount n={player.net} compact={false} highlight />
          </dd>
        </div>
        <div>
          <dt>Silver / hr</dt>
          <dd>
            <Amount n={player.hourly} />
          </dd>
        </div>
        <div>
          <dt>Time played</dt>
          <dd>{timeLabel(player.seconds)}</dd>
        </div>
        <div>
          <dt>Reports</dt>
          <dd>{player.count}</dd>
        </div>
        <div>
          <dt>Trash / hr</dt>
          <dd>{silver(player.trashHourly)}</dd>
        </div>
        <div>
          <dt>Most played</dt>
          <dd>{classes[0]?.label}</dd>
        </div>
      </dl>
      {diff !== undefined && me && (
        <section className="gr-compare">
          <h3>
            {diff
              ? silver(Math.abs(diff)) + ' silver ' + (diff > 0 ? 'ahead of you' : 'behind you')
              : 'Tied with you on net silver'}
          </h3>
          <span className="gr-caption">
            You rank #{me.rank} · {silver(me.net)} net · {timeLabel(me.seconds)} · {silver(me.hourly)} silver / hr
          </span>
        </section>
      )}
      <section>
        <h3>Time by spot</h3>
        <div className="table-scroll">
          <table className="data-table gr-table">
            <thead>
              <tr>
                <th>Spot or route</th>
                <th>Time</th>
                <th>Runs</th>
                <th>Silver / hr</th>
              </tr>
            </thead>
            <tbody>
              {spots.map((s) => (
                <tr key={s.label}>
                  <td>{s.label}</td>
                  <td>{timeLabel(s.seconds)}</td>
                  <td>{s.count}</td>
                  <td>
                    <Amount n={s.hourly} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h3>Public reports</h3>
        <div className="table-scroll">
          <table className="data-table gr-table">
            <thead>
              <tr>
                <th>Spot or route</th>
                <th>Class</th>
                <th>Time</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              {player.reports.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.data.spot}
                    <small>
                      {activities[r.data.mode]} · {dateLabel(r.createdAt)}
                    </small>
                  </td>
                  <td>
                    {r.data.className || '—'}
                    <small>{r.data.spec}</small>
                  </td>
                  <td>{timeLabel(r.data.seconds)}</td>
                  <td>
                    <Amount n={r.data.net} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
