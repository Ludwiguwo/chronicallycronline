import { Activity, useState } from 'react'
import { Link } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { Button, Check, Empty, Select, Switch, Tabs } from '@/components/ui'
import { classNames } from '@/lib/classes'
import { calculate } from './build'
import { combatProfile, specLabel, specOptions } from './character'
import {
  areaProjection,
  areaTarget,
  capRows,
  defaultDuel,
  defaultTarget,
  duel,
  project,
  relativeDamage,
  speciesPower,
  type AttackAdjustments,
  type DuelSettings,
  type Modifier,
} from './combat'
import {
  AreaArt,
  AreaPicker,
  Assumptions,
  Favorite,
  MonsterTarget,
  SpeciesIcon,
  powerKeys,
  powerLabels,
  type TargetProps,
} from './ComparisonAreas'
import { ComparisonWorkspace, formatValue, PairedStat, useComparison } from './ComparisonWorkspace'
import { ChangeNumber, Hint, Meter, Numeric, SearchBox, Source, choices, options, route, usePlanner } from './shared'

export function Defender({ t, update }: TargetProps) {
  const profile = combatProfile(t.defender, t.spec)
  return (
    <>
      <div className="gear-between">
        <h3>Defender</h3>
        <Button size="sm" variant="ghost" onClick={() => update(defaultTarget(true))}>
          Reset target
        </Button>
      </div>
      <div className="gear-fields">
        <Select
          label="Defender class"
          options={options(classNames)}
          value={t.defender}
          onChange={(defender) => update({ defender })}
        />
        <Select
          label="Defender specialization"
          options={specOptions(t.defender)}
          value={t.spec}
          onChange={(v) => update({ spec: v === 'Awakening' ? 'Awakening' : 'Succession' })}
        />
      </div>
      <Switch
        checked={t.protected}
        onChange={(v) => update({ protected: v })}
        label={'Super Armor' + (profile.armor ? ' · ' + profile.armor + '%' : '')}
      />
      <small className="muted">
        {profile.role
          ? profile.type + ' · ' + profile.role
          : 'Group not listed. No class or Super Armor modifier applied.'}{' '}
        · <Source id={225}>Class matchups</Source>
        {t.defender === 'Agent' && <Source id={10401}>Agent · Succession</Source>}
      </small>
    </>
  )
}
export function Explanation({ pvp }: { pvp: boolean }) {
  return (
    <Hint>
      Attack index is a comparison estimate. We subtract flat DR from effective AP, then apply expected hit, critical,
      back attack and reduction multipliers. Critical hits use a 2× baseline and back attacks use{' '}
      {pvp ? '1.2×' : '1.5×'}.{' '}
      {pvp
        ? 'The model adds published class advantages and optional Super Armor.'
        : 'Species bonuses are included before the cap.'}{' '}
      Actual damage depends on skills, hidden stats, hit formulas and target mechanics.
    </Hint>
  )
}
function AttackIndex({ t, update, food, setFood }: TargetProps & { food: boolean; setFood: (food: boolean) => void }) {
  const { b } = usePlanner()
  const { second } = useComparison()
  const active = food ? b : { ...b, buffsOn: false }
  const other = food ? second : { ...second, buffsOn: false }
  const s = calculate(active),
    d = calculate(other)
  const a = project(active, t, s),
    c = project(other, t, d)
  const lines: [string, number, number, string?][] = [
    ['Displayed AP', s.ap, d.ap],
    ['Displayed AAP', s.aap, d.aap],
    ['Weapon adjustment', a.blend, c.blend],
    ['Attack before limits', a.raw, c.raw],
    ['Effective AP', a.effective, c.effective],
    ['Target DR', a.dr, c.dr],
    ['Accuracy bonuses', s.stats.accuracy, d.stats.accuracy],
    ['Hit chance', a.hit, c.hit, '%'],
    ['Critical chance', a.crit, c.crit, '%'],
    ['Critical damage bonus', s.stats.critDmg, d.stats.critDmg, '%'],
    ['Back attack bonus', s.stats.back, d.stats.back, '%'],
    ['Special attack bonus', s.stats.special, d.stats.special, '%'],
  ]
  if (t.pvp) lines.push(['Class advantage', a.classBonus, c.classBonus, '%'], ['Super Armor DR', a.armor, c.armor, '%'])
  else lines.push(['AP lost to cap', a.wasted, c.wasted])
  return (
    <>
      <small className="muted">Compare both builds against the same target.</small>
      {t.pvp ? <Defender t={t} update={update} /> : <MonsterTarget t={t} update={update} compact />}
      <Assumptions t={t} update={update} open />
      <div className="gear-fields">
        {[
          { build: active, result: a },
          { build: other, result: c },
        ].map(({ build, result }, i) => (
          <div className="ga-index" key={i}>
            <b>{build.name}</b>
            <small>
              {build.cls} · {specLabel(build.cls, build.spec)}
              {t.pvp ? ' · ' + (result.attacker.role ?? 'Unlisted') : ''}
            </small>
            <strong>{formatValue(result.index)}</strong>
            <small>Attack index</small>
            <Meter label={'Attack index for ' + build.name} value={result.index} max={Math.max(a.index, c.index, 1)} />
          </div>
        ))}
      </div>
      <div className="gear-between">
        <Check label="Include enabled consumables" checked={food} onChange={setFood} />
        <b>
          {a.index > 0 ? (
            <>
              <ChangeNumber value={(c.index / a.index - 1) * 100} unit="%" /> vs active
            </>
          ) : (
            'Active index is zero'
          )}
        </b>
      </div>
      <div className="ga-list">
        {lines.map(([label, left, right, suffix]) => (
          <PairedStat
            key={label}
            left={left}
            right={right}
            label={label}
            suffix={suffix}
            lower={label === 'AP lost to cap' || label === 'Target DR'}
          />
        ))}
      </div>
      <Explanation pvp={t.pvp} />
    </>
  )
}

const modNames: Record<Modifier, string> = {
  none: 'None',
  down: 'Additional Down Attack Damage',
  back: 'Additional Back Attack Damage',
  air: 'Additional Air Attack Damage',
}
function Duel() {
  const { b } = usePlanner()
  const { second } = useComparison()
  const [values, setValues] = useState<DuelSettings>(defaultDuel)
  const edit = (patch: Partial<DuelSettings>) => setValues((prev) => ({ ...prev, ...patch }))
  const result = duel(b, second, values)
  const type = result.attacker.type ?? 'All'
  return (
    <div className="ga-duel ga-stack">
      <div className="ga-versus">
        {[b, second].map((build, i) => (
          <div key={i}>
            <small>{i ? 'Defender' : 'Attacker'}</small>
            <span>
              <b>{build.cls}</b> {specLabel(build.cls, build.spec)}
            </span>
            <span>{(i ? result.defender : result.attacker).role ?? 'Unlisted role'}</span>
          </div>
        ))}
      </div>
      <div className="ga-duel-totals">
        {[
          ['Sheet AP', result.main.ap],
          ['Sheet AAP', result.main.aap],
          ['PvP AP', result.pvpAP],
          ['PvP AAP', result.pvpAAP],
        ].map(([label, n]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{formatValue(Number(n))}</b>
          </div>
        ))}
      </div>
      <div className="ga-duel-block">
        <div className="gear-fields">
          <Numeric
            label="All Accuracy"
            max={20000}
            value={result.accuracy}
            onChange={(accuracy) => edit({ accuracy })}
          />
          <Numeric
            label={type + ' Evasion'}
            max={20000}
            value={result.evasion}
            onChange={(evasion) => edit({ evasion })}
          />
        </div>
        <output className="ga-output">Hit Rate · {formatValue(result.hit, '%')}</output>
      </div>
      <div className="ga-duel-block">
        <div className="gear-fields">
          <Numeric
            label="Critical Hit Damage %"
            min={-100}
            max={1000}
            value={result.critDamage}
            onChange={(critDamage) => edit({ critDamage })}
          />
          <Numeric label="Health Points" max={1000000} value={result.health} onChange={(health) => edit({ health })} />
          <Numeric label="Critical Hit Chance %" max={100} value={result.crit} onChange={(crit) => edit({ crit })} />
          <Numeric
            label="Damage Reduction Rate %"
            max={100}
            value={result.reduction}
            onChange={(reduction) => edit({ reduction })}
          />
          <Select
            label="Combat Modifier"
            options={choices(modNames)}
            value={values.modifier}
            onChange={(v) => edit({ modifier: v as Modifier, extraDamage: undefined })}
          />
          <Numeric
            label={type + ' Damage Reduction (PvP)'}
            value={result.dr}
            max={20000}
            onChange={(dr) => edit({ dr })}
          />
          {values.modifier !== 'none' && (
            <Numeric
              label={modNames[values.modifier] + ' %'}
              min={-100}
              max={1000}
              value={result.extraDamage}
              onChange={(extraDamage) => edit({ extraDamage })}
            />
          )}
          <Switch
            label={'Super Armor' + (result.defender.armor ? ' · ' + result.defender.armor + '%' : '')}
            checked={values.protected}
            onChange={(v) => edit({ protected: v })}
            disabled={!result.defender.armor}
          />
        </div>
      </div>
      <div className="ga-duel-block">
        <div className="gear-fields">
          <Select
            label="Skill Used"
            options={options(['Succession', 'Awakening', 'Absolute'])}
            value={values.skill}
            onChange={(v) => edit({ skill: v as DuelSettings['skill'] })}
          />
          <Numeric
            label="Skill Modifier %"
            max={1000000}
            value={values.skillPercent}
            onChange={(skillPercent) => edit({ skillPercent })}
          />
          <Numeric label="Multiplier" min={1} max={1000} value={values.hits} onChange={(hits) => edit({ hits })} />
          <Numeric
            label="Skill PvP Modifier %"
            max={100}
            step={0.1}
            value={values.pvpPercent}
            onChange={(pvpPercent) => edit({ pvpPercent })}
          />
        </div>
      </div>
      <div className="ga-duel-result">
        <output className="ga-output" aria-live="polite">
          Total Damage · {formatValue(result.damage)} HP
        </output>
        {result.portion !== undefined && (
          <>
            <Meter label="Portion of defender HP" value={result.portion} />
            <b>{formatValue(result.portion, '%')} of defender HP</b>
          </>
        )}
        <small>
          Estimated skill damage · Class advantage {result.classBonus}% · Super Armor {result.armor}%
        </small>
      </div>
      <Button size="sm" onClick={() => setValues(defaultDuel)}>
        <RotateCcw size={14} />
        Reset to build stats
      </Button>
      <Hint>
        Calibrated from public Warrior examples. Edited values override the loadouts until reset. The estimate uses the
        selected weapon, a 30% off-weapon contribution for non-Absolute skills, and{' '}
        <Source id={225}>class matchups</Source>. Actual hits can vary by skill and target.
      </Hint>
    </div>
  )
}

const tuning: AttackAdjustments = { critical: 100, back: 0, extraAP: 0 }
function PveDamage({ t, update }: TargetProps) {
  const { b, summary: s } = usePlanner()
  const { second } = useComparison()
  const d = calculate(second)
  const [left, setLeft] = useState(tuning),
    [right, setRight] = useState(tuning)
  const [debuff, setDebuff] = useState('20'),
    [extra, setExtra] = useState(0)
  const [query, search] = useState('')
  const [only, setOnly] = useState(false)
  const a = speciesPower(b, t, s, left.extraAP),
    c = speciesPower(second, t, d, right.extraAP)
  const rows = capRows(b, t, s, left.extraAP, { order: 'name', query, onlyFavorites: only }).sort(
    (x, y) => Number(y.area.name === t.zone) - Number(x.area.name === t.zone),
  )
  const shred = debuff === 'build' ? undefined : Number(debuff)
  const adjustments: [keyof AttackAdjustments, string, string][] = [
    ['critical', 'Critical Hit Chance', '%'],
    ['back', 'Back Attack Rate', '%'],
    ['extraAP', 'Additional AP', 'AP'],
  ]
  const adjusted =
    extra !== 0 ||
    debuff !== '20' ||
    adjustments.some(([key]) => left[key] !== tuning[key] || right[key] !== tuning[key])
  const empty = !Object.values(b.gear).some(Boolean) && !Object.values(second.gear).some(Boolean)
  return (
    <>
      {empty && !adjusted && (
        <div className="ga-start">
          <span>Try extra AP on both sides without editing your builds.</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setLeft({ ...tuning, extraAP: 1000 })
              setRight({ ...tuning, extraAP: 1050 })
            }}
          >
            Try +1,000 vs +1,050 AP
          </Button>
        </div>
      )}
      <div className="ga-list ga-pve-stats">
        {powerKeys.map((k) => (
          <PairedStat
            key={k}
            label={k === 'monster' ? 'Monster AP' : powerLabels[k] + ' AP'}
            left={a[k]}
            right={c[k]}
          />
        ))}
        <PairedStat label="All Special Attack Extra Damage" left={s.stats.special} right={d.stats.special} suffix="%" />
        <PairedStat label="Critical Hit Damage" left={s.stats.critDmg} right={d.stats.critDmg} suffix="%" />
        <PairedStat label="Additional Back Attack Damage" left={s.stats.back} right={d.stats.back} suffix="%" />
      </div>
      <div className="ga-duel-block">
        <div className="gear-fields">
          <Select
            label="DR Debuff add-on"
            options={[
              { value: '20', label: '−20 DR Debuff' },
              { value: '0', label: 'No DR Debuff' },
              { value: 'build', label: 'Use build add-ons' },
            ]}
            value={debuff}
            onChange={setDebuff}
          />
          <Numeric label="Additional DR Debuff" value={extra} min={-20000} max={20000} onChange={setExtra} />
        </div>
        {adjustments.map(([key, label, unit]) => (
          <div className="ga-pair ga-tuning" key={key}>
            <span>
              <Numeric
                aria={'Left ' + label}
                min={key === 'extraAP' ? -20000 : 0}
                max={key === 'extraAP' ? 20000 : 100}
                value={left[key]}
                onChange={(n) => setLeft({ ...left, [key]: n })}
              />
              {unit}
            </span>
            <span>
              {label}
              {key === 'back' && <small>Share of attacks from behind</small>}
            </span>
            <span>
              <Numeric
                aria={'Right ' + label}
                min={key === 'extraAP' ? -20000 : 0}
                max={key === 'extraAP' ? 20000 : 100}
                value={right[key]}
                onChange={(n) => setRight({ ...right, [key]: n })}
              />
              {unit}
            </span>
          </div>
        ))}
        {adjusted && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setLeft(tuning)
              setRight(tuning)
              setDebuff('20')
              setExtra(0)
            }}
          >
            <RotateCcw size={14} />
            Reset damage inputs
          </Button>
        )}
      </div>
      <div className="ga-stack">
        <div className="gear-between">
          <h3>Monster target</h3>
          <Link className="gear-source" to={route('pve/caps') + (t.zone ? '?zone=' + encodeURIComponent(t.zone) : '')}>
            AP caps
          </Link>
        </div>
        <AreaPicker t={t} update={update} />
        {!t.zone && (
          <small className="muted">
            Edit the custom target in Attack index. The rows below use each zone’s AP bands.
          </small>
        )}
        <div className="ga-pve-filter">
          <SearchBox placeholder="Find zone or region" value={query} onChange={search} />
          <Switch label={'Favorites (' + (t.favorites?.length ?? 0) + ')'} checked={only} onChange={setOnly} />
        </div>
        <small className="muted">
          Estimated damage change on the right, relative to the left. Positive DR debuffs lower target defense. Negative
          values raise it.
        </small>
      </div>
      <div className="ga-damage-list">
        {rows.map(({ area: z }) => {
          const x = areaProjection(b, t, z, s, left, shred, extra)
          const y = areaProjection(second, t, z, d, right, shred, extra)
          const delta = relativeDamage(x.index, y.index)
          const low = x.tooLow || y.tooLow
          return (
            <div key={z.name} className={'ga-damage-zone' + (z.name === t.zone ? ' ga-selected' : '')}>
              <Favorite area={z} t={t} update={update} />
              <Button size="sm" variant="ghost" onClick={() => update(areaTarget(t, z))}>
                <AreaArt area={z} />
                <span>
                  <b>
                    <SpeciesIcon species={x.species} />
                    {z.name}
                  </b>
                  <small>
                    Cap {z.cap ?? '—'} · AP {formatValue(x.raw)} vs {formatValue(y.raw)}
                  </small>
                </span>
              </Button>
              <div title={'Attack index ' + formatValue(x.index) + ' vs ' + formatValue(y.index)}>
                <small>Damage</small>
                {low ? (
                  <span>Too low AP</span>
                ) : delta === undefined || !z.band ? (
                  <span>—</span>
                ) : (
                  <ChangeNumber value={delta} unit="%" />
                )}
              </div>
            </div>
          )
        })}
        {!rows.length && (
          <Empty title="No zones meet those filters">
            <Button
              size="sm"
              onClick={() => {
                search('')
                setOnly(false)
              }}
            >
              Clear filters
            </Button>
          </Empty>
        )}
      </div>
    </>
  )
}

export function DamageComparison({ t, update }: TargetProps) {
  const [mode, setMode] = useState('damage')
  const [food, setFood] = useState(true)
  return (
    <ComparisonWorkspace
      title={t.pvp ? 'PvP Damage Calculator' : 'Compare PvE Damage'}
      duel={t.pvp && mode === 'damage'}
      hideBuffs={mode === 'index' && !food}
    >
      <Tabs
        value={mode}
        onChange={setMode}
        aria-label="Damage model"
        options={[
          { value: 'damage', label: t.pvp ? 'PvP damage' : 'PvE damage' },
          { value: 'index', label: 'Attack index' },
        ]}
      />
      <Activity mode={mode === 'index' ? 'visible' : 'hidden'}>
        <AttackIndex t={t} update={update} food={food} setFood={setFood} />
      </Activity>
      <Activity mode={mode === 'damage' ? 'visible' : 'hidden'}>
        {t.pvp ? <Duel /> : <PveDamage t={t} update={update} />}
      </Activity>
    </ComparisonWorkspace>
  )
}
