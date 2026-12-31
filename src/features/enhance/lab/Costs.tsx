import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, ChevronRight, Copy, NotebookPen, PencilLine, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button, ItemIcon, Modal, Select, Switch, Empty } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { copyText } from '@/lib/clipboard'
import { silver } from '@/lib/format'
import { sessionSchema, totals, type Session } from '../../grind/session'
import { Metric, More, NumberField } from '../shared'
import { Workbench } from '../Workbench'
import { choiceOf, choices, costUrl, defaultChoice, ekletaPreset, gradeNumber, ruleKey, type Choice } from './catalog'
import { benchItems, itemForChoice, workshopUrl, type Item } from './items'
import { families, ladders } from './ladders'
import { choiceIcon, keysFor, equipmentChoice, resources } from './resources'
import { forecast, rangePrice, type Level, stepSettings, chancePercent, overPercent } from './cost'
import { weeklyPlan } from './weekly'
import { type Lab, useLab } from './useLab'
import { AddRange } from './Budget'
import { LevelEditor, methodLabel, StackLink } from './LevelEditor'
import {
  EstimateDetail,
  GlobalInputs,
  LabStatus,
  MarketLink,
  Missing,
  OptionalNumber,
  PricesButton,
  Silver,
  fmt,
  pct,
  qty,
  toOpts,
} from './Controls'

function Funding({ lab, cost }: { lab: Lab; cost: number }) {
  const [a] = useSaved<Session[]>('grind.sessions.1', []),
    [b] = useSaved<Session[]>('grind.sessions.2', [])
  const [c] = useSaved<Session[]>('grind.sessions.3', []),
    [d] = useSaved<Session[]>('grind.sessions.4', [])
  const [rate, setRate] = useState<number>()
  const { count, net } = useMemo(() => {
    const now = Date.now(),
      cutoff = now - 30 * 86400000
    const seen = new Set<string>()
    let seconds = 0,
      silver = 0
    for (const entry of [a, b, c, d].flat()) {
      const parsed = sessionSchema.safeParse(entry)
      if (!parsed.success) continue
      const r = parsed.data
      if (seen.has(r.id) || r.region !== lab.region || r.mode !== 'pve' || r.date < cutoff || r.date > now) continue
      const figures = totals(r)
      if (figures.unpriced) continue
      seen.add(r.id)
      seconds += r.seconds
      silver += figures.net
    }
    return { count: seen.size, net: seconds ? (silver * 3600) / seconds : 0 }
  }, [a, b, c, d, lab.region])
  const hourly = rate ?? net
  return (
    <div className="lab-context">
      <label className="ui-field">
        <span>Net silver per hour</span>
        <OptionalNumber
          max={999999999999}
          label="Net silver per hour"
          value={rate}
          placeholder={net > 0 ? fmt(net) : 'Enter a rate'}
          onChange={setRate}
        />
      </label>
      <span>
        {hourly > 0 ? (
          <>
            <b>{qty(cost / hourly)} grinding hours</b>
            <small>
              {rate != null
                ? 'Using your entered rate'
                : count +
                  (count === 1 ? ' priced session in ' : ' priced sessions in ') +
                  lab.region +
                  ' over the last 30 days'}
            </small>
          </>
        ) : (
          'Log a recent session or enter a rate.'
        )}
      </span>
      <Link to="/grind-tracker/user/summary" className="enh-source">
        Grind Tracker <ArrowRight size={14} />
      </Link>
    </div>
  )
}

function TimeBudget({ c, lab, from, to }: { c: Choice; lab: Lab; from: number; to: number }) {
  const [supply, setSupply] = useSaved('enhance.lab.week.' + c.family, c.family === 'edana' ? 5 : 10)
  const [weeks, setWeeks] = useState<number>()
  const { before, after, fastest, edits, budget } = useMemo(
    () => weeklyPlan(c, lab.ctx, from, to, supply, weeks ?? 0),
    [c, lab.ctx, from, to, supply, weeks],
  )
  function apply() {
    lab.setEdits(edits)
    toast.success('Weekly stacks applied')
    setWeeks(undefined)
  }
  return (
    <div className="lab-week">
      <div>
        <h2>
          <CalendarDays size={17} />
          {c.resource}
        </h2>
        <small>
          {qty(before.time)} needed
          {before.weeks ? ' · ' + before.weeks + ' weeks · fastest ' + fastest + ' weeks' : ' · Enter a weekly supply'}
        </small>
      </div>
      <NumberField label="Supply per week" max={99999} value={supply} onChange={setSupply} />
      <label className="ui-field">
        <span>Finish in weeks</span>
        <OptionalNumber
          label="Finish in weeks"
          value={weeks}
          min={1}
          placeholder={before.weeks ?? '—'}
          onChange={setWeeks}
        />
      </label>
      <Button
        disabled={!supply || !weeks || !before.weeks || weeks >= before.weeks || lab.loading || !!budget.missing.length}
        onClick={apply}
      >
        Update FS
      </Button>
      {!!weeks && !!supply && (
        <p className="enh-hint">
          {weeks < (fastest ?? 0) ? 'The requested deadline is too short. ' : ''}
          Preview · {after.weeks} weeks, {qty(after.time)} units and <Silver cost={budget} /> silver. Custom click
          budgets and pity choices are kept.
        </p>
      )}
    </div>
  )
}
function Row({ c, r, lab, open, market }: { c: Choice; r: Level; lab: Lab; open: () => void; market: number }) {
  const s = r.rule,
    changed = lab.edits[ruleKey(c, s)],
    rec = stepSettings(s, {}, lab.options)
  const listing = lab.listings[market + ':' + gradeNumber(c, s.index + 1)]
  const fixed = c.steps.every((x) => x.fixed)
  return (
    <tr className={changed ? 'enh-current' : ''}>
      <th scope="row">
        <Button variant="ghost" size="sm" onClick={open} aria-label={'Edit ' + s.target}>
          {s.target}
          <PencilLine size={12} />
        </Button>
        <span className="lab-mobile-spend" aria-hidden="true">
          <Silver cost={r.level} short />
        </span>
        {!!changed && <small>Edited</small>}
      </th>
      <td>
        <Button size="sm" variant="ghost" onClick={open}>
          {methodLabel[r.method]}
        </Button>
        {rec.method !== r.method && <small>Rec. {methodLabel[rec.method]}</small>}
      </td>
      {!fixed && (
        <td>
          {s.fixed ? (
            '—'
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={open}>
                {r.fs} FS
              </Button>
              <small>
                {r.baseFS} + {r.cry} + {lab.options.permanent}
              </small>
              {rec.fs !== r.fs && <small>Rec. {rec.fs}</small>}
            </>
          )}
        </td>
      )}
      <td>
        {s.crons ? (
          <>
            <span className={r.method !== 'cron' ? 'muted' : ''}>{silver(s.crons)}</span>
            {r.method !== 'cron' && <small>Unused</small>}
          </>
        ) : (
          '—'
        )}
      </td>
      <td>
        <strong>{chancePercent(s, r.fs).toFixed(4)}%</strong>
      </td>
      <td>
        {r.mean.toFixed(2)}
        {(r.custom || r.pityPricing) && <small>Budget {r.planned}</small>}
      </td>
      <td>
        {s.pity || '—'}
        {r.pityPricing && <small>Priced</small>}
      </td>
      <td>
        <Button variant="ghost" size="sm" onClick={open}>
          <Silver cost={r.level} />
          <ChevronRight size={12} />
        </Button>
        {!!s.time && (
          <small>
            {qty(r.level.time)} · {s.time} per try
          </small>
        )}
      </td>
      <td>
        <Silver cost={r.total} />
        {!!s.time && <small>{qty(r.total.time)} units</small>}
      </td>
      <td>{overPercent(r.over)}%</td>
      <td>{pct(r.pities)}</td>
      {!!market && (
        <td>
          {listing ? (
            <>
              <MarketLink id={lab.mode === 'region' ? market : undefined} sid={listing.sid}>
                {silver(listing.price)}
              </MarketLink>
              {listing.stock === 0 && <small>None listed</small>}
              {listing.min !== listing.max && (
                <small>
                  Grades {listing.min}–{listing.max}
                </small>
              )}
            </>
          ) : (
            '—'
          )}
        </td>
      )}
      {!fixed && <td>{!s.fixed && <StackLink c={c} lab={lab} r={r} />}</td>}
    </tr>
  )
}

const familyOptions = families.map((value) => ({ value, label: ladders[value].name }))
export function Costs({ id }: { id?: string }) {
  const [query] = useSearchParams()
  const ladder = choiceOf(id ?? query.get('family')) ?? defaultChoice
  const item = itemForChoice(ladder, query.get('item'))
  const c = equipmentChoice(ladder, item)
  const from = c.stages.includes(query.get('from') ?? '') ? c.stages.indexOf(query.get('from')!) : c.start
  const to = c.stages.includes(query.get('to') ?? '') ? c.stages.indexOf(query.get('to')!) : c.steps.length
  const market = item?.market ?? c.market
  const lab = useLab(keysFor(c), market ? [market] : [])
  return <CostPanel lab={lab} ladder={ladder} item={item} from={from} to={to} />
}

type PanelProps = {
  lab: Lab
  ladder: Choice
  item?: Item
  from: number
  to: number
  embedded?: {
    equipment: ReactNode
    change: (from: number, to: number) => void
  }
}

// The planner supplies the selected equipment and its pricing context.
// It uses the same range, level editor, recovery math and price overrides.
export function CostPanel({ lab, ladder, item, from, to, embedded }: PanelProps) {
  const [query] = useSearchParams()
  const navigate = useNavigate()
  const variants = choices.filter((x) => x.family === ladder.family)
  const items = benchItems.filter((i) => i.choice === ladder)
  const c = equipmentChoice(ladder, item)
  const market = item?.market ?? c.market
  const [step, setStep] = useState<number>()
  const [fund, setFund] = useState(false)
  const [breakdown, setBreakdown] = useState(false)
  const rows = useMemo(() => forecast(c, lab.ctx), [c, lab.ctx])
  const selected = rows.slice(from, Math.max(to, from)),
    has = !!selected.length
  const changes = c.steps.filter((r) => lab.edits[ruleKey(c, r)])
  const cost = rangePrice(rows, from, to, lab.ctx.book)
  const cumulative = to ? rows[to - 1].total : undefined
  const fixed = c.steps.every((s) => s.fixed)
  const base = lab.ctx.book[c.base]
  const basis = resources[c.base]
  const target = lab.listings[market + ':' + gradeNumber(c, to)]
  const includesBase = ['break', 'manos'].includes(c.steps[0].failure)
  const scratch =
    !cumulative?.missing.length && cumulative && (base != null || includesBase)
      ? cumulative.total + (includesBase ? 0 : base!)
      : undefined
  const source = query.get('return')
  const back =
    source && /^\/(?:character|market|cron-stones-cost)(?:\/|\?|$)[a-zA-Z0-9._?=&%/-]*$/.test(source) ? source : null
  const context: Record<string, string> = {}
  for (const key of ['class', 'slot']) {
    const value = query.get(key)
    if (value && /^[a-zA-Z0-9 ._-]{1,48}$/.test(value)) context[key] = value
  }
  const endpoint = costUrl(c, from, to, item ? { item: item.id } : {})
  function choose(choice: Choice, start = choice.start, goal = choice.steps.length, preferred?: string) {
    const params: Record<string, string> = {}
    if (preferred) params.item = preferred
    if (back) params.return = back
    if (preferred && preferred === item?.id) Object.assign(params, context)
    setStep(undefined)
    if (embedded) return embedded.change(start, goal)
    navigate(costUrl(choice, start, goal, params), { replace: true, preventScrollReset: true })
  }
  function reset() {
    lab.setEdits((prev) => {
      const next = { ...prev }
      for (const rule of c.steps) delete next[ruleKey(c, rule)]
      return next
    })
  }
  function higher() {
    lab.setEdits((prev) => {
      const next = { ...prev }
      for (const rule of c.steps) {
        const key = ruleKey(c, rule)
        next[key] = { ...prev[key], fs: ekletaPreset[rule.index], valks: true }
      }
      return next
    })
  }
  const last = rows[step ?? -1]
  const copyRange = (
    <Button
      size="icon"
      aria-label="Copy range link"
      onClick={() =>
        copyText(location.origin + endpoint, 'Range link copied without personal settings or planner links.')
      }
    >
      <Copy size={16} />
    </Button>
  )
  return (
    <>
      {!embedded && (
        <Workbench tab="costs">
          {copyRange}
          <PricesButton lab={lab} />
        </Workbench>
      )}
      {!embedded && back && (
        <Link className="enh-source" to={back}>
          ← Return to{' '}
          {back.startsWith('/market') ? 'Market' : back.startsWith('/character') ? 'Gear Planner' : 'Cron Stone Cost'}
        </Link>
      )}
      <section className="panel enh-section lab-picker">
        <div className="lab-form">
          {embedded ? (
            embedded.equipment
          ) : (
            <>
              <Select
                label="Enhancing item"
                value={c.family}
                options={familyOptions}
                onChange={(v) => choose(choiceOf(v)!)}
              />
              {variants.length > 1 && (
                <Select
                  label="Variant"
                  value={c.id}
                  options={variants.map((v) => ({ label: v.subtype, value: v.id }))}
                  onChange={(v) => choose(choiceOf(v)!, from, to)}
                />
              )}
              {items.length > 1 && item && (
                <Select
                  label="Equipment"
                  value={item.id}
                  options={items.map((i) => ({
                    label: i.name + (i.subtype.endsWith('Evasion') ? ' · Evasion' : ''),
                    value: i.id,
                  }))}
                  onChange={(v) => choose(c, from, to, v)}
                />
              )}
            </>
          )}
          <Select
            label="Starting level"
            value={c.stages[from]}
            options={toOpts(c.stages)}
            onChange={(v) => choose(c, c.stages.indexOf(v), to, item?.id)}
          />
          <Select
            label="Goal level"
            value={c.stages[to]}
            options={toOpts(c.stages)}
            onChange={(v) => choose(c, from, c.stages.indexOf(v), item?.id)}
          />
        </div>
        <div className="lab-summary">
          <div className="lab-title-row">
            <ItemIcon id={item?.icon ?? choiceIcon(c)} name={item?.name ?? c.label} size={48} />
            <div>
              <h2>{item?.name ?? c.label}</h2>
              <small>
                {c.stages[from]} → {c.stages[to]} · {selected.length} upgrade{selected.length === 1 ? '' : 's'}
              </small>
            </div>
          </div>
          <Metric name="Selected range" accent detail={silver(cost.total) + ' silver'}>
            <Silver short cost={cost} />
          </Metric>
          <Metric name={'Base → ' + c.stages[to]} detail="Cumulative upgrades">
            {cumulative ? <Silver cost={cumulative} short /> : '0'}
          </Metric>
          <Metric
            name={basis.grade ? 'PEN Blackstar basis' : 'Base item'}
            detail={
              includesBase
                ? 'Included in PRI'
                : lab.mode === 'example' && basis.sampleKey
                  ? 'EU family example'
                  : scratch != null
                    ? 'From scratch · ' + fmt(scratch, true)
                    : 'Quoted separately'
            }
          >
            <MarketLink id={lab.mode === 'region' ? basis.item : undefined} sid={lab.sources[c.base]?.listed?.sid}>
              {fmt(base, true)}
            </MarketLink>
          </Metric>
        </div>
        <div className="enh-section-head">
          <div className="row">
            {item && (
              <Button asChild variant="primary">
                <Link to={workshopUrl(item, from)}>
                  <NotebookPen size={15} />
                  Track this item
                </Link>
              </Button>
            )}
            {embedded && copyRange}
            <AddRange choice={c} from={from} to={to} rows={rows} lab={lab} item={item} />
            <Button disabled={!has} onClick={() => setBreakdown(true)}>
              Range breakdown
            </Button>
          </div>
          <LabStatus lab={lab} />
        </div>
        <Missing ids={cost.missing} lab={lab} />
        <More title="Cron source, bonuses and stack pricing">
          <GlobalInputs lab={lab} />
        </More>
        {c.resource && has && <TimeBudget key={c.id + from + ':' + to} c={c} lab={lab} from={from} to={to} />}
      </section>
      <section className="panel enh-section">
        <div className="enh-section-head">
          <h2>Upgrade costs</h2>
          <div className="row">
            {c.family === 'ekleta' && (
              <Button size="sm" onClick={higher}>
                Use my failstacks
              </Button>
            )}
            <Button size="sm" disabled={!changes.length} onClick={reset}>
              <RotateCcw size={14} />
              Reset all
            </Button>
          </div>
        </div>
        {changes.length > 0 && (
          <div className="lab-context">
            <span>Edited levels · {changes.map((r) => r.target).join(', ')}</span>
            <small>These settings apply in Upgrade Path and the Workshop.</small>
          </div>
        )}
        {has ? (
          <>
            <div className="lab-scroll" role="region" tabIndex={0} aria-label="Enhancement levels">
              <table className="data-table enh-table lab-table">
                <thead>
                  <tr>
                    <th>Level</th>
                    <th>Click</th>
                    {!fixed && <th>FS & Valks</th>}
                    <th>Crons / try</th>
                    <th>Chance</th>
                    <th>Mean tries</th>
                    <th>Pity</th>
                    <th>Level cost</th>
                    <th>Cumulative</th>
                    <th>Over mean</th>
                    <th>Pity odds</th>
                    {!!market && <th>Market</th>}
                    {!fixed && <th>Base stack</th>}
                  </tr>
                </thead>
                <tbody>
                  {selected.map((r) => (
                    <Row key={r.rule.target} r={r} c={c} lab={lab} open={() => setStep(r.rule.index)} market={market} />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="enh-section-head">
              <small className="enh-hint">
                Open a level to edit it or inspect materials. Cumulative values start at Base.
              </small>
              <div className="lab-total">
                {c.stages[from]} → {c.stages[to]}{' '}
                <b>
                  <Silver cost={cost} /> silver
                </b>
              </div>
            </div>
            {c.stages[1] === '+8' && <p className="enh-hint">Cost data starts at +8. Earlier levels are excluded.</p>}
            {c.family === 'ekleta' && (
              <p className="enh-hint">
                Use my failstacks applies a higher-stack preset to conserve Shardstones. You can edit the levels
                individually.
              </p>
            )}
            {target && (
              <div className="lab-context">
                <span>
                  <MarketLink id={lab.mode === 'region' ? market : undefined} sid={target.sid}>
                    Buy {c.stages[to]} for {silver(target.price)}
                  </MarketLink>{' '}
                  ·{' '}
                  {lab.mode === 'example'
                    ? 'EU example'
                    : target.stock == null
                      ? 'Stock unknown'
                      : target.stock
                        ? silver(target.stock) + ' listed'
                        : 'None listed'}
                </span>
                {!cost.missing.length && (
                  <strong>
                    {target.price === cost.total
                      ? 'Same price'
                      : (target.price > cost.total ? 'Enhancing' : 'Buying') +
                        ' costs ' +
                        fmt(Math.abs(target.price - cost.total)) +
                        ' less'}
                    {from || !includesBase ? ' if you own ' + c.stages[from] : ''}
                  </strong>
                )}
                {scratch != null && scratch !== cost.total && (
                  <small>From scratch · {fmt(scratch)} silver including the base item.</small>
                )}
                {target.min !== target.max && (
                  <small>
                    Market group {target.min}–{target.max}. Check the exact grade before buying.
                  </small>
                )}
              </div>
            )}
            <Switch
              disabled={!!cost.missing.length}
              checked={fund && !cost.missing.length}
              label="Estimate grinding hours"
              onChange={setFund}
            />
            {fund && !cost.missing.length && <Funding cost={cost.total} lab={lab} />}
          </>
        ) : (
          <Empty
            title="No upgrades in this range"
            description="Choose a goal above the owned grade to estimate the next steps."
          />
        )}
      </section>
      <Modal
        title={(item?.name ?? c.label) + ' · ' + (last?.rule.target ?? '')}
        className="lab-detail-modal"
        open={!!last}
        onOpenChange={(v) => {
          if (!v) setStep(undefined)
        }}
      >
        {last && <LevelEditor c={c} lab={lab} r={last} item={item} />}
      </Modal>
      <Modal
        title={'Range breakdown · ' + c.stages[from] + ' → ' + c.stages[to]}
        open={breakdown}
        onOpenChange={setBreakdown}
      >
        <div className="stack">
          <EstimateDetail lab={lab} cost={cost} />
          <p className="enh-hint">
            Includes expected replacements and repairs.{' '}
            {!from && includesBase
              ? 'The PRI step includes the base materials.'
              : 'The price of the item you start with is excluded.'}
          </p>
        </div>
      </Modal>
    </>
  )
}
