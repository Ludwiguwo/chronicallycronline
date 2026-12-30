import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ListPlus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, ItemIcon, Modal } from '@/components/ui'
import { useRegion, useSaved } from '@/lib/state'
import { type Choice, choiceOf, costUrl, ruleKey } from './catalog'
import { type Item, itemForChoice } from './items'
import { forecast, rangePrice, sumEstimates, type Level } from './cost'
import { useLab, type Lab } from './useLab'
import { keysFor, choiceIcon, equipmentChoice } from './resources'
import { EstimateDetail, LabStatus, PricesButton, Silver, Missing } from './Controls'
import { equipmentById } from '../equipment'
import { documentFor, PLAN_LIMIT, type Upgrade } from '../planning'
import { PlanReview, useUpgradePlan } from '../PlanTransfer'
import { More, NumberField } from '../shared'

export type RangeRecord = {
  id: string
  choice: string
  from: number
  to: number
  item?: string
  selected: boolean
  copies?: number
}
const empty: RangeRecord[] = []
const path = '/enhancing-simulator/upgrade-plan'
export const rangeKey = (region: string) => 'enhance.lab.ranges.' + region
function purchaseLink(c: Choice, from: number, to: number, item?: string) {
  return costUrl(c, from, to, item ? { item } : {})
}
export function importedRow(item: Item | undefined, r: Level): Upgrade | undefined {
  const gear = item?.sim && equipmentById.get(item.sim)
  if (!gear || r.method === 'origin') return
  const step = gear.steps.find((s) => s.target === r.rule.rank)
  if (!step || (!step.cron && r.method === 'cron' && !step.manualCron)) return
  return {
    settings: {
      gear: gear.id,
      rank: step.target,
      stack: r.fs,
      cron: r.method === 'cron',
      artisan: false,
      limit: Math.min(step.pity + 1, r.custom ? r.planned : r.rule.pity + 1),
      failGain: r.gain,
      durability: r.rule.repairs,
      ...(r.method === 'cron' ? { cronCount: r.rule.crons } : {}),
    },
    pity: 0,
  }
}
export function AddRange({
  choice: c,
  from,
  to,
  item,
  rows,
  lab,
}: {
  choice: Choice
  from: number
  to: number
  item?: Item
  rows: Level[]
  lab: Lab
}) {
  const [open, setOpen] = useState(false),
    [review, setReview] = useState(false)
  const { plan, region } = useUpgradePlan()
  const [ranges, setRanges] = useSaved<RangeRecord[]>(rangeKey(region), empty)
  const navigate = useNavigate()
  const selected = rows.slice(from, Math.max(to, from))
  const selection = rangePrice(rows, from, to, lab.ctx.book)
  const upgrades = selected.map((r) => importedRow(item, r)).filter((u): u is Upgrade => !!u)
  const already = ranges.some((r) => r.choice === c.id && r.from === from && r.to === to && r.item === item?.id)
  function add() {
    const next = { id: crypto.randomUUID(), choice: c.id, from, to, item: item?.id, selected: true }
    setRanges((v) => [...v, next])
    toast.success('Range added to your ' + region + ' plan')
    navigate(path)
  }
  return (
    <>
      <Button disabled={!selected.length} onClick={() => setOpen(true)}>
        <ListPlus size={16} />
        Add to plan
      </Button>
      <Modal
        title="Review upgrade range"
        open={open}
        onOpenChange={setOpen}
        description={(item?.name ?? c.label) + ' · ' + c.stages[from] + ' → ' + c.stages[to] + ' · ' + region}
      >
        <div className="stack">
          <p>
            Keep this range in your plan with its recovery costs, shared recommendations and current price settings. It
            stays separate from simulated attempts and share links.
          </p>
          <EstimateDetail cost={selection} lab={lab} copy={false} />
          {already && (
            <p className="lab-warning">
              An identical range is already in your plan. Only add another for a second item.
            </p>
          )}
          {ranges.length >= PLAN_LIMIT && (
            <p className="lab-warning">Your range list is full. Remove one of the 32 ranges first.</p>
          )}
          <Button variant="primary" disabled={ranges.length >= PLAN_LIMIT} onClick={add}>
            {already ? 'Add another copy' : 'Add range to plan'}
            <ArrowRight size={14} />
          </Button>
          <More title="Use the simulator budget instead">
            <p className="enh-hint">
              Simulator rows stop at a downgrade, success or attempt limit. They use simulator rates and regional
              prices. Recovery costs, special materials and price overrides from this scenario stay here.
            </p>
            {upgrades.length !== selected.length ? (
              <p>This range contains a method or grade outside the simulator catalog.</p>
            ) : plan.rows.length + upgrades.length > PLAN_LIMIT ? (
              <p>There are only {PLAN_LIMIT - plan.rows.length} simulator rows available.</p>
            ) : (
              <Button
                onClick={() => {
                  setOpen(false)
                  setReview(true)
                }}
              >
                Preview {upgrades.length} simulator rows
              </Button>
            )}
          </More>
        </div>
      </Modal>
      {review && upgrades.length > 0 && (
        <PlanReview doc={documentFor(upgrades, 'budget')} close={() => setReview(false)} />
      )}
    </>
  )
}
export function RangeBudget() {
  const region = useRegion()
  const [ranges, set] = useSaved<RangeRecord[]>(rangeKey(region), empty)
  if (!ranges.length) return null
  return <BudgetList rows={ranges} commit={set} />
}
function BudgetList({ rows, commit }: { rows: RangeRecord[]; commit: (list: RangeRecord[]) => void }) {
  const pairs = rows.flatMap((row) => {
    const c = choiceOf(row.choice)
    if (!c || row.from >= row.to || row.to > c.steps.length) return []
    const item = itemForChoice(c, row.item)
    return [{ row, c: equipmentChoice(c, item), item }]
  })
  const lab = useLab(pairs.flatMap(({ c }) => keysFor(c)))
  const list = pairs.map(({ row, c, item }) => ({
    row,
    c,
    item,
    cost: rangePrice(forecast(c, lab.ctx), row.from, row.to, lab.ctx.book, row.copies),
  }))
  const total = sumEstimates(
    list.filter((o) => o.row.selected).map((o) => o.cost),
    lab.ctx.book,
  )
  return (
    <section className="panel enh-section">
      <div className="enh-section-head">
        <h2>
          <ListPlus size={18} />
          Enhancement ranges
        </h2>
        <PricesButton lab={lab} label="Range prices" compact />
      </div>
      <div className="enh-hint">
        These estimates include recovery and consumed stacks at your current settings. Simulator actions, owned
        inventory and simulator share links are managed separately.
      </div>
      <LabStatus lab={lab} />
      {list.map(({ row, c, cost, item }) => (
        <div key={row.id} className="lab-budget-row">
          <Check
            aria-label={'Include ' + (item?.name ?? c.label)}
            checked={row.selected}
            onChange={(v) => commit(rows.map((x) => (x.id === row.id ? { ...row, selected: v } : x)))}
          />
          <ItemIcon id={item?.icon ?? choiceIcon(c)} size={30} />
          <Link to={purchaseLink(c, row.from, row.to, row.item)}>
            {item?.name ?? c.label} · {c.stages[row.from]} → {c.stages[row.to]}
          </Link>
          <NumberField
            label="Copies"
            ariaLabel={'Copies of ' + (item?.name ?? c.label)}
            min={1}
            max={99}
            value={row.copies ?? 1}
            onChange={(copies) => commit(rows.map((x) => (x.id === row.id ? { ...row, copies } : x)))}
          />
          <Silver cost={cost} />
          <Button
            size="icon"
            variant="ghost"
            aria-label="Remove range"
            onClick={() => commit(rows.filter((x) => x.id !== row.id))}
          >
            <Trash2 size={15} />
          </Button>
        </div>
      ))}
      <div className="enh-section-head">
        <strong>Combined range cost</strong>
        <strong className="lab-gold">
          <Silver cost={total} /> silver
        </strong>
      </div>
      <Missing ids={total.missing} lab={lab} />
      <More title="Consolidated range materials">
        <EstimateDetail lab={lab} cost={total} />
      </More>
    </section>
  )
}
