import { useMemo, useRef, useState } from 'react'
import { BookOpen, Clock3, History, Info, RotateCcw, Target, UsersRound } from 'lucide-react'
import { Button, PageTitle, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { AddSession, Choice, Field, Meter, Reference, dateLabel } from './common'
import { timeLabel } from './insights'
import type { Session } from './session'
import { useGrind } from './state'
import {
  countPace,
  levelInfo,
  monsterPace,
  partyRates,
  remaining,
  samplePace,
  validBonus,
  validObservation,
  validRate,
  type ExpPlan,
  type LevelInput,
  type MonsterPlan,
  type Observation,
  type TimedPlan,
} from './experience'
import { AmountExp, CapText, ExpLimits, ExpLink, LevelReference, PartyExp, pct } from './ExpReference'
import { expSources } from './experienceData'
import { ExpSpots } from './ExpSpots'
import Nav from './Nav'
import './experience.css'

const emptySample: TimedPlan = { label: '', readings: [{ exp: 0, seconds: 3600, expBonus: 0, kills: 0 }] }
const emptyMonster: MonsterPlan = { label: '', base: 0, killsHourly: 0 }
const partyOptions = partyRates.map((p) => ({
  value: String(p.size),
  label: p.size === 1 ? 'Solo' : p.size + ' players · ' + p.share + '% each',
}))
const methods = [
  { value: 'measured', label: 'Timed sample' },
  { value: 'kills', label: 'Monster EXP' },
]

function SampleFields({ plan, setPlan }: { plan: TimedPlan; setPlan: (plan: TimedPlan) => void }) {
  const reading = plan.readings[0]
  const update = (patch: Partial<Observation>) =>
    setPlan({ ...plan, label: plan.label && 'Edited sample', readings: [{ ...reading, ...patch }] })
  const grouped = plan.readings.length > 1
  const recordedSpeed = countPace(plan.readings)
  return (
    <>
      {grouped ? (
        <div className="gr-exp-pool">
          <div>
            <strong>
              {plan.readings.length} runs · {timeLabel(plan.readings.reduce((n, r) => n + r.seconds, 0))}
            </strong>
            <p className="gr-caption">Each run keeps its measured duration and bonus. Select one to edit a copy.</p>
          </div>
          <Select
            aria-label="Select an individual run"
            value=""
            options={[
              { value: '', label: 'Load one run' },
              ...plan.readings.map((r, i) => ({
                value: String(i),
                label: i + 1 + ' · ' + timeLabel(r.seconds) + ' · +' + pct(r.exp) + ' · ' + pct(r.expBonus) + ' bonus',
              })),
            ]}
            onChange={(v) => {
              if (v) setPlan({ label: plan.label + ' · run ' + (Number(v) + 1), readings: [plan.readings[Number(v)]] })
            }}
          />
        </div>
      ) : (
        <div className="gr-fields gr-exp-sample">
          <Field label="Gain (% points)" value={reading.exp} step="any" max={100} onChange={(exp) => update({ exp })} />
          <Field
            label="Sample minutes"
            required
            value={reading.seconds / 60}
            step="any"
            min={0.01}
            max={10080}
            onChange={(minutes) => update({ seconds: minutes * 60 })}
          />
          <Field
            label="Sample bonus (%)"
            value={reading.expBonus}
            step="any"
            max={10000}
            onChange={(expBonus) => update({ expBonus })}
          />
          <Field
            label="Sample kills"
            value={reading.kills}
            placeholder="Optional"
            max={100_000_000}
            onChange={(kills) => update({ kills })}
          />
        </div>
      )}
      {(plan.killsHourly !== undefined || plan.readings.some((run) => run.kills > 0)) && (
        <div className="gr-between">
          <span className="gr-caption">Leave blank for the measured pace. An override uses only counted kills.</span>
          <Field
            label="Override kills / hr"
            value={plan.killsHourly ?? 0}
            placeholder={recordedSpeed ? silver(recordedSpeed) : 'Optional'}
            max={Number.MAX_SAFE_INTEGER}
            step="any"
            onChange={(killsHourly) => setPlan({ ...plan, killsHourly })}
          />
        </div>
      )}
    </>
  )
}

function Calculator({ fresh, reset }: { fresh: boolean; reset: () => void }) {
  const { regional, personal, edit } = useGrind()
  const records = useMemo(
    () => regional.filter((s) => s.mode === 'pve' && s.level < 75 && validObservation(s)),
    [regional],
  )
  const latest = fresh ? undefined : records[0]
  const labels = useMemo(
    () =>
      records.map((s, i) =>
        [i + 1, s.spot, 'Lv. ' + s.level, s.character || s.className, dateLabel(s.date, true), '+' + pct(s.exp)]
          .filter(Boolean)
          .join(' · '),
      ),
    [records],
  )
  const [level, setLevel] = useState(latest?.level ?? 62)
  const [progressByLevel, setProgress] = useState<Record<number, number>>({})
  const [levels, setLevels] = useState<Record<number, LevelInput>>({})
  const [source, setSource] = useState('measured')
  const [plans, setPlans] = useState<Record<number, TimedPlan>>(() =>
    latest
      ? {
          [latest.level]: {
            label: 'Latest session · ' + latest.spot + ' · ' + dateLabel(latest.date, true),
            readings: [latest],
          },
        }
      : {},
  )
  const [monster, setMonster] = useState(emptyMonster)
  const [adjust, setAdjust] = useState(false)
  const [bonus, setBonus] = useState(0)
  const [party, setParty] = useState(1)
  const [hours, setHours] = useState(1)
  const [modal, setModal] = useState<'party' | 'levels' | 'limits' | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const close = () => setModal(null)
  const changeLevel = (n: number, input: LevelInput) => setLevels((old) => ({ ...old, [n]: input }))
  const setPlan = (plan: TimedPlan, n = level) => setPlans((old) => ({ ...old, [n]: plan }))
  function load(plan: ExpPlan) {
    if ('base' in plan) {
      setMonster(plan)
      setSource('kills')
    } else {
      setPlan(plan)
      setSource('measured')
    }
    heading.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function loadSession(record: Session) {
    if (!record || record.mode !== 'pve' || record.level >= 75 || !validObservation(record)) return
    const label = [record.spot, record.character || record.className, dateLabel(record.date, true)]
      .filter(Boolean)
      .join(' · ')
    setLevel(record.level)
    setPlan({ label, readings: [record] }, record.level)
    setSource('measured')
  }
  function chooseLevel(n: number) {
    setLevel(n)
    if (!plans[n]) {
      const readings = records.filter((record) => record.level === n)
      if (readings.length) setPlan({ label: 'My sessions · level ' + n, readings }, n)
    }
    close()
  }

  const info = levelInfo(level, levels[level])
  const progress = progressByLevel[level] ?? 0
  const plan = plans[level] ?? emptySample
  const reading = plan.readings[0]
  const timed = source === 'measured'
  const target = adjust ? bonus : null
  const measured = samplePace(info, plan.readings, target, plan.killsHourly)
  const raw = monsterPace(info, monster.base, monster.killsHourly, target ?? 0, party)
  const result = timed ? measured : raw
  const pace = result?.percent ?? null
  const left = remaining(info, progress, pace ?? 0)
  const eta = left?.seconds ?? null
  const maxLevel = level === 75
  const valid = info.valid && !!left && (!adjust || validBonus(bonus))
  const projectedDays = eta !== null && hours > 0 && hours <= 24 ? Math.ceil(eta / (3600 * hours)) : null
  const useful = result?.useful ?? null
  const first = timed ? measured.firstLimit : null
  const capTarget = useful !== null && useful <= 10000 ? Math.ceil(useful * 100 - 1e-8) / 100 : null
  const activeBonus = target ?? (!timed ? 0 : plan.readings.length === 1 ? reading.expBonus : null)
  const surplus = useful !== null && activeBonus !== null ? activeBonus - useful : 0
  const killsHourly = timed ? measured.killsHourly : monster.killsHourly
  const perKill = result?.perKill ?? null
  const label = timed ? plan.label : monster.label
  const hint = () => {
    if (maxLevel) return 'Combat EXP stops at level 75.'
    if (!Number.isInteger(level) || level < 1 || level > 75 || progress < 0 || progress > 100)
      return 'Use a level from 1 to 75 and progress from 0 to 100%.'
    if (!info.valid) return 'Use whole EXP amounts. The exact cap cannot exceed the full level.'
    if (adjust && !validBonus(bonus)) return 'Use a target bonus from 0 to 10,000%.'
    if (eta === 0) return 'Ready to level.'
    if (timed && !measured.count) {
      if (plan.killsHourly) return 'This speed override needs a measured kill count.'
      if (!reading.exp) return 'Enter a timed EXP gain or choose a saved session.'
      return 'Check the gain, minutes, bonus and whole kill count.'
    }
    if (!timed && !info.total) return 'Enter the full level EXP shown in My Information (P).'
    if (!timed && (!raw || !validRate(monster.killsHourly))) return 'Enter the EXP values and kill rate.'
    if (eta === null) return 'Check the rate and progress.'
    if (projectedDays === null) return 'Enter up to 24 hours per day.'
    return silver(projectedDays) + ' grinding ' + (projectedDays === 1 ? 'day' : 'days') + ' at ' + hours + ' h/day'
  }

  return (
    <>
      <PageTitle
        title="Combat EXP"
        description="Estimate time to your next level from a timed sample or in-game monster EXP."
        actions={
          <>
            <Button onClick={() => setModal('party')}>
              <UsersRound size={15} />
              Party EXP
            </Button>
            <Button onClick={() => setModal('levels')}>
              <BookOpen size={15} />
              EXP per level
            </Button>
            <Button onClick={() => setModal('limits')}>
              <Info size={15} />
              EXP limits
            </Button>
            <AddSession onClick={() => edit({ mode: 'pve', onSaved: loadSession })} />
          </>
        }
      />
      <Nav active="exp" />
      <div className="stack">
        <section className="gr-exp-layout">
          <div className="panel stack gr-padded gr-exp-controls">
            <div className="gr-between">
              <h2 tabIndex={-1} ref={heading}>
                Level calculator
              </h2>
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcw size={14} />
                Reset
              </Button>
            </div>
            <div className="gr-fields gr-three">
              <Field label="Current level" required value={level} min={1} max={75} onChange={setLevel} />
              <Field
                label="Progress (%)"
                value={progress}
                max={100}
                step="any"
                onChange={(value) => setProgress((old) => ({ ...old, [level]: value }))}
              />
              <Field label="Hours per day" value={hours} max={24} step="any" onChange={setHours} />
            </div>
            <div className="gr-fields gr-two">
              <Field
                label="EXP for full level"
                value={info.total}
                placeholder="My Information (P)"
                max={Number.MAX_SAFE_INTEGER}
                disabled={!info.approximate}
                onChange={(total) => changeLevel(level, { ...levels[level], total })}
              />
              <Field
                label="Exact cap / kill"
                value={info.exact}
                placeholder={info.rawCap && !info.exact ? '≈' + silver(info.rawCap) : 'Optional'}
                max={info.total || Number.MAX_SAFE_INTEGER}
                disabled={!info.approximate}
                onChange={(exact) => changeLevel(level, { ...levels[level], exact })}
              />
            </div>
            {info.published && (
              <div className="gr-caption">
                Level 64 uses the <ExpLink href={expSources.level}>October 2026 guide example</ExpLink>. Replace it with
                your in-game amount if different.
              </div>
            )}
            <Tabs value={source} onChange={setSource} aria-label="EXP calculation method" options={methods} />
            {timed && !!records.length && (
              <div className="gr-exp-picker">
                <Choice
                  label="Recorded session"
                  placeholder="Search my sessions"
                  value={label}
                  items={labels}
                  onChange={(label) => loadSession(records[labels.indexOf(label)])}
                  icon={<History size={15} />}
                />
                {label && (
                  <Button variant="ghost" size="sm" onClick={() => setPlan(emptySample)}>
                    Enter manually
                  </Button>
                )}
              </div>
            )}
            {(!timed || !records.length) && label && (
              <div className="gr-between">
                <strong className="gr-exp-plan">{label}</strong>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => (timed ? setPlan(emptySample) : setMonster(emptyMonster))}
                >
                  Enter manually
                </Button>
              </div>
            )}
            {timed ? (
              <SampleFields plan={plan} setPlan={(value) => setPlan(value)} />
            ) : (
              <div className="gr-fields gr-three">
                <Field
                  label="Base EXP / kill"
                  placeholder="Solo base"
                  value={monster.base}
                  step="any"
                  max={Number.MAX_SAFE_INTEGER}
                  onChange={(base) => setMonster({ ...monster, base })}
                />
                <Field
                  label="Kills / hr"
                  value={monster.killsHourly}
                  step="any"
                  max={Number.MAX_SAFE_INTEGER}
                  onChange={(killsHourly) => setMonster({ ...monster, killsHourly })}
                />
                <Select
                  label="Party size"
                  value={String(party)}
                  options={partyOptions}
                  onChange={(value) => setParty(Number(value))}
                />
              </div>
            )}
            <div className="gr-between">
              <Switch
                label={timed ? 'Project a different EXP bonus' : 'Apply an EXP bonus'}
                checked={adjust}
                onChange={setAdjust}
              />
              {adjust && <Field label="Target bonus (%)" value={bonus} max={10000} step="any" onChange={setBonus} />}
            </div>
            <p className="gr-caption">
              {timed
                ? 'Use the change in your EXP bar at one level, including buffs. Add a kill count to estimate the useful bonus. Changes here leave your journal intact.'
                : 'Use solo base EXP from Monster Zone Info and the whole party’s shared kills per hour. The limit applies to your share after bonuses.'}
            </p>
          </div>
          <div className="panel gr-padded gr-projection gr-exp-results">
            <div className="gr-between">
              <h3>
                <Target size={17} />
                {maxLevel ? 'Maximum level' : info.approximate ? 'Level ' + level + ' → ' + (level + 1) : 'Next level'}
              </h3>
              <span className="gr-gold">{maxLevel ? '100%' : left ? pct(progress, 4) : '—'}</span>
            </div>
            <Meter fraction={maxLevel ? 1 : left ? progress / 100 : 0} label="Current level progress" />
            <div className="gr-eta" aria-live="polite">
              <span>
                <Clock3 size={15} />
                Estimated time left
              </span>
              <strong>{maxLevel ? 'Max level' : !valid || eta === null ? '—' : timeLabel(eta)}</strong>
              <span>{hint()}</span>
            </div>
            <dl className="gr-stat-grid gr-two">
              <div>
                <dt>Progress / hr</dt>
                <dd>{pct(pace)}</dd>
              </div>
              <div>
                <dt>EXP to next level</dt>
                <dd>{left?.exp != null ? silver(left.exp) : '—'}</dd>
              </div>
              <div>
                <dt>Limit / kill</dt>
                <dd>
                  <CapText info={info} />
                </dd>
              </div>
              <div>
                <dt>Useful EXP bonus cap</dt>
                <dd>
                  {useful !== null && (timed || !info.exact) && '≈'}
                  {first !== null && first !== useful && pct(first, 2) + '–'}
                  {pct(useful, 2)}
                </dd>
              </div>
              <div>
                <dt>EXP / hr</dt>
                <dd>
                  <AmountExp value={result?.hourly ?? null} compact />
                </dd>
              </div>
              <div>
                <dt>EXP / kill</dt>
                <dd>
                  {perKill !== null ? (
                    <AmountExp value={perKill} compact />
                  ) : timed ? (
                    pct(measured.percentPerKill, 7)
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>Minimum kills left</dt>
                <dd>
                  {left ? (
                    <>
                      {(!info.exact || !info.total) && '≈'}
                      {silver(left.minimumKills)}
                    </>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>Kills / hr</dt>
                <dd>{killsHourly && validRate(killsHourly) ? silver(killsHourly) : '—'}</dd>
              </div>
            </dl>
            {capTarget !== null && activeBonus !== capTarget && (
              <div className="gr-between gr-exp-target">
                <span className="gr-caption">
                  {surplus > 0.01
                    ? surplus.toLocaleString('en-US', { maximumFractionDigits: 2 }) +
                      ' bonus points above the estimated cap'
                    : first !== null && first !== useful
                      ? 'The range covers the first and last runs to reach the limit.'
                      : 'Compare your pace at the bonus cap.'}
                </span>
                <Button
                  size="sm"
                  onClick={() => {
                    setAdjust(true)
                    setBonus(capTarget)
                  }}
                >
                  Use {pct(capTarget, 2)} bonus
                </Button>
              </div>
            )}
            {timed && (measured.inconsistent || measured.atLimit || measured.clipped || measured.uncertain) ? (
              <p className="gr-warning">
                {measured.inconsistent
                  ? 'Recorded gains exceed the estimated limit. Check the level and kill count. The original observation is preserved.'
                  : measured.atLimit
                    ? 'Recorded gains reach the limit. The unbuffed base is unknown, so a lower bonus may still give the same EXP.'
                    : measured.clipped
                      ? 'The per-kill limit reduces the projected gain.'
                      : 'A run without counted kills is scaled linearly. This may overestimate a capped gain.'}
              </p>
            ) : !timed && raw?.capped ? (
              <p className="gr-warning">At the per-kill limit. Additional EXP bonus has no effect on this monster.</p>
            ) : (
              <p className="gr-caption">
                {timed && measured.countedRuns < measured.count
                  ? 'Every sample needs a kill count to estimate the bonus cap.'
                  : timed
                    ? 'The bonus cap assumes a similar mix of monsters in each run.'
                    : 'The bonus cap is the total bonus at which this monster reaches the limit.'}
              </p>
            )}
          </div>
        </section>
        <ExpSpots info={info} progress={progress} target={target} party={party} load={load} onSaved={loadSession} />
        <p className="gr-caption">
          Runs use total EXP gain divided by recorded time at this level. Kill speeds use only counted kills. Bonus
          projections assume the same route, speed and party.{' '}
          <Reference citation={10678}>October 2026 EXP changes</Reference>
        </p>
      </div>
      {modal === 'limits' && <ExpLimits close={close} />}
      {modal === 'party' && (
        <PartyExp
          info={info}
          party={party}
          base={monster.base}
          bonus={target ?? 0}
          close={close}
          select={(size) => {
            setParty(size)
            setSource('kills')
            close()
          }}
        />
      )}
      {modal === 'levels' && (
        <LevelReference
          level={level}
          levels={levels}
          personal={personal}
          change={changeLevel}
          close={close}
          choose={chooseLevel}
        />
      )}
    </>
  )
}

export default function CombatExp() {
  const [reset, setReset] = useState(0)
  return <Calculator key={reset} fresh={reset > 0} reset={() => setReset((n) => n + 1)} />
}
