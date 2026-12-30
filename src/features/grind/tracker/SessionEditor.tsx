import { useState } from 'react'
import { Tooltip } from 'radix-ui'
import { toast } from 'sonner'
import { FaCircleExclamation } from 'react-icons/fa6'
import { Input } from '@/components/ui'
import { useGrind, type EditorRequest } from '../state'
import { sessionSchema, totals, videoLink, payoutPercent, skills, type Session, type RunDetails } from '../session'
import { localDateTime } from '../insights'
import { useTrackerPrices } from './usePrices'
import { usePlanner, Characters, Crystals } from './Characters'
import LifeLoadouts from './LifeLoadouts'
import { BuffSetup } from './BuffGrid'
import { QuantityRow, ItemPrices, type EntryLines } from './EntryLoot'
import { type TrackerSpot } from './locations'
import { applyLifeLoadout, entryError, resolveEntry, startEntry, visibleLines } from './entry'
import { number } from './stats'
import { rateFor } from './rate'
import { Action, Choice, FigureInput, Section, Sheet, Tick, NewBadge } from './controls'

type DetailProps = {
  run: Session
  patch: (p: Partial<Session>) => void
  details: (p: Partial<RunDetails>) => void
  manualRate: boolean
  setManual: (value: boolean) => void
}
function DetailFields({ run, patch, details, manualRate, setManual }: DetailProps) {
  const meta = run.tracker!
  const life = run.mode === 'life'
  const field = (
    title: string,
    key: 'kills' | 'level' | 'exp' | 'expBonus' | 'silver' | 'costs' | 'ap' | 'dp',
    max: number,
    fraction = false,
  ) => (
    <label>
      {title}
      <FigureInput
        label={title}
        value={run[key]}
        min={key === 'level' ? 1 : 0}
        max={max}
        fraction={fraction}
        onChange={(v) => patch({ [key]: v })}
      />
    </label>
  )
  return (
    <>
      <Section title="Session details" initial={meta.origin === 'timer' && run.seconds % 60 !== 0}>
        <div className="gt-form-grid">
          <label>
            Date
            <Input
              aria-label="Session date"
              type="datetime-local"
              value={localDateTime(run.date)}
              onChange={(e) => patch({ date: new Date(e.target.value).valueOf() })}
            />
          </label>
          <label>
            Seconds
            <FigureInput
              label="Seconds"
              value={run.seconds % 60}
              max={59}
              onChange={(v) => patch({ seconds: Math.floor(run.seconds / 60) * 60 + v })}
            />
          </label>
          <label>
            Character
            <Input
              aria-label="Character name"
              value={run.character}
              maxLength={40}
              onChange={(e) => patch({ character: e.target.value })}
            />
          </label>
          {life ? (
            <label>
              Life skill
              <Choice
                label="Life skill"
                value={run.skill}
                options={skills}
                onChange={(skill) => patch({ skill: skill as Session['skill'] })}
              />
            </label>
          ) : (
            <label>
              Party size
              <FigureInput
                label="Party size"
                value={meta.partySize ?? 1}
                min={1}
                max={100}
                onChange={(partySize) => details({ partySize })}
              />
            </label>
          )}
          {field('AP', 'ap', 9999)}
          {field('DP', 'dp', 9999)}
          {field('Silver received', 'silver', 1e14)}
          {field('Other costs', 'costs', 1e14)}
          {run.mode === 'pve' && (
            <label>
              Base drop rate
              <FigureInput
                label="Base drop rate"
                fraction
                value={meta.baseRate ?? 0}
                max={1000}
                suffix="%"
                onChange={(baseRate) => details({ baseRate })}
              />
            </label>
          )}
          <label>
            Recorded drop rate
            <FigureInput
              label="Recorded drop rate"
              fraction
              value={run.dropRate}
              max={10000}
              suffix="%"
              onChange={(dropRate) => {
                patch({ dropRate })
                setManual(true)
              }}
            />
          </label>
          {manualRate && (
            <Action small onClick={() => setManual(false)}>
              Use calculated rate
            </Action>
          )}
        </div>
        {run.mode === 'pve' && (
          <p className="gt-entry-hint">
            Drop bonuses describe your run. Enter the actual quantities you collected. The starting bonus is adjustable.
          </p>
        )}
      </Section>
      {!life && (
        <Section title="Combat EXP">
          <div className="gt-form-grid">
            {field('Level', 'level', 75)}
            {field('EXP gained (%)', 'exp', 100, true)}
            {field('EXP buff (%)', 'expBonus', 10000, true)}
            {field('Monsters killed', 'kills', 1e8)}
          </div>
        </Section>
      )}
      <Section title="Market tax">
        <div className="gt-form-grid">
          <div className="gt-inline">
            <Tick
              label="Value Pack"
              value={run.tax.valuePack}
              onChange={(valuePack) => patch({ tax: { ...run.tax, valuePack } })}
            />
            Value Pack
          </div>
          <div className="gt-inline">
            <Tick
              label="Rich Merchant’s Ring"
              value={run.tax.tradeBonus}
              onChange={(tradeBonus) => patch({ tax: { ...run.tax, tradeBonus } })}
            />
            Rich Merchant’s Ring
          </div>
          <label>
            Family Fame payout
            <FigureInput
              label="Family Fame payout"
              suffix="%"
              value={run.tax.fame}
              fraction
              max={5}
              onChange={(fame) => patch({ tax: { ...run.tax, fame } })}
            />
          </label>
          <div className="gt-inline">You get {number(payoutPercent(run.tax), 4)}%</div>
        </div>
      </Section>
    </>
  )
}
function Encounter({ run, details }: { run: Session; details: (p: Partial<RunDetails>) => void }) {
  const value = run.tracker?.encounter ?? { damage: 0, duration: Math.min(604800, run.seconds), target: run.spot }
  function update(patch: Partial<typeof value>) {
    details({ encounter: { ...value, ...patch } })
  }
  return (
    <Section
      title={
        <>
          Combat Analyser (DPS Meter)
          <NewBadge />
        </>
      }
    >
      <div className="gt-form-grid">
        <label>
          Target
          <Input value={value.target} maxLength={96} onChange={(e) => update({ target: e.target.value })} />
        </label>
        <label>
          Damage
          <FigureInput
            label="Damage"
            max={Number.MAX_SAFE_INTEGER}
            value={value.damage}
            onChange={(damage) => update({ damage })}
          />
        </label>
        <label>
          Time in seconds
          <FigureInput
            label="Time in seconds"
            max={604800}
            value={value.duration}
            onChange={(duration) => update({ duration })}
          />
        </label>
        <div className="gt-inline">
          DPS <b>{value.damage && value.duration ? number(value.damage / value.duration) : '—'}</b>
        </div>
      </div>
    </Section>
  )
}

export default function SessionEditor({
  request,
  close,
  spot,
}: {
  request: EditorRequest
  close: () => void
  spot: TrackerSpot
}) {
  const { save, region, sessions } = useGrind()
  const editing = !!request.session && !request.duplicate
  const prices = useTrackerPrices(request.session?.region ?? region)
  const [initial] = useState(() => startEntry(spot, region, request, request.season))
  const [entry, set] = useState(initial)
  const [prompt, ask] = useState<'discard' | 'unpriced'>()
  const [error, setError] = useState('')
  const planner = usePlanner()
  const lines = visibleLines(entry, spot)
  const run = resolveEntry(entry, prices.book, spot)
  const meta = run.tracker!
  const full = totals(run)
  function patch(fields: Partial<Session>) {
    set((prev) => ({ ...prev, run: { ...prev.run, ...fields } }))
  }
  function details(fields: Partial<RunDetails>) {
    set((prev) => ({ ...prev, run: { ...prev.run, tracker: { ...prev.run.tracker, ...fields } } }))
  }
  function manual(value: boolean) {
    set((prev) => ({ ...prev, manualRate: value }))
  }
  const link: EntryLines = {
    spot,
    run,
    lines,
    prices,
    expanded: entry.expanded,
    expand: () => set((prev) => ({ ...prev, expanded: !prev.expanded })),
    updateLine: (line, fields) =>
      set((prev) => ({
        ...prev,
        lines: prev.lines.map((row) => (row.drop.key === line.drop.key ? { ...row, ...fields } : row)),
      })),
    removeLine: (line) => {
      if (!line.extra) return
      set((prev) => ({ ...prev, lines: prev.lines.filter((l) => l.drop.key !== line.drop.key) }))
      toast('Removed ' + line.drop.name, {
        action: {
          label: 'Undo',
          onClick: () =>
            set((prev) =>
              prev.lines.some((l) => l.drop.key === line.drop.key) ? prev : { ...prev, lines: [...prev.lines, line] },
            ),
        },
      })
    },
    addLine: (drop) => {
      if (entry.lines.some((l) => l.drop.key === drop.key)) {
        if (!lines.some((l) => l.drop.key === drop.key)) set((prev) => ({ ...prev, expanded: true }))
        toast.info(drop.name + ' is already in this session.')
        return
      }
      set((prev) => ({ ...prev, lines: [...prev.lines, { drop, quantity: 0, extra: true }] }))
    },
  }
  const warn = !Number.isSafeInteger(full.net) || Math.abs(full.net) > 1e14
  const amount = rateFor(meta, meta.agrisOn ?? run.agris > 0).amount
  function dismiss() {
    if (entry.run !== initial.run || entry.lines !== initial.lines || entry.manualRate !== initial.manualRate)
      ask('discard')
    else close()
  }
  function commit(allowZero = false) {
    const problem = entryError(entry, run)
    if (problem) {
      setError(problem)
      return
    }
    if (editing && JSON.stringify(request.session) !== JSON.stringify(sessions.find((s) => s.id === run.id))) {
      setError('This session changed in another window. Reopen it before making edits.')
      return
    }
    if (full.unpriced && !allowZero) {
      ask('unpriced')
      return
    }
    const value = sessionSchema.parse(run)
    if (request.reviewCurrent && !request.reviewCurrent()) {
      setError('The timer changed. Reopen the session before saving.')
      return
    }
    if (!save([value], undefined, request.relatedChanges?.())) return
    toast.success(editing ? 'Session updated' : 'Session saved', {
      description: spot.name + ' · ' + number(full.net) + ' silver',
    })
    request.onSaved?.(value)
    close()
  }
  return (
    <Tooltip.Provider skipDelayDuration={100}>
      <Sheet
        title={(editing ? 'Edit Session' : 'Add Session') + ' · ' + spot.name}
        hideTitle
        className="gt-entry-dialog"
        overlay="gt-entry-overlay"
        close={dismiss}
      >
        <QuantityRow {...link} patch={patch} />
        <div className="gt-entry-body">
          <div className="gt-entry-column gt-crystal-column">
            {run.mode === 'life' && (
              <LifeLoadouts
                entry={entry}
                run={run}
                apply={(preset) => set((prev) => applyLifeLoadout(prev, preset, editing || meta.origin === 'timer'))}
              />
            )}
            <Crystals planner={planner} meta={meta} update={details} />
          </div>
          <div className="gt-entry-column gt-money-column">
            <ItemPrices {...link} />
          </div>
          <div className="gt-entry-column gt-character-column">
            <Characters planner={planner} run={run} patch={patch} />
            <Section title="Video Link" initial>
              <Input
                aria-label="Video Link"
                type="url"
                maxLength={1024}
                placeholder="Youtube or Twitch link example: https://www.youtube.com/watch?v=O5XVECRYr4E"
                value={meta.video ?? ''}
                onChange={(e) => details({ video: e.target.value.trim() || undefined })}
              />
              {meta.video && !videoLink(meta.video) && (
                <p className="gt-entry-error">Use an HTTPS YouTube or Twitch video link.</p>
              )}
            </Section>
            <Section title="Notes" initial={!!run.notes}>
              <textarea
                aria-label="Notes"
                rows={4}
                maxLength={2000}
                value={run.notes}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </Section>
            {run.mode !== 'life' && <Encounter run={run} details={details} />}
            <DetailFields run={run} patch={patch} details={details} manualRate={entry.manualRate} setManual={manual} />
          </div>
          <div className="gt-right-entry">
            <div className="gt-entry-column gt-calculations">
              {run.mode === 'pve' && <BuffSetup run={run} update={details} automate={() => manual(false)} />}
              <div className="gt-entry-total" aria-live="polite">
                <b>{warn ? '—' : full.net ? number(full.net) : '—'}</b>
                <small>Total Silver After Taxes</small>
              </div>
              <div className="gt-entry-total">
                <b>{warn ? '—' : full.hourly ? number(full.hourly) : '—'}</b>
                <small>Silver/hr After Taxes</small>
              </div>
              {run.mode === 'pve' && (
                <div className="gt-entry-total">
                  <b>{number(amount, 2)}%</b>
                  <small>Drop Amount</small>
                </div>
              )}
              <div className="gt-entry-tax-list">
                <span>
                  Market tax <b>{number(full.fees)}</b>
                </span>
                <span>
                  Costs <b>{number(full.costs)}</b>
                </span>
                <span>
                  Kept <b>{number(full.kept)}</b>
                </span>
              </div>
            </div>
            <div className="gt-entry-save">
              {error && (
                <p role="alert" className="gt-entry-error">
                  {error}
                  <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
                    ×
                  </button>
                </p>
              )}
              {!!full.unpriced && (
                <small className="gt-unpriced">
                  <FaCircleExclamation /> {full.unpriced} {full.unpriced === 1 ? 'item has' : 'items have'} no price
                </small>
              )}
              <Action tone="green" onClick={() => commit()}>
                SAVE
              </Action>
            </div>
          </div>
        </div>
        {prompt && (
          <Sheet
            title={prompt === 'discard' ? 'Discard your changes?' : 'Save without prices?'}
            close={() => ask(undefined)}
          >
            <div className="gt-sheet-inner">
              {prompt === 'discard'
                ? 'Your session has unsaved changes.'
                : 'Items without prices will count as zero silver. You can edit their prices later.'}
            </div>
            <div className="gt-sheet-actions">
              <Action onClick={() => ask(undefined)}>Keep editing</Action>
              {prompt === 'discard' ? (
                <Action tone="red" onClick={close}>
                  Discard
                </Action>
              ) : (
                <Action
                  tone="green"
                  onClick={() => {
                    ask(undefined)
                    commit(true)
                  }}
                >
                  Save anyway
                </Action>
              )}
            </div>
          </Sheet>
        )}
      </Sheet>
    </Tooltip.Provider>
  )
}
