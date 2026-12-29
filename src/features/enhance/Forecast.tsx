import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChartNoAxesCombined, Coins } from 'lucide-react'
import { Button, ItemIcon } from '@/components/ui'
import { silver } from '@/lib/format'
import { PriceStatus, type PriceBook } from './market'
import { materialIcon, materials } from './prices'
import { attemptForChance, forecast, repairQuote, type Trial } from './simulation'
import { cumulativeText, Figure, Metric, More, NumberField, percent } from './shared'

const ProbabilityChart = lazy(() => import('./ProbabilityChart'))

export function CostPanel({
  book,
  trial,
  crons,
  cronLink,
}: {
  book: PriceBook
  trial: Trial
  crons: number
  cronLink: string
}) {
  const { step, materialPrice, cronPrice } = trial
  const mat = materials[step.material]
  const safe = step.base === 100
  const repair = repairQuote(trial)
  const cost = (materialPrice ?? 0) * step.count + crons * cronPrice + (safe ? repair.cost : 0)
  const guaranteed = step.pity > 0 && trial.pity >= step.pity
  const missing = [
    ...book.get(step.material).missing,
    ...(!guaranteed && repair.partial ? [step.repairWithCopy ? 'tuvalaCopy' : 'memory'] : []),
  ]
  return (
    <section className="panel enh-section">
      <div className="enh-section-head">
        <h2>
          <Coins size={18} />
          Attempt cost
        </h2>
        <Link to={cronLink} className="enh-source">
          Cron table <ArrowUpRight size={14} />
        </Link>
      </div>
      <dl className="enh-list enh-costs">
        <div>
          <dt>
            <ItemIcon id={materialIcon(mat)} size={29} /> {mat.name} × {step.count}
          </dt>
          <dd>
            <Figure
              n={materialPrice == null ? undefined : step.count * materialPrice}
              partial={trial.materialPartial}
            />
          </dd>
        </div>
        <div>
          <dt>
            <ItemIcon id={materialIcon(materials.cron)} size={29} />
            Cron Stone × {silver(crons)}
          </dt>
          <dd>
            <Figure n={crons * cronPrice} />
          </dd>
        </div>
        <div className="enh-sum">
          <dt>Per attempt</dt>
          <dd>
            <Figure n={materialPrice == null && !crons ? undefined : cost} partial={trial.materialPartial} />
          </dd>
        </div>
        {!guaranteed && step.durability > 0 && (
          <div>
            <dt>
              <ItemIcon id={materialIcon(step.repairWithCopy ? materials.tuvalaCopy : materials.memory)} size={29} />
              {safe ? 'Included repair' : 'Repair on failure'} · {step.repairWithCopy ? 'Copies' : 'Fragments'} ×{' '}
              {repair.copies + repair.fragments}
            </dt>
            <dd>
              <Figure n={repair.partial ? undefined : repair.cost} />
            </dd>
          </div>
        )}
      </dl>
      {!!missing.length && !book.loading && (
        <p className="enh-hint enh-warn">
          * Partial estimate. Set {missing.map((k) => materials[k].name).join(' and ')} in Prices.
        </p>
      )}
      <PriceStatus book={book} />
    </section>
  )
}

export function OddsPanel({
  trial,
  limit,
  projection,
  setLimit,
}: {
  trial: Trial
  limit: number
  projection: ReturnType<typeof forecast>
  setLimit: (n: number) => void
}) {
  const [goal, setGoal] = useState(90)
  const horizon = Math.min(limit, projection.rows.length)
  const selected = projection.rows[horizon - 1]
  const target = attemptForChance(projection, goal)
  const stops = projection.downgrade > 0
  return (
    <section className="panel enh-section">
      <h2>
        <ChartNoAxesCombined size={18} />
        {stops ? 'Tier change' : 'Road to success'}
      </h2>
      <div className="enh-inline-stats">
        <Metric name={horizon === 1 ? 'Success this roll' : 'Within ' + horizon + ' attempts'} accent>
          {cumulativeText(selected)}
        </Metric>
        <Metric name="Mean attempts">{projection.expected.toFixed(2)}</Metric>
        <Metric name="Mean spend">
          <Figure n={projection.expectedCost} partial={projection.partial} />
        </Metric>
      </div>
      {stops ? (
        <p className="enh-hint">
          A miss drops one tier ({percent(projection.downgrade)}). The estimate ends on that drop and excludes the cost
          of rebuilding the item.
        </p>
      ) : (
        <dl className="enh-list">
          <div>
            <dt>Ancient Anvil chance</dt>
            <dd>{percent(projection.anvil, 3)}</dd>
          </div>
          <div>
            <dt>Maximum attempts</dt>
            <dd>{silver(projection.rows.length)}</dd>
          </div>
          <div>
            <dt>Maximum Cron use</dt>
            <dd>{silver(projection.maxCron)}</dd>
          </div>
          <div>
            <dt>Maximum spend</dt>
            <dd>
              <Figure n={projection.maxCost} partial={projection.partial} />
            </dd>
          </div>
        </dl>
      )}
      {projection.rows.length > 1 && (
        <More title="Plan by success chance">
          {target && (
            <>
              <div className="enh-form-grid">
                <NumberField label="Desired chance (%)" min={1} max={100} value={goal} onChange={setGoal} buttons />
                <Metric name="Attempts needed" accent detail={cumulativeText(target) + ' cumulative chance'}>
                  {silver(target.attempt)}
                </Metric>
              </div>
              <dl className="enh-list">
                <div>
                  <dt>
                    Budget for {target.attempt} {target.attempt === 1 ? 'roll' : 'rolls'}
                  </dt>
                  <dd>
                    <Figure n={target.cost} partial={projection.partial} />
                  </dd>
                </div>
                <div>
                  <dt>Cron Stones to reserve</dt>
                  <dd>{silver(target.cron)}</dd>
                </div>
              </dl>
              <Button size="sm" onClick={() => setLimit(target.attempt)} disabled={target.attempt === limit}>
                {target.attempt === limit ? 'Attempt limit set' : 'Set limit to ' + silver(target.attempt)}
              </Button>
            </>
          )}
          <Suspense
            fallback={
              <div className="enh-chart enh-hint" role="status">
                Loading probability chart…
              </div>
            }
          >
            <ProbabilityChart rows={projection.rows} goal={goal} target={target} />
          </Suspense>
          <p className="enh-hint">
            The budget covers all rolls through your target, including repairs if they fail. The curve includes the
            guaranteed attempt. Crons stop at full pity.
          </p>
          <dl className="enh-list">
            <div>
              <dt>Mean {materials[trial.step.material].name} use</dt>
              <dd>{(projection.expected * trial.step.count).toFixed(2)}</dd>
            </div>
            <div>
              <dt>Mean Cron Stones</dt>
              <dd>{projection.expectedCron.toFixed(2)}</dd>
            </div>
            {trial.step.durability > 0 && (
              <div>
                <dt>Mean {trial.step.repairWithCopy ? 'repair copies' : 'Memory Fragments'}</dt>
                <dd>{(projection.expectedCopies + projection.expectedFragments).toFixed(2)}</dd>
              </div>
            )}
          </dl>
          <p className="enh-hint">Means cover the entire upgrade through success, independent of the selected limit.</p>
        </More>
      )}
    </section>
  )
}
