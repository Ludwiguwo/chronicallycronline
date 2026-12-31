import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, ClipboardCopy, Package, Route, Settings2 } from 'lucide-react'
import { Button, ItemIcon, Switch, Tabs, Select, Empty } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { copyText } from '@/lib/clipboard'
import { silver } from '@/lib/format'
import { Metric, More, NumberField } from '../shared'
import { Workbench } from '../Workbench'
import { StackSources, TryStack } from '../StackTools'
import { stackExchanges, stackItems, type StackPriceId, type ItemAccess } from '../stack'
import { ruleKey, choiceOf } from './catalog'
import {
  defaultRequest,
  essences,
  maximumReach,
  stackInputs,
  stackRoute,
  type StackRequest,
  type StackSegment,
  type Splittable,
  type StackControls,
  type SourceChoice,
} from './stackCost'
import { blackstarQuote, stepSettings } from './cost'
import { stackKeys, resourceName, resourceIcon } from './resources'
import { useLab, type Lab } from './useLab'
import { LabStatus, OptionalNumber, PricesButton, qty, fmt } from './Controls'

const bands: Record<StackPriceId, string> = {
  black: '0–45',
  despair: '50–100',
  primordial: '110–200',
  faint: '100–300',
  origin: '100–300',
  refined: '100–300',
  dim: '100–300',
  resplendent: '300–350',
}
const strategies = [
  { value: 'silver', label: 'Lowest spend' },
  { value: 'actions', label: 'Fewest actions' },
]
const purchase = [
  { value: 'buy', label: 'Buy as needed' },
  { value: 'owned', label: 'Owned only' },
  { value: 'skip', label: 'Exclude' },
]
const routeOptions = [
  { value: 'cheapest', label: 'Cheapest' },
  { value: 'essences', label: 'Essences only' },
  { value: 'whole', label: 'Whole only' },
]

function grouped(rows: StackSegment[]) {
  const groups: StackSegment[] = []
  for (const s of rows) {
    const last = groups.at(-1)
    if (last && last.to === s.from && last.item === s.item && s.unit === last.unit) {
      last.count += s.count
      last.to = s.to
      last.cost += s.cost
      last.owned = (last.owned ?? 0) + (s.owned ?? 0)
    } else groups.push({ ...s })
  }
  return groups
}
function Sources({ lab, req, change }: { lab: Lab; req: StackRequest; change: (r: Partial<StackRequest>) => void }) {
  const {
    controls: o,
    setControls,
    ctx: { book },
  } = lab
  function adjust(v: StackControls) {
    setControls({ ...o, ...v })
  }
  const { prices, sources } = stackInputs(book, o)
  return (
    <section className="panel enh-section">
      <div className="enh-section-head">
        <h2>
          <Settings2 size={18} />
          Stack materials
        </h2>
        <PricesButton lab={lab} label="Edit unit prices" compact />
      </div>
      <div className="lab-stack-sources">
        {stackItems.map((id) => {
          const dim = id === 'dim'
          const enabled = dim ? !!o.useDim : !o.skip?.includes(id)
          const part = Object.hasOwn(essences, id) ? essences[id as Splittable] : undefined
          const split = id as Splittable
          return (
            <div key={id} className="lab-stack-source" data-off={!enabled || undefined}>
              <div className="lab-title-row">
                <ItemIcon id={resourceIcon(id)} size={33} name={resourceName(id)} />
                <div>
                  <strong>{resourceName(id)}</strong>
                  <small>
                    FS {bands[id]} · {dim ? 'Event item' : fmt(book[id]) + ' each'}
                  </small>
                </div>
                <Switch
                  aria-label={'Availability of ' + resourceName(id)}
                  checked={enabled}
                  onChange={(v) =>
                    dim
                      ? adjust({ useDim: v, dimCount: o.dimCount ?? 1 })
                      : adjust({
                          skip: v ? o.skip?.filter((k) => k !== id) : [...(o.skip ?? []), id],
                          ...(!v && id === 'resplendent' ? { forceResplendent: false } : {}),
                        })
                  }
                />
              </div>
              {enabled && (
                <>
                  {part && (
                    <div className="lab-choice-row">
                      <div>
                        <small>4 × {resourceName(part)}</small>
                        <strong>{book[part] == null ? 'Unpriced' : silver(book[part]! * 4)}</strong>
                        <small>
                          {prices[id] == null
                            ? 'Missing quote'
                            : sources[split]
                              ? 'Using essences'
                              : 'Using whole items'}
                        </small>
                      </div>
                      <Select
                        aria-label={resourceName(id) + ' source'}
                        options={routeOptions}
                        value={o.source?.[split] ?? 'cheapest'}
                        onChange={(v) => adjust({ source: { ...o.source, [id]: v as SourceChoice } })}
                      />
                    </div>
                  )}
                  {dim ? (
                    <NumberField
                      label="Event items per stack"
                      buttons
                      max={200}
                      value={o.dimCount ?? 0}
                      onChange={(dimCount) => adjust({ dimCount })}
                    />
                  ) : id === 'resplendent' ? (
                    <Switch
                      label="Use for all of 300–350"
                      checked={!!o.forceResplendent}
                      onChange={(forceResplendent) => adjust({ forceResplendent })}
                    />
                  ) : (
                    ['origin', 'faint', 'refined'].includes(id) && (
                      <div className="lab-choice-row">
                        <span>At most per stack</span>
                        <OptionalNumber
                          label={resourceName(id) + ' per stack limit'}
                          placeholder="Any"
                          max={200}
                          value={o.limits?.[id]}
                          onChange={(n) => {
                            const limits = { ...o.limits }
                            if (n == null) delete limits[id]
                            else limits[id] = n
                            adjust({ limits })
                          }}
                        />
                      </div>
                    )
                  )}
                </>
              )}
            </div>
          )
        })}
      </div>
      <More title="Owned stock and purchase rules">
        <p className="enh-hint">
          Only the first route can spend your stock. A lost stack is replaced at current prices. This estimate never
          deducts inventory.
        </p>
        <div className="lab-stock">
          {stackItems
            .filter((id) => id !== 'dim')
            .map((id) => (
              <div key={id}>
                <span>{resourceName(id)}</span>
                <NumberField
                  label={'Owned ' + resourceName(id)}
                  hideLabel
                  max={99999}
                  value={req.stock[id] ?? 0}
                  onChange={(v) => change({ stock: { ...req.stock, [id]: v } })}
                />
                <Select
                  aria-label={resourceName(id) + ' purchase rule'}
                  value={req.access[id] ?? 'buy'}
                  options={purchase}
                  onChange={(v) => change({ access: { ...req.access, [id]: v as ItemAccess } })}
                />
              </div>
            ))}
        </div>
      </More>
      <More title="Direct exchanges from zero">
        <div className="lab-exchanges">
          {stackExchanges.map((x) => (
            <div key={x.stack}>
              <b>+{x.stack}</b>
              <small>
                {x.count} × {resourceName(x.item)}
              </small>
              <strong>{fmt(book[x.item] == null ? undefined : book[x.item]! * x.count)}</strong>
            </div>
          ))}
        </div>
      </More>
    </section>
  )
}

export function Failstacks() {
  const prices = useLab(stackKeys)
  const [query, setQuery] = useSearchParams(),
    navigate = useNavigate()
  const [saved, setSaved] = useSaved<StackRequest>('enhance.optimizer', defaultRequest)
  const [combine, setCombine] = useState(true)
  const [roundUp, setRoundUp] = useState(false)
  const req = { ...defaultRequest, ...saved }
  const oldDim = req.access.dim !== 'skip' ? Math.min(200, req.stock.dim ?? 0) : 0
  const prefs = useMemo(
    () =>
      oldDim && prices.controls.useDim == null
        ? { ...prices.controls, useDim: true, dimCount: oldDim }
        : prices.controls,
    [oldDim, prices.controls],
  )
  const lab = { ...prices, controls: prefs }
  const target = query.get('fs') ?? query.get('stack'),
    start = query.get('start_fs')
  if (target && /^\d{1,3}$/.test(target) && +target <= 520) {
    req.to = +target
    req.from = start && /^\d{1,3}$/.test(start) && +start <= 520 ? +start : 0
  }
  function change(v: Partial<StackRequest>) {
    const next = { ...req, ...v }
    setSaved(next)
    if (target)
      setQuery(
        (p) => {
          p.delete('stack')
          p.set('fs', String(next.to))
          p.set('start_fs', String(next.from))
          return p
        },
        { replace: true },
      )
  }
  const { from, to, exact, strategy, ownedOnly } = req
  const {
    ctx: { book },
    options,
    controls,
  } = lab
  const { result, other, saving, max, black } = useMemo(() => {
    const black = blackstarQuote(book, options)
    const result = stackRoute(req, controls, book, black)
    const other = stackRoute({ ...req, strategy: strategy === 'actions' ? 'silver' : 'actions' }, controls, book, black)
    const alt = controls.useDim ? stackRoute(req, { ...controls, useDim: false }, book, black) : undefined
    const saving = alt && result ? alt.cost - result.cost : undefined
    const max = result ? undefined : maximumReach(req, controls, book, black)
    return { result, other, saving, max, black }
  }, [saved, from, to, controls, book, options])
  const steps = combine ? grouped(result?.steps ?? []) : (result?.steps ?? [])
  const owned: Record<string, number> = {}
  for (const s of steps) if (s.owned) owned[s.item] = (owned[s.item] ?? 0) + s.owned
  const needs = Object.entries(result?.needed ?? {}).filter(([, n]) => n > 0)
  const list = needs.map(([id, n]) => resourceName(id) + ' × ' + qty(roundUp ? Math.ceil(n) : n)).join('\n')
  const back = query.get('back'),
    choice = choiceOf(query.get('choice')),
    rule = choice?.steps.find((s) => s.target === query.get('grade'))
  const canReturn =
    back &&
    /^\/(?:enhancing-simulator\/(?:costs(?:\/[a-z0-9-]+)?|workshop)|character\/default\/upgrade-path)(?:\?[^#]*)?$/.test(
      back,
    )
  return (
    <>
      <Workbench tab="failstack-optimizer">
        <PricesButton lab={lab} />
      </Workbench>
      {canReturn && (
        <div className="lab-context">
          <Link to={back}>
            ← Return to{' '}
            {back.startsWith('/character/') ? 'Upgrade Path' : back.includes('/workshop') ? 'Workshop' : 'costs'}
          </Link>
          {choice && rule && result && !!to && result.stack <= 520 && (
            <Button
              size="sm"
              onClick={() => {
                const k = ruleKey(choice, rule),
                  { extra } = stepSettings(rule, lab.edits[k] ?? {}, options)
                lab.edit(k, { fs: Math.min(520, result.stack) + extra })
                navigate(back)
              }}
            >
              Use +{Math.min(520, result.stack)} base for {rule.target}
              <ArrowRight size={14} />
            </Button>
          )}
        </div>
      )}
      <div className="enh-two">
        <section className="panel enh-section">
          <h2>
            <Route size={18} />
            Stack target
          </h2>
          <Tabs
            value={strategy}
            onChange={(v) => change({ strategy: v as StackRequest['strategy'] })}
            options={strategies}
            aria-label="Optimization strategy"
          />
          <div className="enh-form-grid">
            <NumberField label="Starting stack" value={from} max={520} buttons onChange={(v) => change({ from: v })} />
            <NumberField label="Target stack" value={to} max={520} buttons onChange={(v) => change({ to: v })} />
          </div>
          <div className="row">
            <Switch label="Hit the target exactly" checked={exact} onChange={(exact) => change({ exact })} />
            <Switch label="Only use owned items" checked={ownedOnly} onChange={(ownedOnly) => change({ ownedOnly })} />
          </div>
          <p className="enh-hint">
            {result?.restarted ? 'Direct exchanges need a fresh stack. This quote starts from zero. ' : ''}
            Enter the base stack before Valks and permanent bonuses. Origins start at +100 and Resplendents stop at
            +350.
          </p>
          <LabStatus lab={lab} />
        </section>
        <section className="panel enh-section enh-result">
          <div className="enh-section-head">
            <h2>{strategy === 'silver' ? 'Lowest calculated spend' : 'Fewest actions'}</h2>
            {result && !!to && <TryStack stack={result.stack} />}{' '}
          </div>
          {!to ? (
            <Empty
              title="Enter a target stack"
              description="Choose a base stack between +1 and +520 to calculate the path."
            />
          ) : result ? (
            <>
              <div className="enh-inline-stats">
                <Metric name="Total silver" accent detail={silver(result.cost) + ' silver'}>
                  {silver(result.cost, true)}
                </Metric>
                <Metric
                  name="Stack built"
                  detail={
                    from >= to
                      ? 'Target already reached'
                      : result.stack > to
                        ? 'Overshoots by ' + (result.stack - to)
                        : 'Exact target'
                  }
                >
                  +{result.stack}
                </Metric>
                <Metric
                  name={result.attempts ? 'Blackstar attempts' : 'Actions'}
                  detail={result.attempts ? 'Expected across retries' : 'Exchanges and devours'}
                >
                  {result.attempts ? qty(result.attempts) : result.steps.length}
                </Metric>
              </div>
              {saving != null && owned.dim > 0 && (
                <div className={saving < 0 ? 'lab-loss' : 'lab-good'}>
                  {qty(owned.dim)} event Dim {owned.dim === 1 ? 'Origin' : 'Origins'} · {silver(Math.abs(saving))}{' '}
                  silver {saving < 0 ? 'extra' : 'saved'}
                  {owned.dim > 1 && ' · ' + silver(Math.abs(saving) / owned.dim) + ' per Dim Origin'}
                </div>
              )}
              {other && (
                <p className="enh-hint">
                  {other.cost === result.cost && other.stack === result.stack
                    ? 'Both strategies reach the same result.'
                    : (strategy === 'silver' ? 'Fewest actions' : 'Lowest spend') +
                      ' reaches +' +
                      other.stack +
                      ' for ' +
                      silver(other.cost) +
                      ' silver.'}
                </p>
              )}
              {result.attempts > 0 && (
                <p className="enh-hint">
                  {(100 * result.chanceToFinish).toFixed(2)}% to finish without losing the stack ·{' '}
                  {qty(result.rebuilds)} expected restarts · {qty(result.sales)} PEN sales including{' '}
                  {qty(result.forced)} pity sales. Sales use 84.5% after tax.
                </p>
              )}
            </>
          ) : (
            <Empty
              title={lab.loading ? 'Loading market prices…' : 'No eligible path'}
              description={
                'Reachable up to +' +
                max +
                '. ' +
                (ownedOnly
                  ? 'Add stock or enable purchases.'
                  : exact
                    ? 'Allow an overshoot or change sources.'
                    : 'Check price inputs, material limits and sources.')
              }
            />
          )}
        </section>
      </div>
      {!!steps.length && result && (
        <>
          <section className="panel enh-section">
            <div className="enh-section-head">
              <h2>
                <Package size={18} />
                Items needed
              </h2>
              <div className="row">
                <Switch label="Round up purchases" checked={roundUp} onChange={setRoundUp} />
                <Button size="sm" disabled={!needs.length} onClick={() => copyText(list, 'Shopping list copied')}>
                  <ClipboardCopy size={14} />
                  Copy list
                </Button>
              </div>
            </div>
            <div className="lab-materials">
              {Object.entries(owned).map(([id, n]) => (
                <div key={'stock-' + id}>
                  <ItemIcon id={resourceIcon(id)} name={resourceName(id)} size={30} />
                  <span>
                    <b>{qty(n)} from stock</b>
                    <small>{resourceName(id)}</small>
                  </span>
                </div>
              ))}
              {needs.map(([id, n]) => (
                <div key={id}>
                  <ItemIcon id={resourceIcon(id)} name={resourceName(id)} size={30} />
                  <span>
                    <b>{qty(roundUp ? Math.ceil(n) : n)}</b>
                    <small>{resourceName(id)}</small>
                  </span>
                </div>
              ))}
            </div>
            {!needs.length && (
              <p className="enh-hint">
                {result.attempts ? 'No other materials to purchase.' : 'All materials come from stock.'}
              </p>
            )}
            <p className="enh-hint">
              Expected purchases include replacement stacks.{' '}
              {result.attempts > 0 ? 'Blackstar attempts are priced separately below. ' : ''}Rounding the shopping list
              leaves the expected cost unchanged.
            </p>
            <div className="enh-section-head">
              <h2>Path</h2>
              <div className="row">
                <Switch label="Combine steps" checked={combine} onChange={setCombine} />
                <Button
                  size="sm"
                  onClick={() =>
                    copyText(
                      steps
                        .map(
                          (r) =>
                            '+' +
                            r.from +
                            ' → +' +
                            r.to +
                            ' · ' +
                            resourceName(r.item) +
                            ' × ' +
                            qty(r.count) +
                            (r.owned ? ' (' + qty(r.owned) + ' owned)' : '') +
                            ' · ' +
                            fmt(r.cost),
                        )
                        .join('\n') +
                        '\nTotal · ' +
                        fmt(result.cost),
                      'Stack path copied',
                    )
                  }
                >
                  Copy path
                </Button>
              </div>
            </div>
            <div className="lab-scroll">
              <table className="data-table enh-table lab-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Failstack</th>
                    <th>Quantity</th>
                    <th>Owned</th>
                    <th>Price each</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map((r, i) => (
                    <tr key={i}>
                      <th scope="row">{resourceName(r.item)}</th>
                      <td>{r.to ? '+' + r.from + ' → +' + r.to : '—'}</td>
                      <td>{qty(r.count)}</td>
                      <td>{qty(r.owned ?? 0)}</td>
                      <td>{r.unit === 0 ? 'Free' : fmt(Math.abs(r.unit))}</td>
                      <td className={r.cost < 0 ? 'lab-good' : ''}>{fmt(r.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {black && result.attempts > 0 && (
              <p className="enh-hint">
                One attempt includes restoring PRI to TET for {silver(black.tap)} silver. Each ordinary failure adds six
                stacks. A guaranteed sale after 15 failures keeps your stack.
              </p>
            )}
          </section>
        </>
      )}
      <Sources lab={lab} req={req} change={change} />
      <StackSources />
    </>
  )
}
