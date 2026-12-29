import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Axe,
  ChefHat,
  Crosshair,
  Fish,
  FlaskConical,
  Hammer,
  Leaf,
  Sailboat,
  Shield,
  Swords,
  Target,
  Wheat,
} from 'lucide-react'
import { Button, Input, PageTitle, Select, Switch, Tabs } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import {
  apBonus,
  apBrackets,
  AP_LIMIT,
  bracketAt,
  dpBrackets,
  dpFlat,
  dpReduction,
  DP_LIMIT,
  drBrackets,
  monsterBonus,
  nextBracket,
  type Bracket,
} from './brackets'
import { masteries, masteryAt, masteryForEffect, masteryTable, nextMasteryEffect, type MasteryTable } from './mastery'
import { Bar, delta, guide, Metric, Notes, NumberField, patch, Source } from './shared'

type Comparison = { label: string; current: number; goal: number; unit?: string }
function Compare({ values }: { values: Comparison[] }) {
  return (
    <div className="enh-compare">
      <div>
        <span>Effect</span>
        <span>Current</span>
        <span>Goal</span>
        <span>Change</span>
      </div>
      {values.map(({ label, current, goal, unit = '' }) => (
        <div key={label}>
          <span>{label}</span>
          <span>
            {current.toLocaleString('en-US')}
            {unit}
          </span>
          <span>
            {goal.toLocaleString('en-US')}
            {unit}
          </span>
          <strong className={goal === current ? 'muted' : goal > current ? 'enh-good' : 'enh-bad'}>
            {delta(goal - current, unit)}
          </strong>
        </div>
      ))}
    </div>
  )
}

type Threshold = { minimum: number; cells: ReactNode[] }
function ReferenceTable({
  rows,
  labels,
  title,
  current,
  goal,
  limit,
  setGoal,
}: {
  rows: Threshold[]
  labels: string[]
  title: string
  current: number
  goal: number
  limit: number
  setGoal: (n: number) => void
}) {
  const [trim, setTrim] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const currentIndex = rows.findLastIndex((row) => row.minimum <= current)
  const goalIndex = rows.findLastIndex((row) => row.minimum <= goal)
  function reveal(index: number) {
    const scroll = viewport.current
    const row = scroll?.querySelector('[data-bracket="' + index + '"]')
    if (!scroll || !row) return
    // Move the long data table without pulling the form out of the viewport.
    const offset = row.getBoundingClientRect().top - scroll.getBoundingClientRect().top
    scroll.scrollTop += offset - Math.max(52, scroll.clientHeight * 0.2)
  }
  useLayoutEffect(() => reveal(currentIndex), [currentIndex, title, trim])
  return (
    <section className="panel enh-reference">
      <div className="enh-section-head">
        <h2>{title}</h2>
        <Switch label="Show nearby brackets" checked={trim} onChange={setTrim} />
      </div>
      <div className="enh-legend">
        <Button variant="ghost" size="sm" onClick={() => reveal(currentIndex)} aria-label="Show current bracket">
          <i />
          Current · {silver(current)}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => reveal(goalIndex)} aria-label="Show goal bracket">
          <i />
          Goal · {silver(goal)}
        </Button>
        <span>Choose a range to set your goal.</span>
      </div>
      <div className="table-scroll enh-table-wrap" ref={viewport}>
        <table className="data-table enh-table">
          <thead>
            <tr>
              <th>Range</th>
              {labels.map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ minimum, cells }, index) => {
              if (
                trim &&
                (index < Math.min(currentIndex, goalIndex) - 2 || index > Math.max(currentIndex, goalIndex) + 2)
              )
                return null
              const end = rows[index + 1] ? rows[index + 1].minimum - 1 : limit
              return (
                <tr
                  key={minimum}
                  data-bracket={index}
                  aria-current={index === currentIndex ? 'true' : undefined}
                  className={index === currentIndex ? 'enh-current' : index === goalIndex ? 'enh-goal' : ''}
                >
                  <th scope="row">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={'Set goal to ' + minimum}
                      onClick={() => setGoal(minimum)}
                    >
                      {silver(minimum)}
                      {end > minimum && ' – ' + silver(end)}
                    </Button>
                  </th>
                  {cells.map((value, i) => (
                    <td key={labels[i]}>{value}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function GoalPanel({
  label,
  from,
  to,
  change,
  next,
  lower,
  limit,
  step = 1,
  children,
}: {
  label: string
  from: number
  to: number
  change: (from: number, to: number) => void
  next?: number
  lower: number
  limit: number
  step?: number
  children?: ReactNode
}) {
  return (
    <section className="panel enh-section enh-goal-panel">
      <div className="enh-form-grid">
        <NumberField
          label={'Current ' + label}
          value={from}
          onChange={(n) => change(n, to)}
          max={limit}
          step={step}
          buttons
        />
        <NumberField
          label={'Target ' + label}
          value={to}
          onChange={(n) => change(from, n)}
          max={limit}
          step={step}
          buttons
        />
      </div>
      <div className="enh-inline-stats">
        <Metric name={'Required ' + label} accent>
          {delta(to - from)}
        </Metric>
        {children}
      </div>
      {next != null ? (
        <div className="enh-next">
          <div>
            <span>
              {next - from} {label} to the next bracket
            </span>
            <Button size="sm" variant="ghost" onClick={() => change(from, next)}>
              Target {silver(next)}
              <ArrowRight size={14} />
            </Button>
          </div>
          <Bar value={from - lower} max={next - lower} label="Progress to next bracket" />
        </div>
      ) : (
        <p className="muted">Last published bracket reached.</p>
      )}
    </section>
  )
}

const displays = {
  ap: { label: 'AP', name: 'Attack power', brackets: apBrackets, limit: AP_LIMIT },
  dp: { label: 'DP', name: 'Damage reduction rate', brackets: dpBrackets, limit: DP_LIMIT },
  dr: { label: 'DP', name: 'Flat damage reduction', brackets: drBrackets, limit: DP_LIMIT },
}
type Mode = keyof typeof displays
const modes = [
  {
    value: 'ap',
    label: (
      <>
        <Swords size={16} /> AP
      </>
    ),
  },
  {
    value: 'dp',
    label: (
      <>
        <Shield size={16} /> DP rate
      </>
    ),
  },
  {
    value: 'dr',
    label: (
      <>
        <Target size={16} /> Flat DR
      </>
    ),
  },
]
function combatRows(brackets: readonly Bracket[], mode: Mode): Threshold[] {
  return brackets.map(([minimum, bonus], i) => {
    const step = bonus - (brackets[i - 1]?.[1] ?? 0)
    const display = mode === 'dp' ? '%' : ''
    const end = brackets[i + 1] ? brackets[i + 1][0] - 1 : AP_LIMIT
    const boost = monsterBonus(minimum)
    const attack = [
      boost === monsterBonus(end) ? delta(boost) : delta(boost) + ' – ' + delta(monsterBonus(end)),
      silver(minimum + bonus),
      silver(minimum + bonus + boost),
    ]
    return {
      minimum,
      cells: [
        delta(bonus, display),
        <span className="enh-change">{delta(step, display)}</span>,
        ...(mode === 'ap' ? attack : [mode === 'dp' ? delta(dpFlat(minimum)) : delta(dpReduction(minimum), '%')]),
      ],
    }
  })
}

export function BracketsPage() {
  const [mode, setMode] = useSaved<Mode>('enhance.brackets.mode', 'ap')
  const [ap, setAP] = useSaved('enhance.brackets.ap', { from: 260, to: 270 })
  const [dp, setDP] = useSaved('enhance.brackets.dp', { from: 389, to: 401 })
  const { label, name, brackets, limit } = displays[mode] ?? displays.ap
  const attacking = mode === 'ap'
  const { from, to } = attacking ? ap : dp
  const update = (a: number, b: number) => (attacking ? setAP : setDP)({ from: a, to: b })
  const current = bracketAt(brackets, from)
  const next = nextBracket(brackets, from)
  const total = (n: number) => n + apBonus(n)
  const effects: Comparison[] = attacking
    ? [
        { label: 'Displayed AP', current: from, goal: to },
        { label: 'Bonus AP', current: apBonus(from), goal: apBonus(to) },
        { label: 'Total AP', current: total(from), goal: total(to) },
        { label: 'Monster bonus', current: monsterBonus(from), goal: monsterBonus(to) },
        { label: 'PvE subtotal', current: total(from) + monsterBonus(from), goal: total(to) + monsterBonus(to) },
      ]
    : [
        { label: 'Displayed DP', current: from, goal: to },
        { label: 'DR rate', current: dpReduction(from), goal: dpReduction(to), unit: '%' },
        { label: 'Flat DR', current: dpFlat(from), goal: dpFlat(to) },
      ]
  return (
    <>
      <PageTitle
        title="AP & DP Brackets"
        description="Compare the bonuses from your displayed stats."
        actions={
          <Button asChild>
            <Link to="/mastery-brackets/gathering">
              <Leaf size={16} />
              Life skill mastery
            </Link>
          </Button>
        }
      />
      <Tabs value={mode} onChange={(v) => setMode(v as Mode)} options={modes} aria-label="Combat stat" />
      <div className="enh-two">
        <GoalPanel label={label} from={from} to={to} change={update} next={next?.[0]} lower={current[0]} limit={limit}>
          <Metric name={attacking ? 'Total AP gain' : mode === 'dp' ? 'DR rate change' : 'Flat DR gain'}>
            {attacking
              ? delta(total(to) - total(from))
              : delta(bracketAt(brackets, to)[1] - current[1], mode === 'dp' ? '%' : '')}
          </Metric>
        </GoalPanel>
        <section className="panel enh-section">
          <h2>Bonus comparison</h2>
          <Compare values={effects} />
          <p className="enh-hint">
            {attacking
              ? 'PvE subtotal includes the bracket’s extra monster AP. Gear effects, buffs and zone caps are excluded.'
              : 'The percentage and flat damage reduction bonuses apply separately. Rate changes are percentage points.'}
          </p>
        </section>
      </div>
      <ReferenceTable
        rows={combatRows(brackets, mode)}
        labels={
          attacking
            ? ['Bonus AP', 'Bonus gain', 'Monster AP', 'Total at start', 'PvE at start']
            : [mode === 'dp' ? 'DR rate' : 'Flat DR', 'Gain', mode === 'dp' ? 'Flat DR at start' : 'DR rate at start']
        }
        title={name + ' brackets'}
        current={from}
        goal={to}
        setGoal={(n) => update(from, n)}
        limit={limit}
      />
      <Notes>
        <Source href={guide(456)}>Pearl Abyss · 24 Sep 2026</Source> Displayed AP through 450 and DP through 531.
        Monster AP changes with each AP point above 309.
      </Notes>
    </>
  )
}

const skills: Record<string, typeof Leaf> = {
  gathering: Axe,
  fishing: Fish,
  cooking: ChefHat,
  alchemy: FlaskConical,
  processing: Hammer,
  hunting: Crosshair,
  sailing: Sailboat,
  training: Wheat,
}
const skillOptions = Object.entries(masteries).map(([key, table]) => {
  const Icon = skills[key]
  return {
    value: key,
    label: (
      <>
        <Icon size={15} />
        {table.label}
      </>
    ),
  }
})

function EffectFinder({
  table,
  from,
  unit,
  setGoal,
}: {
  table: MasteryTable
  from: number
  unit: string
  setGoal: (n: number) => void
}) {
  const [effect, select] = useState(() =>
    Math.max(
      0,
      table.effects.findIndex((_, i) => nextMasteryEffect(table, i, from)),
    ),
  )
  const [entered, setEntered] = useState<string>()
  const next = nextMasteryEffect(table, effect, from)
  const highest = table.rows.at(-1)![effect + 1]
  const suggestion = next?.[effect + 1] ?? highest
  const text = entered ?? String(suggestion)
  const target = Number(text)
  const valid = text !== '' && Number.isFinite(target) && target >= 0 && (!!unit || Number.isInteger(target))
  const row = valid ? masteryForEffect(table, effect, target) : undefined
  return (
    <section className="panel enh-section">
      <div className="enh-section-head">
        <h2>
          <Target size={17} />
          Find mastery by bonus
        </h2>
        {next && (
          <Button size="sm" variant="ghost" onClick={() => setEntered(undefined)}>
            Next increase · {next[effect + 1]}
            {unit}
          </Button>
        )}
      </div>
      <div className="enh-effect-finder">
        <Select
          label="Effect"
          value={String(effect)}
          options={table.effects.map((label, i) => ({ value: String(i), label }))}
          onChange={(v) => {
            select(Number(v))
            setEntered(undefined)
          }}
        />
        <Input
          label={unit ? 'Minimum bonus (%)' : 'Minimum batches'}
          type="number"
          inputMode={unit ? 'decimal' : 'numeric'}
          min={0}
          max={highest}
          step={unit ? 'any' : 1}
          value={text}
          onChange={(e) => setEntered(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          aria-invalid={!row}
        />
        <Metric name="First qualifying bracket" accent>
          {row ? silver(row[0]) : '—'}
        </Metric>
        <Metric name="Additional mastery">{row ? silver(Math.max(0, row[0] - from)) : '—'}</Metric>
        <Button
          disabled={!row}
          onClick={() => {
            if (row) setGoal(row[0])
          }}
        >
          Use as goal
          <ArrowRight size={14} />
        </Button>
      </div>
      <p className="enh-hint" role="status">
        {!valid
          ? 'Enter a nonnegative ' + (unit ? 'bonus percentage.' : 'whole batch count.')
          : !row
            ? 'The highest published ' + table.effects[effect].toLowerCase() + ' value is ' + highest + unit + '.'
            : table.effects[effect] +
              ' reaches ' +
              row[effect + 1] +
              unit +
              ' at ' +
              silver(row[0]) +
              ' mastery.' +
              (from >= row[0] ? ' You already meet this target.' : '') +
              ' Uses the first published row at or above your entry.'}
      </p>
    </section>
  )
}

export function MasteryPage({ skill }: { skill: string }) {
  const navigate = useNavigate()
  const key = Object.hasOwn(masteries, skill) ? skill : 'gathering'
  const table = masteryTable(key)
  const [{ from, to }, save] = useSaved('enhance.mastery.' + key, { from: 1500, to: 2000 })
  const { current, next } = masteryAt(table, from)
  const goal = masteryAt(table, to).current
  const unit = key === 'processing' ? '' : '%'
  const comparisons = table.effects.map((label, i) => ({ label, current: current[i + 1], goal: goal[i + 1], unit }))
  const ranges = table.rows.map(([minimum, ...values]) => ({
    minimum,
    cells: values.map((v) => v.toLocaleString('en-US') + unit),
  }))
  return (
    <>
      <PageTitle
        title="Life Skill Mastery"
        description="Find your active bracket and compare the next upgrade."
        actions={
          <Button asChild>
            <Link to="/brackets">
              <Swords size={16} />
              AP & DP brackets
            </Link>
          </Button>
        }
      />
      <Tabs
        value={key}
        onChange={(v) => navigate('/mastery-brackets/' + v)}
        options={skillOptions}
        className="enh-skills"
        aria-label="Life skill"
      />
      <div className="enh-two">
        <GoalPanel
          label="mastery"
          from={from}
          to={to}
          change={(a, b) => save({ from: a, to: b })}
          lower={current[0]}
          next={next?.[0]}
          step={key === 'processing' ? 20 : 50}
          limit={3000}
        >
          <Metric name="Active bracket">
            {silver(current[0])}
            {next && ' – ' + silver(next[0] - 1)}
          </Metric>
        </GoalPanel>
        <section className="panel enh-section">
          <h2>{table.label} bonuses</h2>
          <Compare values={comparisons} />
          <p className="enh-hint">{table.note}</p>
        </section>
      </div>
      <EffectFinder key={key} table={table} from={from} unit={unit} setGoal={(to) => save({ from, to })} />
      <ReferenceTable
        rows={ranges}
        labels={[...table.effects]}
        title={table.label + ' mastery brackets'}
        current={from}
        goal={to}
        setGoal={(n) => save({ from, to: n })}
        limit={3000}
      />
      <Notes>
        <Source href={patch(8046)}>Pearl Abyss · 9 Jan 2025</Source> PC mastery snapshot up to 3,000. Percentage changes
        are in percentage points.
      </Notes>
    </>
  )
}
