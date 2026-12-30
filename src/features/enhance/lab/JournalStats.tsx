import { useMemo, useState } from 'react'
import { BarChart, Bar, Tooltip, XAxis, YAxis, ResponsiveContainer } from 'recharts'
import { ChartNoAxesColumn, ChevronRight, Filter } from 'lucide-react'
import { Button, Check, ItemIcon, Modal } from '@/components/ui'
import { silver } from '@/lib/format'
import { Metric } from '../shared'
import { scoped } from './journal'
import { summarize, type Ledger, type Summary } from './ledger'
import { luckLabel, type Luck } from './luck'
import { qty, pct } from './Controls'

const diff = (n: number, d: number) =>
  d ? qty((Math.abs(n - d) / d) * 100) + '% ' + (n > d ? 'above' : n < d ? 'below' : 'from') + ' average' : ''
export const saving = (s: Summary) =>
  s.compared ? silver(Math.abs(s.saved), true) + (s.saved < 0 ? ' wasted' : ' saved') : '—'
export const savingTone = (n: number) => (n < 0 ? 'lab-loss' : n > 0 ? 'lab-good' : '')
export function ChancePlot({ luck: l }: { luck: Luck }) {
  const oneIn = l.tail > 0 ? 1 / l.tail : Infinity
  const chart = l.bins.map((bin) => ({
    ...bin,
    label: bin.end === bin.x ? String(bin.x) : bin.x + '–' + bin.end,
    fill:
      bin.x <= l.attempts && l.attempts <= bin.end
        ? 'var(--gold)'
        : bin.end >= l.low && bin.x <= l.high
          ? 'var(--blue)'
          : 'var(--muted)',
  }))
  return (
    <div className="stack">
      <div className="ws-grade-metrics">
        <Metric name={luckLabel(l)} accent>
          {l.attempts.toLocaleString()} taps
        </Metric>
        <Metric name="Expected attempts">{qty(l.mean)}</Metric>
        <Metric name="16th–84th percentile" detail={pct(l.typical) + ' of results'}>
          {qty(l.low)}–{qty(l.high)}
        </Metric>
      </div>
      <p className="enh-hint">
        {l.attempts < l.low
          ? 'You finished unusually early.'
          : l.attempts > l.high
            ? 'This took more taps than most runs.'
            : 'Your result is within the usual range.'}{' '}
        {l.tail < 1 && (
          <>
            {oneIn < 1e10 ? 'About 1 in ' + qty(Math.round(oneIn)) : 'Fewer than 1 in 10 billion'} runs finish in{' '}
            {l.attempts} {l.attempts === 1 ? 'attempt' : 'attempts'} or {l.favorable ? 'fewer' : 'more'}.
          </>
        )}
      </p>
      <div
        className="ws-plot"
        role="img"
        aria-label={
          'Chance of each finish from ' +
          l.bins[0]?.x +
          ' to ' +
          l.bins.at(-1)?.end +
          ' attempts. Your result is ' +
          l.attempts +
          '.'
        }
      >
        <ResponsiveContainer width="100%" height={185}>
          <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <XAxis
              dataKey="label"
              fontSize={11}
              minTickGap={18}
              stroke="var(--muted)"
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              width={47}
              fontSize={11}
              stroke="var(--muted)"
              axisLine={false}
              tickLine={false}
              tickFormatter={(p) => qty(Number(p) * 100) + '%'}
            />
            <Tooltip
              cursor={{ fill: 'var(--surface-3)' }}
              contentStyle={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              formatter={(n) => [pct(Number(n), 3), 'Probability']}
              labelFormatter={(s) => s + ' attempts'}
            />
            <Bar dataKey="p" isAnimationActive={false} maxBarSize={40} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <dl className="enh-list">
        <div>
          <dt>Top · at most {qty(l.attempts)}</dt>
          <dd>{pct(l.top)}</dd>
        </div>
        <div>
          <dt>Exactly {qty(l.attempts)}</dt>
          <dd>{pct(l.mass)}</dd>
        </div>
        <div>
          <dt>Bottom · at least {qty(l.attempts)}</dt>
          <dd>{pct(l.bottom)}</dd>
        </div>
      </dl>
      <p className="enh-hint">
        Both tails include ties. Gold marks your result and blue shows the usual range.{' '}
        {l.approximate
          ? 'This large history uses a normal approximation with a continuity correction.'
          : 'The distribution includes a guaranteed last attempt at each pity limit.'}
      </p>
    </div>
  )
}
export function ItemChecks({
  list,
  ids,
  set,
  limit = list.length,
}: {
  list: Ledger[]
  ids: string[]
  set: (ids: string[]) => void
  limit?: number
}) {
  return (
    <>
      <div className="enh-section-head">
        <small>
          {ids.length} of {list.length} selected
        </small>
        <div className="row">
          <Button size="sm" onClick={() => set(list.slice(0, limit).map((r) => r.id))}>
            {limit < list.length ? 'First ' + limit : 'All'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => set([])}>
            Clear
          </Button>
        </div>
      </div>
      <div className="ws-checks">
        {list.map(({ id, item, totals, log }, i) => (
          <Check
            key={id}
            checked={ids.includes(id)}
            onChange={(v) => set(v ? [...ids, id] : ids.filter((s) => s !== id))}
            disabled={ids.length >= limit && !ids.includes(id)}
            label={
              <span className="lab-title-row">
                <ItemIcon id={item.icon} size={30} />
                <span>
                  {item.name}
                  <small>
                    #{i + 1} · from {log.start} · {qty(totals.attempts)} taps {log.archived ? '· Archived' : ''}
                  </small>
                </span>
              </span>
            }
          />
        ))}
      </div>
    </>
  )
}
export function ResultDetails({ summary: s }: { summary: Summary }) {
  const { luck } = s
  return (
    <>
      {luck ? (
        <ChancePlot luck={luck} />
      ) : (
        <p className="enh-hint">
          Finish a level and enter your stack to see its luck. Fixed chances qualify automatically.
        </p>
      )}
      <dl className="enh-list">
        <div>
          <dt>Levels recorded</dt>
          <dd>
            {qty(s.levels)} · {qty(s.resolved)} complete
          </dd>
        </div>
        <div>
          <dt>All attempts</dt>
          <dd>{qty(s.attempts)}</dd>
        </div>
        <div>
          <dt>Completed attempts</dt>
          <dd>{qty(s.recorded)}</dd>
        </div>
        <div>
          <dt>Pities</dt>
          <dd>{qty(s.pities)}</dd>
        </div>
        {luck && (
          <div>
            <dt>Attempt difference</dt>
            <dd>{diff(luck.attempts, luck.mean)}</dd>
          </div>
        )}
        <div>
          <dt>Eligible successes</dt>
          <dd>{qty(s.eligible)}</dd>
        </div>
        <div>
          <dt>Spent at current prices</dt>
          <dd>{s.compared ? silver(s.spent) : '—'}</dd>
        </div>
        <div>
          <dt>Expected silver</dt>
          <dd>{s.compared ? silver(s.expected) : '—'}</dd>
        </div>
        <div>
          <dt>{s.saved < 0 ? 'Extra spent' : 'Silver saved'}</dt>
          <dd className={savingTone(s.saved)}>{s.compared ? silver(Math.abs(s.saved)) : '—'}</dd>
        </div>
        {s.expected > 0 && (
          <div>
            <dt>Cost difference</dt>
            <dd>{diff(s.spent, s.expected)}</dd>
          </div>
        )}
      </dl>
      {s.resolved > s.compared && (
        <small className="lab-gold">
          Missing prices exclude {s.resolved - s.compared} of {s.resolved} completed levels from the silver comparison.
        </small>
      )}
      <p className="enh-hint">
        Luck combines all completed results with known odds. Silver uses actual FS when entered, otherwise the plan. It
        excludes stack costs, incomplete prices and unfinished levels. Each recorded downgrade recovery counts at its
        own grade.
      </p>
    </>
  )
}
export function JournalStats({ list }: { list: Ledger[] }) {
  const [dialog, open] = useState(''),
    [selection, select] = useState<string[]>([])
  const chosen = useMemo(() => scoped(list, selection), [list, selection])
  const ids = selection.filter((id) => list.some((l) => l.id === id))
  const s = useMemo(() => summarize(chosen.flatMap((l) => l.rows)), [chosen]),
    luck = s.luck
  return (
    <section className="panel enh-section ws-stats">
      <div className="enh-section-head">
        <h2>
          <ChartNoAxesColumn size={18} />
          Results
        </h2>
        <div className="row">
          <Button size="sm" onClick={() => open('filter')}>
            <Filter size={14} />
            {ids.length ? 'Items ' + ids.length + ' / ' + list.length : 'Choose items'}
          </Button>
          <Button size="sm" onClick={() => open('details')}>
            Breakdown
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
      <div className="ws-summary">
        <Metric
          name="Items"
          detail={
            s.levels +
            (s.levels === 1 ? ' level' : ' levels') +
            ' · ' +
            s.pities +
            (s.pities === 1 ? ' pity' : ' pities')
          }
        >
          {chosen.length}
        </Metric>
        <Metric name="All attempts" detail={s.resolved + (s.resolved === 1 ? ' completed level' : ' completed levels')}>
          {qty(s.attempts)}
        </Metric>
        <Metric
          name="Compared attempts"
          detail={
            luck ? 'Expected ' + qty(luck.mean) + ' · ' + diff(luck.attempts, luck.mean) : 'Add FS for variable odds'
          }
        >
          {luck ? qty(luck.attempts) : '—'}
        </Metric>
        <Metric name="Silver spent" detail={s.compared ? 'Expected ' + silver(s.expected, true) : 'Completed levels'}>
          {s.compared ? silver(s.spent, true) : '—'}
        </Metric>
        <Metric name={s.saved < 0 ? 'Silver wasted' : 'Silver saved'} detail={diff(s.spent, s.expected)}>
          <span className={savingTone(s.saved)}>{s.compared ? silver(Math.abs(s.saved), true) : '—'}</span>
        </Metric>
        <Metric
          name="Luck"
          accent
          detail={luck ? 'Usual range ' + qty(luck.low) + '–' + qty(luck.high) : 'No eligible results'}
        >
          {luckLabel(luck)}
        </Metric>
      </div>
      {s.missing.length > 0 && (
        <small className="lab-gold">
          Silver totals exclude {s.resolved - s.compared} completed {s.resolved - s.compared === 1 ? 'level' : 'levels'}{' '}
          with missing prices.
        </small>
      )}
      {dialog === 'filter' && (
        <Modal
          open
          title="Choose items"
          description="This filters results only. Clear your selection to include every item, including archived ones."
          onOpenChange={() => open('')}
        >
          <ItemChecks list={list} ids={ids} set={select} />
          <Button variant="primary" onClick={() => open('')}>
            Done
          </Button>
        </Modal>
      )}
      {dialog === 'details' && (
        <Modal open className="lab-detail-modal" title="Results breakdown" onOpenChange={() => open('')}>
          <div className="stack">
            <ResultDetails summary={s} />
            <div className="lab-ledger">
              {chosen.map((r) => (
                <div key={r.id}>
                  <ItemIcon id={r.item.icon} size={30} />
                  <div>
                    {r.item.name}
                    <small>
                      {r.log.start} · {qty(r.totals.attempts)} taps
                    </small>
                  </div>
                  <strong>
                    {luckLabel(r.totals.luck)}
                    <small>{saving(r.totals)}</small>
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
