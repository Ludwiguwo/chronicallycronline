import { useMemo, useState } from 'react'
import { ArrowUpRight, CopyPlus, ListChecks, ListPlus, PencilLine, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Empty, Modal, Select, Switch } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { pityKey, rankName, stageLabel, stepFor, type Gear } from './gear'
import { getEquipment, equipment } from './equipment'
import { GearIcon } from './items'
import { usePrices } from './market'
import {
  appendUpgrades,
  describeUpgrade,
  PLAN_LIMIT,
  snapshot,
  stagePreset,
  summarizePlan,
  upgradeMaterials,
  type PlanRow,
  type Upgrade,
} from './planning'
import { PlanTransfer, ReviewUpgrade, useUpgradePlan } from './PlanTransfer'
import { MaterialList } from './MaterialList'
import { Figure, Metric, Notes, NumberField, cumulativeText } from './shared'
import { initialSession, MAX_STACK, type Preset, type Settings } from './simulation'
import { useTooltipCrons } from './tooltipCrons'
import { Workbench } from './Workbench'
import { RangeBudget } from './lab/Budget'

type Budget = ReturnType<typeof summarizePlan>
const options = equipment.map((piece) => ({ value: piece.id, label: piece.name }))

function Builder({ region, space, add }: { region: string; space: number; add: (items: Upgrade[]) => void }) {
  const [session] = useSaved('enhance.session.' + region, initialSession)
  const [saved] = useSaved<Preset[]>('enhance.presets', [])
  const [presetId, choosePreset] = useState('')
  const [pieceId, choose] = useState(session.settings.gear)
  const [first, setFirst] = useState(session.settings.rank)
  const [last, setLast] = useState(session.settings.rank)
  const [counters, setCounters] = useState(false)
  const tooltip = useTooltipCrons()
  const piece = getEquipment(pieceId)
  const steps = piece.steps.filter((step) => step.target >= first && step.target <= last)
  const preset = saved.find((item) => item.id === presetId) ?? saved[0]
  function select(piece: Gear) {
    const from = piece.steps.find((s) => s.target === first) ?? piece.steps[0]
    choose(piece.id)
    setFirst(from.target)
    setLast(from.target)
  }
  function addSetup(settings: Settings) {
    const selected = getEquipment(settings.gear)
    const step = stepFor(selected, settings.rank)
    add([snapshot(settings, session.pity[pityKey(selected, step)] ?? 0, tooltip.get(selected, step))])
  }
  function addRange() {
    add(
      steps.map((step) =>
        stagePreset(piece, step, tooltip.get(piece, step), counters ? (session.pity[pityKey(piece, step)] ?? 0) : 0),
      ),
    )
  }
  return (
    <section className="panel enh-section">
      <div className="enh-section-head">
        <h2>
          <ListPlus size={18} />
          Add upgrades
        </h2>
        <div className="row enh-builder-actions">
          {preset && (
            <>
              <Select
                aria-label="Saved simulator setup"
                value={preset.id}
                options={saved.map((s) => ({ value: s.id, label: s.name }))}
                onChange={choosePreset}
              />
              <Button size="sm" onClick={() => addSetup(preset.settings)} disabled={!space}>
                Add saved setup
              </Button>
            </>
          )}
          <Button size="sm" onClick={() => addSetup(session.settings)} disabled={!space}>
            Add simulator setup
          </Button>
        </div>
      </div>
      <div className="enh-plan-builder">
        <Select label="Equipment" value={piece.id} options={options} onChange={(id) => select(getEquipment(id))} />
        <Select
          label="Starting tier"
          value={String(first)}
          options={piece.steps.map((s) => ({ value: String(s.target), label: rankName(piece, s.target - 1) }))}
          onChange={(v) => {
            setFirst(Number(v))
            setLast(Math.max(last, Number(v)))
          }}
        />
        <Select
          label="Target tier"
          value={String(last)}
          options={piece.steps
            .filter((s) => s.target >= first)
            .map((s) => ({ value: String(s.target), label: rankName(piece, s.target) }))}
          onChange={(v) => setLast(Number(v))}
        />
        <Button variant="primary" onClick={addRange} disabled={!steps.length || steps.length > space}>
          <Plus size={17} />
          Add {steps.length} {steps.length === 1 ? 'upgrade' : 'upgrades'}
        </Button>
      </div>
      <div className="enh-plan-builder-note">
        <Switch label="Use saved Agris for this range" checked={counters} onChange={setCounters} />
        <p className="enh-hint">
          Each tier starts with its example stack and the maximum attempts until a tier change. Saved setups use their
          own limits and your simulator’s Agris counters.
        </p>
      </div>
      {space < steps.length && (
        <p role="status" className="enh-hint">
          This plan has room for {space} more upgrades. Reduce the range or remove rows first.
        </p>
      )}
    </section>
  )
}

function EditRow({ row, commit, close }: { row: PlanRow; commit: (row: PlanRow) => void; close: () => void }) {
  const [draft, update] = useState<Upgrade>({ settings: row.settings, pity: row.pity })
  const { step, baseStep, piece, protectedRoll, guaranteed, failGain, limit, max } = describeUpgrade(draft)
  const { settings } = draft
  const tooltip = useTooltipCrons()
  function change(values: Partial<Settings>) {
    update((prev) => ({ ...prev, settings: { ...prev.settings, ...values } }))
  }
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title="Edit planned upgrade"
      description={piece.name + ' · ' + stageLabel(piece, step) + '. These settings apply to this row only.'}
    >
      <div className="stack">
        <div className="enh-form-grid">
          <NumberField
            label="Failstack"
            value={settings.stack}
            max={MAX_STACK}
            buttons
            disabled={step.fixed || guaranteed}
            onChange={(stack) => change({ stack })}
          />
          <NumberField
            label={'Agris Essence / ' + step.pity}
            value={draft.pity}
            max={step.pity}
            buttons
            disabled={!step.pity}
            onChange={(pity) => update({ ...draft, pity })}
          />
          <NumberField
            label="Attempt limit"
            value={limit}
            min={1}
            max={max}
            buttons
            disabled={max <= 1}
            onChange={(limit) => change({ limit })}
          />
          <Button size="sm" className="enh-max-btn" onClick={() => change({ limit: max })} disabled={max === limit}>
            Set maximum · {max}
          </Button>
        </div>
        {(baseStep.cron > 0 || baseStep.manualCron) && (
          <div className="enh-form-grid">
            <NumberField
              label={baseStep.manualCron ? 'Cron count from tooltip' : 'Crons per protected roll'}
              value={step.cron}
              min={baseStep.manualCron ? 0 : 1}
              max={99999}
              disabled={guaranteed}
              onChange={(cronCount) => change({ cronCount, cron: cronCount > 0, failGain: undefined })}
            />
            <Switch
              label="Use Cron Stones"
              checked={protectedRoll}
              disabled={!step.cron || guaranteed}
              onChange={(cron) => change({ cron, failGain: undefined })}
            />
          </div>
        )}
        <div className="enh-form-grid">
          <NumberField
            label="Stack gain per failure"
            value={failGain}
            max={50}
            disabled={step.fixed || guaranteed}
            onChange={(failGain) => change({ failGain })}
          />
          <NumberField
            label="Durability used"
            value={step.durability}
            max={200}
            disabled={step.base === 100 || guaranteed}
            onChange={(durability) => change({ durability })}
          />
        </div>
        <Switch
          label="Artisan’s Memory (5×)"
          checked={settings.artisan}
          disabled={!step.durability || guaranteed}
          onChange={(artisan) => change({ artisan })}
        />
        <p className="enh-hint">
          {guaranteed
            ? 'Your first roll is guaranteed by the Ancient Anvil.'
            : step.drop && !protectedRoll
              ? 'A failure ends the row with a downgrade. Enter a Cron count and enable protection to reserve more attempts.'
              : 'A success stops this row. The last guaranteed Anvil attempt uses no Crons.'}{' '}
          Artisan’s Memory cost is excluded.
        </p>
      </div>
      <div className="enh-footer-actions">
        <Button variant="ghost" onClick={() => update(stagePreset(piece, baseStep, tooltip.get(piece, baseStep)))}>
          <RotateCcw size={14} />
          Defaults
        </Button>
        <Button onClick={close}>Cancel</Button>
        <Button variant="primary" onClick={() => commit({ ...row, ...draft, settings: { ...settings, limit } })}>
          Save upgrade
        </Button>
      </div>
    </Modal>
  )
}

function Comparison({
  budget,
  updateRows,
  add,
}: {
  budget: Budget
  updateRows: (rows: PlanRow[]) => void
  add: (items: Upgrade[], select?: boolean) => void
}) {
  const [edit, setEdit] = useState<string>()
  const [review, setReview] = useState<string>()
  const [clear, setClear] = useState(false)
  const { rows, selected } = budget
  const active = rows.find((item) => item.row.id === edit)
  const inspecting = rows.find((item) => item.row.id === review)
  const all = selected.length === rows.length
  const canExtend = selected.some((item) => item.limit < item.max)
  const nonzero = selected.filter((x) => x.row.pity > 0).map((x) => x.pityId)
  const repeated = new Set(nonzero).size < nonzero.length
  function mapRows(change: (row: PlanRow) => PlanRow) {
    updateRows(rows.map((item) => change(item.row)))
  }
  function replace(next: PlanRow) {
    mapRows((row) => (row.id === next.id ? next : row))
  }
  function extend() {
    updateRows(rows.map(({ row, max }) => (row.selected ? { ...row, settings: { ...row.settings, limit: max } } : row)))
  }
  return (
    <section className="panel enh-reference">
      <div className="enh-section-head">
        <h2>
          <ListChecks size={18} />
          Upgrade comparison
        </h2>
        <div className="row">
          <span className="muted">
            {selected.length} of {rows.length} selected
          </span>
          {!!rows.length && (
            <>
              <Button size="sm" onClick={() => mapRows((row) => ({ ...row, selected: !all }))}>
                {all ? 'Deselect all' : 'Select all'}
              </Button>
              <Button size="sm" onClick={extend} disabled={!canExtend}>
                Max selected limits
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setClear(true)}>
                <Trash2 size={14} />
                Clear rows
              </Button>
            </>
          )}
        </div>
      </div>
      {!rows.length ? (
        <Empty
          title="Choose an upgrade above"
          description="Add a range of tiers, your current simulator settings or a saved setup. Duplicate a row to compare another stack or protection strategy."
        />
      ) : (
        <>
          <div className="table-scroll enh-table-wrap">
            <table className="data-table enh-table enh-plan-table">
              <thead>
                <tr>
                  <th>Equipment</th>
                  <th>Stack</th>
                  <th>Agris</th>
                  <th>Protect</th>
                  <th>Limit</th>
                  <th>Success</th>
                  <th>Crons</th>
                  <th>Mean spend</th>
                  <th>Reserve</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ row, piece, step, limit, max, protectedRoll, guaranteed, stats, last }, index) => {
                  const settings = row.settings
                  const label = piece.name + ' ' + stageLabel(piece, step) + ' · row ' + (index + 1)
                  const change = (patch: Partial<Settings>) => replace({ ...row, settings: { ...settings, ...patch } })
                  return (
                    <tr key={row.id} className={row.selected ? 'enh-in-plan' : ''}>
                      <th scope="row">
                        <div className="enh-item-name">
                          <Check
                            checked={row.selected}
                            aria-label={'Include ' + label}
                            onChange={(selected) => replace({ ...row, selected })}
                          />
                          <GearIcon piece={piece} size={30} />
                          <div>
                            <strong>{piece.name}</strong>
                            <small>
                              {stageLabel(piece, step)}
                              {settings.artisan ? ' · Artisan' : ''}
                            </small>
                          </div>
                        </div>
                      </th>
                      <td>
                        <NumberField
                          label={'Stack for ' + label}
                          hideLabel
                          value={settings.stack}
                          max={MAX_STACK}
                          disabled={step.fixed || guaranteed}
                          onChange={(stack) => change({ stack })}
                        />
                      </td>
                      <td>
                        <NumberField
                          label={'Agris for ' + label}
                          hideLabel
                          value={row.pity}
                          max={step.pity}
                          disabled={!step.pity}
                          onChange={(pity) => replace({ ...row, pity })}
                        />
                      </td>
                      <td>
                        {guaranteed ? (
                          'Anvil'
                        ) : !step.drop ? (
                          '—'
                        ) : !step.cron ? (
                          <Button size="sm" variant="ghost" onClick={() => setEdit(row.id)}>
                            Set Crons
                          </Button>
                        ) : (
                          <Switch
                            checked={protectedRoll}
                            aria-label={'Use Cron Stones for ' + label}
                            onChange={(cron) => change({ cron, failGain: undefined })}
                          />
                        )}
                      </td>
                      <td>
                        <NumberField
                          label={'Limit for ' + label}
                          hideLabel
                          value={limit}
                          min={1}
                          max={max}
                          disabled={max === 1}
                          onChange={(limit) => change({ limit })}
                        />
                      </td>
                      <td>
                        {cumulativeText(last)}
                        {stats.downgrade > 0 && <small className="enh-bad">Drop on miss</small>}
                      </td>
                      <td>{silver(stats.maxCron)}</td>
                      <td>
                        <Figure n={stats.expectedCost} partial={stats.partial} />
                      </td>
                      <td>
                        <Figure n={stats.maxCost} partial={stats.partial} />
                      </td>
                      <td>
                        <div className="enh-plan-controls">
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Edit upgrade"
                            aria-label={'Edit ' + label}
                            onClick={() => setEdit(row.id)}
                          >
                            <PencilLine size={15} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Duplicate to compare"
                            aria-label={'Duplicate ' + label}
                            onClick={() => add([row], false)}
                            disabled={rows.length >= PLAN_LIMIT}
                          >
                            <CopyPlus size={15} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Review in simulator"
                            aria-label={'Review ' + label}
                            onClick={() => setReview(row.id)}
                          >
                            <ArrowUpRight size={16} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={'Remove ' + label}
                            title="Remove from plan"
                            onClick={() => updateRows(rows.filter((r) => r.row.id !== row.id).map((r) => r.row))}
                          >
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="enh-table-footer">
            <span>
              Success is cumulative through each limit. Mean spend and maximum reserve use unit values before inventory.
              A miss without protection can end a row after one roll. * Excludes unpriced materials.
            </span>
            {repeated && (
              <span className="enh-warn">
                Some selected upgrades use the same starting Agris counter. Deselect alternatives or reset repeated
                counters before combining their costs.
              </span>
            )}
          </div>
        </>
      )}
      {active && (
        <EditRow
          key={active.row.id}
          row={active.row}
          commit={(next) => {
            replace(next)
            setEdit(undefined)
          }}
          close={() => setEdit(undefined)}
        />
      )}
      {inspecting && <ReviewUpgrade upgrade={inspecting.row} close={() => setReview(undefined)} />}
      <Modal
        open={clear}
        onOpenChange={setClear}
        title="Clear planned upgrades?"
        description="All comparison rows for this region will be removed. Inventory, sourcing choices, prices and simulator data stay saved."
      >
        <div className="enh-footer-actions">
          <Button onClick={() => setClear(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              updateRows([])
              setClear(false)
            }}
          >
            Clear plan
          </Button>
        </div>
      </Modal>
    </section>
  )
}

export function PlanPage() {
  const { plan, save, region } = useUpgradePlan()
  const book = usePrices(upgradeMaterials(plan.rows))
  const budget = useMemo(() => summarizePlan(plan, book.manual, book.market), [plan, book.manual, book.market])
  const cart = budget.shopping
  const selected = budget.selected.map((item) => item.row)
  const changeRows = (rows: PlanRow[]) => save((current) => ({ ...current, rows }))
  const add = (items: Upgrade[], select = true) => {
    const next = appendUpgrades(plan, items)
    if (!next) {
      toast.error('The plan holds up to ' + PLAN_LIMIT + ' upgrades. Remove rows before adding this range.')
      return
    }
    if (!select) for (const row of next.rows.slice(plan.rows.length)) row.selected = false
    save(next)
    toast.success(
      !select
        ? 'Comparison copy added. Select it to include it in the budget.'
        : items.length === 1
          ? 'Upgrade added'
          : items.length + ' upgrades added',
    )
  }
  return (
    <>
      <Workbench tab="upgrade-plan" book={book}>
        <PlanTransfer upgrades={selected} part="budget" />
      </Workbench>
      <RangeBudget />
      <Builder region={region} add={add} space={PLAN_LIMIT - plan.rows.length} />
      {!!plan.rows.length && (
        <section className="panel enh-section enh-result">
          <div className="enh-log-stats enh-plan-totals">
            <Metric name={region + ' · selected'} detail="Independent upgrades">
              {selected.length}
            </Metric>
            <Metric name="Max attempts" detail="Through selected limits">
              {silver(budget.attempts)}
            </Metric>
            <Metric
              name="Cron Stones"
              detail={silver(cart.rows.find((x) => x.key === 'cron')?.purchase ?? 0) + ' to obtain'}
            >
              {silver(budget.crons)}
            </Metric>
            <Metric name="Mean spend" detail="Before inventory">
              <Figure n={budget.expected} partial={budget.partial} />
            </Metric>
            <Metric
              name="Shopping budget"
              accent
              detail={cart.missing.length ? 'Partial purchase price' : 'After inventory'}
            >
              <Figure n={cart.cost} partial={cart.missing.length > 0} />
            </Metric>
          </div>
        </section>
      )}
      <Comparison budget={budget} updateRows={changeRows} add={add} />
      {!!selected.length && <MaterialList cart={cart} plan={plan} save={save} book={book} />}
      <Notes>
        Plans save independently for each region. Only selected upgrades are shared. Each row assumes its own starting
        gear, failstack and Agris counter. Costs stop at success, downgrade or the attempt limit. They exclude
        rebuilding, starting gear, stacks and Artisan’s Memory. Rates follow the simulator’s PC reference checked 28 Dec
        2026.
      </Notes>
    </>
  )
}
