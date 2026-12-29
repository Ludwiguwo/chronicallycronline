import { useMemo, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Crown, History, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Empty, Input, Modal, Select, Tabs } from '@/components/ui'
import { useBoard } from './board'
import { edanaWeek, rulerBoard, type Reign } from './observations'
import { rulerData, type Domain, type activeBuffs } from './reports'
import { territories, domainOptions, contestDate as sunday } from './edana'
import EdanaLedger from './EdanaLedger'
import { day, minute } from './schedule'
import { age, BoardStatusLine, countdown, ReportActions, SignIn, Source, wiki, type Clock } from './ui'

type RulerFeed = ReturnType<typeof useBoard<'edana-rulers'>>
type Castle = ReturnType<typeof rulerBoard>['castles'][number]

function RulerEditor({
  feed,
  initial,
  now,
  results,
  close,
}: {
  feed: RulerFeed
  initial: string
  now: number
  results: Castle[]
  close: () => void
}) {
  const [domain, setDomain] = useState(initial)
  const [family, setFamily] = useState('')
  const [week, setWeek] = useState(() => edanaWeek(feed.region, now))
  const current = edanaWeek(feed.region, now)
  const previous = current - 7 * day
  const allowed = week === current || week === previous
  const mine = results.find((row) => row.domain === domain)?.history.find((row) => row.mine && row.data.week === week)
  async function submit(e: FormEvent) {
    e.preventDefault()
    const weekNow = edanaWeek(feed.region, Date.now())
    if (week !== weekNow && week !== weekNow - 7 * day) {
      toast.error('The reporting period changed. Select a current contest date.')
      return
    }
    const result = rulerData.safeParse({ domain, family, week })
    if (!result.success) {
      toast.error('Choose a domain and enter a family name using letters, numbers or underscores.')
      return
    }
    if (await feed.add(result.data)) close()
  }
  return (
    <Modal
      title="Report an Edana ruler"
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={
        'PC ' +
        feed.region +
        ' · Post the family name shown on the World Map for the selected Sunday contest. Your account name will be public.'
      }
    >
      {!feed.signedIn ? (
        <SignIn action="report Edana rulers" />
      ) : (
        <form className="stack" onSubmit={submit}>
          <Select
            label="Domain and castle"
            placeholder="Choose a domain"
            value={domain}
            onChange={setDomain}
            options={domainOptions}
          />
          <Select
            label="Contest date"
            value={allowed ? String(week) : ''}
            onChange={(v) => setWeek(Number(v))}
            options={[
              { value: String(current), label: 'Current · ' + sunday.format(current) },
              { value: String(previous), label: 'Previous · ' + sunday.format(previous) },
            ]}
          />
          <Input
            label="Ruler’s family name"
            value={family}
            onChange={(e) => setFamily(e.target.value)}
            required
            minLength={1}
            maxLength={32}
            autoComplete="off"
          />
          <p className="bo-note">
            {mine
              ? 'This update replaces your report for ' + mine.data.family + '. Both entries stay in history.'
              : 'If this Sunday’s contest is still pending, report the previous contest or wait for the result.'}
          </p>
          <div className="row bo-end">
            <Button onClick={close}>Cancel</Button>
            <Button
              type="submit"
              variant="primary"
              loading={feed.busy}
              disabled={!allowed || !domain || !family.trim()}
            >
              {mine ? 'Post update' : 'Post report'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export function RulerName({ reign, now }: { reign: Reign; now: number }) {
  if (!reign.count) return <span className="muted">Unknown</span>
  return (
    <>
      {reign.disputed ? <strong className="bo-caution">Reports differ</strong> : <strong>{reign.family}</strong>}
      <small>
        {reign.count} {reign.count === 1 ? 'player' : 'players'} · {age(reign.latest, now)}
      </small>
    </>
  )
}

function RulerHistory({
  castle,
  feed,
  clock,
  now,
  close,
  report,
}: {
  castle: Castle
  feed: RulerFeed
  clock: Clock
  now: number
  close: () => void
  report: () => void
}) {
  const [limit, setLimit] = useState(20)
  const [contest, setContest] = useState('all')
  const { domain, history, contests } = castle
  const picked = contests.find(({ week }) => String(week) === contest)
  const rows = picked ? history.filter((row) => row.data.week === picked.week) : history
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      className="bo-wide-modal"
      title={domain + ' · Ruler history'}
      description={
        territories[domain].name +
        ' · PC ' +
        feed.region +
        '. Each player’s latest report per contest counts. Different names leave the result disputed.'
      }
    >
      <div className="bo-between">
        <Select
          aria-label="Filter by Sunday contest"
          value={picked ? contest : 'all'}
          onChange={(v) => {
            setContest(v)
            setLimit(20)
          }}
          options={[
            { value: 'all', label: 'All contests' },
            ...contests.map(({ week }) => ({ value: String(week), label: sunday.format(week) })),
          ]}
        />
        {feed.signedIn ? (
          <Button size="sm" onClick={report}>
            <Plus size={14} />
            Report ruler
          </Button>
        ) : (
          <SignIn action="report a ruler" />
        )}
      </div>
      <BoardStatusLine now={now} feed={feed} />
      {picked && (
        <div className="bo-next-inline">
          <Crown size={18} className="bo-accent" />
          <div className="bo-grow">
            <RulerName reign={picked.result} now={now} />
          </div>
        </div>
      )}
      <div className="bo-report-list">
        {rows.slice(0, limit).map((row) => (
          <div key={row.id} className="bo-log bo-history-row">
            <div className="bo-grow">
              <strong>{row.data.family}</strong>
              <small>
                Contest · {sunday.format(row.data.week)}
                {row.superseded && ' · Superseded'}
              </small>
            </div>
            <div className="bo-align-end bo-grow">
              {row.author}
              <small>{clock.stamp(row.createdAt)}</small>
            </div>
            <ReportActions
              feed={feed}
              row={row}
              allowConfirm={false}
              removeNote="This removes the report for everyone. Your previous report for that contest may count again."
            />
          </div>
        ))}
      </div>
      {!history.length && (
        <Empty
          title={!feed.checked ? (feed.error ? 'Reports unavailable' : 'Checking reports…') : 'No ruler reports yet'}
          description="A title stays unknown until someone reports the winning family."
        />
      )}
      {limit < rows.length && (
        <Button className="bo-load" onClick={() => setLimit((n) => n + 20)}>
          Show more reports
        </Button>
      )}
      <p className="bo-note bo-report-note">
        Times in {clock.zone.replaceAll('_', ' ')}. History uses the region’s latest 500 ruler reports.
      </p>
    </Modal>
  )
}

function Blessing({ buffs, now, domain }: { buffs: ReturnType<typeof activeBuffs>; now: number; domain: Domain }) {
  const active = buffs.find(({ data }) => data.buff === 'edana' && data.place === domain)
  if (!active)
    return (
      <span className="muted" aria-label="No active blessing reported">
        —
      </span>
    )
  return (
    <>
      <strong className="bo-positive">{countdown(active.end - now)}</strong>
      {active.data.usesLeft !== undefined && <small>{active.data.usesLeft} left at report</small>}
    </>
  )
}

export default function EdanaRulers({
  clock,
  now,
  buffs,
}: {
  clock: Clock
  now: number
  buffs: ReturnType<typeof activeBuffs>
}) {
  const ledger = useLocation().hash === '#edana-ledger'
  const navigate = useNavigate()
  const feed = useBoard('edana-rulers', !ledger)
  const [filter, setFilter] = useState('all')
  const [editor, setEditor] = useState<string | null>(null)
  const [selected, setSelected] = useState<Domain | null>(null)
  // A new server receipt can arrive between ticks. Use its check time immediately,
  // then roll forward on minute boundaries even if the network is down.
  const checkedAt = Math.max(Math.floor(now / minute) * minute, feed.checked)
  const board = useMemo(
    () => rulerBoard(clock.region, checkedAt, feed.entries),
    [clock.region, checkedAt, feed.entries],
  )
  const castle = board.castles.find((row) => row.domain === selected)
  return (
    <section
      className="panel bo-block bo-rulers"
      id={ledger ? 'edana-ledger' : 'edana-rulers'}
      aria-label={ledger ? 'Edana tax ledger' : 'Edana ruler reports'}
    >
      <div className="bo-between">
        <div>
          <h2 className="bo-line">
            <Crown size={19} className="bo-accent" />
            {ledger ? 'Edana tax ledger' : 'Edana rulers'}
          </h2>
          <small>
            PC {feed.region} ·{' '}
            {ledger ? 'Previous-term silver payouts reported by players' : 'Winning families reported by players'}
          </small>
        </div>
        <div className="row bo-filters">
          <Tabs
            value={ledger ? 'ledger' : 'rulers'}
            className="bo-segment"
            aria-label="Edana board"
            onChange={(v) => navigate(v === 'ledger' ? '#edana-ledger' : '#edana-rulers', { replace: true })}
            options={[
              { value: 'rulers', label: 'Rulers' },
              { value: 'ledger', label: 'Tax ledger' },
            ]}
          />
          <Select
            value={filter}
            onChange={setFilter}
            aria-label="Filter Edana domains"
            options={[{ value: 'all', label: 'All domains' }, ...domainOptions]}
          />
          {!ledger && (
            <Button onClick={() => setEditor(filter === 'all' ? '' : filter)}>
              <Plus size={15} />
              Report ruler
            </Button>
          )}
        </div>
      </div>
      {ledger ? (
        <EdanaLedger clock={clock} now={now} filter={filter} />
      ) : (
        <>
          <BoardStatusLine now={now} feed={feed} refreshLabel="Refresh Edana ruler reports" />
          <table className="data-table bo-ruler-table">
            <caption className="sr-only">Community reports for Edana castles on PC {feed.region}</caption>
            <thead>
              <tr>
                <th scope="col">Domain and castle</th>
                <th scope="col">
                  Current ruler<small>{sunday.format(board.week)}</small>
                </th>
                <th scope="col">
                  Previous ruler<small>{sunday.format(board.previous)}</small>
                </th>
                <th scope="col">
                  Blessing<small>Time left</small>
                </th>
                <th scope="col">
                  <span className="sr-only">Ruler reports</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {board.castles
                .filter(({ domain }) => filter === 'all' || domain === filter)
                .map((row) => (
                  <tr key={row.domain}>
                    <th scope="row">
                      <strong>{row.domain}</strong>
                      <small>{territories[row.domain].name}</small>
                    </th>
                    <td>
                      <small className="bo-term-label">Current · {sunday.format(board.week)}</small>
                      <RulerName reign={row.current} now={now} />
                    </td>
                    <td>
                      <small className="bo-term-label">Previous · {sunday.format(board.previous)}</small>
                      <RulerName reign={row.previous} now={now} />
                    </td>
                    <td>
                      <small className="bo-term-label">Blessing · Time left</small>
                      <Blessing buffs={buffs} now={now} domain={row.domain} />
                    </td>
                    <td className="bo-align-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={row.domain + ' ruler history'}
                        onClick={() => setSelected(row.domain)}
                      >
                        <History size={15} />
                        History
                      </Button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          <div className="bo-between bo-week-foot">
            <span>
              Dates refer to Sunday contests in {clock.regional.replaceAll('_', ' ')}. Handovers can occur later. Check
              the World Map in game.
            </span>
            <Source url={wiki(457)}>Throne of Edana guide</Source>
          </div>
          {editor !== null && (
            <RulerEditor feed={feed} initial={editor} now={now} results={board.castles} close={() => setEditor(null)} />
          )}
          {castle && (
            <RulerHistory
              castle={castle}
              feed={feed}
              clock={clock}
              now={now}
              close={() => setSelected(null)}
              report={() => {
                setSelected(null)
                setEditor(castle.domain)
              }}
            />
          )}
        </>
      )}
    </section>
  )
}
