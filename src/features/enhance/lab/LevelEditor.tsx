import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Dices, ExternalLink, RotateCcw } from 'lucide-react'
import { Button, Check, Select, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { methods, ruleKey, type Choice, type Method } from './catalog'
import { type Item } from './items'
import { chancePercent, stepSettings, type Level } from './cost'
import type { Lab } from './useLab'
import { EstimateDetail, fmt, OptionalNumber, pct, qty } from './Controls'
import { importedRow } from './Budget'
import { Metric } from '../shared'

export const methodLabel: Record<Method, string> = { raw: 'Raw', cron: 'Cron', origin: 'Origin' }
export function StackLink({ lab, c, r }: { lab: Lab; c: Choice; r: Level }) {
  const location = useLocation()
  const p = new URLSearchParams({ fs: String(r.baseFS), choice: c.id, grade: r.rule.target })
  if (/\/(?:costs(?:\/[a-z0-9-]+)?|workshop|upgrade-path)$/.test(location.pathname))
    p.set('back', location.pathname + location.search)
  return (
    <Link className="enh-source" to={'/enhancing-simulator/failstack-optimizer?' + p}>
      Build +{r.baseFS}
      <ExternalLink size={12} />
    </Link>
  )
}
export function LevelFields({ lab, c, r }: { lab: Lab; c: Choice; r: Level }) {
  const { rule } = r
  const k = ruleKey(c, rule),
    edit = lab.edits[k] ?? {}
  const standard = stepSettings(rule, {}, lab.options)
  const list = methods(rule)
  if (!rule.pity && rule.fixed)
    return <p className="enh-hint">Guaranteed upgrade. There is no stack, protection or pity setting.</p>
  return (
    <div className="lab-fields">
      {list.length > 1 && (
        <Select
          label="Method"
          options={list.map((v) => ({ value: v, label: methodLabel[v] }))}
          value={r.method}
          onChange={(v) => lab.edit(k, { method: v === rule.method ? undefined : (v as Method) })}
        />
      )}
      {!rule.fixed && (
        <>
          <label className="ui-field">
            <span>Total FS</span>
            <OptionalNumber
              label={rule.target + ' total failstack'}
              min={r.extra}
              max={520 + r.extra}
              placeholder={standard.fs}
              value={edit.fs}
              onChange={(fs) => lab.edit(k, { fs })}
            />
          </label>
          <Check
            label={'Valks +' + lab.options.valks}
            checked={!!r.cry}
            onChange={(v) => lab.edit(k, { valks: v === !!standard.cry ? undefined : v })}
          />
        </>
      )}
      {!!rule.pity && (
        <>
          <label className="ui-field">
            <span>Custom attempts</span>
            <OptionalNumber
              label={rule.target + ' custom attempts'}
              min={1}
              max={rule.pity + 1}
              disabled={!!edit.pity}
              value={edit.pity ? rule.pity + 1 : edit.clicks}
              placeholder={r.mean.toFixed(2)}
              onChange={(clicks) => lab.edit(k, { clicks })}
            />
          </label>
          <Check label="Price to pity" checked={!!edit.pity} onChange={(v) => lab.edit(k, { pity: v || undefined })} />
        </>
      )}
      <Button size="sm" disabled={!lab.edits[k]} onClick={() => lab.edit(k)}>
        <RotateCcw size={14} />
        Reset level
      </Button>
    </div>
  )
}
export function LevelEditor({
  lab,
  c,
  r,
  item,
  short = false,
}: {
  lab: Lab
  c: Choice
  r: Level
  item?: Item
  short?: boolean
}) {
  const [view, setView] = useState('level')
  const s = r.rule
  const standard = stepSettings(s, {}, lab.options)
  const upgrade = importedRow(item, r)
  const pair = upgrade?.settings
  const [rolls, setRolls] = useState<{ attempt: number; passed: boolean }>()
  function roll() {
    const rng = Math.random()
    const n = r.survive.findIndex((v) => 1 - v >= rng)
    const attempt = n === -1 ? s.pity + 1 : n
    setRolls({ attempt, passed: attempt <= s.pity || (s.fixed && !s.pity) })
  }
  return (
    <div className="stack">
      <div className="lab-context">
        <span>
          Recommended · {methodLabel[standard.method]}
          {!s.fixed ? ' at ' + standard.fs + ' FS' : ''}
        </span>
        <span>
          {s.crons
            ? s.crons.toLocaleString('en-US') + ' Crons per protected click'
            : s.fixed
              ? 'Fixed rate'
              : 'Raw only'}
        </span>
      </div>
      <LevelFields lab={lab} c={c} r={r} />
      <div className="enh-inline-stats">
        <Metric name="Chance" detail={'Starts at ' + s.rate + '%'}>
          {chancePercent(s, r.fs).toFixed(4)}%
        </Metric>
        <Metric name="Mean attempts" detail={'Pity odds ' + pct(r.pities)}>
          {r.mean.toFixed(2)}
        </Metric>
        <Metric name="Level cost" accent detail={silver(r.level.total) + ' silver'}>
          {silver(r.level.total, true)}
          {r.level.missing.length ? '*' : ''}
        </Metric>
      </div>
      {!s.fixed && (
        <>
          <div className="enh-section-head">
            <strong>
              {r.fs} FS · {r.baseFS} base + {r.cry} Valks + {lab.options.permanent} permanent
            </strong>
            <StackLink lab={lab} c={c} r={r} />
          </div>
          <p className="enh-hint">
            Acquisition {fmt(r.stackValue)} · expected stack charge {fmt(r.stackPaid)} including Valks. A failure adds{' '}
            {r.gain} FS for this method. After {s.pity} failures the guaranteed attempt keeps the stack at +
            {r.fs + s.pity * r.gain}.
          </p>
        </>
      )}
      {r.method === 'origin' && (
        <p className="enh-hint">The matching Crystal of Origin prevents a downgrade. The chance stays constant.</p>
      )}
      {r.recoveryRate > 0 && (
        <p className="enh-hint">
          Includes {fmt(r.recovery.total)} silver to recover lost grades across {qty(r.recoveryRate)} expected
          recoveries.
        </p>
      )}
      <Tabs
        value={view}
        onChange={setView}
        options={[
          { value: 'level', label: 'Level cost' },
          { value: 'all', label: 'Cumulative' },
          { value: 'attempt', label: 'One attempt' },
        ]}
        aria-label="Cost components"
      />
      <EstimateDetail cost={view === 'all' ? r.total : view === 'attempt' ? r.attempt : r.level} lab={lab} />
      {view === 'attempt' && (
        <p className="enh-hint">
          Materials and protection for a regular click. Repairs and recovery depend on the result.
        </p>
      )}
      {!short && (
        <div className="row">
          <Button size="sm" onClick={roll}>
            <Dices size={16} />
            Sample a finish
          </Button>
          {pair && (
            <Button asChild size="sm">
              <Link
                to={
                  '/enhancing-simulator?' +
                  new URLSearchParams({
                    gear: pair.gear,
                    ...(item ? { item: item.id } : {}),
                    target: String(pair.rank),
                    stack: String(pair.stack),
                    protection: r.method,
                    gain: String(r.gain),
                    repair: String(s.repairs),
                    limit: String(pair.limit),
                    ...(r.method === 'cron' ? { crons: String(s.crons) } : {}),
                  })
                }
              >
                Preview in simulator
              </Link>
            </Button>
          )}
          {rolls && (
            <span className="enh-hint" role="status">
              {rolls.passed ? 'Succeeded' : 'Reached pity'} on attempt {rolls.attempt}. No record saved.
            </span>
          )}
        </div>
      )}
    </div>
  )
}
