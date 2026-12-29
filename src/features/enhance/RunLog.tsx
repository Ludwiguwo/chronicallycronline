import { useState } from 'react'
import { CheckCircle2, CircleArrowDown, CircleX, Download, History, Trash2 } from 'lucide-react'
import { Button, Empty, Modal, Select, Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import { rankName } from './gear'
import { getEquipment } from './equipment'
import { GearIcon } from './items'
import { materials } from './prices'
import { HISTORY_LIMIT, type RecordEntry, type Totals } from './simulation'
import { Figure, Metric, More, percent } from './shared'
import { download } from '@/lib/download'
import { ReviewUpgrade } from './PlanTransfer'
import {
  defaultHistory,
  filterHistory,
  historyCSV,
  historyFilters,
  historyProtection,
  historyTargets,
  previousSetup,
  type HistoryFilter,
} from './history'
import type { Upgrade } from './planning'

function Outcome({ event }: { event: RecordEntry }) {
  if (event.success)
    return (
      <span className="enh-outcome enh-good">
        <CheckCircle2 size={15} />
        {event.guaranteed ? 'Anvil' : event.chance === 100 ? 'Safe' : 'Success'}
      </span>
    )
  return event.drop ? (
    <span className="enh-outcome enh-bad">
      <CircleArrowDown size={15} />
      Downgrade
    </span>
  ) : (
    <span className="enh-outcome enh-bad">
      <CircleX size={15} />
      Failed
    </span>
  )
}

export function RunLog({ entries, totals, clear }: { entries: RecordEntry[]; totals: Totals; clear: () => void }) {
  const [filter, setFilter] = useState<HistoryFilter>(defaultHistory)
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(25)
  const [review, showReview] = useState<Upgrade>()
  const targets = historyTargets(entries)
  const active = {
    ...filter,
    target: targets.some((t) => t.value === filter.target) ? filter.target : 'all',
    latest: filter.latest && !!entries[0]?.batchId,
  }
  function change(patch: Partial<HistoryFilter>) {
    setFilter({ ...active, ...patch })
    setCount(25)
  }
  const { matching, totals: shown, usage, odds } = filterHistory(entries, active)
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <section className="panel enh-reference">
      <div className="enh-section-head">
        <h2>
          <History size={18} />
          Attempt history
        </h2>
        {!!entries.length && (
          <div className="row">
            <Button
              size="sm"
              onClick={() => download('enhancement-history.csv', historyCSV(matching), 'text/csv;charset=utf-8')}
              disabled={!matching.length}
              title="Export matching attempts"
            >
              <Download size={15} />
              CSV
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
              <Trash2 size={15} />
              Clear all
            </Button>
          </div>
        )}
      </div>
      {!!totals.attempts && (
        <div className="enh-log-stats">
          <Metric name="Attempts">{silver(totals.attempts)}</Metric>
          <Metric name="Successes" detail={silver(totals.guaranteed) + ' via Ancient Anvil'}>
            {silver(totals.successes)}
          </Metric>
          <Metric name="Downgrades">{silver(totals.downgrades)}</Metric>
          <Metric name="Cron Stones">{silver(totals.crons)}</Metric>
          <Metric
            name="Durability lost"
            detail={
              silver(totals.fragments) + ' fragments' + (totals.copies ? ' · ' + silver(totals.copies) + ' copies' : '')
            }
          >
            {silver(totals.durability)}
          </Metric>
          <Metric name="Total silver" accent detail={totals.partial ? 'Partial price' : undefined}>
            <Figure n={totals.cost} partial={totals.partial} />
          </Metric>
        </div>
      )}
      {!!entries.length && (
        <div className="enh-log-filters">
          <Select
            value={active.target}
            options={targets}
            onChange={(target) => change({ target })}
            aria-label="Filter by upgrade"
          />
          <Select
            value={active.outcome}
            options={historyFilters}
            onChange={(outcome) => change({ outcome })}
            aria-label="Filter history"
          />
          <Select
            value={active.protection}
            options={historyProtection}
            onChange={(protection) => change({ protection })}
            aria-label="Filter by Cron use"
          />
          <Switch
            label="Latest batch"
            checked={active.latest}
            disabled={!entries[0]?.batchId}
            onChange={(latest) => change({ latest })}
          />
          <Button size="sm" variant="ghost" onClick={() => change(defaultHistory)}>
            All attempts
          </Button>
        </div>
      )}
      {!!matching.length && (
        <div className="enh-log-summary">
          <div className="row">
            <strong>{silver(matching.length)} matching</strong>
            <span>{shown.successes} succeeded</span>
            <span>{silver(shown.crons)} Crons</span>
            <span>
              <Figure n={shown.cost} partial={shown.partial} /> silver
            </span>
            {odds && (
              <span>
                {percent(odds.observed, 2)} success · {percent(odds.meanChance, 2)} mean chance on {odds.random} random
                rolls
              </span>
            )}
          </div>
          <More title="Materials used in matching attempts">
            <dl className="enh-list">
              {Object.entries(usage).map(([id, count]) => (
                <div key={id}>
                  <dt>{materials[id].name}</dt>
                  <dd>{silver(count)}</dd>
                </div>
              ))}
            </dl>
            <p className="enh-hint">
              Only the latest {HISTORY_LIMIT} retained attempts can be filtered. Rates exclude guaranteed rolls and do
              not predict future results.
            </p>
          </More>
        </div>
      )}
      {matching.length ? (
        <>
          <div className="table-scroll enh-table-wrap">
            <table className="data-table enh-table enh-history">
              <thead>
                <tr>
                  <th>Attempt</th>
                  <th>Target</th>
                  <th>Outcome</th>
                  <th>Odds</th>
                  <th>Stack</th>
                  <th>Agris</th>
                  <th>Crons</th>
                  <th>Durability</th>
                  <th>Silver</th>
                  <th>Rolled at</th>
                  <th>Setup</th>
                </tr>
              </thead>
              <tbody>
                {matching.slice(0, count).map((event) => {
                  const piece = getEquipment(event.gear)
                  const setup = previousSetup(event)
                  return (
                    <tr key={event.id}>
                      <th scope="row">#{event.id}</th>
                      <td>
                        <span className="enh-item-name">
                          <GearIcon piece={piece} size={26} />
                          {rankName(piece, event.rank)} {piece.name}
                        </span>
                      </td>
                      <td>
                        <Outcome event={event} />
                      </td>
                      <td>{percent(event.chance)}</td>
                      <td>
                        {event.stack} → {event.stackAfter}
                      </td>
                      <td>
                        {event.pity} → {event.pityAfter}
                      </td>
                      <td>{silver(event.cron)}</td>
                      <td>{event.durability ? '−' + event.durability : '—'}</td>
                      <td>
                        <Figure n={event.cost} partial={event.partial} />
                      </td>
                      <td>
                        {event.at ? (
                          <time dateTime={new Date(event.at).toISOString()}>{date.format(event.at)}</time>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {setup ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={'Review setup for attempt ' + event.id}
                            onClick={() => showReview(setup)}
                          >
                            Review
                          </Button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="enh-table-footer">
            <span>
              {Math.min(count, matching.length)} of {matching.length} attempts · Latest {HISTORY_LIMIT} retained. Totals
              include older rolls. {totals.partial && '* Excludes unpriced items at the time of the roll.'}
            </span>
            {matching.length > count && (
              <Button size="sm" onClick={() => setCount((n) => n + 25)}>
                Show more
              </Button>
            )}
          </div>
        </>
      ) : (
        <Empty
          title={entries.length ? 'No matching attempts' : 'No attempts yet'}
          description={
            entries.length
              ? 'Choose another history filter.'
              : 'Your rolls, material costs and stack changes will appear here.'
          }
        />
      )}
      {review && <ReviewUpgrade upgrade={review} close={() => showReview(undefined)} />}
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Clear attempt history?"
        description="This clears the saved rolls and totals for this region. Your settings, stacks, prices and Agris Essence stay as they are."
      >
        <div className="enh-footer-actions">
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              clear()
              setOpen(false)
              setFilter(defaultHistory)
              setCount(25)
            }}
          >
            Clear history
          </Button>
        </div>
      </Modal>
    </section>
  )
}
