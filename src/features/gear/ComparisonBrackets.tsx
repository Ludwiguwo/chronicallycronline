import { useRef, useState } from 'react'
import { Collapsible } from 'radix-ui'
import { Link } from 'react-router-dom'
import { ChevronRight, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import { Button, Tabs } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { bracketDefaults, bracketInputs, bracketKey } from './bracketInputs'
import { AP_LIMIT, DP_LIMIT, apBrackets, nextBracket } from '@/features/enhance/brackets'
import { defenseMilestones } from './enhancing'
import { bracketPreview, bracketTable, comparisonLimits, type BracketMode } from './comparisonUpgrade'
import { priceRequests } from './pricing'
import { marketIds, upgradeMaterials } from './materialCosts'
import { AttemptBreakdown } from './MaterialPrices'
import { usePrices } from './usePrices'
import { ChangeNumber, Meter, Numeric, ScoreStrip, Source, options, usePlanner } from './shared'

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
          <Minus size={27} />
        </Button>
        <Numeric value={value} aria={label} max={max} onChange={onChange} />
        <Button
          size="icon"
          aria-label={'Increase ' + label}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus size={27} />
        </Button>
      </div>
    </div>
  )
}

const modes = ['AP', 'DP', 'DR'] as const
export function ComparisonBrackets() {
  const { b, summary: s } = usePlanner()
  const [mode, setMode] = useState<BracketMode>('AP')
  const [saved, setInputs] = useSaved(bracketKey, bracketDefaults)
  const inputs = bracketInputs(saved)
  const { current, goal } = inputs[mode]
  const change = (patch: Partial<typeof inputs.AP>) =>
    setInputs((prev) => {
      const current = bracketInputs(prev)
      return { ...current, [mode]: { ...current[mode], ...patch } }
    })
  const stages = upgradeMaterials(b)
  const prices = usePrices(priceRequests([b], marketIds(stages.flatMap((r) => r.keys))))
  const apNext = nextBracket(apBrackets, s.sheet)?.[0]
  const dpNext = nextBracket(defenseMilestones, s.dp)?.[0]
  const sheet = mode === 'AP' ? 'AP' : 'DP'
  const max = comparisonLimits[mode]
  const actual = Math.min(max, mode === 'AP' ? s.sheet : s.dp)
  const activeRow = useRef<HTMLTableRowElement>(null)
  const table = useRef<HTMLTableElement>(null)
  const rows = bracketTable(mode).slice(1)
  const { before, after, gap, points, gain, bonus, monster } = bracketPreview(mode, current, goal)
  const unit = mode === 'DP' ? '%' : ''
  const bonusName = mode === 'AP' ? 'Bonus AP' : mode === 'DP' ? 'Bonus % DR' : 'Damage Reduction'
  const jump = () => (activeRow.current ?? table.current)?.scrollIntoView({ block: 'center' })
  return (
    <div className="ga-analysis">
      <Collapsible.Root className="ga-bracket-page">
        <header>
          <h2>AP &amp; DP Brackets</h2>
          <Collapsible.Trigger asChild>
            <Button size="sm" variant="ghost" aria-label="Current loadout and bracket options">
              <SlidersHorizontal size={15} />
              <span>Current loadout</span>
            </Button>
          </Collapsible.Trigger>
        </header>
        <div className="ga-bracket-layout">
          <Collapsible.Content className="ga-bracket-settings" forceMount>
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
            <section className="ga-panel panel">
              <div className="gear-between">
                <Button size="sm" onClick={() => change({ current: actual })}>
                  Use current loadout
                </Button>
                <Button size="sm" variant="ghost" onClick={jump}>
                  Show current bracket
                </Button>
                <Button size="sm" variant="ghost" onClick={() => change(bracketDefaults[mode])}>
                  Reset {mode} inputs
                </Button>
              </div>
              <div className="gear-between">
                <span>{bonusName} gained</span>
                <ChangeNumber value={bonus} unit={unit} />
              </div>
              {monster !== undefined && (
                <div className="gear-between">
                  <span>Additional monster AP</span>
                  <ChangeNumber value={monster} />
                </div>
              )}
              <small>
                Values above {AP_LIMIT} AP and {DP_LIMIT} DP use the community comparison table here. Combat stats
                retain the last published bonus.
              </small>
            </section>
          </Collapsible.Content>
          <Tabs
            value={mode}
            onChange={(v) => setMode(v as BracketMode)}
            aria-label="Bracket type"
            options={options([...modes])}
          />
          <div className="ga-bracket-card" key={mode}>
            <h3>{mode} Brackets</h3>
            <div className="ga-bracket-inputs">
              <div>
                <StatStepper
                  label={'Your ' + sheet}
                  value={current}
                  max={max}
                  onChange={(current) => change({ current })}
                />
                <Button
                  className="ga-next-threshold"
                  size="sm"
                  variant="ghost"
                  disabled={!gap}
                  onClick={() => gap && change({ goal: current + gap })}
                >
                  {gap ? (
                    <>
                      {sheet} for next bracket{' '}
                      <strong>
                        {gap} {sheet}
                      </strong>
                    </>
                  ) : (
                    'Highest listed bracket'
                  )}
                </Button>
              </div>
              <StatStepper label="Goal" value={goal} max={max} onChange={(goal) => change({ goal })} />
            </div>
            <table className="ga-bracket-result">
              <thead>
                <tr>
                  <th>{mode === 'AP' ? 'Required AP' : 'DP Required'}</th>
                  <th>{mode === 'AP' ? 'AP gain' : 'DP Gain'}</th>
                </tr>
              </thead>
              <tbody aria-live="polite">
                <tr>
                  <td>
                    {points} {sheet}
                  </td>
                  <td>{mode === 'AP' ? gain + ' AP' : points + ' DP & ' + bonus + unit + ' dr'}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <table className="ga-bracket-table" ref={table} data-mode={mode} aria-label={mode + ' brackets'}>
            <thead>
              <tr>
                <th aria-label={'Minimum ' + sheet}>{sheet}</th>
                <th aria-label={'Maximum ' + sheet}>{sheet}</th>
                <th>{bonusName}</th>
                {mode !== 'DR' && <th>{mode === 'AP' ? 'Bonus Diff.' : 'Difference'}</th>}
                {mode === 'AP' && <th>Total Attack AP</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const active = before[0] === row.from
                const target = after[0] === row.from
                const difference = mode === 'AP' ? row.diff : row.from === 401 ? 1 : row.to - row.from + 1
                const available = row.from > current
                return (
                  <tr
                    ref={active ? activeRow : undefined}
                    key={row.from}
                    data-current={active}
                    data-goal={target}
                    data-available={available}
                    aria-current={active ? 'true' : undefined}
                    title={row.community ? 'Community comparison range' : undefined}
                    onClick={() => available && change({ goal: row.from })}
                  >
                    <td>
                      {available ? (
                        <Button variant="ghost" size="sm" aria-label={'Set goal to ' + row.from + ' ' + sheet}>
                          {row.from}
                        </Button>
                      ) : (
                        row.from
                      )}
                    </td>
                    <td>{row.to}</td>
                    <td>
                      {row.bonus}
                      {unit ? ' ' + unit : ''}
                    </td>
                    {mode !== 'DR' && (
                      <td>
                        <Meter value={difference} max={mode === 'AP' ? 21 : 8} label={'Difference at ' + row.from} />
                        <span>{difference}</span>
                      </td>
                    )}
                    {row.total !== undefined && (
                      <td>
                        <Meter value={row.total} label={'Total AP at ' + row.to} max={rows.at(-1)?.total} />
                        <span>{row.total}</span>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="gear-between">
            <Source id={456}>Adventurer’s Guide · AP and DP</Source>
            <a
              href="https://garmoth.com/character/default/brackets"
              className="gear-source"
              target="_blank"
              rel="noopener noreferrer"
            >
              Community brackets
            </a>
          </div>
        </div>
      </Collapsible.Root>
    </div>
  )
}
