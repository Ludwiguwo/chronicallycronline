import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Empty, Select, Switch, Tabs } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { maxBuilds, uniqueId } from './build'
import { areaByName, areaTarget, initialTarget, optimizerAreaByName, optimizerAreas, type Target } from './combat'
import { PowerOptimizer } from './PowerOptimizer'
import {
  objectives,
  optimize,
  merit,
  optimizerSections,
  preservesApDp,
  type Objective,
  type Section,
} from './optimizer'
import { standardSearch } from './optimizeLoadout'
import { PresetOptimizer } from './PresetOptimizer'
import { stages, isHunting } from './equipment'
import { scenarioSchema } from './validation'
import { ChangeNumber, Hint, choices, options, usePlanner } from './shared'
import { AnalysisIcon, AnalysisLoadout, formatValue as number } from './ComparisonWorkspace'
import { compareEquipment } from './comparisonRows'
import { DamageComparison, Defender, Explanation } from './ComparisonDamage'
import { Assumptions, MonsterTarget, ZoneCaps } from './ComparisonAreas'

function Optimizer({ t }: { t: Target }) {
  const { b, summary, change, insert, library } = usePlanner()
  const [objective, setObjective] = useState<Objective>(isHunting(b.gear.main?.listing) ? 'hunting' : 'output')
  const [mode, setMode] = useState('preset')
  const preset = mode === 'preset'
  const [section, setSection] = useState<Section | ''>('')
  const [amp, setAmp] = useState(false),
    [han, setHan] = useState(false)
  const [limit, more] = useState(8)
  const [stage, setStage] = useState('')
  const [keepDefense, setKeepDefense] = useState(false)
  const {
    suggestions: all,
    tested,
    base,
  } = useMemo(
    () =>
      preset
        ? { suggestions: [], tested: 0, base: merit(b, t, objective, summary) }
        : optimize(b, t, objective, amp, han, section || undefined, stage === '' ? undefined : Number(stage)),
    [b, t, objective, amp, han, section, stage, preset, summary],
  )
  const suggestions = keepDefense ? all.filter(({ summary: s }) => preservesApDp(summary, s)) : all
  return (
    <section className="panel ga-panel ga-optimizer">
      <header className="ga-page-heading">
        <h2>Loadout search</h2>
        <span className="muted">
          {preset
            ? 'Current ' + objectives[objective].toLowerCase() + ' · ' + number(base)
            : tested + ' options tested'}
        </span>
      </header>
      <Tabs
        value={mode}
        onChange={setMode}
        aria-label="Optimizer mode"
        options={[
          { value: 'preset', label: 'Complete preset' },
          { value: 'single', label: 'Individual changes' },
        ]}
      />
      <div className={preset ? 'gear-tight' : 'gear-fields'}>
        <Select
          label="Optimize for"
          value={objective}
          options={choices(objectives)}
          onChange={(v) => setObjective(v as Objective)}
        />
        {!preset && (
          <Select
            label="Change type"
            value={section}
            options={[{ value: '', label: 'All changes' }, ...options(optimizerSections)]}
            onChange={(v) => setSection(v as Section | '')}
          />
        )}
      </div>
      {!preset && (!section || section === 'Equipment') && (
        <Select
          label="Replacement equipment level"
          value={stage}
          onChange={setStage}
          options={[
            { value: '', label: 'Match equipped level · PEN for empty slots' },
            { label: stages[0], value: '0' },
            ...Array.from({ length: 15 }, (_, i) => ({ label: '+' + (i + 1), value: String(i - 15) })),
            ...stages.slice(1).map((label, i) => ({ label, value: String(i + 1) })),
          ]}
        />
      )}
      <div className="row">
        {(preset || !section || section === 'Lightstone set' || section === 'Lightstone') && (
          <Switch checked={amp} onChange={setAmp} label="Amplified lightstones" />
        )}
        {(preset || !section || section === 'Reforge') && (
          <Switch checked={han} onChange={setHan} label="HAN reforges" />
        )}
        <Switch checked={keepDefense} onChange={setKeepDefense} label="Keep sheet AP, total AP and DP" />
      </div>
      <h3>Suggested changes</h3>
      {preset ? (
        <PresetOptimizer t={t} options={{ ...standardSearch, objective, amplified: amp, han, keepDefense }} />
      ) : (
        <>
          <small className="muted">
            Current {objectives[objective].toLowerCase()} · {number(base)}. Each suggestion is evaluated on its own.
            Cost, ownership and ease of acquisition are excluded.
          </small>
          {((!b.artifacts.every(Boolean) && (!section || section === 'Lightstone set')) ||
            (!b.buffsOn && (!section || section === 'Consumable'))) && (
            <Hint>
              {!b.artifacts.every(Boolean) && (!section || section === 'Lightstone set')
                ? 'Equip two artifacts to test full lightstone sets. '
                : ''}
              {!b.buffsOn && (!section || section === 'Consumable') ? 'Enable consumables to include them.' : ''}
            </Hint>
          )}
          <div className="gear-suggestions">
            {suggestions.slice(0, limit).map((row, i) => (
              <div className="gear-suggestion" key={row.section + row.title + row.detail + i}>
                <div className="gear-between">
                  <small>{row.section}</small>
                  <b className="gear-positive">
                    +{number(row.gain)} {objectives[objective]}
                  </b>
                </div>
                <h3 className="ga-item-label">
                  {compareEquipment(b, row.build)
                    .filter(
                      (r) => r.changed && r.right.name !== 'Empty' && (row.section !== 'Cup' || r.group === 'Cups'),
                    )
                    .slice(0, 4)
                    .map((r) => (
                      <AnalysisIcon key={r.key} item={r.right} size={32} />
                    ))}
                  {row.title}
                </h3>
                <small className="muted">{row.detail}</small>
                <div className="gear-between">
                  <div className="row">
                    <small>
                      Sheet AP <ChangeNumber value={row.summary.sheet - summary.sheet} />
                    </small>
                    <small>
                      Total AP <ChangeNumber value={row.summary.common - summary.common} />
                    </small>
                    <small>
                      DP <ChangeNumber value={row.summary.dp - summary.dp} />
                    </small>
                    <small>
                      HP <ChangeNumber value={row.summary.stats.hp - summary.stats.hp} />
                    </small>
                  </div>
                  <div className="row">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={library.builds.length >= maxBuilds}
                      onClick={() =>
                        insert({ ...row.build, id: uniqueId(), name: b.name.slice(0, 50) + ' · optimized' })
                      }
                    >
                      Save as copy
                    </Button>
                    <Button size="sm" onClick={() => change(row.build, row.title + ' applied')}>
                      Apply
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {limit < suggestions.length && (
            <Button onClick={() => more(limit + 10)}>Show more · {suggestions.length - limit} remaining</Button>
          )}
          {!suggestions.length && (
            <Empty title="No improvement found" description="Try another objective or broaden the available changes." />
          )}
        </>
      )}
      {objective === 'output' && <Explanation pvp={t.pvp} />}
    </section>
  )
}
export default function TargetPage({ view }: { view: string }) {
  const { b } = usePlanner()
  const isOptimizer = view === 'gear-optimizer'
  const [mode, setMode] = useState('pve')
  const [params, setParams] = useSearchParams()
  const utility = b.kind === 'life' || isHunting(b.gear.main?.listing)
  const advanced = params.get('view') === 'advanced' || (utility && !params.has('view') && !params.has('zone'))
  const pvp = view === 'compare/pvp-damage' || (isOptimizer && advanced && mode === 'pvp')
  const defaultScenario = useMemo(() => initialTarget(pvp), [pvp])
  const [raw, set] = useSaved<Target>(pvp ? 'gear.target.pvp' : 'gear.target.pve', defaultScenario)
  const requested =
    view === 'pve/caps' || view === 'compare/pve-damage' ? areaByName.get(params.get('zone') ?? '') : undefined
  const saved = useMemo(() => {
    const parsed = scenarioSchema.safeParse(raw)
    return parsed.success && parsed.data.pvp === pvp ? parsed.data : initialTarget(pvp)
  }, [raw, pvp])
  // A link from a grind spot previews a target. Opening it never rewrites
  // a saved cap, selected species or favorites for this account.
  const preview = !!requested && saved.zone !== requested.name
  const t = useMemo(() => {
    if (isOptimizer && !pvp && saved.zone && !optimizerAreaByName.has(saved.zone))
      return areaTarget(saved, optimizerAreas[0])
    return preview ? areaTarget(saved, requested) : saved
  }, [preview, saved, requested, isOptimizer, pvp])
  const spot = optimizerAreaByName.get(params.get('zone') ?? '')
  const [lastSpot, remember] = useState(spot)
  const selectedSpot =
    spot ?? lastSpot ?? (raw !== defaultScenario ? optimizerAreaByName.get(t.zone) : undefined) ?? optimizerAreas[0]
  const tab = advanced ? 'advanced' : spot || params.get('view') === 'spots' ? 'spots' : 'price'
  const switchTab = (value: string) => {
    const next = new URLSearchParams()
    if (spot) remember(spot)
    if (value === 'spots') next.set('zone', selectedSpot.name)
    else if (value !== 'price' || utility) next.set('view', value)
    if (value !== 'advanced') setMode('pve')
    setParams(next, { replace: true, preventScrollReset: true })
  }
  function endPreview() {
    const next = new URLSearchParams(params)
    next.delete('zone')
    setParams(next, { replace: true })
  }
  function update(patch: Partial<Target>) {
    if (patch.favorites && Object.keys(patch).length === 1) {
      set({ ...saved, favorites: patch.favorites })
      return
    }
    set({ ...t, ...patch })
    if (requested) endPreview()
  }
  return (
    <div className="stack">
      {preview && (
        <div className="gear-between">
          <small className="muted">
            Previewing <strong>{t.zone}</strong>. Saving or editing the target will replace{' '}
            {saved.zone || 'your custom target'}.
          </small>
          <div className="row">
            <Button size="sm" variant="ghost" onClick={endPreview}>
              Exit preview
            </Button>
            <Button size="sm" onClick={() => update(t)}>
              Save target
            </Button>
          </div>
        </div>
      )}
      {isOptimizer ? (
        <div className="ga-analysis ga-power-optimizer">
          <header className="ga-page-heading ga-power-heading">
            <h2>Gear Optimizer</h2>
            <Tabs
              value={tab}
              onChange={switchTab}
              aria-label="Optimizer view"
              options={[
                { value: 'price', label: 'Silver per AP' },
                { value: 'spots', label: 'Grind spots' },
                { value: 'advanced', label: 'Advanced' },
              ]}
            />
          </header>
          {!advanced ? (
            <PowerOptimizer
              t={t}
              spots={tab === 'spots'}
              area={selectedSpot}
              select={(area) => {
                remember(area)
                setParams({ zone: area.name }, { replace: true, preventScrollReset: true })
              }}
            />
          ) : (
            <div className="ga-planner">
              <aside className="ga-stack">
                <AnalysisLoadout />
                <div className="panel ga-panel">
                  <Tabs
                    value={mode}
                    onChange={setMode}
                    aria-label="Optimization target"
                    options={[
                      { value: 'pve', label: 'PvE target' },
                      { value: 'pvp', label: 'PvP target' },
                    ]}
                  />
                  {t.pvp ? <Defender t={t} update={update} /> : <MonsterTarget t={t} update={update} highEnd />}
                  <Assumptions t={t} update={update} open />
                </div>
              </aside>
              <Optimizer key={isHunting(b.gear.main?.listing) ? 'hunting' : 'combat'} t={t} />
            </div>
          )}
        </div>
      ) : view === 'pve/caps' ? (
        <ZoneCaps t={t} update={update} preview={!!requested} />
      ) : (
        <DamageComparison key={view} t={t} update={update} />
      )}
    </div>
  )
}
