import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Activity, History, Plus } from 'lucide-react'
import { Progress } from 'radix-ui'
import { toast } from 'sonner'
import { Button, Empty, Input, Modal, Select, Tabs } from '@/components/ui'
import { useBoard } from './board'
import { healthBoard, spawnDuration, type HealthWindow } from './observations'
import { healthData, placeKey, type Feeds, type HealthData } from './reports'
import { bossNames, bossSpawns, minute, type Spawn } from './schedule'
import { BoardStatusLine, BossFace, ReportActions, SignIn, age, countdown, type Clock } from './ui'

type HealthFeed = ReturnType<typeof useBoard<'boss-health'>>
type HealthReport = Feeds['boss-health'][number]

function reading({ status, hp }: HealthData) {
  if (status === 'defeated') return 'Defeated'
  if (status === 'despawned') return 'Despawned'
  return hp === null ? 'Alive · HP unknown' : hp + '% HP'
}

function reportedAt(report: HealthReport, now: number) {
  const seconds = Math.floor((now - report.createdAt) / 1000)
  if (seconds <= 0) return 'just now'
  if (seconds < 90) return seconds + 's ago'
  if (seconds < 300) return Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's ago'
  return age(report.createdAt, now)
}

export function HealthReading({ slot, now, checked }: { slot: HealthWindow; now: number; checked: boolean }) {
  const { recent, reports, name } = slot
  const last = reports[0]
  if (!recent)
    return (
      <div className="bo-reading">
        <strong className="muted">Status unknown</strong>
        <small>
          {last
            ? 'Stale · ' + reading(last.data) + ' on ' + last.data.channel + ' · ' + reportedAt(last, now)
            : checked
              ? 'No reports yet'
              : 'Awaiting reports'}
        </small>
      </div>
    )
  const { hp, channel } = recent.data
  return (
    <div className="bo-reading">
      <div className="bo-between">
        <strong className={hp ? 'bo-positive' : undefined}>{reading(recent.data)}</strong>
        <small>{reportedAt(recent, now)}</small>
      </div>
      {hp !== null && (
        <Progress.Root className="bo-progress" aria-label={name + ' reported HP'} value={hp}>
          <Progress.Indicator style={{ width: hp + '%' }} />
        </Progress.Root>
      )}
      <small>
        {channel} · Reported by {recent.author}
      </small>
    </div>
  )
}

function ReportHealth({
  slot,
  now,
  clock,
  feed,
  close,
}: {
  slot: HealthWindow
  now: number
  clock: Clock
  feed: HealthFeed
  close: () => void
}) {
  const mine = slot.reports.find((row) => row.mine)
  const [channel, setChannel] = useState(mine?.data.channel ?? '')
  const [status, setStatus] = useState('alive')
  const [hp, setHp] = useState('')
  const closed = now >= slot.end || now < slot.at

  async function submit(e: FormEvent) {
    e.preventDefault()
    const time = Date.now()
    if (time < slot.at || time >= slot.end) {
      toast.error('The reporting window is closed.')
      return
    }
    const result = healthData.safeParse({
      boss: slot.name,
      spawn: slot.at,
      channel,
      status,
      hp: status === 'defeated' ? 0 : status === 'alive' && hp ? Number(hp) : null,
    })
    if (!result.success) {
      toast.error('Check the channel name and HP percentage.')
      return
    }
    if (await feed.add(result.data)) close()
  }
  return (
    <Modal
      title={(mine ? 'Update ' : 'Report ') + slot.name + ' status'}
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={
        'PC ' +
        feed.region +
        ' · ' +
        clock.stamp(slot.at) +
        ' – ' +
        clock.time(slot.end) +
        ' ' +
        clock.shortZone(slot.at)
      }
    >
      {closed ? (
        <Empty title="Reporting closed" description="This spawn’s reporting window has ended.">
          <Button onClick={close}>Close</Button>
        </Empty>
      ) : !feed.signedIn ? (
        <SignIn action="report boss health" />
      ) : (
        <form className="stack" onSubmit={submit}>
          <Tabs
            value={status}
            onChange={setStatus}
            aria-label="Observed status"
            className="bo-segment bo-health-status"
            options={[
              { value: 'alive', label: 'Alive' },
              { value: 'defeated', label: 'Defeated' },
              { value: 'despawned', label: 'Despawned' },
            ]}
          />
          {status === 'alive' && (
            <Input
              label="HP remaining (%)"
              type="number"
              step={1}
              min={1}
              max={100}
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              placeholder="Leave blank if unknown"
            />
          )}
          <Input
            label="Server channel"
            placeholder="Balenos-1"
            value={channel}
            minLength={2}
            maxLength={40}
            onChange={(e) => setChannel(e.target.value)}
            required
          />
          <p className="bo-note">
            Report only what you see in game. Your name and channel will be public. New readings replace earlier ones on
            the timer. You can remove your reports in history.
          </p>
          <div className="bo-between">
            <span className="bo-note">Closes in {countdown(slot.end - now)}</span>
            <div className="row">
              <Button onClick={close}>Cancel</Button>
              <Button type="submit" variant="primary" loading={feed.busy}>
                {mine ? 'Post update' : 'Post report'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  )
}

function ReportHistory({
  clock,
  now,
  feed,
  rows,
  close,
}: {
  clock: Clock
  now: number
  feed: HealthFeed
  rows: HealthReport[]
  close: () => void
}) {
  const [boss, setBoss] = useState('all')
  const [channel, setChannel] = useState('')
  const [limit, setLimit] = useState(20)
  const list = rows.filter(
    ({ data }) => (boss === 'all' || data.boss === boss) && placeKey(data.channel).includes(placeKey(channel)),
  )
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      title="Boss health history"
      className="bo-wide-modal"
      description={
        'PC ' +
        feed.region +
        ' · Up to 500 player reports from the last 24 hours in ' +
        clock.zone.replaceAll('_', ' ') +
        '. The newest reading across channels sets the status for 90 seconds.'
      }
    >
      <div className="row bo-filters">
        <Select
          aria-label="Filter by boss"
          value={boss}
          onChange={(v) => {
            setBoss(v)
            setLimit(20)
          }}
          options={[{ value: 'all', label: 'All bosses' }, ...bossNames.map((name) => ({ value: name, label: name }))]}
        />
        <Input
          type="search"
          aria-label="Filter by channel"
          placeholder="Channel"
          value={channel}
          maxLength={40}
          onChange={(e) => {
            setChannel(e.target.value)
            setLimit(20)
          }}
        />
      </div>
      <BoardStatusLine now={now} feed={feed} />
      <div className="bo-report-list">
        {list.slice(0, limit).map((row) => (
          <div key={row.id} className="bo-log bo-history-row">
            <BossFace name={row.data.boss} size={34} />
            <div className="bo-grow">
              <strong>
                {row.data.boss} · {reading(row.data)}
              </strong>
              <small>
                {row.data.channel} · {row.author}
              </small>
            </div>
            <div className="bo-align-end">
              {clock.stamp(row.createdAt)}
              <small>Spawn {clock.time(row.data.spawn)}</small>
            </div>
            <ReportActions
              feed={feed}
              row={row}
              allowConfirm={false}
              removeNote="Everyone will lose this reading. The previous report may become visible on the timer again."
            />
          </div>
        ))}
      </div>
      {!list.length && (
        <Empty
          title={
            !feed.checked
              ? feed.error
                ? 'Reports unavailable'
                : 'Checking reports…'
              : rows.length
                ? 'No matching reports'
                : 'No reports in the last 24 hours'
          }
          description={
            rows.length ? 'Try another boss or channel.' : 'Only reports from scheduled spawn windows appear here.'
          }
        />
      )}
      {limit < list.length && (
        <Button className="bo-load" onClick={() => setLimit((n) => n + 20)}>
          Show more reports
        </Button>
      )}
    </Modal>
  )
}

export default function BossHealth({ clock, now, next }: { clock: Clock; now: number; next: Spawn }) {
  const [posting, setPosting] = useState<HealthWindow | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const minuteStart = Math.floor(now / minute) * minute
  const active = useMemo(
    () =>
      bossSpawns(clock.region, minuteStart - 30 * minute, minuteStart + 1).some(
        ({ at, name }) => at + spawnDuration(name) > minuteStart,
      ),
    [clock.region, minuteStart],
  )
  const feed = useBoard('boss-health', active || showHistory)
  const { current, history } =
    active || showHistory ? healthBoard(clock.region, now, feed.entries) : { current: [], history: [] }
  return (
    <section id="boss-health" aria-label="Boss health reports" className="panel bo-block bo-health">
      <div className="bo-between">
        <div className="bo-line bo-health-title">
          <h2 className="bo-line">
            <Activity size={19} /> Boss health
          </h2>
          <small>
            {clock.region} ·{' '}
            {active
              ? 'Player reports expire after 90s'
              : 'Reports open at the next spawn · ' + clock.when(next.at, now)}
          </small>
        </div>
        <div className="row">
          <Button size="sm" variant="ghost" asChild>
            <Link to="#field-reports">Field reports</Link>
          </Button>
          <Button size="sm" onClick={() => setShowHistory(true)}>
            <History size={15} />
            Report history
          </Button>
        </div>
      </div>
      {active && (
        <>
          <div className="bo-report-list">
            {current.map((slot) => (
              <article key={slot.name + slot.at} className="bo-health-row">
                <div className="bo-line">
                  <BossFace name={slot.name} size={40} />
                  <div>
                    <h3>{slot.name}</h3>
                    <small>
                      {clock.time(slot.at)} – {clock.time(slot.end)} {clock.shortZone(slot.at)}
                    </small>
                  </div>
                </div>
                <HealthReading slot={slot} now={now} checked={!!feed.checked} />
                <div className="bo-align-end">
                  <strong>{countdown(slot.end - now)}</strong>
                  <small>to report</small>
                </div>
                {feed.signedIn ? (
                  <Button
                    size="sm"
                    aria-label={
                      (slot.reports.some((row) => row.mine) ? 'Update HP for ' : 'Report HP for ') + slot.name
                    }
                    onClick={() => setPosting(slot)}
                  >
                    <Plus size={15} />
                    {slot.reports.some((row) => row.mine) ? 'Update HP' : 'Report HP'}
                  </Button>
                ) : (
                  <SignIn action="report HP" />
                )}
              </article>
            ))}
          </div>
          <BoardStatusLine feed={feed} now={now} />
        </>
      )}
      {posting && <ReportHealth slot={posting} now={now} clock={clock} feed={feed} close={() => setPosting(null)} />}
      {showHistory && (
        <ReportHistory clock={clock} now={now} feed={feed} rows={history} close={() => setShowHistory(false)} />
      )}
    </section>
  )
}
