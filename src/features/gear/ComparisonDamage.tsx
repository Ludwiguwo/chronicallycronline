import { Activity, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react'
import { Button, Check, Empty, Input, Select, Switch, Tabs } from '@/components/ui'
import { classNames } from '@/lib/classes'
import { calculate } from './build'
import { combatProfile, specLabel, specOptions } from './character'
import {
  areaProjection,
  areaTarget,
  capRows,
  damageBonuses,
  defaultDuel,
  guestDuel,
  defaultTarget,
  duel,
  duelProfile,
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
  capLabels,
  type TargetProps,
} from './ComparisonAreas'
import { ComparisonWorkspace, formatValue, PairedStat, useComparison } from './ComparisonWorkspace'
import { exampleModifiers, tuning, useSessionField } from './plannerSession'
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
  back: 'Additional Back Attack Damage',
  down: 'Additional Down Attack Damage',
  air: 'Additional Air Attack Damage',
}
function Duel() {
  const { b } = usePlanner()
  const { second } = useComparison()
  const [inputs, setValues] = useSessionField('duel')
  const [magic, setMagic] = useSessionField('magic')
  const [bonuses, setBonuses] = useSessionField('modifiers')
  const type = duelProfile(b).type
  const values = {
    ...defaultDuel,
    ...inputs,
    ...(type === 'Magic' && { dr: magic.dr, evasion: magic.evasion }),
  }
  const edit = (patch: Partial<DuelSettings>) =>
    setValues((prev) => {
      const next = { ...prev, ...patch }
      for (const key of Object.keys(patch) as (keyof DuelSettings)[]) {
        if (patch[key] === undefined) delete next[key]
      }
      return next
    })
  const result = duel(b, second, { ...values, extraDamage: bonuses[values.modifier] })
  const base = duel(b, second, { ...defaultDuel, skill: values.skill, modifier: values.modifier })
  const damage = Math.max(1, result.damage)
  const portion = result.health > 0 ? (100 * damage) / result.health : undefined
  type Editable =
    | 'accuracy'
    | 'evasion'
    | 'crit'
    | 'critDamage'
    | 'health'
    | 'dr'
    | 'extraDamage'
    | 'skillPercent'
    | 'hits'
    | 'pvpPercent'
    | 'reduction'
  const field = (key: Editable, label: string, max: number, min = 0) => {
    const skill = key === 'skillPercent' || key === 'hits' || key === 'pvpPercent'
    const value = key === 'extraDamage' ? bonuses[values.modifier] : skill ? inputs[key] : values[key]
    const percent = ['critDamage', 'crit', 'extraDamage', 'pvpPercent', 'reduction'].includes(key)
    const fallback =
      String(skill ? defaultDuel[key] : Number(base[key].toFixed(2))) + (percent ? '%' : key === 'hits' ? 'x' : '')
    const change = (n?: number) => {
      if (key === 'extraDamage') setBonuses((v) => ({ ...v, [values.modifier]: n }))
      else if ((key === 'dr' || key === 'evasion') && type === 'Magic') setMagic((v) => ({ ...v, [key]: n }))
      else edit({ [key]: n })
    }
    return (
      <Input
        label={label}
        type="number"
        step={0.01}
        min={min}
        max={max}
        value={value ?? ''}
        placeholder={fallback}
        title={'Clear to use ' + fallback + (skill ? ' by default' : ' from equipment')}
        onChange={(e) => {
          if (e.currentTarget.value === '') change()
          else if (Number.isFinite(e.currentTarget.valueAsNumber))
            change(Math.max(min, Math.min(max, e.currentTarget.valueAsNumber)))
        }}
      />
    )
  }
  return (
    <div className="ga-duel ga-stack">
      <div className="ga-versus">
        {[b, second].map((build, i) => (
          <div key={i}>
            <small>{i ? 'Defender' : 'Attacker'}</small>
            <span>
              <b>{build.cls}</b> {build.spec === 'Awakening' ? 'Awak' : 'Succ'}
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
          <Input key={label} label={String(label)} disabled value={formatValue(Number(n))} />
        ))}
      </div>
      <div className="ga-duel-block">
        <div className="gear-fields">
          {field('accuracy', 'All Accuracy', 20000)}
          {field('evasion', type + ' Evasion', 20000)}
        </div>
        <output className="ga-output">Hit Rate · {formatValue(result.hit, '%')}</output>
      </div>
      <div className="ga-duel-block">
        <div className="gear-fields ga-duel-fields">
          {field('critDamage', 'Critical Hit Damage %', 1000, -100)}
          {field('health', 'Health Points', 1000000)}
          {field('crit', 'Critical Hit Chance %', 100)}
          <Input label="Damage Reduction Rate %" disabled value={formatValue(result.reduction, '%')} />
          <Select
            label="Combat Modifier"
            options={choices(modNames)}
            value={values.modifier}
            onChange={(v) => edit({ modifier: v as Modifier })}
          />
          {field('dr', type + ' Damage Reduction (PvP)', 20000)}
          {values.modifier !== 'none' && field('extraDamage', modNames[values.modifier] + ' %', 1000, -100)}
        </div>
      </div>
      <div className="ga-duel-block">
        <div className="ga-duel-skill">
          <Select
            label="Skill Used"
            options={options(['Awakening', 'Succession', 'Absolute'])}
            value={values.skill}
            onChange={(v) => edit({ skill: v as DuelSettings['skill'] })}
          />
          <div>
            {field('skillPercent', 'Skill Modifier %', 1000000)}
            {field('hits', 'Multiplier', 1000)}
          </div>
          {field('pvpPercent', 'Skill PvP Modifier %', 100)}
        </div>
      </div>
      <div className="ga-duel-result">
        <output className="ga-output" aria-live="polite">
          Total Damage · {damage.toFixed(2)} Health Points
        </output>
        {portion !== undefined && (
          <>
            <Meter label="Portion of defender HP" value={portion} />
            <b>{formatValue(portion, '%')} of defender HP</b>
          </>
        )}
        <small>
          Estimated skill damage · Class advantage {result.classBonus}% · Super Armor {result.armor}%
        </small>
      </div>
      <Collapsible.Root className="ga-duel-defense">
        <Collapsible.Trigger asChild>
          <Button size="sm" variant="ghost">
            Defensive modifiers
          </Button>
        </Collapsible.Trigger>
        <Collapsible.Content className="gear-fields">
          {field('reduction', 'Override damage reduction rate %', 100)}
          <Switch
            label={'Super Armor' + (result.defender.armor ? ' · ' + result.defender.armor + '%' : '')}
            checked={values.protected}
            onChange={(v) => edit({ protected: v })}
            disabled={!result.defender.armor}
          />
        </Collapsible.Content>
      </Collapsible.Root>
      <div className="ga-duel-reset">
        <Button
          size="sm"
          onClick={() => {
            setValues({ ...defaultDuel, skill: b.spec })
            setMagic({})
            setBonuses({})
          }}
        >
          <RotateCcw size={14} /> Reset to build stats
        </Button>
        <Button
          size="sm"
          onClick={() => {
            setValues(guestDuel)
            setMagic({})
            setBonuses(exampleModifiers)
          }}
        >
          Restore example
        </Button>
      </div>
      <Hint>
        Clear overrides to use equipped stats and default skill values. Magic and Melee keep separate defense inputs.
        Non-Absolute skills include 30% from the other weapon. Estimates follow public calculator readings across all
        classes. See the <Source id={225}>class guide</Source> for in-game matchups.
      </Hint>
    </div>
  )
}

function DamageStat({
  label,
  left,
  right,
  suffix = '',
}: {
  label: string
  left: number
  right: number
  suffix?: string
}) {
  const delta = Number((right - left).toFixed(2))
  const arrow = (diff: number) =>
    diff > 0 ? (
      <ArrowUp className="gear-positive" aria-hidden size={15} />
    ) : diff < 0 ? (
      <ArrowDown className="gear-negative" aria-hidden size={15} />
    ) : null
  return (
    <div className="ga-pair">
      <b>
        {formatValue(left, suffix)}
        {arrow(-delta)}
      </b>
      <span>
        {label}
        {delta !== 0 && (
          <>
            {' '}
            <strong className={delta > 0 ? 'gear-positive' : 'gear-negative'}>
              ({delta > 0 ? '+' : ''}
              {formatValue(delta)})
            </strong>
          </>
        )}
      </span>
      <b>
        {arrow(delta)}
        {formatValue(right, suffix)}
      </b>
    </div>
  )
}
function PveDamage({
  t,
  update,
  query,
  only,
  clear,
  guide,
  selected,
  pin,
}: TargetProps & {
  selected: string
  pin: (s: string) => void
  query: string
  only: boolean
  clear: () => void
  guide: boolean
}) {
  const { b, summary: s } = usePlanner()
  const { second } = useComparison()
  const d = calculate(second)
  const [params] = useSearchParams()
  const pinned = selected || params.get('zone') || ''
  const [left, setLeft] = useSessionField('left'),
    [right, setRight] = useSessionField('right')
  const [debuff, setDebuff] = useSessionField('debuff'),
    [extra, setExtra] = useSessionField('extraDebuff')
  const a = speciesPower(b, t, s, left.extraAP, 'damageAP'),
    c = speciesPower(second, t, d, right.extraAP, 'damageAP')
  const leftDamage = damageBonuses(s),
    rightDamage = damageBonuses(d)
  const rows = capRows(b, t, s, left.extraAP, {
    order: 'name',
    query,
    onlyFavorites: only,
    bandsOnly: !guide && !params.has('zone'),
  }).sort((x, y) => Number(y.area.name === pinned) - Number(x.area.name === pinned))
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
        {(['monster', 'human', 'kama', 'demi', 'normal', 'edania'] as const).map((k) => (
          <DamageStat key={k} label={capLabels[k]} left={a[k]} right={c[k]} />
        ))}
        <DamageStat
          label="All Special Attack Extra Damage"
          left={s.stats.special}
          right={d.stats.special}
          suffix=" %"
        />
        <DamageStat label="Critical Hit Damage" left={leftDamage.critical} right={rightDamage.critical} suffix=" %" />
        <DamageStat label="Additional Back Attack Damage" left={leftDamage.back} right={rightDamage.back} suffix=" %" />
      </div>
      <div className="ga-duel-block ga-pve-adjust">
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
      {(query || only || guide) && (
        <Button size="sm" onClick={clear}>
          Clear zone filters · {rows.length} results
        </Button>
      )}
      <div className="ga-damage-list">
        {rows.map(({ area: z }) => {
          const x = areaProjection(b, t, z, s, left, shred, extra)
          const y = areaProjection(second, t, z, d, right, shred, extra)
          const delta = relativeDamage(x.index, y.index)
          const low = x.tooLow || y.tooLow
          return (
            <div key={z.name} data-low={low} className={'ga-damage-zone' + (z.name === pinned ? ' ga-selected' : '')}>
              <Favorite area={z} t={t} update={update} />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  update(areaTarget(t, z))
                  pin(pinned === z.name ? '' : z.name)
                }}
              >
                <AreaArt area={z} />
                <span>
                  <b>
                    <SpeciesIcon species={x.species} />
                    {z.label}
                  </b>
                  <small>
                    Cap {z.cap ?? '—'}
                    <br />
                    AP {formatValue(x.raw)} vs {formatValue(y.raw)}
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
                  <span className={delta > 0 ? 'gear-positive' : delta < 0 ? 'gear-negative' : ''}>
                    {delta.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
          )
        })}
        {!rows.length && (
          <Empty title="No zones meet those filters">
            <Button size="sm" onClick={clear}>
              Clear filters
            </Button>
          </Empty>
        )}
      </div>
    </>
  )
}

export function DamageComparison({ t, update }: TargetProps) {
  const [params] = useSearchParams()
  const [mode, setMode] = useState('damage')
  const [food, setFood] = useState(true)
  const [query, search] = useState('')
  const [only, setOnly] = useState(false)
  const [guide, setGuide] = useState(false)
  const [selected, setSelected] = useState('')
  const clear = () => {
    search('')
    setOnly(false)
    setGuide(false)
  }
  return (
    <ComparisonWorkspace
      title={t.pvp ? 'PvP Damage Calculator' : 'Compare PvE Damage'}
      showOptions={!t.pvp && params.has('zone')}
      duel={t.pvp && mode === 'damage'}
      hideBuffs={mode === 'index' && !food}
      controls={
        <div className="ga-controls">
          <Tabs
            value={mode}
            onChange={setMode}
            aria-label="Damage model"
            options={[
              { value: 'damage', label: t.pvp ? 'PvP damage' : 'PvE damage' },
              { value: 'index', label: 'Attack index' },
            ]}
          />
          {!t.pvp && mode === 'damage' && (
            <div className="ga-controls">
              <div className="gear-between">
                <h3>Monster target</h3>
                <Link
                  className="gear-source"
                  to={route('pve/caps') + (t.zone ? '?zone=' + encodeURIComponent(t.zone) : '')}
                >
                  AP caps
                </Link>
              </div>
              <AreaPicker
                t={t}
                update={(patch) => {
                  update(patch)
                  setSelected(patch.zone ?? '')
                }}
              />
              {!t.zone && (
                <small className="muted">
                  Edit the custom target in Attack index. The rows below use each zone’s AP bands.
                </small>
              )}
              <div className="ga-pve-filter">
                <SearchBox placeholder="Find zone or region" value={query} onChange={search} />
                <Switch label={'Favorites (' + (t.favorites?.length ?? 0) + ')'} checked={only} onChange={setOnly} />
              </div>
              <Switch label="Include guide-only zones" checked={guide} onChange={setGuide} />
              <small className="muted">
                Estimated damage change on the right, relative to the left. Positive DR debuffs lower target defense.
                Negative values raise it.
              </small>
            </div>
          )}
        </div>
      }
    >
      <Activity mode={mode === 'index' ? 'visible' : 'hidden'}>
        <AttackIndex t={t} update={update} food={food} setFood={setFood} />
      </Activity>
      <Activity mode={mode === 'damage' ? 'visible' : 'hidden'}>
        {t.pvp ? (
          <Duel />
        ) : (
          <PveDamage
            t={t}
            update={update}
            query={query}
            only={only}
            guide={guide}
            clear={clear}
            selected={selected}
            pin={setSelected}
          />
        )}
      </Activity>
    </ComparisonWorkspace>
  )
}
