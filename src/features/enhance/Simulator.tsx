import { useState } from 'react'
import { simulationPaths } from './lab/bridge'
import { Link, useSearchParams } from 'react-router-dom'
import NumberFlow from '@number-flow/react'
import {
  Anvil,
  Bookmark,
  BookmarkPlus,
  Check,
  ChevronRight,
  Dices,
  Flame,
  RotateCcw,
  Shield,
  Trash2,
  Undo2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, Empty, Input, ItemIcon, Modal, Select, Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import { classNames } from '@/lib/classes'
import { useProfile, useRegion, useSaved } from '@/lib/state'
import { lines, pityKey, rankName, stageLabel, stepFor, type Gear } from './gear'
import { equipment, getEquipment, linkedEquipment, weaponForClass, weaponInfo, weaponsFor } from './equipment'
import { advancePiece, attainedStage, editInventory, loadPiece, type KeptPiece, type PieceChange } from './inventory'
import { InventoryPanel } from './InventoryPanel'
import { CostPanel, OddsPanel } from './Forecast'
import { GearIcon } from './items'
import { usePrices } from './market'
import { materialIcon, materials } from './prices'
import { describeUpgrade, snapshot, trialFor } from './planning'
import { AddToPlan, PlanTransfer } from './PlanTransfer'
import { RunLog } from './RunLog'
import {
  accumulate,
  bounded,
  emptyTotals,
  forecast,
  HISTORY_LIMIT,
  MAX_STACK,
  simulate,
  softcap,
  type RecordEntry,
  type Settings,
  type Session,
  type Preset,
  initialSession,
} from './simulation'
import { Bar, guide, More, Notes, NumberField, percent, Source } from './shared'
import { useTooltipCrons } from './tooltipCrons'
import { Workbench } from './Workbench'

const families = lines.map((line) => ({ value: line.key, label: line.title }))
const classes = [
  { value: '', label: 'All classes' },
  ...classNames.filter((name) => weaponsFor(name).length).map((name) => ({ value: name, label: name })),
]
const emptyInventory: KeptPiece[] = []
const cleanRules = { failGain: undefined, durability: undefined, cronCount: undefined }
const chanceFormat = { minimumFractionDigits: 2, maximumFractionDigits: 4 }

function incoming(settings: Settings, search: URLSearchParams): Settings | undefined {
  const selected = linkedEquipment(search)
  const stack = search.get('stack')
  const hasStack = stack != null && /^\d{1,4}$/.test(stack)
  if (!selected && !hasStack) return
  const result = { ...settings }
  if (selected) {
    const { piece, step } = selected
    Object.assign(result, cleanRules, {
      gear: piece.id,
      rank: step.target,
      cron: true,
      stack: step.fixed ? settings.stack : step.reference,
    })
  }
  if (selected && (search.get('protection') === 'raw' || search.get('protection') === 'cron')) {
    result.cron = search.get('protection') === 'cron' && !!(selected.step.cron || selected.step.manualCron)
    for (const [key, field, limit] of [
      ['gain', 'failGain', 50],
      ['repair', 'durability', 200],
      ['limit', 'limit', 1001],
      ['crons', 'cronCount', 99999],
    ] as const) {
      const raw = search.get(key)
      if (raw && /^\d+$/.test(raw) && (field !== 'cronCount' || result.cron))
        result[field] = bounded(+raw, limit, field === 'limit' ? 1 : 0)
    }
  }
  if (hasStack) result.stack = bounded(Number(stack), MAX_STACK)
  return result
}

function Presets({ settings, load }: { settings: Settings; load: (v: Settings) => void }) {
  const [values, set] = useSaved<Preset[]>('enhance.presets', [])
  const [open, show] = useState(false)
  const [name, rename] = useState('')
  const active = getEquipment(settings.gear)
  const defaultName = rankName(active, settings.rank) + ' ' + active.name + ' · +' + settings.stack
  function save() {
    const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)
    const next = { id, name: name.trim() || defaultName, settings }
    set((prev) => [next, ...prev])
    rename('')
    toast.success('Setup saved')
  }
  return (
    <>
      <Button size="sm" onClick={() => show(true)}>
        <Bookmark size={14} />
        Setups {values.length || ''}
      </Button>
      <Modal
        open={open}
        onOpenChange={show}
        title="Saved setups"
        description="Save gear, target, stack and protection settings. The current Agris counters and price book stay separate."
      >
        <div className="enh-preset-form">
          <Input
            label="Setup name"
            value={name}
            onChange={(e) => rename(e.target.value)}
            maxLength={70}
            placeholder={defaultName}
          />
          <Button onClick={save} disabled={values.length >= 24}>
            <BookmarkPlus size={15} />
            Save
          </Button>
        </div>
        {values.length >= 24 && <p className="enh-hint">Delete a setup to save another. Up to 24 setups are kept.</p>}
        {values.length ? (
          <div className="enh-presets">
            {values.map((item) => (
              <div key={item.id}>
                <GearIcon piece={getEquipment(item.settings.gear)} />
                <span>{item.name}</span>
                <Button
                  size="sm"
                  onClick={() => {
                    load(item.settings)
                    show(false)
                  }}
                >
                  Load
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={'Delete ' + item.name}
                  onClick={() => {
                    set((prev) => prev.filter((p) => p.id !== item.id))
                    toast('Setup removed', {
                      action: { label: 'Undo', onClick: () => set((prev) => [item, ...prev].slice(0, 24)) },
                    })
                  }}
                >
                  <Trash2 size={15} />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="No saved setups yet" description="Save the current configuration to try it again later." />
        )}
      </Modal>
    </>
  )
}

type Batch = { before: Session; after: Session; last: RecordEntry; attempts: number; saved?: PieceChange }
function Latest({
  batch,
  undo,
  advance,
}: {
  batch: Batch
  undo: () => void
  advance: (piece: Gear, rank: number) => void
}) {
  const { last, attempts } = batch
  const piece = getEquipment(last.gear)
  const achieved = attainedStage(last.rank, last)
  const next = piece.steps.find((s) => s.target === achieved + 1)
  const text = last.guaranteed
    ? 'Ancient Anvil success'
    : last.success
      ? 'Enhancement successful'
      : last.drop
        ? 'Downgraded'
        : 'Enhancement failed'
  return (
    <div className="enh-latest" role="status">
      <div>
        <strong className={last.success ? 'enh-good' : 'enh-bad'}>{text}</strong>
        <span>
          {rankName(piece, achieved)} {piece.name} · {attempts} {attempts === 1 ? 'attempt' : 'attempts'} · +
          {last.stackAfter} stack
        </span>
        {batch.saved && (
          <span>
            {batch.saved.after.label} ·{' '}
            {batch.saved.next
              ? 'Tracking ' + rankName(piece, batch.saved.next.rank) + ' next'
              : 'Tier saved. No supported upgrade from here. Further rolls use a separate piece.'}
          </span>
        )}
      </div>
      <div className="row">
        {!batch.saved && next && (last.success || last.drop) && (
          <Button size="sm" onClick={() => advance(piece, next.target)}>
            Continue to {rankName(piece, next.target)}
            <ChevronRight size={14} />
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={undo}>
          <Undo2 size={14} />
          Undo batch
        </Button>
      </div>
    </div>
  )
}

export function Simulator() {
  const [search, updateSearch] = useSearchParams()
  const region = useRegion()
  const profile = useProfile()
  const [session, save] = useSaved<Session>('enhance.session.' + region, initialSession)
  const [inventory, store] = useSaved('enhance.inventory.' + region, emptyInventory)
  const [tracking, track] = useState<{ id: string; session: Session }>()
  const [chosenClass, setClass] = useState('')
  const [batch, setBatch] = useState<Batch>()
  const [reset, confirmReset] = useState(false)
  const preview = incoming(session.settings, search)
  const settings = preview ?? session.settings
  const piece = getEquipment(settings.gear)
  const links = simulationPaths(piece.id, settings.rank, search.get('item'))
  const baseStep = stepFor(piece, settings.rank)
  const rank = baseStep.target
  const weapon = weaponInfo(piece)
  const cls = weapon?.classes.includes(chosenClass) ? chosenClass : ''
  const choices = weapon ? weaponsFor(cls).map((w) => w.piece) : equipment.filter((p) => p.key === piece.key)
  // Preview links and external session changes must never cause a roll to
  // modify an unrelated inventory entry, even with an identical gear model.
  const active =
    !preview && tracking?.session === session
      ? inventory.find((item) => item.id === tracking.id && item.gear === piece.id && item.stage === rank - 1)
      : undefined
  const latest = !preview && batch?.after === session ? batch : undefined
  const tooltip = useTooltipCrons()
  const pityId = pityKey(piece, baseStep)
  const pity = bounded(session.pity[pityId] ?? 0, baseStep.pity)
  const upgrade = snapshot(settings, pity, tooltip.get(piece, baseStep))
  const { step, guaranteed, protectedRoll, failGain: gain } = describeUpgrade(upgrade)
  const safe = step.base === 100
  const book = usePrices([
    'cron',
    step.material,
    ...(step.durability ? [step.repairWithCopy ? 'tuvalaCopy' : 'memory'] : []),
  ])
  const trial = trialFor(upgrade, book.get)
  const projection = forecast(trial)
  const waiting = book.loading && projection.partial
  const max = projection.rows.length
  const limit = bounded(settings.limit, max, 1)
  const chance = projection.rows[0].chance
  const amount = protectedRoll ? step.cron : 0
  const materialInfo = materials[step.material]
  const cronLink =
    '/cron-stones-cost' + (baseStep.cron || baseStep.manualCron ? '?gear=' + piece.id + '&target=' + rank : '')
  function persist(next: Session, copy?: KeptPiece) {
    save(next)
    track(copy && { id: copy.id, session: next })
    if (preview) updateSearch({}, { replace: true })
  }
  function change(values: Partial<Settings>, agris?: number) {
    setBatch(undefined)
    persist(
      {
        ...session,
        settings: { ...settings, ...values },
        pity: agris == null ? session.pity : { ...session.pity, [pityId]: agris },
      },
      values.gear || values.rank != null ? undefined : active,
    )
  }
  function select(next: Gear, target: number) {
    const s = next.steps.find((s) => s.target === target) ?? next.steps.at(-1)!
    change({ ...cleanRules, gear: next.id, rank: s.target })
  }
  function chooseClass(value: string) {
    setClass(value)
    const next = weaponForClass(piece, value)
    if (next && next.id !== piece.id) select(next, rank)
    else if (active && value && active.cls && value !== active.cls) {
      track(undefined)
      setBatch(undefined)
    }
  }
  function load(item: KeptPiece) {
    const setup = loadPiece(item, settings)
    if (!setup) return
    setBatch(undefined)
    setClass(item.cls ?? '')
    persist({ ...session, settings: setup }, item)
  }
  function saveCopy(before: KeptPiece | undefined, after: KeptPiece | undefined, follow: boolean) {
    const changed = editInventory(inventory, before, after)
    if (!changed) return false
    store(changed)
    if (after && follow) load(after)
    else if (before) {
      if (before.id === active?.id) track(undefined)
      if (before.id === latest?.saved?.after.id) setBatch(undefined)
    }
    toast.success(after ? 'Piece saved to ' + region + ' inventory' : 'Piece removed from inventory')
    return true
  }
  function updateStage(before: KeptPiece, after: KeptPiece) {
    if (before.stage === after.stage) return true
    const changed = editInventory(inventory, before, after)
    if (!changed) {
      toast.error('The saved piece changed. Check its tier in Inventory.')
      return false
    }
    store(changed)
    return true
  }
  function undo(batch: Batch) {
    const saved = batch.saved
    if (saved && !updateStage(saved.after, saved.before)) return
    persist(batch.before, saved?.before)
    setBatch(undefined)
  }
  function roll(count: number) {
    const run = simulate(trial, count)
    if (!run.events.length) return
    const at = Date.now()
    const batchId = session.totals.attempts + 1
    const entries = run.events
      .map((event, i) => ({
        ...event,
        id: batchId + i,
        at,
        batchId,
        setup: { ...upgrade.settings, stack: event.stack },
        region,
        gear: piece.id,
        rank,
        material: step.material,
        count: step.count,
      }))
      .reverse()
    const saved = active && advancePiece(active, settings, entries[0])
    if (saved && !updateStage(saved.before, saved.after)) return
    const after: Session = {
      settings: saved?.next ?? { ...settings, stack: run.stack },
      pity: { ...session.pity, [pityId]: run.pity },
      entries: [...entries, ...session.entries].slice(0, HISTORY_LIMIT),
      totals: accumulate(session.totals, run.events),
    }
    setBatch({ before: { ...session, settings }, after, last: entries[0], attempts: entries.length, saved })
    persist(after, saved?.next ? saved.after : undefined)
  }
  return (
    <>
      <Workbench tab="simulator" book={book}>
        {links && (
          <>
            <Button asChild>
              <Link to={links.cost}>Enhancement costs</Link>
            </Button>
            <Button asChild>
              <Link to={links.track}>Track this item</Link>
            </Button>
          </>
        )}
        <PlanTransfer upgrades={[upgrade]} part="upgrade" />
      </Workbench>
      {preview && (
        <div className="enh-preview">
          <p>Previewing a linked setup. Change a setting or roll to use it.</p>
          <Button size="sm" variant="ghost" onClick={() => updateSearch({}, { replace: true })}>
            Return to saved setup
          </Button>
        </div>
      )}
      <div className="enh-sim-grid">
        <section className="panel enh-section enh-sim">
          <div className="enh-section-head">
            <h2>
              <Anvil size={18} />
              Enhancement
            </h2>
            <div className="row">
              <Presets
                settings={settings}
                load={(saved) => {
                  setClass('')
                  change({ ...cleanRules, ...saved })
                }}
              />
              <Button size="sm" variant="ghost" onClick={() => confirmReset(true)}>
                <RotateCcw size={14} />
                Reset
              </Button>
            </div>
          </div>
          <div className={'enh-sim-selection' + (weapon ? ' enh-select-weapon' : '')}>
            <Select
              label="Family"
              options={families}
              value={piece.key}
              onChange={(key) => {
                setClass('')
                select(getEquipment(key + '-0'), rank)
              }}
            />
            {weapon && <Select label="Weapon class" value={cls} options={classes} onChange={chooseClass} />}
            <Select
              label="Equipment"
              value={piece.id}
              options={choices.map((p) => ({ value: p.id, label: p.name }))}
              onChange={(id) => select(getEquipment(id), rank)}
            />
            <Select
              label="Upgrade"
              value={String(rank)}
              onChange={(v) => select(piece, Number(v))}
              options={piece.steps.map((s) => ({ value: String(s.target), label: stageLabel(piece, s) }))}
            />
          </div>
          {weapon && cls && choices.length < 3 && (
            <p className="enh-hint">No verified Blackstar awakening listing for {cls}.</p>
          )}
          {active && (
            <div className="enh-follow">
              <span>
                Tracking <strong>{active.label}</strong> · Rolls update this piece’s tier.
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  track(undefined)
                  setBatch(undefined)
                }}
              >
                Stop tracking
              </Button>
            </div>
          )}
          <div className={'enh-stage' + (guaranteed || safe ? ' enh-anvil-ready' : '')}>
            <div className="enh-stage-side">
              <div className="enh-stage-icon">
                <ItemIcon id={materialIcon(materialInfo)} size={48} />
              </div>
              <span>×{step.count}</span>
            </div>
            <div className="enh-stage-center">
              <span>
                {guaranteed
                  ? 'Ancient Anvil'
                  : safe
                    ? 'Safe enhancement'
                    : step.fixed
                      ? 'Fixed chance'
                      : 'Success chance'}
              </span>
              <strong>
                <NumberFlow value={chance} format={chanceFormat} suffix="%" locales="en-US" />
              </strong>
              <span>
                {guaranteed
                  ? 'Stack preserved'
                  : step.fixed
                    ? 'No stack consumed'
                    : percent(step.base) + ' base · +' + settings.stack + ' stack'}
              </span>
            </div>
            <div className="enh-stage-side">
              <div className="enh-stage-icon">
                <GearIcon piece={piece} size={50} />
              </div>
              <span>{rankName(piece, rank)}</span>
            </div>
          </div>
          <div className="enh-form-grid">
            <div className="enh-field">
              <NumberField
                label="Total failstack"
                value={settings.stack}
                buttons
                max={MAX_STACK}
                disabled={step.fixed || guaranteed}
                onChange={(n) => change({ stack: n })}
              />
              {!step.fixed && !guaranteed ? (
                <div className="enh-quick">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => change({ stack: settings.stack + 10 > MAX_STACK ? MAX_STACK : settings.stack + 10 })}
                  >
                    <Flame size={13} />
                    +10
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => change({ stack: step.reference })}>
                    Use +{step.reference}
                  </Button>
                </div>
              ) : (
                <small className="muted">Stack stays at +{settings.stack}.</small>
              )}
            </div>
            {safe ? (
              <div className="enh-field">
                <span className="enh-label">Guaranteed step</span>
                <strong>{step.durability ? step.durability + ' durability used' : 'No durability lost'}</strong>
                <small>Agris Essence does not apply.</small>
              </div>
            ) : (
              <div className="enh-field">
                <NumberField
                  label={'Agris Essence · ' + pity + ' / ' + silver(step.pity)}
                  value={pity}
                  max={step.pity}
                  buttons
                  onChange={(n) => change({}, n)}
                />
                <Bar value={pity} max={step.pity} label="Ancient Anvil progress" />
                <small className="muted">
                  {guaranteed
                    ? 'Guaranteed on the next attempt'
                    : silver(step.pity - pity) + ' more failures until guaranteed'}
                </small>
              </div>
            )}
          </div>
          {baseStep.manualCron && !guaranteed && (
            <div className="enh-form-grid">
              <NumberField
                label="Cron count from tooltip"
                value={step.cron}
                max={99999}
                onChange={(n) => {
                  tooltip.set(piece, baseStep, n)
                  change({ cronCount: undefined, cron: n > 0, failGain: undefined })
                }}
              />
              <p className="enh-hint">
                {settings.cronCount != null
                  ? 'This setup has its own count. Change it to update the Cron table, or restore gear defaults to use your saved tooltip.'
                  : 'The Tuvala guide omits this count. Enter it to enable protection and save it in the Cron table. Zero leaves this attempt unprotected.'}
              </p>
            </div>
          )}
          <div className="enh-protect">
            <Switch
              label={
                <>
                  <Shield size={15} /> Use Cron Stones
                </>
              }
              disabled={!step.cron || guaranteed}
              checked={protectedRoll}
              onChange={(value) => change({ cron: value, failGain: undefined })}
            />
            <span>
              {guaranteed
                ? 'No Crons needed'
                : !step.drop
                  ? 'No tier loss'
                  : protectedRoll
                    ? silver(amount) + ' per attempt'
                    : 'A failure drops one tier'}
            </span>
          </div>
          <More title="Failure and repair settings">
            <div className="enh-form-grid">
              <NumberField
                label="Stack gain per failure"
                value={gain}
                disabled={step.fixed || guaranteed}
                onChange={(n) => change({ failGain: n })}
                max={50}
              />
              <NumberField
                label={safe ? 'Durability used' : 'Durability lost per failure'}
                value={step.durability}
                disabled={guaranteed || safe}
                onChange={(n) => change({ durability: n })}
                max={200}
              />
              {!!baseStep.cron && (
                <NumberField
                  label="Crons per protected roll"
                  value={step.cron}
                  min={1}
                  max={99999}
                  disabled={guaranteed}
                  onChange={(n) => change({ cronCount: n })}
                />
              )}
              <Switch
                label="Artisan’s Memory (5×)"
                checked={settings.artisan}
                disabled={!step.durability || guaranteed}
                onChange={(v) => change({ artisan: v })}
              />
            </div>
            <p className="enh-hint">
              {step.fixed
                ? 'Fixed chances ignore all failstacks.'
                : 'Softcap at +' +
                  silver(softcap(step.base, step.softcapRate)) +
                  '. A normal success consumes the entered stack. Adjust failure gains to your game client.'}{' '}
              {step.repairWithCopy
                ? 'One duplicate Tuvala piece restores 10 durability.'
                : 'One Memory Fragment restores one durability.'}{' '}
              Artisan’s Memory multiplies this by five. Artisan cost is excluded.
            </p>
            <Button size="sm" onClick={() => change(cleanRules)}>
              Restore gear defaults
            </Button>
          </More>
          <div className="enh-roll">
            <Button variant="primary" onClick={() => roll(1)} loading={waiting}>
              {!waiting && <Anvil size={17} />}
              {guaranteed ? 'Use Ancient Anvil' : 'Enhance once'}
            </Button>
            {max > 1 && (
              <>
                <NumberField
                  label="Attempt limit"
                  hideLabel
                  min={1}
                  max={max}
                  value={limit}
                  onChange={(n) => change({ limit: n })}
                />
                <Button onClick={() => roll(limit)} disabled={waiting}>
                  <Dices size={16} />
                  Try up to {limit}
                </Button>
              </>
            )}
          </div>
          <div className="enh-roll-note">
            <AddToPlan upgrade={upgrade} />
            <p>Each batch starts at {rankName(piece, rank - 1)} and stops on a success or downgrade.</p>
            {max > 1 && (
              <Button size="sm" variant="ghost" onClick={() => change({ limit: max })}>
                Set max · {max}
              </Button>
            )}
          </div>
          {latest && <Latest batch={latest} undo={() => undo(latest)} advance={select} />}
        </section>
        <div className="stack">
          <InventoryPanel
            key={region + '/' + (profile?.id ?? 'guest')}
            items={inventory}
            piece={piece}
            rank={rank}
            result={latest ? attainedStage(latest.last.rank, latest.last) : undefined}
            cls={cls}
            active={active}
            load={load}
            save={saveCopy}
          />
          <CostPanel book={book} trial={trial} crons={amount} cronLink={cronLink} />
          <OddsPanel trial={trial} limit={limit} projection={projection} setLimit={(n) => change({ limit: n })} />
        </div>
      </div>
      <RunLog
        entries={session.entries}
        totals={session.totals}
        clear={() => {
          const next = { ...session, entries: [], totals: emptyTotals }
          if (preview) save(next)
          else persist(next, active)
          setBatch(undefined)
        }}
      />
      <Notes>
        <Source href={guide(piece.source)}>Gear guide</Source>
        <Source href={guide(402)}>Ancient Anvil</Source>
        PC rules checked 28 Dec 2026. {piece.comment} Stack gains default to {gain} for this setup. Cron failure rules
        differ between published guides. Prices exclude the starting item and stack. Each batch assumes full repairs.
      </Notes>
      <Modal
        open={reset}
        onOpenChange={confirmReset}
        title="Reset this upgrade?"
        description={
          'Restore the default stack and gear rules and clear Agris Essence for ' +
          stageLabel(piece, step) +
          (piece.shared ? ' across this gear family.' : ' on this item.') +
          ' Saved setups, prices and attempt history stay intact.'
        }
      >
        <div className="enh-footer-actions">
          <Button onClick={() => confirmReset(false)}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              change(
                {
                  ...cleanRules,
                  stack: step.fixed ? settings.stack : step.reference,
                  cron: true,
                  artisan: false,
                  limit: 5,
                },
                0,
              )
              confirmReset(false)
            }}
          >
            <Check size={15} />
            Reset upgrade
          </Button>
        </div>
      </Modal>
    </>
  )
}
