import { useState } from 'react'
import NumberFlow from '@number-flow/react'
import { ArrowDownToLine, ArrowRight, Coins, Hammer, PackageOpen } from 'lucide-react'
import { Button, ItemIcon, PageTitle, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { useSaved } from '@/lib/state'
import {
  caphrasCosts,
  caphrasLevel,
  caphrasStats,
  extractCaphras,
  grades,
  infused,
  pieces,
  planCaphras,
  type Grade,
} from './caphras'
import { EditPrices, PriceInput, PriceStatus, usePrices } from './market'
import { Bar, caphrasGuide, delta, Figure, guide, Metric, Notes, NumberField, Source } from './shared'

const start = {
  piece: 11014,
  grade: 'PEN' as Grade,
  from: 0,
  to: 10,
  progress: 0,
  owned: 0,
  dust: 0,
  blackStones: 0,
  quantity: 0,
}
const choices = pieces.map((p) => ({ value: String(p.id), label: p.name }))
const gradeChoices = grades.map((grade) => ({ value: grade, label: grade }))
const modeChoices = [
  { value: 'levels', label: 'Plan levels' },
  { value: 'quantity', label: 'Check quantity' },
]
const cost = (n: number, unit?: number) => (n === 0 ? 0 : unit == null ? undefined : n * unit)

export function CaphrasPage() {
  const [values, setValues] = useSaved('enhance.caphras', start)
  const [mode, setMode] = useState('levels')
  const [customExtraction, setCustomExtraction] = useState(false)
  const [extractionLevel, setExtractionLevel] = useState(10)
  const change = (v: Partial<typeof start>) => setValues((prev) => ({ ...prev, ...v }))
  const piece = pieces.find((p) => p.id === values.piece) ?? pieces[0]
  const grade = grades.includes(values.grade) ? values.grade : 'PEN'
  const costs = caphrasCosts[piece.cost][grade]
  const modeQty = mode === 'quantity'
  const checked = caphrasLevel(costs, values.quantity)
  const plan = planCaphras(costs, modeQty ? { ...values, from: checked.level, progress: checked.left } : values)
  const { from, to, progress, current, required, buy, buyBlack, craft, useOwned, reachable } = plan
  const book = usePrices(['caphras', 'black'])
  const price = book.get('caphras').value,
    blackPrice = book.get('black').value
  const caphrasCost = cost(buy, price),
    blackCost = cost(buyBlack, blackPrice)
  const subtotal = caphrasCost == null || blackCost == null ? undefined : caphrasCost + blackCost
  const before = caphrasStats(piece, grade, from),
    after = caphrasStats(piece, grade, to)
  const extractionQuantity = customExtraction ? infused(costs, extractionLevel) : current
  const extraction = extractCaphras(extractionQuantity)
  const loss = cost(extraction.lost, price)
  const statKeys = Object.keys(after)
  const selectLevel = (level: number) => {
    if (level < from) {
      if (modeQty) change({ quantity: infused(costs, level) })
      else change({ from: level, progress: 0 })
    } else change({ to: level })
  }
  return (
    <>
      <PageTitle
        title="Caphras Calculator"
        description="Plan an infusion, check gear bonuses or price a full extraction."
        actions={<EditPrices book={book} />}
      />
      <div className="enh-cap-top">
        <section className="panel enh-section">
          <div className="enh-section-head">
            <h2>
              <Hammer size={18} />
              Equipment
            </h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setValues(start)
                setMode('levels')
                setCustomExtraction(false)
              }}
            >
              Reset plan
            </Button>
          </div>
          <div className="enh-piece">
            <ItemIcon id={piece.id} size={46} />
            <Select
              label="Gear"
              options={choices}
              value={String(piece.id)}
              onChange={(v) => change({ piece: Number(v), progress: 0 })}
            />
            <Select
              label="Grade"
              options={gradeChoices}
              value={grade}
              onChange={(v) => change({ grade: v as Grade, progress: 0 })}
            />
          </div>
          <Tabs
            value={mode}
            onChange={(v) => {
              if (v === 'quantity') change({ quantity: current })
              else change({ from, progress, to })
              setMode(v)
            }}
            options={modeChoices}
            aria-label="Caphras input"
          />
          <div className="enh-form-grid">
            {modeQty ? (
              <NumberField
                label="Stones infused"
                value={values.quantity}
                max={9999999}
                onChange={(n) => change({ quantity: n, to: Math.max(values.to, caphrasLevel(costs, n).level) })}
              />
            ) : (
              <NumberField
                label="Current level"
                value={from}
                max={20}
                buttons
                onChange={(n) => change({ from: n, to: Math.max(n, to), progress: 0 })}
              />
            )}
            <NumberField
              label="Target level"
              value={to}
              min={from}
              max={20}
              buttons
              onChange={(n) => change({ to: n })}
            />
          </div>
          {modeQty ? (
            <div className="enh-inline-stats">
              <Metric name="Current level" accent>
                C{from}
              </Metric>
              <Metric name={from < 20 ? 'To next level' : 'Excess stones'}>
                {silver(from < 20 ? checked.next : checked.left)}
              </Metric>
            </div>
          ) : (
            <NumberField
              label="Already infused toward next level"
              value={progress}
              disabled={from === 20}
              max={Math.max(0, (costs[from] ?? 1) - 1)}
              onChange={(n) => change({ progress: n })}
            />
          )}
          {from < 20 && (
            <div className="enh-next">
              <div>
                <span>
                  C{from} → C{from + 1}
                </span>
                <span>
                  {silver(progress)} / {silver(costs[from])} stones
                </span>
              </div>
              <Bar label="Current Caphras level progress" value={progress} max={costs[from]} />
            </div>
          )}
        </section>
        <section className="panel enh-section">
          <h2>
            <PackageOpen size={18} />
            Inventory
          </h2>
          <div className="enh-form-grid">
            <NumberField
              label="Caphras Stones"
              max={9999999}
              value={values.owned}
              onChange={(n) => change({ owned: n })}
            />
            <NumberField
              label="Ancient Spirit Dust"
              max={9999999}
              value={values.dust}
              onChange={(n) => change({ dust: n })}
            />
            <NumberField
              label="Black Stones"
              max={9999999}
              value={values.blackStones}
              onChange={(n) => change({ blackStones: n })}
            />
            <Metric name="Reachable now" accent>
              C{reachable.level}
            </Metric>
          </div>
          <p className="enh-hint">
            Five dust and one Black Stone make one Caphras Stone. The plan uses owned Caphras first, then crafts with
            dust.
          </p>
          <div className="enh-divider" />
          <PriceInput id="caphras" book={book} compact />
          <PriceInput id="black" book={book} compact />
          <PriceStatus book={book} />
        </section>
        <section className="panel enh-section enh-result">
          <h2>
            <ItemIcon id={721003} size={32} />C{from} <ArrowRight size={17} /> C{to}
          </h2>
          <div className="enh-inline-stats">
            <Metric name="Stones needed" accent>
              <NumberFlow value={required} locales="en-US" />
            </Metric>
            <Metric name="Silver to spend">
              <Figure n={subtotal} />
            </Metric>
          </div>
          <dl className="enh-list">
            <div>
              <dt>Owned stones used</dt>
              <dd>{silver(useOwned)}</dd>
            </div>
            <div>
              <dt>Craft from dust</dt>
              <dd>{silver(craft)}</dd>
            </div>
            <div>
              <dt>Buy Caphras × {silver(buy)}</dt>
              <dd>
                <Figure n={caphrasCost} />
              </dd>
            </div>
            <div>
              <dt>Buy Black Stones × {silver(buyBlack)}</dt>
              <dd>
                <Figure n={blackCost} />
              </dd>
            </div>
            <div>
              <dt>Full stone value</dt>
              <dd>
                <Figure n={cost(required, price)} />
              </dd>
            </div>
          </dl>
          {subtotal == null && <p className="enh-hint">Set missing material prices to see the total.</p>}
          <p className="enh-hint">
            {from === to
              ? 'The target is already reached.'
              : grade === 'PEN' && ['bossArmor', 'dimTree'].includes(piece.cost)
                ? 'C10 qualifies this piece for Slumbering Origin exchange with the required flame.'
                : 'Totals exclude the price of your starting gear.'}
          </p>
        </section>
      </div>
      <div className="enh-two">
        <section className="panel enh-section">
          <h2>Bonus stats</h2>
          <div className="enh-compare">
            <div>
              <span>Stat</span>
              <span>C{from}</span>
              <span>C{to}</span>
              <span>Gain</span>
            </div>
            {statKeys.map((key) => (
              <div key={key}>
                <span>{key}</span>
                <span>{before[key]}</span>
                <span>{after[key]}</span>
                <strong className={after[key] > before[key] ? 'enh-good' : 'muted'}>
                  {delta(after[key] - before[key])}
                </strong>
              </div>
            ))}
          </div>
          <p className="enh-hint">
            Bonuses above the base equipment stats. Displayed DP includes visible evasion and DR.
          </p>
        </section>
        <section className="panel enh-section">
          <div className="enh-section-head">
            <h2>
              <ArrowDownToLine size={17} />
              Full extraction
            </h2>
            <Switch label="Another level" checked={customExtraction} onChange={setCustomExtraction} />
          </div>
          {customExtraction && (
            <NumberField
              label="Extract all from level"
              value={extractionLevel}
              onChange={setExtractionLevel}
              buttons
              max={20}
            />
          )}
          <div className="enh-inline-stats">
            <Metric name="Stones returned" accent>
              {silver(extraction.recovered)}
            </Metric>
            <Metric name="Stones lost">{silver(extraction.lost)}</Metric>
          </div>
          <dl className="enh-list">
            <div>
              <dt>Infused at C{customExtraction ? extractionLevel : from}</dt>
              <dd>{silver(extractionQuantity)}</dd>
            </div>
            <div>
              <dt>Extraction fee</dt>
              <dd>
                <Figure n={extraction.fee} compact={false} />
              </dd>
            </div>
            <div>
              <dt>Fee + lost stone value</dt>
              <dd>
                <Figure n={loss == null ? undefined : extraction.fee + loss} compact={false} />
              </dd>
            </div>
          </dl>
          <p className="enh-hint">
            Extraction resets the item to C0. Estimate uses 95% returned, rounded down, at 100,000 silver per recovered
            stone. Events are excluded.
          </p>
        </section>
      </div>
      <section className="panel enh-reference">
        <div className="enh-section-head">
          <h2>
            <Coins size={18} />
            Level requirements
          </h2>
          <span className="muted">
            {grade} {piece.name}
          </span>
        </div>
        <div className="table-scroll enh-table-wrap">
          <table className="data-table enh-table">
            <thead>
              <tr>
                <th>Level</th>
                <th>Stones</th>
                <th>Cumulative</th>
                <th>Step value</th>
                <th>Total value</th>
                {statKeys.map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {costs.map((count, i) => {
                const level = i + 1,
                  total = infused(costs, level),
                  bonus = caphrasStats(piece, grade, level)
                return (
                  <tr
                    key={level}
                    className={
                      level === from
                        ? 'enh-current'
                        : level === to
                          ? 'enh-goal'
                          : level > from && level < to
                            ? 'enh-between'
                            : ''
                    }
                  >
                    <th scope="row">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => selectLevel(level)}
                        aria-label={'Set ' + (level < from ? 'current' : 'target') + ' level to ' + level}
                      >
                        C{level}
                      </Button>
                    </th>
                    <td>{silver(count)}</td>
                    <td>{silver(total)}</td>
                    <td>
                      <Figure n={cost(count, price)} />
                    </td>
                    <td>
                      <Figure n={cost(total, price)} />
                    </td>
                    {statKeys.map((k) => (
                      <td key={k}>{delta(bonus[k])}</td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      <Notes>
        <Source href={caphrasGuide}>Pearl Abyss KR · 11 Jun 2025</Source>
        <Source href={guide(49)}>Extraction · 19 Nov 2026</Source> C1–20 costs and stats use the Korean PC guide. Its
        separate Dim Tree and Dandelion totals differ from the shorter NA/EU table.
      </Notes>
    </>
  )
}
