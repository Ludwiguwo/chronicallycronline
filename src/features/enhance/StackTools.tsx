import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardCopy, Flame, Package, Route } from 'lucide-react'
import { Button, Empty, ItemIcon, Select, Switch, Tabs } from '@/components/ui'
import { copyText } from '@/lib/clipboard'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import {
  devour,
  originGain,
  origins,
  stackExchanges,
  stackItems,
  stackPath,
  stackPolicy,
  type OriginId,
  type StackMove,
  type StackPrices,
  type ItemAccess,
  type StackAccess,
  type StackObjective,
} from './stack'
import { materials } from './prices'
import { PriceInput, PriceStatus, usePrices } from './market'
import { Figure, guide, Metric, More, Notes, NumberField, patch, Source } from './shared'
import { Workbench } from './Workbench'

const originOptions = origins.map((o) => ({ value: o.id, label: o.name }))
const strategies = [
  { value: 'silver', label: 'Lowest spend' },
  { value: 'actions', label: 'Fewest actions' },
]
const purchaseOptions = [
  { value: 'buy', label: 'Buy as needed' },
  { value: 'owned', label: 'Owned only' },
  { value: 'skip', label: 'Exclude' },
]
const initialOptimizer = {
  from: 0,
  to: 300,
  exact: false,
  stock: {} as StackPrices,
  access: {} as StackAccess,
  strategy: 'silver' as StackObjective,
  ownedOnly: false,
}

function StackSources() {
  return (
    <Notes>
      <Source href={guide(48)}>Exchanges</Source>
      <Source href={guide(444)}>Origin gains</Source>
      <Source href={patch(9763)}>Refined</Source>
      <Source href={patch(9822)}>+291 correction</Source>
      <Source href={patch(9973)}>Resplendent</Source> PC reference checked 28 Dec 2026. Valks’ Cry and permanent bonuses
      are separate from base stacks.
    </Notes>
  )
}

function TryStack({ stack }: { stack: number }) {
  return (
    <Button asChild size="sm">
      <Link to={'/enhancing-simulator?stack=' + stack}>
        Try +{stack} in simulator <ArrowRight size={14} />
      </Link>
    </Button>
  )
}

function condensed(moves: StackMove[]) {
  const result: StackMove[] = []
  for (const move of moves) {
    const previous = result.at(-1)
    if (previous?.item === move.item) {
      previous.to = move.to
      previous.cost += move.cost
      previous.owned += move.owned
      previous.count += move.count
    } else result.push({ ...move })
  }
  return result
}

export function StackOptimizer() {
  const [values, setValues] = useSaved('enhance.optimizer', initialOptimizer)
  const [combine, setCombine] = useState(true)
  const { from, to, exact, stock, strategy = 'silver', access = initialOptimizer.access, ownedOnly = false } = values
  const book = usePrices(stackItems)
  const paths = useMemo(() => {
    const quotes = Object.fromEntries(stackItems.map((item) => [item, book.get(item).value]))
    const { prices, owned } = stackPolicy(quotes, stock, access, ownedOnly)
    return {
      silver: stackPath(from, to, prices, exact, owned),
      actions: stackPath(from, to, prices, exact, owned, 'actions'),
    }
  }, [from, to, exact, stock, access, ownedOnly, book.manual, book.market])
  const result = paths[strategy]
  const alternate = paths[strategy === 'silver' ? 'actions' : 'silver']
  const moves = result ? (combine ? condensed(result.moves) : result.moves) : []
  const reached = result?.stack ?? from
  function copyPath() {
    const rows = moves.map(
      (move) =>
        '+' +
        move.from +
        ' → +' +
        move.to +
        ' · ' +
        materials[move.item].name +
        ' × ' +
        move.count +
        ' · ' +
        (move.count - move.owned) +
        ' to buy',
    )
    return copyText([...rows, 'Silver required · ' + silver(result?.cost ?? 0)].join('\n'), 'Stack path copied')
  }
  const summary = stackItems
    .map((id) => {
      const chosen = moves.filter((move) => move.item === id)
      const used = chosen.reduce((n, move) => n + move.count, 0)
      const buy = chosen.reduce((n, move) => n + move.count - move.owned, 0)
      return { id, buy, used }
    })
    .filter((x) => x.used > 0)
  return (
    <>
      <Workbench tab="failstack-optimizer" book={book} />
      <div className="enh-two">
        <section className="panel enh-section">
          <h2>
            <Route size={18} />
            Stack target
          </h2>
          <Tabs
            value={strategy}
            onChange={(v) => setValues({ ...values, strategy: v as StackObjective })}
            options={strategies}
            aria-label="Optimization strategy"
          />
          <div className="enh-form-grid">
            <NumberField
              label="Starting stack"
              value={from}
              max={350}
              buttons
              onChange={(n) => setValues({ ...values, from: n, to: Math.max(n, to) })}
            />
            <NumberField
              label="Target stack"
              value={to}
              min={from}
              max={350}
              buttons
              onChange={(n) => setValues({ ...values, to: n })}
            />
          </div>
          <div className="row">
            <Switch
              label="Hit the target exactly"
              checked={exact}
              onChange={(v) => setValues({ ...values, exact: v })}
            />
            <Switch
              label="Only use owned items"
              checked={ownedOnly}
              onChange={(v) => setValues({ ...values, ownedOnly: v })}
            />
          </div>
          <p className="enh-hint">
            Direct exchanges start at +0. Origins start at +100 and Resplendent takes over at +300. Unpriced materials
            are usable only from your inventory.
          </p>
        </section>
        <section className="panel enh-section enh-result">
          <div className="enh-section-head">
            <h2>{strategy === 'silver' ? 'Lowest calculated spend' : 'Fewest actions'}</h2>
            {result && <TryStack stack={reached} />}
          </div>
          {result ? (
            <>
              <div className="enh-inline-stats">
                <Metric name="Total silver" accent detail={silver(result.cost) + ' silver'}>
                  <Figure n={result.cost} />
                </Metric>
                <Metric name="Final stack" detail={reached > to ? 'Overshoots by ' + (reached - to) : 'Exact target'}>
                  +{reached}
                </Metric>
                <Metric name="Actions" detail="Exchanges and devours">
                  {result.moves.length}
                </Metric>
              </div>
              <dl className="enh-list">
                {summary.map(({ id, buy, used }) => (
                  <div key={id}>
                    <dt>{materials[id].name}</dt>
                    <dd>
                      {buy} to buy · {used} used
                    </dd>
                  </div>
                ))}
              </dl>
              {alternate && (
                <p className="enh-hint">
                  {alternate.cost === result.cost &&
                  alternate.moves.length === result.moves.length &&
                  alternate.stack === result.stack
                    ? 'Both strategies reach the same result.'
                    : (strategy === 'silver' ? 'Fewest actions' : 'Lowest spend') +
                      ' reaches +' +
                      alternate.stack +
                      ' in ' +
                      alternate.moves.length +
                      ' actions for ' +
                      silver(alternate.cost) +
                      ' silver.'}
                </p>
              )}
            </>
          ) : (
            <p className="muted">
              {book.loading
                ? 'Loading market prices…'
                : from > 0 && from < 100
                  ? 'This starting stack is below the +100 minimum for Origins. Start at zero to include material exchanges.'
                  : ownedOnly
                    ? 'The owned materials cannot reach this target. Check the exclusions or allow purchases.'
                    : 'No route with these prices and inventory. Check exclusions, allow overshoot or set missing prices.'}
            </p>
          )}
        </section>
      </div>
      <section className="panel enh-section">
        <div className="enh-section-head">
          <h2>
            <Package size={18} />
            Prices and inventory
          </h2>
          <PriceStatus book={book} />
        </div>
        <p className="enh-hint">
          Use only owned stock for hard-to-buy items or exclude a material entirely.{' '}
          {ownedOnly ? 'Purchases are currently disabled for all items.' : 'The plan uses owned stock before buying.'}
        </p>
        <div className="enh-stock-grid">
          {stackItems.map((id) => (
            <div className="enh-stock" key={id}>
              <PriceInput book={book} id={id} compact />
              <NumberField
                label="Owned"
                ariaLabel={'Owned ' + materials[id].name}
                value={stock[id] ?? 0}
                max={99999}
                onChange={(n) => setValues({ ...values, stock: { ...stock, [id]: n } })}
              />
              <Select
                value={access[id] ?? 'buy'}
                aria-label={'Availability of ' + materials[id].name}
                options={purchaseOptions}
                onChange={(option) => setValues({ ...values, access: { ...access, [id]: option as ItemAccess } })}
              />
            </div>
          ))}
        </div>
      </section>
      <section className="panel enh-reference">
        <div className="enh-section-head">
          <h2>Upgrade path</h2>
          <div className="row">
            <Switch label="Group consecutive items" checked={combine} onChange={setCombine} />
            <Button size="sm" onClick={() => void copyPath()} disabled={!moves.length}>
              <ClipboardCopy size={15} />
              Copy path
            </Button>
          </div>
        </div>
        {moves.length ? (
          <div className="table-scroll enh-table-wrap">
            <table className="data-table enh-table">
              <thead>
                <tr>
                  <th>Stack</th>
                  <th>Material</th>
                  <th>Gain</th>
                  <th>Owned used</th>
                  <th>To buy</th>
                  <th>Silver</th>
                  <th>Per stack</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((move) => (
                  <tr key={move.from}>
                    <th scope="row">
                      +{move.from} → +{move.to}
                    </th>
                    <td>
                      <span className="enh-item-name">
                        {materials[move.item].item && <ItemIcon id={materials[move.item].item!} size={26} />}
                        {materials[move.item].name} × {move.count}
                      </span>
                    </td>
                    <td className="enh-good">+{move.to - move.from}</td>
                    <td>{move.owned}</td>
                    <td>{move.count - move.owned}</td>
                    <td>
                      <Figure n={move.cost} />
                    </td>
                    <td>
                      <Figure n={move.cost / (move.to - move.from)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={result ? 'Target already reached' : 'No path yet'}
            description={
              result ? 'Increase the target to plan another step.' : 'Check your stack range and available materials.'
            }
          />
        )}
      </section>
      <More title="Direct exchanges from zero">
        <div className="table-scroll">
          <table className="data-table enh-table">
            <thead>
              <tr>
                <th>Stack</th>
                <th>Item</th>
                <th>Qty</th>
                <th>Full value</th>
              </tr>
            </thead>
            <tbody>
              {stackExchanges.map((x) => {
                const price = book.get(x.item).value
                return (
                  <tr key={x.stack}>
                    <th>+{x.stack}</th>
                    <td>{materials[x.item].name}</td>
                    <td>{x.count}</td>
                    <td>
                      <Figure n={price == null ? undefined : x.count * price} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </More>
      <Notes>
        Optimizes direct exchanges and listed Origins. Owned items have no purchase cost. Assumes quoted stock can be
        bought. Excludes equipment devouring, failstacking on gear and scrolls.
      </Notes>
      <StackSources />
    </>
  )
}

export function OriginPlanner() {
  const [values, set] = useSaved('enhance.hunger', { id: 'origin' as OriginId, start: 100, count: 5 })
  const origin = origins.find((o) => o.id === values.id) ?? origins[0]
  const max = origin.id === 'resplendent' ? 350 : 300
  const min = origin.thresholds[0]
  const { stack, moves, gain, unused } = devour(origin.id, values.start, values.count)
  const book = usePrices([origin.id])
  const quote = book.get(origin.id)
  return (
    <>
      <Workbench tab="dark-hunger" book={book} />
      <div className="enh-two">
        <section className="panel enh-section">
          <div className="enh-section-head">
            <h2>
              <Flame size={18} />
              Origin selection
            </h2>
            {origin.item > 0 && <ItemIcon id={origin.item} size={34} />}
          </div>
          <Select
            label="Origin"
            options={originOptions}
            value={origin.id}
            onChange={(id) => {
              const special = id === 'resplendent'
              set({
                ...values,
                id: id as OriginId,
                start: special ? Math.max(300, values.start) : values.start >= 300 ? 100 : values.start,
              })
            }}
          />
          <div className="enh-form-grid">
            <NumberField
              label="Starting stack"
              buttons
              min={min}
              max={max}
              value={values.start}
              onChange={(n) => set({ ...values, start: n })}
            />
            <NumberField
              label="Number of Origins"
              buttons
              min={1}
              max={999}
              value={values.count}
              onChange={(n) => set({ ...values, count: n })}
            />
          </div>
          <PriceInput book={book} id={origin.id} compact />
          <PriceStatus book={book} />
        </section>
        <section className="panel enh-section enh-result">
          <div className="enh-section-head">
            <h2>Stack progression</h2>
            <TryStack stack={stack} />
          </div>
          <div className="enh-inline-stats">
            <Metric name="Final stack" accent>
              +{stack}
            </Metric>
            <Metric name="Total gain">+{gain}</Metric>
            <Metric name="Origins used">{moves.length}</Metric>
          </div>
          <dl className="enh-list">
            <div>
              <dt>Unused Origins</dt>
              <dd>{unused}</dd>
            </div>
            <div>
              <dt>Value consumed</dt>
              <dd>
                <Figure
                  n={moves.length === 0 ? 0 : quote.value == null ? undefined : quote.value * moves.length}
                  compact={false}
                />
              </dd>
            </div>
            <div>
              <dt>Next Origin adds</dt>
              <dd>{stack >= max ? 'Limit reached' : '+' + originGain(origin.id, stack)}</dd>
            </div>
          </dl>
          <p className="enh-hint">
            Use on base stacks from +{min} to +{max - 1}.{' '}
            {max === 300 ? 'Continue from +300 with a Resplendent Origin.' : 'The plan stops at +350.'}
          </p>
        </section>
      </div>
      <div className="enh-two enh-align-start">
        <section className="panel enh-reference">
          <div className="enh-section-head">
            <h2>Each devour</h2>
          </div>
          {moves.length ? (
            <div className="table-scroll enh-table-wrap">
              <table className="data-table enh-table">
                <thead>
                  <tr>
                    <th>Use</th>
                    <th>Before</th>
                    <th>Gain</th>
                    <th>After</th>
                  </tr>
                </thead>
                <tbody>
                  {moves.map((m, i) => (
                    <tr key={m.from}>
                      <th>{i + 1}</th>
                      <td>{m.from}</td>
                      <td className="enh-good">+{m.gain}</td>
                      <td>{m.to}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Stack limit reached" description="No further items of this type can be consumed." />
          )}
        </section>
        <section className="panel enh-reference">
          <div className="enh-section-head">
            <h2>Gain by starting stack</h2>
          </div>
          <div className="table-scroll enh-table-wrap">
            <table className="data-table enh-table">
              <thead>
                <tr>
                  <th>Range</th>
                  <th>Gain</th>
                  <th>Silver per stack</th>
                </tr>
              </thead>
              <tbody>
                {origin.thresholds.map((lower, i) => {
                  const upper = (origin.thresholds[i + 1] ?? max) - 1,
                    step = originGain(origin.id, lower)
                  return (
                    <tr key={lower} className={lower <= values.start && values.start <= upper ? 'enh-current' : ''}>
                      <th>
                        <Button size="sm" variant="ghost" onClick={() => set({ ...values, start: lower })}>
                          {lower}
                          {upper > lower && ' – ' + upper}
                        </Button>
                      </th>
                      <td>+{step}</td>
                      <td>
                        <Figure n={quote.value == null ? undefined : quote.value / step} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <StackSources />
    </>
  )
}
