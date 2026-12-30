import { Link } from 'react-router-dom'
import { ArrowRight, Flame, Package, Route } from 'lucide-react'
import { Button, Empty, ItemIcon, Select } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { devour, originGain, origins, type OriginId } from './stack'
import { materialIcon, materials } from './prices'
import { PriceInput, PriceStatus, usePrices } from './market'
import { Figure, guide, Metric, More, Notes, NumberField, patch, Source } from './shared'
import { Workbench } from './Workbench'

const originOptions = origins.map((o) => ({ value: o.id, label: o.name }))
export function StackSources() {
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

export function TryStack({ stack }: { stack: number }) {
  return (
    <Button asChild size="sm">
      <Link to={'/enhancing-simulator?stack=' + stack}>
        Try +{stack} in simulator <ArrowRight size={14} />
      </Link>
    </Button>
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
            <ItemIcon id={materialIcon(materials[origin.id])} size={34} />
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
