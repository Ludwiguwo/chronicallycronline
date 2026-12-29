import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Minus, Plus } from 'lucide-react'
import { Button, Tabs } from '@/components/ui'
import { AP_LIMIT, DP_LIMIT, apBrackets, nextBracket } from '@/features/enhance/brackets'
import { defenseMilestones } from './enhancing'
import { bracketPreview, bracketTable, type BracketMode } from './comparisonUpgrade'
import { priceRequests } from './pricing'
import { marketIds, upgradeMaterials } from './materialCosts'
import { AttemptBreakdown } from './MaterialPrices'
import { usePrices } from './usePrices'
import { ChangeNumber, Meter, Numeric, ScoreStrip, Source, options, usePlanner } from './shared'
import { formatValue } from './ComparisonWorkspace'

function StatStepper({
  value,
  max,
  onChange,
  label,
}: {
  value: number
  max: number
  onChange: (n: number) => void
  label: string
}) {
  return (
    <div className="ga-stepper">
      <span>{label}</span>
      <div>
        <Button size="icon" aria-label={'Decrease ' + label} disabled={!value} onClick={() => onChange(value - 1)}>
          <Minus size={14} />
        </Button>
        <Numeric value={value} aria={label} max={max} onChange={onChange} />
        <Button
          size="icon"
          aria-label={'Increase ' + label}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus size={14} />
        </Button>
      </div>
    </div>
  )
}
function BracketCalculator({ mode }: { mode: BracketMode }) {
  const { summary: s } = usePlanner()
  const sheet = mode === 'AP' ? 'AP' : 'DP'
  const max = mode === 'AP' ? 500 : DP_LIMIT
  const actual = Math.min(max, mode === 'AP' ? s.sheet : s.dp)
  const [current, changeCurrent] = useState(actual)
  const [goal, changeGoal] = useState(Math.min(max, actual + 10))
  const activeRow = useRef<HTMLTableRowElement>(null)
  const rows = bracketTable(mode)
  const { before, after, gap, points, gain, bonus, monster } = bracketPreview(mode, current, goal)
  const unit = mode === 'DP' ? '%' : ''
  const bonusName = mode === 'AP' ? 'AP bonus' : mode === 'DP' ? 'Damage reduction rate' : 'Flat damage reduction'
  return (
    <div className="ga-stack ga-brackets">
      <div className="ga-bracket-inputs">
        <StatStepper label={'Your ' + sheet} value={current} max={max} onChange={changeCurrent} />
        <StatStepper label="Goal" value={goal} max={max} onChange={changeGoal} />
      </div>
      <div className="gear-between">
        <Button size="sm" variant="ghost" onClick={() => changeCurrent(actual)}>
          Use current loadout
        </Button>
        <Button size="sm" variant="ghost" onClick={() => activeRow.current?.scrollIntoView({ block: 'center' })}>
          Show current bracket
        </Button>
        <Button size="sm" variant="ghost" disabled={!gap} onClick={() => gap && changeGoal(current + gap)}>
          {gap ? gap + ' ' + sheet + ' to next bracket' : 'Highest listed bracket'}
        </Button>
      </div>
      <div className="ga-bracket-result">
        <div>
          <small>{sheet} required</small>
          <b>
            <ChangeNumber value={points} />
          </b>
        </div>
        <div>
          <small>{bonusName}</small>
          <b>
            <ChangeNumber value={bonus} unit={unit} />
          </b>
        </div>
        <div>
          <small>{mode === 'AP' ? 'Total AP gain' : 'At goal'}</small>
          <b>{mode === 'AP' ? <ChangeNumber value={gain} /> : formatValue(after[1], unit)}</b>
        </div>
      </div>
      {mode === 'AP' && monster !== undefined && (
        <small className="muted">
          Additional monster bracket <ChangeNumber value={monster} /> · Excluded from the total AP column.
        </small>
      )}
      {mode === 'AP' && (
        <small className="muted">
          The published range stops at {AP_LIMIT} AP. Rows marked * use the public comparison table. The gear planner
          retains the published bonus above {AP_LIMIT}.
        </small>
      )}
      <div className="table-scroll ga-bracket-scroll">
        <table className="ga-bracket-table">
          <thead>
            <tr>
              <th>From – To</th>
              <th>Bonus</th>
              <th>Bonus diff</th>
              {mode === 'AP' && <th>Total Attack AP</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const active = before[0] === row.from
              const target = after[0] === row.from
              return (
                <tr ref={active ? activeRow : undefined} key={row.from} data-current={active} data-goal={target}>
                  <td>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={'Set goal to ' + row.from + ' ' + sheet}
                      onClick={() => changeGoal(row.from)}
                    >
                      {row.from} – {row.to}
                      {row.community ? ' *' : ''}
                    </Button>
                    {active && <small>Current</small>}
                    {target && <small>Goal</small>}
                  </td>
                  <td>
                    <span>
                      +{row.bonus}
                      {unit}
                    </span>
                    <Meter value={row.bonus} label={bonusName + ' at ' + row.from} max={rows[rows.length - 1].bonus} />
                  </td>
                  <td>
                    <ChangeNumber value={row.diff} unit={unit} />
                  </td>
                  {row.total !== undefined && (
                    <td>
                      <span>{row.total}</span>
                      <Meter value={row.total} label={'Total AP at ' + row.to} max={rows[rows.length - 1].total} />
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="gear-between">
        <Source id={456}>Adventurer’s Guide · AP and DP</Source>
        {mode === 'AP' && (
          <a
            href="https://garmoth.com/character/default/brackets"
            className="gear-source"
            target="_blank"
            rel="noopener noreferrer"
          >
            Community AP table
          </a>
        )}
      </div>
    </div>
  )
}
export function ComparisonBrackets() {
  const { b, summary: s } = usePlanner()
  const [mode, setMode] = useState<BracketMode>('AP')
  const stages = upgradeMaterials(b)
  const prices = usePrices(priceRequests([b], marketIds(stages.flatMap((r) => r.keys))))
  const apNext = nextBracket(apBrackets, s.sheet)?.[0]
  const dpNext = nextBracket(defenseMilestones, s.dp)?.[0]
  return (
    <div className="ga-analysis">
      <div className="ga-planner ga-bracket-layout">
        <aside className="ga-stack">
          <section className="ga-panel panel">
            <h3>Current loadout</h3>
            <ScoreStrip s={s} compact />
            <div className="gear-stat-rows">
              <div>
                <span>Active AP bracket</span>
                <strong>+{s.bonus}</strong>
              </div>
              <div>
                <span>Next AP bonus</span>
                <strong>{apNext ? apNext + ' AP' : 'Maximum'}</strong>
              </div>
              <div>
                <span>Monster AP bonus</span>
                <strong>+{s.monsterBracket}</strong>
              </div>
              <div>
                <span>DP reduction</span>
                <strong>{s.dpRate}%</strong>
              </div>
              <div>
                <span>Next defensive bracket</span>
                <strong>{dpNext ? dpNext + ' DP' : 'Maximum'}</strong>
              </div>
            </div>
            <Button size="sm" asChild>
              <Link to="/brackets">
                Full brackets <ChevronRight size={14} />
              </Link>
            </Button>
          </section>
          <AttemptBreakdown stages={stages} prices={prices} />
        </aside>
        <section className="panel ga-panel">
          <header className="ga-page-heading">
            <h2>Brackets</h2>
            <Tabs
              value={mode}
              onChange={(v) => setMode(v as BracketMode)}
              aria-label="Bracket type"
              options={options(['AP', 'DP', 'DR'])}
            />
          </header>
          <BracketCalculator key={mode} mode={mode} />
        </section>
      </div>
    </div>
  )
}
