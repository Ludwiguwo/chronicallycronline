import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import {
  Archive,
  ArchiveRestore,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  Film,
  PencilLine,
  Plus,
  Trash2,
  Video,
} from 'lucide-react'
import { Button, ItemIcon, Modal, Select } from '@/components/ui'
import { silver, shortDate } from '@/lib/format'
import { Metric } from '../shared'
import {
  type Log,
  type Result,
  states,
  outcomeNames,
  tap,
  transition,
  periods,
  changeLevel,
  type Outcome,
} from './journal'
import { isGrowth, type Ledger, type LedgerRow } from './ledger'
import { stoneUrl } from './alchemy'
import { luckLabel } from './luck'
import { itemCostUrl, startIndex, stageNames, startingGrades } from './items'
import { EstimateDetail, fmt, OptionalNumber, pct, qty, Silver, toOpts } from './Controls'
import { methodLabel, LevelEditor } from './LevelEditor'
import { PityCheck, GrowthDetails } from './Stones'
import { ClipDialog } from './JournalDialogs'
import { ChancePlot, ResultDetails, saving, savingTone } from './JournalStats'
import type { Lab } from './useLab'

type Update = (r: Result) => void
type View = 'plan' | 'actual' | 'clip'
function RecordControls({ row, update }: { row: LedgerRow; update?: Update }) {
  const { result: r, attempts, done, grade, pity, limit, plan } = row
  if (!update)
    return (
      <div className="ws-read">
        <strong>{attempts ? qty(attempts) + ' taps' : '—'}</strong> · {outcomeNames[r.state]}
        {r.state === 'repeat' && (
          <small>
            {r.failures} failed · {r.successes} succeeded · {r.pities} pities
          </small>
        )}
        {limit !== pity && <small>Historical pity · {pity}</small>}
      </div>
    )
  const ended = !!r.successes
  const eras = isGrowth(plan) ? [] : periods(plan.rule)
  const repeat = r.state === 'repeat'
  function amend(part: Partial<Result>) {
    update!(transition({ ...r, ...part }, pity, 'repeat'))
  }
  return (
    <div className="ws-record">
      <div className="ws-record-line">
        <OptionalNumber
          label={grade + ' attempts'}
          value={attempts || undefined}
          placeholder="Taps"
          disabled={repeat || r.state === 'pity'}
          max={done ? Math.max(1, pity) : pity || 1}
          onChange={(n) => update(transition(r, pity, !n ? 'blank' : ended || !pity ? 'success' : 'progress', n ?? 0))}
        />
        <Select
          aria-label={grade + ' outcome'}
          value={r.state}
          options={states
            .filter((s) => pity || !['progress', 'pity'].includes(s))
            .map((s) => ({ value: s, label: outcomeNames[s] }))}
          onChange={(s) => update(transition(r, pity, s as Outcome))}
        />
      </div>
      {repeat ? (
        <div className="ws-repeat">
          <label>
            Failed
            <OptionalNumber
              label={grade + ' failures'}
              value={r.failures}
              min={r.pities * pity}
              max={r.pities * pity + (r.successes - r.pities) * Math.max(0, pity - 1)}
              onChange={(n) => amend({ failures: n ?? 0 })}
            />
          </label>
          <label>
            Success
            <OptionalNumber
              label={grade + ' successes'}
              value={r.successes}
              min={1}
              max={1000}
              onChange={(n) => amend({ successes: n ?? 1 })}
            />
          </label>
          <label>
            Pities
            <OptionalNumber
              label={grade + ' pities'}
              value={r.pities}
              max={r.successes}
              disabled={!pity}
              onChange={(n) => amend({ pities: n ?? 0 })}
            />
          </label>
        </div>
      ) : (
        <div className="ws-taps">
          <Button
            size="sm"
            disabled={ended || r.failures >= pity}
            aria-label={grade + ' +Fail'}
            onClick={() => update(tap(r, pity, false))}
          >
            <Plus size={12} />
            Fail
          </Button>
          <Button
            size="sm"
            disabled={ended}
            aria-label={grade + ' +Success'}
            onClick={() => update(tap(r, pity, true))}
          >
            <Plus size={12} />
            Success
          </Button>
        </div>
      )}
      {eras.length > 1 && (
        <Select
          aria-label={grade + ' pity period'}
          value={String(pity)}
          options={eras.map((p) => ({ value: String(p.limit), label: p.label + ' · ' + p.limit }))}
          onChange={(n) => update(transition({ ...r, limit: +n === limit ? undefined : +n }, +n, r.state))}
        />
      )}
    </div>
  )
}
function Actual({ row, lab }: { row: LedgerRow; lab: Lab }) {
  const { odds, done, expected, pity, recorded, stackCost, spent, attempts, saved, luck, best, missing, fixed } = row
  return (
    <div className="stack">
      <div className="ws-grade-metrics">
        <Metric
          name={recorded ? 'Starting chance' : 'Planned chance'}
          detail={pity ? 'Pity at tap ' + (pity + 1) : 'Guaranteed'}
        >
          {pct(odds.chance, 4)}
        </Metric>
        <Metric name="Mean cost" detail={qty(odds.mean) + ' taps per success'}>
          {fmt(expected, true)}
          {missing.length ? '*' : ''}
        </Metric>
        <Metric name={done ? (saved < 0 ? 'Wasted' : 'Saved') : 'Spent so far'} accent>
          {done ? missing.length ? '—' : fmt(Math.abs(saved), true) : <Silver cost={spent} short />}
        </Metric>
      </div>
      {!!attempts && <EstimateDetail cost={spent} lab={lab} />}
      {!fixed && (
        <p className="enh-hint">
          {!recorded
            ? 'Enter actual FS to include this level in luck. Its silver comparison currently uses the plan.'
            : (done ? 'Stack consumed' : 'Stack held') +
              ' · ' +
              fmt(stackCost) +
              ' silver. Guaranteed attempts preserve the stack.'}
        </p>
      )}
      <p className="enh-hint">
        Only the direct materials for this grade count here. Stack value is shown separately. Recovery taps count when
        you record them on the earlier grade.
      </p>
      {luck ? (
        <ChancePlot luck={luck} />
      ) : (
        best && (
          <div className="lab-context">
            <strong>Best possible finish · {best.attempts} taps</strong>
            <span>
              {luckLabel(best)} · {pct(best.top)} within this many
            </span>
          </div>
        )
      )}
    </div>
  )
}
function Recommendation({ row, lab }: { row: LedgerRow; lab: Lab }) {
  const { plan, item } = row
  return isGrowth(plan) ? (
    <div className="stack">
      <div className="lab-context">
        Price to pity for this stone type
        <PityCheck lab={lab} type={item.stone!} r={plan} />
      </div>
      <GrowthDetails r={plan} lab={lab} />
      <Button asChild>
        <Link to={stoneUrl(item.stone!, plan.entry[0])}>Compare polishing materials</Link>
      </Button>
    </div>
  ) : (
    <>
      <p className="enh-hint">
        Updates all items on this ladder and the Costs calculator. Recorded attempts stay with this item.
      </p>
      <LevelEditor lab={lab} c={item.choice!} r={plan} item={item} short />
    </>
  )
}
function GradeRow({ row, update, view }: { row: LedgerRow; update?: Update; view: (v: View) => void }) {
  const { plan: p, grade, result: r, fixed, limit, recorded, luck, best, attempts, spent, odds, stackCost } = row
  const growth = isGrowth(p)
  const method = growth ? 'Stone' : methodLabel[p.method]
  const detail = growth
    ? p.essence + ' essence'
    : p.method === 'cron'
      ? qty(p.rule.crons) + ' Crons'
      : p.method === 'origin'
        ? '1 Origin crystal'
        : p.rule.quantity > 1
          ? p.rule.quantity + ' materials'
          : ''
  const src = growth ? 'Fixed rate' : p.rule.fixed ? 'Fixed rate' : p.baseFS + ' + ' + p.cry + ' + ' + (p.extra - p.cry)
  return (
    <tr>
      <th scope="row">
        {update ? (
          <Button
            variant="ghost"
            size="sm"
            aria-label={'Edit ' + grade + ' recommendation'}
            onClick={() => view('plan')}
          >
            {grade}
            <PencilLine size={12} />
          </Button>
        ) : (
          <b>{grade}</b>
        )}
        <small>
          {method} {detail && '· ' + detail}
        </small>
      </th>
      <td data-field="Planned FS">
        <b>{growth || fixed ? 'Fixed' : p.fs + ' FS'}</b>
        <small title="Base + Valks + permanent">{src}</small>
      </td>
      <td data-field="Chance">
        <b>{pct(p.chance)}</b>
        <small>{growth ? p.rate : p.rule.rate}% base</small>
      </td>
      <td data-field="Mean · pity">
        <b>{qty(p.mean)} taps</b>
        <small>{limit ? 'Pity ' + limit : 'Guaranteed'}</small>
      </td>
      <td data-field="Plan">
        <Silver cost={growth ? p.cost : p.level} short />
        <small>
          {(growth ? p.byPity : p.pityPricing) ? 'To pity' : !growth && p.custom ? qty(p.planned) + ' taps' : 'Average'}
        </small>
      </td>
      <td data-field="Actual FS" className="ws-actual">
        {fixed ? (
          <b>Fixed</b>
        ) : update ? (
          <OptionalNumber
            label={grade + ' actual FS'}
            value={r.fs}
            placeholder="FS"
            max={538}
            onChange={(fs) => update({ ...r, fs })}
          />
        ) : r.fs == null ? (
          '—'
        ) : (
          <b>{r.fs} FS</b>
        )}
        {recorded && <small>{pct(odds.chance)}</small>}
      </td>
      <td className="ws-actions" data-field="Outcome">
        <RecordControls row={row} update={update} />
      </td>
      <td data-field="Actual spend">
        <Button size="sm" variant="ghost" aria-label={grade + ' result details'} onClick={() => view('actual')}>
          {attempts ? <Silver cost={spent} short /> : 'Details'}
          <ChevronRight size={13} />
        </Button>
        {stackCost != null && <small>FS {fmt(stackCost, true)}</small>}
        {luck ? (
          <small className={luck.favorable ? 'lab-good' : 'lab-loss'}>{luckLabel(luck)}</small>
        ) : (
          best && attempts > 0 && <small>Best · {luckLabel(best)}</small>
        )}
      </td>
      <td data-field="Clip">
        {update || r.clip ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={(r.clip ? 'Watch ' : 'Attach ') + grade + ' clip'}
            onClick={() => view('clip')}
          >
            {r.clip ? <Film size={15} className="lab-gold" /> : <Video size={15} />}
          </Button>
        ) : (
          '—'
        )}
      </td>
    </tr>
  )
}

export function Bench({
  record,
  lab,
  change,
  remove,
}: {
  record: Ledger
  lab: Lab
  change?: (e: Log) => void
  remove?: () => void
}) {
  const { item, log, rows, totals } = record
  const [details, inspect] = useState(false)
  const [toggle, fold] = useState(false),
    [deleting, confirm] = useState(false)
  const [view, setView] = useState<{ grade: string; mode: View }>()
  const row = rows.find((r) => r.grade === view?.grade)
  const close = () => setView(undefined)
  const readOnly = !change
  const edit = (grade: string) => (change ? (r: Result) => change(changeLevel(log, grade, r)) : undefined)
  const start = startIndex(item, log.start)
  const heading = item.name + ' · ' + row?.grade
  const title = (
    <>
      <ItemIcon id={item.icon} size={43} />
      <span>
        <b>{item.name}</b>
        <small>
          {item.subtype} · {log.start} → {stageNames(item).at(-1)}
          {item.legacy ? ' · Removed' : ''}
          {log.archived ? ' · Archived ' + shortDate(log.archived, true) : ''}
        </small>
      </span>
    </>
  )
  return (
    <Collapsible.Root
      className="panel ws-card"
      open={readOnly ? !toggle : !log.collapsed}
      onOpenChange={(open) => (change ? change({ ...log, collapsed: !open }) : fold(!open))}
    >
      <div className="ws-item-head">
        {change && !remove ? (
          <div className="ws-name row">{title}</div>
        ) : (
          <Collapsible.Trigger asChild>
            <Button variant="ghost" className="ws-name" aria-label={'Toggle ' + item.name}>
              {title}
              <ChevronDown size={16} />
            </Button>
          </Collapsible.Trigger>
        )}
        <div className="ws-tags">
          <small>
            {totals.levels} / {rows.length} recorded
          </small>
          {!!totals.compared && <b className={savingTone(totals.saved)}>{saving(totals)}</b>}
          {totals.luck && <strong className="lab-gold">{luckLabel(totals.luck)}</strong>}
          {!!totals.attempts && (
            <Button
              size="icon"
              variant="ghost"
              title="Item results"
              aria-label={'Results for ' + item.name}
              onClick={() => inspect(true)}
            >
              <ChartNoAxesColumn size={17} />
            </Button>
          )}
        </div>
        {change && remove && (
          <div className="row">
            <Button
              size="icon"
              variant="ghost"
              aria-label={(log.archived ? 'Reopen ' : 'Archive ') + item.name}
              title={log.archived ? 'Reopen' : 'Archive'}
              onClick={() =>
                change({ ...log, archived: log.archived ? undefined : Date.now(), collapsed: !log.archived })
              }
            >
              {log.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={'Remove ' + item.name}
              title="Remove"
              onClick={() => confirm(true)}
            >
              <Trash2 size={16} />
            </Button>
          </div>
        )}
      </div>
      <Collapsible.Content>
        {change && remove && (
          <div className="ws-item-options">
            <span>Start at</span>
            <Select
              aria-label={item.name + ' starting grade'}
              value={log.start}
              options={toOpts(startingGrades(item))}
              onChange={(start) => change({ ...log, start })}
            />
            {item.stone ? (
              <Link className="enh-source" to={stoneUrl(item.stone)}>
                Alchemy Stones
              </Link>
            ) : (
              !item.legacy &&
              !!rows.length && (
                <Link className="enh-source" to={itemCostUrl(item, start)}>
                  Compare costs
                </Link>
              )
            )}
            {Object.keys(log.levels).some((k) => !rows.some((r) => r.grade === k)) && (
              <small>Earlier records are hidden. Lower the starting grade to see them.</small>
            )}
          </div>
        )}
        {rows.length ? (
          <div className="lab-scroll">
            <table className="lab-table data-table ws-table" aria-label={item.name + ' enhancement results'}>
              <thead>
                <tr>
                  {[
                    'Grade',
                    'Planned FS',
                    'Chance',
                    'Mean · pity',
                    'Budget',
                    'Actual FS',
                    'Attempts · outcome',
                    'Spent · luck',
                    'Clip',
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <GradeRow
                    key={r.grade}
                    row={r}
                    update={edit(r.grade)}
                    view={(mode) => setView({ mode, grade: r.grade })}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ws-item-options">
            No supported upgrades above {log.start}. {change && 'Choose an earlier starting grade to record attempts.'}
          </p>
        )}
      </Collapsible.Content>
      {details && (
        <Modal open onOpenChange={inspect} className="lab-detail-modal" title={item.name + ' · Results'}>
          <div className="stack">
            <ResultDetails summary={totals} />
          </div>
        </Modal>
      )}
      {deleting && (
        <Modal
          open
          title={'Remove ' + item.name + '?'}
          description="This removes this copy and all its attempts, including hidden levels and clips. Archive it to keep its results."
          onOpenChange={confirm}
        >
          <div className="row">
            <Button onClick={() => confirm(false)}>Cancel</Button>
            <Button variant="danger" onClick={remove}>
              Remove item
            </Button>
          </div>
        </Modal>
      )}
      {view &&
        row &&
        (view.mode === 'clip' ? (
          <ClipDialog
            title={heading}
            close={close}
            clip={row.result.clip}
            change={change ? (clip) => edit(row.grade)!({ ...row.result, clip }) : undefined}
          />
        ) : (
          <Modal open onOpenChange={close} title={heading} className="lab-detail-modal">
            {view.mode === 'plan' ? <Recommendation row={row} lab={lab} /> : <Actual row={row} lab={lab} />}
          </Modal>
        ))}
    </Collapsible.Root>
  )
}
