import { useLayoutEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Calculator, ChevronDown, ChevronUp, PencilLine } from 'lucide-react'
import { Button, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { CostPanel } from '@/features/enhance/lab/Costs'
import { PricesButton, qty } from '@/features/enhance/lab/Controls'
import { chancePercent } from '@/features/enhance/lab/cost'
import { methodLabel } from '@/features/enhance/lab/LevelEditor'
import type { Lab } from '@/features/enhance/lab/useLab'
import '@/features/enhance/enhance.css'
import type { Build } from './build'
import { compactSilver } from './railSilver'
import { slots, slotNames, type Slot } from './equipment'
import { upgradeItem, type UpgradeItem, type UpgradeRange } from './upgradeForecast'
import type { PriceMethod, StepPrice } from './progressionCosts'
import type { UpgradeStep } from './comparisonUpgrade'
import './pathCosts.css'

type Selection = Pick<UpgradeRange, 'item' | 'choice' | 'from' | 'to'> & { slot: Slot }
const keyOf = (entry: Selection) => entry.slot + '-' + entry.item.id
export type ShowEstimate = (slot: Slot, range: UpgradeRange) => void

// Keep the equipped and proposed versions of a slot separate when they
// use different enhancement tables. Never write preview grades to a build.
function costOptions(b: Build, steps: UpgradeStep[], quotes: StepPrice[]) {
  const options = new Map<string, Selection>()
  const append = (entry: Selection) => {
    if (!options.has(keyOf(entry))) options.set(keyOf(entry), entry)
  }
  const include = (slot: Slot, row: UpgradeItem) => {
    const to = Math.min(row.choice.steps.length, row.stage + 1)
    append({ ...row, slot, from: to === row.stage ? 0 : row.stage, to })
  }
  for (const slot of slots) {
    const piece = b.gear[slot]
    const entry = piece && upgradeItem(piece, b.cls)
    if (entry) include(slot, entry)
  }
  for (const [i, quote] of quotes.entries()) {
    if (quote.range) append({ ...quote.range, slot: steps[i].slot })
    if (quote.secondary) append({ ...quote.secondary, slot: steps[i].slot })
  }
  for (const step of steps) {
    const entry = upgradeItem(step.to, b.cls)
    if (entry) include(step.slot, entry)
  }
  return [...options.values()]
}

export function usePathCosts(b: Build, steps: UpgradeStep[], quotes: StepPrice[]) {
  const [query, setQuery] = useSearchParams()
  const choices = useMemo(() => costOptions(b, steps, quotes), [b, steps, quotes])
  const open = choices.find(
    (row) =>
      row.slot === query.get('slot') &&
      row.item.id === query.get('item') &&
      (!query.has('class') || query.get('class') === b.cls),
  )
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const update = (value?: Selection) => {
    const next = new URLSearchParams(query)
    for (const k of ['class', 'slot', 'item', 'from', 'to', 'return']) next.delete(k)
    if (value) {
      next.set('class', b.cls)
      next.set('slot', value.slot)
      next.set('item', value.item.id)
      next.set('from', value.choice.stages[value.from])
      next.set('to', value.choice.stages[value.to])
    }
    setQuery(next, { replace: true, preventScrollReset: true })
  }
  function focusPanel() {
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView({ block: 'start' })
  }
  const show = (value: Selection) => {
    if (document.activeElement instanceof HTMLElement) trigger.current = document.activeElement
    update(value)
    if (open) requestAnimationFrame(focusPanel)
  }
  const expanded = !!open
  useLayoutEffect(() => {
    if (expanded) focusPanel()
    else if (trigger.current?.isConnected) {
      trigger.current.focus({ preventScroll: true })
      trigger.current.scrollIntoView({ block: 'center' })
      trigger.current = null
    }
  }, [expanded])
  const showEstimate: ShowEstimate = (slot, range) => show({ ...range, slot })
  return { open, panel, showEstimate, update, choices, show, query }
}

export function EnhancementOverview({
  state,
  lab,
  quotes,
  method,
  total,
  missing,
  loading,
}: {
  state: ReturnType<typeof usePathCosts>
  lab: Lab
  quotes: StepPrice[]
  method: PriceMethod
  total: number
  missing: number
  loading: boolean
}) {
  const { choices, open, update, query, show, panel } = state
  if (!choices.length) return null
  const included = quotes.flatMap((q) =>
    q.usesRange ? [q.range, q.secondary].filter((r): r is UpgradeRange => !!r) : [],
  )
  const levels = included.flatMap((r) => r.selected)
  const attempts = levels.reduce((sum, r) => sum + r.planned, 0)
  const crons = included.reduce((sum, r) => sum + (r.cost.items.cron ?? 0), 0)
  const profile = lab.mode === 'region' ? lab.region : lab.mode === 'example' ? 'EU example' : lab.mode + ' manual'
  function grade(key: 'from' | 'to') {
    const n = open!.choice.stages.indexOf(query.get(key) ?? '')
    return n < 0 ? open![key] : n
  }
  return (
    <section className="ga-cost-section" aria-label="Enhancement costs">
      <div className="ga-cost-overview panel" ref={panel} tabIndex={-1}>
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={!!open}
          aria-controls={open ? 'path-estimate' : undefined}
          onClick={() => (open ? update() : show(choices[0]))}
        >
          <Calculator size={16} />
          Enhancement costs{open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </Button>
        <div className="ga-cost-overview-stats">
          {!!quotes.length && (
            <span
              className="ga-path-price"
              title={
                loading
                  ? undefined
                  : (missing < quotes.length ? silver(total) + ' silver' : 'No complete prices') +
                    (missing ? ' · ' + missing + ' unpriced steps' : '')
              }
            >
              <b>{loading ? '…' : missing === quotes.length ? '—' : compactSilver(total)}</b>{' '}
              {!loading && missing ? 'priced steps · ' + missing + ' missing' : 'route total'}
            </span>
          )}
          {method === 'expected' && !!levels.length && (
            <>
              <span title="Planned attempts at the target grades. Recovery is included in silver and Crons.">
                <b>{qty(attempts)}</b> tries
              </span>
              <span>
                <b>{silver(Math.ceil(crons))}</b> Crons
              </span>
            </>
          )}
          <span>
            {profile}
            {lab.loading ? ' · loading…' : lab.error ? ' · incomplete' : ''}
          </span>
        </div>
        <PricesButton lab={lab} compact />
      </div>
      {lab.mode !== 'region' && (
        <small className="muted">
          Enhancements use {profile} prices. Purchases, exchanges and resale use {lab.region}.
        </small>
      )}
      {open && (
        <div className="enh-root stack" id="path-estimate">
          <small className="muted">
            Preview any range. Changes to materials and level settings recalculate matching steps in the route.
          </small>
          <CostPanel
            key={keyOf(open)}
            ladder={open.item.choice!}
            item={open.item}
            lab={lab}
            from={grade('from')}
            to={grade('to')}
            embedded={{
              equipment: (
                <Select
                  label="Planned equipment"
                  value={keyOf(open)}
                  options={choices.map((row) => ({
                    value: keyOf(row),
                    label: slotNames[row.slot] + ' · ' + row.item.name,
                  }))}
                  onChange={(v) => update(choices.find((row) => keyOf(row) === v))}
                />
              ),
              change: (from, to) => update({ ...open, from, to }),
            }}
          />
          <Button size="sm" onClick={() => update()}>
            Back to upgrade steps <ChevronUp size={15} />
          </Button>
        </div>
      )}
    </section>
  )
}

export function UpgradeStats({
  range,
  slot,
  show,
  alternative = false,
}: {
  range: UpgradeRange
  slot: Slot
  show: ShowEstimate
  alternative?: boolean
}) {
  const level = range.selected.at(-1)!
  const rule = level.rule
  const tries = range.selected.reduce((sum, r) => sum + r.planned, 0)
  const chance = chancePercent(rule, level.fs).toFixed(4) + '%'
  const counts = level.method === 'cron' ? silver(rule.crons) + ' Crons' : methodLabel[level.method]
  const grade = range.choice.stages[range.from] + ' → ' + range.choice.stages[range.to]
  const stats = [
    !rule.fixed && level.fs + ' FS',
    chance,
    qty(tries) + ' tries',
    counts,
    rule.pity && 'Pity ' + rule.pity,
  ].filter(Boolean)
  const title = [
    range.item.name,
    grade,
    ...stats,
    range.cost.missing.length ? 'Missing prices' : silver(range.cost.total) + ' silver',
  ].join(' · ')
  return (
    <Button
      className="ga-cost-row"
      variant="ghost"
      size="sm"
      aria-label={'Review ' + slotNames[slot] + ' costs · ' + range.item.name + ' · ' + grade}
      onClick={() => show(slot, range)}
      title={title}
    >
      <PencilLine size={12} />
      <span>
        {alternative && <b>Enhance · </b>}
        {range.selected.length > 1 && <b>{rule.target} · </b>}
        {stats.map((text, i) => (
          <span key={i}>{text}</span>
        ))}
      </span>
    </Button>
  )
}
