import { useState } from 'react'
import { DoorClosed, DoorOpen, Info, MapPin, Pickaxe } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty, Modal, PageTitle, Tabs } from '@/components/ui'
import { useBoard } from './board'
import { ReportingAlerts } from './AlarmControls'
import { caveStatus, type CaveData } from './reports'
import { minute } from './schedule'
import {
  BoardStatusLine,
  ReportActions,
  SignIn,
  Source,
  age,
  compactDuration,
  countdown,
  useClock,
  useNow,
  wiki,
} from './ui'

const labels = { open: 'Open', closed: 'Closed', unknown: 'Unknown' }
export default function CavePage() {
  const now = useNow()
  const clock = useClock()
  const feed = useBoard('golden-pig')
  const { entries, region } = feed
  const status = caveStatus(entries, now)
  const { latest, since, estimate, samples, state, median } = status
  const [report, setReport] = useState<CaveData['state'] | null>(null)
  const [filter, setFilter] = useState('all')
  const [limit, setLimit] = useState(15)
  const visible = entries.filter((row) => filter === 'all' || filter === row.data.state)
  const mine = latest?.mine ? latest : null
  const waiting = mine && now - mine.createdAt < 5 * minute
  const loading = !feed.checked && feed.loading
  const estimateTitle = state === 'open' ? 'Estimated closing' : 'Estimated opening'
  const estimateText =
    estimate && estimate > now ? countdown(estimate - now) : estimate ? 'Estimate passed' : 'No estimate yet'
  async function submit() {
    if (!report || feed.busy) return
    if (await feed.add({ state: report })) setReport(null)
  }
  return (
    <>
      <PageTitle
        title="Golden Pig Cave Tracker"
        description={'PC ' + region + ' · Player reports for the randomly opening cave.'}
        actions={<ReportingAlerts kind="cave" />}
      />
      <div className="stack">
        <div className="bo-reports-layout">
          <section className="panel bo-cave-hero">
            <img className="bo-backdrop" alt="" src="/images/art/treasure.webp" fetchPriority="high" />
            <span className="bo-kicker">
              <Pickaxe size={16} />
              Fortune’s Golden Pig Cave
            </span>
            <div className="bo-cave-status">
              <div className="bo-grow">
                <small>
                  {status.stale
                    ? 'No report in 24 hours'
                    : latest
                      ? 'Last reported state'
                      : loading
                        ? 'Reading reports'
                        : 'Current status'}
                </small>
                <h2
                  className={clsx(state === 'open' ? 'bo-positive' : state === 'closed' ? 'bo-caution' : 'bo-unknown')}
                >
                  {loading ? 'Checking…' : labels[state]}
                </h2>
                {latest ? (
                  <span>
                    {labels[latest.data.state]} · {age(latest.createdAt, now)}
                  </span>
                ) : (
                  <span>
                    {feed.error ? 'Reports unavailable' : loading ? '' : 'Waiting for a sighting in ' + region}
                  </span>
                )}
              </div>
              <div className="bo-cave-estimate">
                <small>{state === 'unknown' ? 'Next change' : estimateTitle}</small>
                <strong>{estimateText}</strong>
                {estimate && median ? (
                  <span>
                    {clock.when(estimate, now)} · {samples} samples
                  </span>
                ) : (
                  <span>Needs three complete periods.</span>
                )}
              </div>
            </div>
          </section>
          <aside className="panel bo-block bo-report-rail">
            <h2>Report cave status</h2>
            <p>Check the entrance with Munsik or use the latest in-game notice.</p>
            <div className="bo-action-pair">
              <Button
                className="bo-open-btn"
                disabled={!!(waiting && mine?.data.state === 'open')}
                onClick={() => setReport('open')}
              >
                <DoorOpen size={16} />
                Open
              </Button>
              <Button disabled={!!(waiting && mine?.data.state === 'closed')} onClick={() => setReport('closed')}>
                <DoorClosed size={16} />
                Closed
              </Button>
            </div>
            {!feed.signedIn ? (
              <SignIn action="submit a public report" />
            ) : waiting ? (
              <small>Your latest report is on the board.</small>
            ) : null}
            <hr />
            <p className="bo-line">
              <MapPin size={16} />
              Land of the Morning Light
            </p>
            <Source url={wiki(423)}>Cave entry and rewards</Source>
          </aside>
        </div>
        <div className="bo-reports-layout">
          <section className="panel bo-block">
            <div className="bo-between">
              <h2>Recent reports</h2>
              <Tabs
                aria-label="Filter cave reports"
                className="bo-segment"
                value={filter}
                onChange={(v) => {
                  setFilter(v)
                  setLimit(15)
                }}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'open', label: 'Open' },
                  { value: 'closed', label: 'Closed' },
                ]}
              />
            </div>
            <BoardStatusLine now={now} feed={feed} />
            {!visible.length ? (
              <Empty
                title={
                  loading
                    ? 'Checking reports…'
                    : feed.error && !feed.checked
                      ? 'Reports unavailable'
                      : 'No matching reports'
                }
                description={
                  entries.length
                    ? 'Change the filter to see other reports.'
                    : 'When players in ' + region + ' report the cave, their observations will appear here.'
                }
              >
                {entries.length > 0 && <Button onClick={() => setFilter('all')}>Show all reports</Button>}
              </Empty>
            ) : (
              <>
                <div className="bo-report-list">
                  {visible.slice(0, limit).map((row) => {
                    const open = row.data.state === 'open'
                    return (
                      <div key={row.id} className="bo-log bo-cave-row">
                        <span className={clsx('bo-line', open ? 'bo-positive' : 'muted')}>
                          {open ? <DoorOpen size={19} /> : <DoorClosed size={19} />}
                          <strong>{labels[row.data.state]}</strong>
                        </span>
                        <span className="bo-grow">
                          {clock.stamp(row.createdAt)}
                          <small>{age(row.createdAt, now)}</small>
                        </span>
                        <span className="bo-author">{row.author}</span>
                        <ReportActions feed={feed} row={row} />
                      </div>
                    )
                  })}
                </div>
                {visible.length > limit && (
                  <Button className="bo-load" onClick={() => setLimit((n) => n + 15)}>
                    Show more reports
                  </Button>
                )}
              </>
            )}
          </section>
          <aside className="panel bo-block bo-report-rail">
            <h3 className="bo-line">
              <Info size={16} />
              Reading the tracker
            </h3>
            <p>
              This board tracks the random opening. The version that costs one Primordial Crystal is always available.
            </p>
            {since && state !== 'unknown' && (
              <p>
                First reported {state} at <strong>{clock.stamp(since)}</strong>. Repeat reports confirm the state
                without restarting the timer.
              </p>
            )}
            <p>After 24 hours without a new report, the status becomes unknown.</p>
            {median ? (
              <p>
                The last {samples} complete {latest?.data.state} periods had a median length of{' '}
                <strong>{compactDuration(median)}</strong>. Report delays affect this estimate.
              </p>
            ) : (
              <p>
                Estimates use the median length of past openings or closures. Until three complete periods are recorded,
                the next change stays unknown.
              </p>
            )}
          </aside>
        </div>
      </div>
      <Modal
        title={'Report the cave ' + (report ?? 'status') + '?'}
        open={!!report}
        onOpenChange={(open) => {
          if (!open) setReport(null)
        }}
        description={
          'This will post your account name, the current time and the cave state to the public ' + region + ' board.'
        }
      >
        {feed.signedIn ? (
          <div className="bo-end row">
            <Button onClick={() => setReport(null)}>Cancel</Button>
            <Button variant="primary" loading={feed.busy} onClick={submit}>
              Report {report}
            </Button>
          </div>
        ) : (
          <SignIn action="report the cave state" />
        )}
      </Modal>
    </>
  )
}
