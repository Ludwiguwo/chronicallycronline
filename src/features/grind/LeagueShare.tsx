import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, LockKeyhole, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Input, Modal, Select } from '@/components/ui'
import { ApiError, errorMessage } from '@/lib/api'
import { useDifference, checkClock } from '@/lib/siteClock'
import { outsideClockLimit, clockMessage } from '@/lib/clockSkew'
import { publishPost, useBoardData, usePosts } from './boards'
import { useAuth, useProfile, useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { classNames } from '@/lib/classes'
import {
  activities,
  creatorChannel,
  readBoard,
  reportSnapshot,
  toReport,
  totals,
  type Session,
  type Region,
  type Report,
  type BoardEntry,
} from './session'
import { timeLabel } from './insights'
import { AddSession, Portrait, dateLabel, percent } from './common'
import { useGrind } from './state'
import { competitionValue } from './tracker/competition'
import { useTrackerPrices } from './tracker/usePrices'
import { duringGrace, round, weekMs } from './rounds'
import { dropForKey } from './tracker/locations'
import { sharedBonuses } from './tracker/sharedSpot'
import { buffMap } from './tracker/rate'

type Publication = { id: string; sessionId: string; region: string; spot: string; at: number }
const none: Publication[] = []
const publicationKey = 'grind.published'
export function usePublications() {
  return useSaved(publicationKey, none)
}
export function CreatorLink({ value }: { value?: string }) {
  const channel = value && creatorChannel(value)
  if (!channel) return null
  return (
    <a
      className="gr-reference gr-channel"
      href={channel.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      title={channel.url}
    >
      {channel.platform}
      <ExternalLink size={12} />
    </a>
  )
}
export const SignIn = () => (
  <Button variant="primary" asChild>
    <Link to="/settings">
      Sign in to share
      <ArrowRight size={15} />
    </Link>
  </Button>
)

export function BonusDetails({ league }: { league: Report['league'] }) {
  const values = league?.bonuses
  if (!values) return null
  return (
    <div className="gr-caption">
      <strong>Shared bonuses</strong>
      <div>
        Drop rate {percent(values.rate, 4)}
        {values.amount !== undefined && <> · Drop amount {percent(values.amount, 4)}</>} · Agris{' '}
        {values.agris ? silver(values.agris) : values.agrisOn ? 'On' : 'Off'}
      </div>
      {!!values.buffs.length && (
        <div>
          {values.buffs
            .map((key) => buffMap.get(key)?.name)
            .filter(Boolean)
            .join(' · ')}
        </div>
      )}
    </div>
  )
}
function Snapshot({ data, region }: { data: Report; region: Region }) {
  return (
    <>
      <div className="gr-identity">
        <Portrait name={data.className} size={42} />
        <div>
          <h3>{data.spot}</h3>
          <span className="gr-caption">
            {region} · {activities[data.mode]} · {[data.className, data.spec].filter(Boolean).join(' ') || 'No class'}
          </span>
        </div>
      </div>
      <dl className="gr-stat-grid">
        <div>
          <dt>Duration</dt>
          <dd>{timeLabel(data.seconds, true)}</dd>
        </div>
        <div>
          <dt>Net silver</dt>
          <dd>{silver(data.net)}</dd>
        </div>
        {data.league && (
          <div>
            <dt>Grind silver</dt>
            <dd>{silver(data.league.silver)}</dd>
          </div>
        )}
        <div>
          <dt>Trash</dt>
          <dd>{silver(data.trash)}</dd>
        </div>
        <div>
          <dt>Kills</dt>
          <dd>{silver(data.kills)}</dd>
        </div>
        <div>
          <dt>Level & EXP</dt>
          <dd>
            {data.level} · {percent(data.exp, 5)}
          </dd>
        </div>
        <div>
          <dt>EXP bonus</dt>
          <dd>{percent(data.expBonus)}</dd>
        </div>
      </dl>
      <BonusDetails league={data.league} />
      {!!data.league?.drops?.length && (
        <details className="gr-caption">
          <summary>Shared drops ({data.league.drops.length})</summary>
          <ul>
            {data.league.drops.map((row, index) => (
              <li key={index}>
                {dropForKey(row.key)?.name ?? 'Unknown item'} × {row.quantity.toLocaleString('en-US')} ·{' '}
                {silver(row.value)}
              </li>
            ))}
          </ul>
        </details>
      )}
      <CreatorLink value={data.creator} />
    </>
  )
}

const readOne = (raw: unknown, region: Region) => readBoard(raw, region, classNames)
export function ReportDetails({
  id,
  cached,
  close,
  withdraw,
}: {
  id: string
  cached?: BoardEntry
  close: () => void
  withdraw: (entry: BoardEntry) => void
}) {
  const { region } = useGrind()
  const profile = useProfile()
  const query = useBoardData(
    !cached && /^[a-zA-Z0-9_-]{1,64}$/.test(id),
    '/api/board/grind?region=' + region + '&ids=' + encodeURIComponent(id),
    readOne,
  )
  const entry = cached ?? query.data?.entries.find((row) => row.id === id)
  return (
    <Modal
      title="Public report"
      open
      onOpenChange={(state) => !state && close()}
      className="gr-dialog gr-detail"
      description={
        entry ? entry.author + ' · Posted ' + dateLabel(entry.createdAt, true) + ' · Self-reported' : undefined
      }
    >
      <div className="stack">
        {query.loading ? (
          <span role="status">Loading report…</span>
        ) : query.error ? (
          <div className="row gr-warning">
            {query.error}
            <Button onClick={query.refresh}>Retry</Button>
          </div>
        ) : entry ? (
          <>
            <Snapshot data={entry.data} region={entry.region} />
            {entry.data.unranked && (
              <p className="gr-warning">
                Unranked · This report is public and excluded from standings and comparisons.
              </p>
            )}
            {entry.mine && entry.userId === profile?.id && (
              <Button variant="danger" onClick={() => withdraw(entry)}>
                Withdraw report
              </Button>
            )}
          </>
        ) : (
          <p>This snapshot is unavailable or could not be read.</p>
        )}
        <Button variant="ghost" onClick={close}>
          Close
        </Button>
      </div>
    </Modal>
  )
}

export function PublishReport({ session, close }: { session: Session; close: () => void }) {
  const profile = useProfile()
  const { refreshBoard, edit } = useGrind()
  const [saved, setSaved] = usePublications()
  const receipt = saved.find((item) => item.sessionId === session.id && item.region === session.region)
  const inventory = usePosts('grind', !!receipt)
  const old = receipt && (!inventory.data || inventory.posts.some((post) => post.id === receipt.id))
  const [link, setLink] = useState('')
  const channel = creatorChannel(link)
  const invalid = !!link.trim() && !channel
  const [key] = useState(() => crypto.randomUUID())
  const [consent, setConsent] = useState<'ranked' | 'unranked'>()
  const [busy, setBusy] = useState(false)
  const { delta, error: clockError } = useDifference()
  const [recheck, setRecheck] = useState(false)
  const [checking, setChecking] = useState(false)
  const drift = delta !== undefined && outsideClockLimit(delta)
  const unranked = drift || recheck
  const destination = unranked ? 'unranked' : 'ranked'
  const confirmed = consent === destination
  const t = totals(session)
  const { book } = useTrackerPrices('EU')
  const [detail, showDetails] = useState(false)
  const [bonuses, includeBonuses] = useState(false)
  const [reviewed, setReviewed] = useState<Report['league']>()
  const now = Date.now() - (delta ?? 0)
  const boundary = round('week', now).start
  const previous = duringGrace(now) && session.date < boundary && session.date >= boundary - weekMs
  const [carry, applyCarry] = useState(true)
  const points = unranked ? undefined : competitionValue(session, book)
  const proposed: Report['league'] = points
    ? {
        silver: points.silver,
        ...(detail ? { drops: points.drops } : {}),
        ...(bonuses ? { bonuses: sharedBonuses(session) } : {}),
        ...(previous && carry ? { priorWeek: true as const } : {}),
      }
    : undefined
  const league = confirmed ? reviewed : proposed
  async function submit() {
    if (!profile || old || !confirmed || invalid || busy || t.unpriced || checking) return
    setBusy(true)
    try {
      const data = reportSnapshot(session, key, link)
      if (!unranked && league) data.league = league
      const id = await publishPost('grind', session.region, data, profile.id, unranked)
      if (profile.id !== useAuth.getState().profile?.id) return
      const entry = { id, sessionId: session.id, region: session.region, spot: session.spot, at: Date.now() }
      setSaved((list) => [entry, ...list.filter((r) => r.id !== receipt?.id)])
      toast.success(
        unranked ? 'Public report saved without a ranking.' : 'Report published to the ' + session.region + ' league.',
      )
      refreshBoard()
      close()
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && (error.details as { code?: string })?.code === 'clock') {
        setRecheck(true)
        setConsent(undefined)
      } else toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title="Share with the grind league"
      open
      onOpenChange={(state) => {
        if (!state && !busy) close()
      }}
      description="This is a public snapshot. Editing or deleting your private session does not update or remove it."
      className="gr-dialog gr-detail"
    >
      <div className="stack">
        <Snapshot data={{ ...toReport(session), league }} region={session.region} />
        <p className="gr-caption">
          <LockKeyhole size={14} /> This publishes the details above with your account name, account and report IDs, and
          posting time. Character names, private notes, actual session dates and gear stay private.
          {league?.drops ? ' Your listed drops and quantities will be public.' : ' Itemized loot stays private.'}
        </p>
        {!profile ? (
          <SignIn />
        ) : inventory.loading ? (
          <span className="gr-caption" role="status">
            Checking your previous report…
          </span>
        ) : inventory.error ? (
          <div className="row gr-warning">
            {inventory.error}
            <Button onClick={inventory.refresh}>Retry</Button>
          </div>
        ) : old ? (
          <p className="gr-warning">
            You already published this run. Remove its existing report in My reports before sharing an updated version.
          </p>
        ) : t.unpriced ? (
          <div className="row">
            <p className="gr-warning">Price all revenue and costs before publishing.</p>
            <Button
              onClick={() => {
                close()
                edit({ session })
              }}
            >
              Edit prices
            </Button>
          </div>
        ) : (
          <>
            {league && (
              <div className="gr-field-note">
                <p className="gr-caption">
                  Grind silver uses EU prices with Value Pack tax. Only listed drops worth up to 200M each count.
                </p>
                <Check
                  label="Include eligible drop names, quantities and values in my public report"
                  checked={detail}
                  disabled={busy}
                  onChange={(value) => {
                    showDetails(value)
                    setConsent(undefined)
                  }}
                />
                <Check
                  label="Include drop rate, drop amount, standard buffs and Agris in my public report"
                  checked={bonuses}
                  disabled={busy}
                  onChange={(value) => {
                    includeBonuses(value)
                    setConsent(undefined)
                  }}
                />
                {bonuses && (
                  <p className="gr-caption">
                    The totals include any custom bonuses. Custom effect names and presets stay private.
                  </p>
                )}
                {previous && (
                  <Check
                    label="Count toward the previous league week"
                    checked={carry}
                    disabled={busy}
                    onChange={(value) => {
                      applyCarry(value)
                      setConsent(undefined)
                    }}
                  />
                )}
              </div>
            )}
            {!unranked && !league && (
              <p className="gr-caption">
                This run has no eligible Grind silver. It can still appear in Reports and the regional net silver
                standings.
              </p>
            )}
            <div className="gr-field-note">
              <Input
                label="Creator channel (optional)"
                placeholder="https://www.twitch.tv/yourname"
                value={link}
                maxLength={200}
                disabled={busy}
                aria-invalid={invalid}
                onChange={(event) => {
                  setLink(event.target.value)
                  setConsent(undefined)
                }}
              />
              <p className={invalid ? 'gr-warning' : 'gr-caption'}>
                Enter a direct HTTPS Twitch, YouTube (@handle or channel ID) or CHZZK channel link without extra
                parameters.
              </p>
              {channel && (
                <span className="gr-caption">
                  Your channel will be public on this report and can appear on the podium.{' '}
                  <CreatorLink value={channel.url} />
                </span>
              )}
            </div>
            {unranked && (
              <section className="gr-field-note">
                <p className="gr-warning" role="alert">
                  {drift
                    ? clockMessage(delta)
                    : clockError
                      ? 'The site clock is unavailable.'
                      : 'The site couldn’t confirm the time on this device.'}{' '}
                  Ranked reports require a clock within three minutes of the server. You can publish this run as
                  unranked. It will appear in Reports, outside the standings and comparisons.
                </p>
                <p className="gr-caption">Enable automatic date and time on your device, then check again.</p>
                <div className="row">
                  <Button
                    disabled={busy}
                    loading={checking}
                    onClick={async () => {
                      setRecheck(true)
                      setConsent(undefined)
                      setChecking(true)
                      await checkClock()
                      setChecking(false)
                      const current = useDifference.getState().delta
                      setRecheck(current === undefined || outsideClockLimit(current))
                    }}
                  >
                    Check clock again
                  </Button>
                </div>
              </section>
            )}
            <Check
              disabled={invalid || busy || checking}
              checked={confirmed}
              onChange={(v) => {
                setReviewed(v ? proposed : undefined)
                setConsent(v ? destination : undefined)
              }}
              label={
                (unranked ? 'Publish this unranked report' : 'Publish this report') +
                (channel ? ' and channel' : '') +
                ' publicly as ' +
                profile.name +
                '.'
              }
            />
            <Button loading={busy} disabled={!confirmed || invalid || checking} variant="primary" onClick={submit}>
              <Send size={15} />
              {unranked ? 'Publish unranked report' : 'Publish report'}
            </Button>
          </>
        )}
        <Button disabled={busy} variant="ghost" onClick={close}>
          Close
        </Button>
      </div>
    </Modal>
  )
}

export function PickSession({ close }: { close: () => void }) {
  const { regional, publish, edit, region } = useGrind()
  const [selected, choose] = useState(regional[0]?.id ?? '')
  const session = regional.find((r) => r.id === selected)
  const profile = useProfile()
  return (
    <Modal
      open
      onOpenChange={(state) => !state && close()}
      title="Share a session"
      description="Choose one run to review. Nothing is published until you confirm."
    >
      <div className="stack">
        {!profile ? (
          <SignIn />
        ) : !session ? (
          <>
            <p>Log a session in {region} before sharing.</p>
            <AddSession
              onClick={() => {
                close()
                edit()
              }}
            />
          </>
        ) : (
          <>
            <Select
              label="Session"
              value={selected}
              onChange={choose}
              options={regional.map((r) => ({
                value: r.id,
                label: r.spot + ' · ' + dateLabel(r.date, true) + ' · ' + silver(totals(r).net, true),
              }))}
            />
            <Button
              variant="primary"
              onClick={() => {
                close()
                publish(session)
              }}
            >
              Preview report
              <ArrowRight size={15} />
            </Button>
          </>
        )}
      </div>
    </Modal>
  )
}
