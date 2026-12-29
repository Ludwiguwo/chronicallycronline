import { useMemo, useState, type FormEvent } from 'react'
import { Calculator, History, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Empty, Input, Modal, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { useBoard } from './board'
import { domainOptions, contestDate, estimateTax, territories } from './edana'
import { edanaWeek, ledgerBoard } from './observations'
import { ledgerData, type Domain } from './reports'
import { day, minute } from './schedule'
import { BoardStatusLine, ReportActions, SignIn, Source, wiki, type Clock } from './ui'

type Ledger = ReturnType<typeof useBoard<'edana-ledger'>>
type Territory = ReturnType<typeof ledgerBoard>['castles'][number]

function PayoutEditor({
  feed,
  initial,
  week,
  close,
}: {
  feed: Ledger
  initial: string
  week: number
  close: () => void
}) {
  const [domain, setDomain] = useState(initial)
  const [amount, setAmount] = useState('')
  const [term] = useState(week)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (term !== edanaWeek(feed.region, Date.now()) - 7 * day) {
      toast.error('The term changed. Reopen this form for the latest payout.')
      return
    }
    const result = ledgerData.safeParse({ domain, week: term, payout: Number(amount) })
    if (!result.success || !/^\d+$/.test(amount)) {
      toast.error('Choose a territory and enter a whole silver amount.')
      return
    }
    if (await feed.add(result.data)) close()
  }
  return (
    <Modal
      title="Report an Edana payout"
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={
        'PC ' +
        feed.region +
        ' · Previous term starting ' +
        contestDate.format(term) +
        '. Post only the previous ruler’s tax total shown on the World Map.'
      }
    >
      {!feed.signedIn ? (
        <SignIn action="report the previous payout" />
      ) : term !== week ? (
        <Empty title="Term changed" description="Reopen the form to report the new previous term." />
      ) : (
        <form className="stack" onSubmit={submit}>
          <Select
            label="Domain and castle"
            value={domain}
            onChange={setDomain}
            options={domainOptions}
            placeholder="Choose a domain"
          />
          <Input
            label="Previous ruler’s payout in silver"
            inputMode="numeric"
            pattern="[0-9]+"
            minLength={1}
            maxLength={16}
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[, ]/g, ''))}
            required
          />
          <p className="bo-note">
            {amount && Number.isSafeInteger(Number(amount)) && <strong>{silver(Number(amount))} silver. </strong>}
            Check that the term has ended. Your account name will be public. Your latest report counts.
          </p>
          <div className="row bo-end">
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" loading={feed.busy} disabled={!amount || !domain}>
              Post payout
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function PayoutHistory({
  castle,
  feed,
  week,
  clock,
  close,
}: {
  castle: Territory
  feed: Ledger
  week: number
  clock: Clock
  close: () => void
}) {
  const [limit, setLimit] = useState(20)
  return (
    <Modal
      title={castle.domain + ' · Payout reports'}
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={
        territories[castle.domain].name +
        ' · PC ' +
        feed.region +
        ' · Term starting ' +
        contestDate.format(week) +
        '. Each player’s latest observation counts.'
      }
    >
      {!castle.history.length && (
        <Empty
          title="No reports for this term"
          description="An unknown amount stays unreported until a player submits it."
        />
      )}
      <div className="bo-report-list">
        {castle.history.slice(0, limit).map((row) => (
          <div className="bo-log bo-history-row" key={row.id}>
            <div className="bo-grow">
              <strong>{silver(row.data.payout)} silver</strong>
              <small>
                {row.author}
                {row.superseded && ' · Superseded'}
              </small>
            </div>
            <div className="bo-align-end">
              {clock.stamp(row.createdAt)}
              <small>{clock.shortZone(row.createdAt)}</small>
            </div>
            <ReportActions
              feed={feed}
              row={row}
              allowConfirm={false}
              removeNote="The previous report from your account may count again."
            />
          </div>
        ))}
      </div>
      {limit < castle.history.length && (
        <Button className="bo-load" onClick={() => setLimit((n) => n + 20)}>
          Show more reports
        </Button>
      )}
    </Modal>
  )
}

function TaxEstimate({ initial }: { initial: Domain }) {
  const [domain, setDomain] = useState(initial)
  const [sales, setSales] = useState('')
  const territory = territories[domain]
  const estimate = sales === '' ? null : estimateTax(domain, Number(sales))
  return (
    <div className="bo-tax-calculator">
      <h3 className="bo-line">
        <Calculator size={16} />
        Estimate NA/EU taxes
      </h3>
      <div className="bo-tax-inputs">
        <Select label="Territory" value={domain} onChange={(v) => setDomain(v as Domain)} options={domainOptions} />
        <Input
          label="Taxable scroll sales"
          value={sales}
          onChange={(e) => setSales(e.target.value)}
          min={0}
          step={1}
          type="number"
          placeholder="Enter quantity"
        />
        <div className="bo-grow" role="status">
          <small>Estimated payout</small>
          <strong>{estimate === null ? (sales ? 'Check quantity' : '—') : silver(estimate) + ' silver'}</strong>
        </div>
      </div>
      <small>
        {silver(territory.base)} base + {silver(territory.perScroll)} per eligible Marni’s Realm entry scroll. Exclude
        purchases by the ruler. Vacant territories collect no taxes.
      </small>
    </div>
  )
}

export default function EdanaLedger({ clock, now, filter }: { clock: Clock; now: number; filter: string }) {
  const feed = useBoard('edana-ledger')
  const [term, setTerm] = useState<number>()
  const [editor, setEditor] = useState(false)
  const [history, setHistory] = useState<Domain | null>(null)
  const checkedAt = Math.max(Math.floor(now / minute) * minute, feed.checked)
  const board = useMemo(
    () => ledgerBoard(clock.region, checkedAt, feed.entries, term),
    [clock.region, checkedAt, feed.entries, term],
  )
  const castle = board.castles.find((row) => row.domain === history)
  const selected = filter === 'all' ? undefined : (filter as Domain)
  return (
    <>
      <div className="bo-between bo-ledger-tools">
        <Select
          aria-label="Payout term"
          value={String(board.week)}
          onChange={(value) => setTerm(Number(value) === board.previous ? undefined : Number(value))}
          options={board.weeks.map((week) => ({
            value: String(week),
            label: (week === board.previous ? 'Previous · ' : 'Term · ') + contestDate.format(week),
          }))}
        />
        {board.week === board.previous && (
          <Button onClick={() => setEditor(true)}>
            <Plus size={15} />
            Report payout
          </Button>
        )}
      </div>
      <BoardStatusLine now={now} feed={feed} refreshLabel="Refresh Edana payouts" />
      <table className="data-table bo-ruler-table bo-ledger-table">
        <caption className="sr-only">Player reports and NA/EU reference rates by Edana territory</caption>
        <thead>
          <tr>
            <th scope="col">Domain</th>
            <th scope="col">Reported payout</th>
            <th scope="col">NA/EU base</th>
            <th scope="col">Scroll price · Tax</th>
            <th scope="col">
              <span className="sr-only">Payout history</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {board.castles
            .filter((row) => !selected || row.domain === selected)
            .map((row) => {
              const info = territories[row.domain]
              return (
                <tr key={row.domain}>
                  <th scope="row">
                    <strong>{row.domain}</strong>
                    <small>{info.name}</small>
                  </th>
                  <td>
                    <small className="bo-term-label">Reported payout</small>
                    {row.disputed ? (
                      <strong className="bo-caution">Reports differ</strong>
                    ) : row.payout === null ? (
                      <span className="muted">Unknown</span>
                    ) : (
                      <strong>{silver(row.payout)}</strong>
                    )}
                    {row.count > 0 && (
                      <small>
                        {row.count} {row.count === 1 ? 'player' : 'players'}
                      </small>
                    )}
                  </td>
                  <td>
                    <small className="bo-term-label">NA/EU base</small>
                    {silver(info.base, true)}
                  </td>
                  <td>
                    <small className="bo-term-label">Price · Tax</small>
                    {silver(info.price, true)} · {info.percent}%<small>{silver(info.perScroll)} per scroll</small>
                  </td>
                  <td className="bo-align-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={row.domain + ' payout history'}
                      onClick={() => setHistory(row.domain)}
                    >
                      <History size={15} />
                      Reports
                    </Button>
                  </td>
                </tr>
              )
            })}
        </tbody>
      </table>
      <TaxEstimate key={filter} initial={selected ?? 'Jordine'} />
      <div className="bo-between bo-week-foot">
        <span>
          Only previous terms are public. The ledger reads the latest 500 regional reports. Reference rates are from
          NA/EU.
        </span>
        <Source url={wiki(457)}>Throne of Edana guide</Source>
      </div>
      {editor && (
        <PayoutEditor feed={feed} initial={selected ?? ''} week={board.previous} close={() => setEditor(false)} />
      )}
      {castle && (
        <PayoutHistory castle={castle} clock={clock} feed={feed} week={board.week} close={() => setHistory(null)} />
      )}
    </>
  )
}
