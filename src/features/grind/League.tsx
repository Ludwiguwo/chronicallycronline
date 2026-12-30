import { useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Heart, LogOut, Medal, RefreshCw, Trash2, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Empty, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { errorMessage } from '@/lib/api'
import { useAuth, useProfile } from '@/lib/state'
import { silver } from '@/lib/format'
import { useDifference } from '@/lib/siteClock'
import { useNow } from '@/lib/time'
import { activities, type BoardEntry } from './session'
import { startOfDays, timeLabel } from './insights'
import { AddSession, Amount, Meter, Period, Portrait, dateLabel, options, unique } from './common'
import { useBoard, useGrind } from './state'
import { likePost, usePosts, withdrawReports } from './boards'
import { inPeriod, leagueRange, periodChoices, rankEntries, type LeagueMetric } from './leagueModel'
import { CreatorLink, PickSession, ReportDetails, SignIn, usePublications } from './LeagueShare'
import { Follow, LeagueRules, PeriodSummary, PlayerDialog, ScoreTable, WeeklyPanel, useRivals } from './LeagueViews'
import Nav from './Nav'

const sections = [
  { value: 'season', label: 'Season' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'standings', label: 'Standings' },
  { value: 'reports', label: 'Reports' },
  { value: 'following', label: 'Following' },
  { value: 'mine', label: 'My reports' },
]
type Removal = { ids: string[]; spot?: string; leave?: boolean }
function Reports({
  entries,
  busy,
  onLike,
  onRemove,
  openPlayer,
  inspect,
}: {
  inspect: (id: string) => void
  entries: BoardEntry[]
  busy: string
  onLike: (id: string) => void
  onRemove: (r: Removal) => void
  openPlayer: (id: string) => void
}) {
  return (
    <section className="panel table-scroll">
      <table className="data-table gr-table">
        <thead>
          <tr>
            <th>Player</th>
            <th>Spot or route</th>
            <th>Time</th>
            <th>Trash</th>
            <th>Net silver</th>
            <th>Silver / hr</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>
                <div className="gr-identity">
                  <Portrait name={e.data.className} />
                  <div className="gr-field-note">
                    {e.data.unranked ? (
                      <span>{e.author}</span>
                    ) : (
                      <Button variant="ghost" className="gr-text-button" onClick={() => openPlayer(e.userId)}>
                        {e.author}
                      </Button>
                    )}
                    <small>{[e.data.className, e.data.spec].filter(Boolean).join(' · ')}</small>
                    <CreatorLink value={e.data.creator} />
                  </div>
                </div>
              </td>
              <td>
                <Button variant="ghost" className="gr-text-button" onClick={() => inspect(e.id)}>
                  {e.data.spot}
                </Button>
                <small>
                  {activities[e.data.mode]} · {dateLabel(e.createdAt)}
                  {e.data.unranked && ' · Unranked'}
                </small>
              </td>
              <td>{timeLabel(e.data.seconds)}</td>
              <td>{silver(e.data.trash)}</td>
              <td>
                <Amount n={e.data.net} />
              </td>
              <td>
                <Amount n={(e.data.net * 3600) / e.data.seconds} highlight />
              </td>
              <td>
                <div className="gr-row-tools">
                  <Button
                    size="sm"
                    disabled={!!busy}
                    aria-label={e.liked ? 'Unlike report' : 'Like report'}
                    aria-pressed={e.liked}
                    onClick={() => onLike(e.id)}
                  >
                    <Heart size={14} fill={e.liked ? 'currentColor' : 'none'} />
                    {e.likes}
                  </Button>
                  {e.mine && (
                    <Button
                      aria-label="Withdraw report"
                      variant="danger"
                      size="icon"
                      disabled={!!busy}
                      onClick={() => onRemove({ ids: [e.id], spot: e.data.spot })}
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default function League() {
  const profile = useProfile()
  const { region, refreshBoard, boardVersion } = useGrind()
  const [saved, setSaved] = usePublications()
  const [params, setParams] = useSearchParams()
  const leaderboard = useLocation().pathname.replace(/\/+$/, '').endsWith('/leaderboard')
  const view = sections.find((s) => s.value === params.get('view'))?.value ?? (leaderboard ? 'standings' : 'season')
  const own = view === 'mine'
  const board = useBoard(true, undefined, false, own || view === 'reports')
  const inventory = usePosts('grind', own, boardVersion)
  const following = useRivals()
  const [period, setPeriod] = useState('7')
  const [mode, setMode] = useState('')
  const [spot, setSpot] = useState('')
  const [order, setOrder] = useState<LeagueMetric>('net')
  const [busy, setBusy] = useState('')
  const [review, inspect] = useState<string>()
  const [remove, setRemove] = useState<Removal>()
  const [accepted, setAccepted] = useState(false)
  const [done, setDone] = useState(0)
  const [pick, setPick] = useState(false)
  const [rules, setRules] = useState(false)
  const playerId = params.get('player')
  const updateQuery = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (!next.has('view')) next.set('view', view)
    setParams(next, { replace: true })
  }
  const openPlayer = (id: string) => updateQuery('player', id)
  const switchView = (value: string) => setParams({ view: value }, { replace: true })
  const choosePeriod = (at: number) => updateQuery('at', String(at))
  const delta = useDifference((value) => value.delta ?? 0)
  const now = useNow(60_000) - delta
  const kind = view === 'weekly' ? 'weekly' : 'season'
  const ranges = periodChoices(board.entries, kind, now)
  const range =
    view === 'following'
      ? leagueRange('season', now)
      : (ranges.find((r) => String(r.start) === params.get('at')) ?? ranges[0])
  const rolling = view === 'standings' || view === 'reports'
  const summary = view === 'season' || view === 'weekly'
  const cutoff = period === '0' ? 0 : startOfDays(Number(period), now)
  const spotOptions = unique(board.entries.filter((e) => !mode || e.data.mode === mode).map((e) => e.data.spot))
  const { start, end, label } = range
  const entries = useMemo(() => {
    if (own) return board.entries.filter((e) => e.mine && e.userId === profile?.id)
    if (rolling)
      return board.entries.filter(
        (e) => (!mode || e.data.mode === mode) && (!spot || e.data.spot === spot) && e.createdAt >= cutoff,
      )
    return inPeriod(board.entries, { start, end, label })
  }, [board.entries, own, profile?.id, rolling, mode, spot, cutoff, start, end, label])
  const metric = view === 'standings' ? order : 'net'
  const scores = useMemo(
    () => rankEntries(own ? board.entries : entries, metric),
    [own, board.entries, entries, metric],
  )
  const absent = following.list.filter((f) => !scores.some((s) => s.userId === f.userId))
  const history =
    own && profile
      ? (inventory.data
          ? inventory.posts.map((p) => ({ id: p.id, at: p.created, spot: saved.find((s) => s.id === p.id)?.spot }))
          : saved.filter((s) => s.region === region)
        ).filter((item) => !entries.some((e) => e.id === item.id))
      : []
  const loading = board.loading || inventory.loading
  const error = board.error ?? inventory.error
  const refresh = () => {
    board.refresh()
    if (own) inventory.refresh()
  }
  const title = leaderboard ? 'Grind leaderboard' : 'Grind league'
  const context = own
    ? 'Recent regional reports'
    : rolling
      ? (period === '0' ? 'All available reports' : 'Last ' + period + ' days') + (spot ? ' · ' + spot : '')
      : range.label
  const reset = () => {
    setPeriod('0')
    setMode('')
    setSpot('')
    switchView('standings')
  }
  const confirm = (selection?: Removal) => {
    setDone(0)
    setAccepted(false)
    setRemove(selection)
  }
  async function like(id: string) {
    if (!profile) {
      toast('Sign in from Settings to like reports.')
      return
    }
    setBusy(id)
    try {
      await likePost('grind', id)
      board.refresh()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy('')
    }
  }
  async function withdraw() {
    if (!profile || !remove || busy || (remove.leave && !accepted)) return
    setBusy('withdraw')
    const result = await withdrawReports(remove.ids, setDone)
    if (profile.id !== useAuth.getState().profile?.id) return
    const removed = new Set(result.removed)
    if (removed.size) {
      setSaved((list) => list.filter((s) => !removed.has(s.id)))
      refreshBoard()
    }
    if (result.error) {
      toast.error('Removed ' + removed.size + ' of ' + remove.ids.length + ' reports. ' + result.error)
    } else {
      toast.success(
        remove.leave
          ? 'Left the ' + region + ' league. Your journal is unchanged.'
          : 'Report removed. Your private session is unchanged.',
      )
    }
    setBusy('')
    confirm()
  }

  return (
    <>
      <PageTitle
        title={title}
        description={'Self-reported runs on ' + region + '. Only published, ranked sessions enter the standings.'}
        actions={
          <>
            <Button onClick={refresh} loading={loading} disabled={!!busy}>
              <RefreshCw size={15} />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setPick(true)}>
              <Trophy size={16} />
              Share a session
            </Button>
          </>
        }
      />
      <Nav active="league" />
      <div className="stack">
        <div className="gr-toolbar">
          <Tabs value={view} onChange={switchView} options={sections} aria-label="League view" />
          {summary ? (
            <Select
              aria-label="League period"
              value={String(range.start)}
              onChange={(v) => choosePeriod(Number(v))}
              options={ranges.map((r, i) => ({
                label: r.label + (i === 0 ? ' · Current' : ''),
                value: String(r.start),
              }))}
            />
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setRules(true)}>
              <BookOpen size={15} />
              League rules
            </Button>
          )}
        </div>
        {rolling && (
          <div className="gr-toolbar">
            <div className="row">
              <Select
                aria-label="Activity"
                value={mode}
                onChange={(v) => {
                  setMode(v)
                  setSpot('')
                }}
                options={[
                  { label: 'All activities', value: '' },
                  ...Object.entries(activities).map(([value, label]) => ({ value, label })),
                ]}
              />
              <Select aria-label="Spot" options={options(spotOptions, 'All spots')} value={spot} onChange={setSpot} />
              <Period value={period} onChange={setPeriod} />
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setPeriod('7')
                setMode('')
                setSpot('')
              }}
            >
              Reset filters
            </Button>
          </div>
        )}
        {error && (
          <div className="gr-warning row" role="alert">
            {error}
            <Button onClick={refresh}>Retry</Button>
          </div>
        )}
        {loading ? (
          <p className="gr-caption" role="status">
            Loading the {region} league…
          </p>
        ) : own && !profile ? (
          <Empty
            className="panel"
            title="Your public reports"
            description="Sign in to publish and withdraw your reports. Private tracking works as a guest."
          >
            <SignIn />
          </Empty>
        ) : (
          <>
            {summary && !board.error && (
              <PeriodSummary
                viewerId={profile?.id}
                scores={scores}
                range={range}
                season={view === 'season'}
                following={following}
                openPlayer={openPlayer}
                rules={() => setRules(true)}
              />
            )}
            {view === 'following' && (
              <>
                <section className="panel gr-padded gr-between">
                  <div className="gr-field-note">
                    <h2>Following · {following.list.length}</h2>
                    <span className="gr-caption">
                      {region} · Season {range.label} · This list is private{!profile ? ' to this device' : ''}. Ranks
                      are regional.
                    </span>
                  </div>
                  <Button onClick={() => switchView('season')}>
                    Find rivals
                    <ArrowRight size={14} />
                  </Button>
                </section>
                {!following.list.length ? (
                  <Empty
                    className="panel"
                    title="No rivals followed"
                    description="Use Follow beside a player or on their profile to compare your seasonal totals here."
                  />
                ) : (
                  !board.error && (
                    <ScoreTable
                      scores={scores}
                      season
                      order="net"
                      following={following}
                      openPlayer={openPlayer}
                      onlyFollowing
                    />
                  )
                )}
                {!!absent.length && (
                  <section className="panel gr-padded stack">
                    <h3>{board.error ? 'Saved rivals' : 'No visible reports this season'}</h3>
                    {absent.map((r) => (
                      <div key={r.userId} className="gr-between">
                        <Button
                          variant="ghost"
                          className="gr-text-button"
                          disabled={!!board.error}
                          onClick={() => openPlayer(r.userId)}
                        >
                          {r.author}
                          <ArrowRight size={14} />
                        </Button>
                        <Follow rival={r} following={following} />
                      </div>
                    ))}
                  </section>
                )}
              </>
            )}
            {own && profile && !!inventory.posts.length && (
              <section className="panel gr-padded gr-between">
                <div className="gr-field-note">
                  <h2>
                    {inventory.posts.length} public {inventory.posts.length === 1 ? 'report' : 'reports'} on {region}
                  </h2>
                  <p className="gr-caption">
                    Leave the league to withdraw your reports from every season in this region.
                  </p>
                </div>
                <Button
                  variant="danger"
                  disabled={!!busy}
                  onClick={() => confirm({ ids: inventory.posts.map((p) => p.id), leave: true })}
                >
                  <LogOut size={15} />
                  Leave league
                </Button>
              </section>
            )}
            {view !== 'following' && !entries.length && !history.length && !error && (
              <section className="panel gr-league-empty">
                <div className="gr-field-note">
                  <Medal size={30} />
                  <h2>
                    {own
                      ? 'No published reports'
                      : board.entries.length
                        ? 'No matching reports'
                        : 'The ' + region + ' board is open'}
                  </h2>
                  <p>
                    {!own && board.entries.length
                      ? 'Try another activity, spot or period.'
                      : 'Share a run to contribute to the standings. Rankings update as players submit their results.'}
                  </p>
                  <div className="row">
                    {!own && !!board.entries.length ? (
                      <Button onClick={reset}>Show all reports</Button>
                    ) : profile ? (
                      <Button onClick={() => setPick(true)}>
                        Choose a run
                        <ArrowRight size={14} />
                      </Button>
                    ) : (
                      <SignIn />
                    )}
                    <AddSession />
                  </div>
                </div>
              </section>
            )}
            {!!entries.length && (summary || view === 'standings') && (
              <ScoreTable
                scores={scores}
                season={view === 'season'}
                order={metric}
                setOrder={view === 'standings' ? setOrder : undefined}
                following={following}
                openPlayer={openPlayer}
              />
            )}
            {view === 'weekly' && !board.error && (
              <WeeklyPanel entries={board.entries} week={range.start} choose={choosePeriod} />
            )}
            {!!entries.length && (own || view === 'reports') && (
              <Reports
                inspect={inspect}
                entries={entries}
                busy={busy}
                onLike={like}
                onRemove={confirm}
                openPlayer={openPlayer}
              />
            )}
            {own && profile && !!history.length && (
              <section className="panel gr-padded stack">
                <h3>Publications outside this view</h3>
                {history.map((p) => (
                  <div key={p.id} className="gr-between">
                    <Button variant="ghost" className="gr-text-button" onClick={() => inspect(p.id)}>
                      {p.spot ?? 'Report ' + p.id} · {dateLabel(p.at, true)}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={!!busy}
                      onClick={() => confirm({ ids: [p.id], spot: p.spot })}
                    >
                      Withdraw
                    </Button>
                  </div>
                ))}
              </section>
            )}
          </>
        )}
        <p className="gr-caption">
          Rankings use up to 500 recent eligible {region} reports by posting date. Older periods may be incomplete.
          Unranked reports are excluded from standings and comparisons. Results and creator channels are unverified.
          Silver per hour is weighted by duration.{' '}
          {board.omitted ? board.omitted + ' invalid or duplicate posts omitted.' : ''}
        </p>
      </div>
      {review && (
        <ReportDetails
          id={review}
          cached={board.entries.find((e) => e.id === review)}
          close={() => inspect(undefined)}
          withdraw={(entry) => {
            inspect(undefined)
            confirm({ ids: [entry.id], spot: entry.data.spot })
          }}
        />
      )}
      {pick && <PickSession close={() => setPick(false)} />}
      {rules && <LeagueRules close={() => setRules(false)} />}
      {playerId && !loading && !board.error && (
        <PlayerDialog
          key={playerId}
          userId={playerId}
          player={scores.find((s) => s.userId === playerId)}
          cardScope={{
            players: scores.length,
            metric,
            period: summary || view === 'following' ? { kind, start: range.start } : undefined,
          }}
          me={scores.find((s) => s.mine)}
          context={context}
          season={view === 'season' || view === 'following'}
          following={following}
          close={() => updateQuery('player', null)}
        />
      )}
      <Modal
        open={!!remove}
        onOpenChange={(v) => !v && !busy && confirm()}
        title={remove?.leave ? 'Leave the ' + region + ' league?' : 'Withdraw this report?'}
        description={
          remove?.leave
            ? 'Permanently remove all ' +
              remove.ids.length +
              ' of your public ' +
              region +
              ' reports and their likes, including earlier seasons. Your private sessions, saved rivals and other regions stay unchanged.'
            : 'Remove ' +
              (remove?.spot ?? 'this report') +
              ' from the public board. This leaves your private journal unchanged.'
        }
      >
        <div className="stack">
          {remove?.leave && (
            <Check
              checked={accepted}
              disabled={!!busy}
              onChange={setAccepted}
              label={'Withdraw all my ' + region + ' league reports.'}
            />
          )}
          {remove?.leave && !!busy && (
            <div className="gr-field-note" role="status">
              <span>
                {done} of {remove.ids.length} withdrawn
              </span>
              <Meter fraction={done / remove.ids.length} label="Withdrawal progress" />
            </div>
          )}
          <div className="row">
            <Button onClick={() => confirm()} disabled={!!busy}>
              Cancel
            </Button>
            <Button loading={!!busy} disabled={remove?.leave && !accepted} variant="danger" onClick={withdraw}>
              {remove?.leave ? 'Leave league' : 'Withdraw report'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
