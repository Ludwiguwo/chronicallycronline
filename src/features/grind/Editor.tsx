import { useState, type FormEvent, type ReactNode } from 'react'
import { Collapsible, Form } from 'radix-ui'
import { ChevronDown, Coins, Save, Swords, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Input, Modal, Select, Switch } from '@/components/ui'
import { classNames } from '@/lib/classes'
import { silver } from '@/lib/format'
import {
  activities,
  trackerChoice,
  payoutPercent,
  sessionSchema,
  skills,
  specializations,
  totals,
  type Activity,
  type Session,
} from './session'
import { choicesFor, spotIndex } from './catalog'
import { localDateTime } from './insights'
import { Amount, Choice, Field, Portrait, Reference, options, percent } from './common'
import { useCustomSpots, useGrind, type EditorRequest } from './state'
import { createDraft, lifeDefaults, spotDefaults, vendorRule } from './journalDraft'
import { useDropPrices } from './dropPrices'
import { LifeSetup } from './LifeSetup'
import { findCustom } from './community'
import LootEditor from './LootEditor'

function Details({ label, summary, children }: { label: string; summary: string; children: ReactNode }) {
  return (
    <Collapsible.Root className="gr-details">
      <Collapsible.Trigger asChild>
        <Button variant="ghost" className="gr-toggle">
          <b>{label}</b>
          <span>{summary}</span>
          <ChevronDown size={16} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="gr-details-body">{children}</Collapsible.Content>
    </Collapsible.Root>
  )
}

const modeOptions = Object.entries(activities).map(([value, label]) => ({ value, label }))
const specOptions = options(specializations.slice(1), 'Not set')

export default function Editor({ request, close }: { request: EditorRequest; close: () => void }) {
  const { region, regional, save, favorites } = useGrind()
  const { spots } = useCustomSpots()
  const editing = !!request.session && !request.duplicate
  const { lookup } = useDropPrices(region)
  const [original] = useState(() => createDraft(request, region, regional, spots, lookup))
  const [selectedPreset, setPreset] = useState(request.lifePreset?.region === region ? request.lifePreset : undefined)
  const [draft, setDraft] = useState(original)
  const [confirmClose, setConfirmClose] = useState(false)
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(original)
  const life = draft.mode === 'life'
  const spot = draft.mode === 'pve' ? spotIndex.get(draft.spot) : undefined
  const templates = spots.filter((s) => s.mode === draft.mode)
  const custom = findCustom(templates, draft.mode, draft.spot)
  const vendor = vendorRule(draft, spots, lookup)
  const preset =
    life && selectedPreset?.spot === draft.spot && selectedPreset.skill === draft.skill ? selectedPreset : undefined
  const suggestions = [...new Set([...(preset?.drops ?? []), ...(custom?.drops ?? [])])]
  const listed = choicesFor(draft.mode, draft.skill)
  const suggested = regional.filter((s) => s.mode === draft.mode && (!life || s.skill === draft.skill))
  const spotChoices = [
    ...new Set([
      ...(draft.mode === 'pve' ? favorites : []),
      ...templates.map((s) => s.name),
      ...suggested.map((s) => s.spot),
      ...listed,
    ]),
  ]
  const names = [...new Set(regional.map((s) => s.character).filter(Boolean))]
  const recentPrice = suggested.find((s) => s.spot === draft.spot && s.price > 0)?.price
  const t = totals(draft)
  function patch(data: Partial<Session>) {
    setDraft((current) => ({ ...current, ...data }))
    if ('loot' in data || 'price' in data || 'trash' in data) setAck(false)
  }
  function changeSpot(value: string) {
    setPreset(undefined)
    patch(spotDefaults(draft, value, regional, spots, lookup))
  }
  function setCharacter(value: string) {
    const last = regional.find((s) => s.character === value)
    patch(
      last
        ? {
            character: value,
            className: last.className,
            spec: last.spec,
            ap: last.ap,
            dp: last.dp,
            level: last.level,
            mastery: last.mastery,
          }
        : { character: value },
    )
  }
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    if (!draft.spot.trim()) {
      toast.error('Choose a spot or enter a custom one.')
      return
    }
    if (draft.seconds < 1 || draft.seconds > 604800) {
      toast.error('Enter a duration between 1 second and 7 days.')
      return
    }
    if (!life && draft.level === 75 && draft.exp > 0) {
      toast.error('Combat EXP stops at level 75. Set the gain to zero.')
      return
    }
    const valid = sessionSchema.safeParse(draft)
    if (!valid.success) {
      const issue = valid.error.issues[0]
      toast.error((issue.path.join(' • ') || 'Session') + ' — ' + issue.message)
      return
    }
    if (t.unpriced && !ack) {
      setAck(true)
      return
    }
    const next = valid.data
    if (request.reviewCurrent && !request.reviewCurrent()) {
      toast.error('The timer or Companion draft changed. Reopen Log session to review the latest values.')
      return
    }
    if (!save([next], undefined, request.relatedChanges?.())) return
    toast.success(editing ? 'Session updated' : 'Session saved', {
      description: next.spot + ' · ' + silver(t.net) + ' silver',
    })
    request.onSaved?.(next)
    close()
  }
  function dismiss() {
    if (dirty) setConfirmClose(true)
    else close()
  }
  return (
    <>
      <Modal
        open
        onOpenChange={(state) => {
          if (!state) dismiss()
        }}
        title={editing ? 'Edit session' : request.duplicate ? 'Duplicate session' : 'Log session'}
        className="gr-dialog gr-editor"
      >
        <Form.Root className="gr-session-form" onSubmit={onSubmit}>
          <div className="gr-form-main">
            {request.fromCompanion && (
              <p className="gr-caption">
                From Companion · Review the measured time, drops and costs. Saving clears this draft and retains your
                character and goals.
              </p>
            )}
            {life && (
              <LifeSetup
                draft={draft}
                selected={preset}
                editing={!!request.session}
                extraDrops={suggestions}
                onApply={(template) => {
                  const fields = lifeDefaults(template, region, spots, lookup)
                  if (!fields) return
                  setPreset(template)
                  patch({ ...fields, seconds: request.seconds ?? fields.seconds })
                }}
              />
            )}
            <div className="gr-fields gr-general-fields">
              <Select
                label="Activity"
                value={draft.mode}
                options={modeOptions.filter(trackerChoice(draft.mode))}
                onChange={(v) =>
                  patch({
                    mode: v as Activity,
                    spot: '',
                    price: 0,
                    ...(v === 'life' ? { kills: 0, exp: 0, expBonus: 0, scroll: 0, spec: '' as const } : {}),
                  })
                }
              />
              {life && (
                <Select
                  label="Life skill"
                  value={draft.skill}
                  options={options(skills)}
                  onChange={(v) => patch({ skill: v as Session['skill'], spot: '', price: 0 })}
                />
              )}
              <div className="gr-wide-field">
                <Choice
                  label={life ? 'Route or activity' : 'Spot'}
                  value={draft.spot}
                  items={spotChoices}
                  placeholder={life ? 'Select or name a route' : 'Select or create a spot'}
                  onChange={changeSpot}
                  custom
                  details={(name) => {
                    const template = templates.find((s) => s.name === name)
                    if (template) return <small>{template.skill ? template.skill + ' · ' : ''}Private</small>
                    const zone = draft.mode === 'pve' && spotIndex.get(name)
                    return zone && zone.ap ? <small>{zone.ap} AP</small> : null
                  }}
                />
              </div>
              <div className="gr-wide-field">
                <Input
                  required
                  label="Date & time"
                  type="datetime-local"
                  value={localDateTime(draft.date)}
                  onChange={(e) => patch({ date: Date.parse(e.target.value) })}
                />
              </div>
              <Field
                label="Minutes"
                value={Math.floor(draft.seconds / 60)}
                max={10080}
                onChange={(m) => patch({ seconds: m * 60 + (draft.seconds % 60) })}
              />
              <Field
                label="Seconds"
                value={draft.seconds % 60}
                max={59}
                onChange={(s) => patch({ seconds: Math.floor(draft.seconds / 60) * 60 + s })}
              />
            </div>
            <div className="gr-fields">
              {names.length ? (
                <Choice
                  label="Character"
                  value={draft.character}
                  items={['Unnamed', ...names.filter((n) => n !== 'Unnamed')]}
                  icon={<UserRound size={16} />}
                  placeholder="Optional"
                  custom
                  onChange={(v) => setCharacter(v === 'Unnamed' ? '' : v.slice(0, 40))}
                />
              ) : (
                <Input
                  label="Character"
                  maxLength={40}
                  placeholder="Optional"
                  value={draft.character}
                  onChange={(e) => patch({ character: e.target.value })}
                />
              )}
              <div className="gr-class-select">
                {draft.className && <Portrait name={draft.className} size={33} />}
                <Select
                  label="Class"
                  options={options(classNames, 'Not set')}
                  value={draft.className}
                  onChange={(v) => patch({ className: v, spec: '' })}
                />
              </div>
              {life ? (
                <Field label="Mastery" value={draft.mastery} max={9999} onChange={(mastery) => patch({ mastery })} />
              ) : (
                <Select
                  label="Specialization"
                  disabled={!draft.className}
                  value={draft.spec}
                  options={specOptions}
                  onChange={(v) => patch({ spec: v as Session['spec'] })}
                />
              )}
              {life ? (
                <Field
                  label="Energy spent"
                  value={draft.energy}
                  max={100000}
                  onChange={(energy) => patch({ energy })}
                />
              ) : (
                <Field
                  label="Level"
                  required
                  min={1}
                  max={75}
                  value={draft.level}
                  onChange={(level) => patch({ level })}
                />
              )}
            </div>
            <div className="gr-subsection">
              <div className="gr-between">
                <h3>
                  <Coins size={16} />
                  Silver & costs
                </h3>
                <span className="gr-caption">
                  {draft.region} · {percent(payoutPercent(draft.tax), 4)} market payout
                </span>
              </div>
              <div className="gr-fields">
                <Field
                  label={life ? 'Vendor quantity' : 'Trash quantity'}
                  value={draft.trash}
                  max={100000000}
                  onChange={(trash) => patch({ trash })}
                />
                <Field label="Silver per unit" value={draft.price} max={1e13} onChange={(price) => patch({ price })} />
                <Field label="Other silver" value={draft.silver} max={1e14} onChange={(v) => patch({ silver: v })} />
                <Field label="Extra costs" value={draft.costs} max={1e14} onChange={(costs) => patch({ costs })} />
              </div>
              <div className="row gr-caption">
                {spot?.trash ? (
                  <>
                    <span>
                      {spot.trash.name} · {silver(spot.trash.price)} each
                    </span>
                    <Reference citation={spot.trash.source} />
                  </>
                ) : custom ? (
                  <span>
                    {custom.vendor || 'Private spot'}
                    {custom.price ? ' · ' + silver(custom.price) + ' each' : ''} ·{' '}
                    {custom.sourceId ? 'Imported suggestion' : 'Your template'}. Check the in-game vendor value.
                  </span>
                ) : (
                  <span>Use the vendor price shown in game.</span>
                )}
                {vendor ? (
                  draft.price === vendor.price ? (
                    <span className="gr-gold">
                      Matches {vendor.source.toLowerCase()} · {silver(vendor.price)}
                    </span>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => patch({ price: vendor.price })}>
                      Use {vendor.source.toLowerCase()} · {silver(vendor.price)}
                    </Button>
                  )
                ) : (
                  !request.session &&
                  !request.fromCompanion &&
                  !preset &&
                  recentPrice &&
                  recentPrice === draft.price && <span>Using your last price.</span>
                )}
                {draft.trash > 0 && <b className="gr-gold">{silver(t.trashSilver)} silver</b>}
              </div>
            </div>
            <LootEditor
              session={draft}
              spot={spot}
              customDrops={suggestions}
              onChange={(loot) => patch({ loot })}
              onBusy={setBusy}
            />
            <Details label="Market deductions" summary={percent(payoutPercent(draft.tax), 4) + ' collected'}>
              <div className="row">
                <Switch
                  checked={draft.tax.valuePack}
                  label="Value Pack (+30%)"
                  onChange={(valuePack) => patch({ tax: { ...draft.tax, valuePack } })}
                />
                <Check
                  checked={draft.tax.tradeBonus}
                  label="Merchant’s Ring (+5%)"
                  onChange={(tradeBonus) => patch({ tax: { ...draft.tax, tradeBonus } })}
                />
                <Field
                  label="Fame bonus (%)"
                  max={5}
                  step={0.01}
                  value={draft.tax.fame}
                  onChange={(fame) => patch({ tax: { ...draft.tax, fame } })}
                />
              </div>
              <p className="gr-caption">
                Bonuses apply to the 65% after commission. Add a single-use trade pass on the relevant market row. It
                does not stack with the ring. <Reference citation={47}>Market rules</Reference>
              </p>
            </Details>
            <Details
              label={life ? 'Gathering bonuses' : 'Combat & buffs'}
              summary={life ? silver(draft.agris) + ' Agris' : draft.exp ? percent(draft.exp, 5) + ' EXP' : 'Optional'}
            >
              <div className="gr-fields">
                {!life && (
                  <>
                    <Field label="Sheet AP" value={draft.ap} max={9999} onChange={(ap) => patch({ ap })} />
                    <Field label="Sheet DP" value={draft.dp} max={9999} onChange={(dp) => patch({ dp })} />
                    <Field
                      label="Monsters defeated"
                      max={1e8}
                      value={draft.kills}
                      onChange={(kills) => patch({ kills })}
                    />
                    <Field
                      label="EXP gained (%)"
                      max={100}
                      step="any"
                      value={draft.exp}
                      onChange={(exp) => patch({ exp })}
                    />
                    <Field
                      label="EXP bonus (%)"
                      max={10000}
                      step="any"
                      value={draft.expBonus}
                      onChange={(expBonus) => patch({ expBonus })}
                    />
                    <Select
                      label="Loot scroll"
                      value={String(draft.scroll)}
                      options={[
                        { value: '0', label: 'Off' },
                        { value: '1', label: 'Level 1' },
                        { value: '2', label: 'Level 2' },
                      ]}
                      onChange={(v) => patch({ scroll: Number(v) })}
                    />
                  </>
                )}
                <Field label="Agris points used" max={1e7} value={draft.agris} onChange={(agris) => patch({ agris })} />
                <Field
                  label="Drop rate bonus (%)"
                  max={10000}
                  step="any"
                  value={draft.dropRate}
                  onChange={(dropRate) => patch({ dropRate })}
                />
              </div>
              <p className="gr-caption">
                {life
                  ? 'Record your actual quantities.'
                  : 'Enter percentage points earned within this level, including buffs. Split runs at level changes.'}{' '}
                Buffs are recorded for comparison and never multiply actual loot.
              </p>
            </Details>
            <Form.Field name="sessionNotes" className="ui-field">
              <Form.Label>Notes</Form.Label>
              <Form.Control asChild>
                <textarea
                  className="ui-input"
                  rows={3}
                  value={draft.notes}
                  placeholder="Rotation, buffs or rare drops…"
                  maxLength={2000}
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              </Form.Control>
            </Form.Field>
          </div>
          <aside className="gr-receipt">
            <h3>
              <Swords size={16} />
              Session result
            </h3>
            <dl>
              <div>
                <dt>Gross silver</dt>
                <dd>{silver(t.gross)}</dd>
              </div>
              <div>
                <dt>Market fees</dt>
                <dd>{silver(-t.fees)}</dd>
              </div>
              <div>
                <dt>All costs</dt>
                <dd>{silver(-t.costs)}</dd>
              </div>
              {t.kept > 0 && (
                <div>
                  <dt>Kept aside</dt>
                  <dd>{silver(t.kept)}</dd>
                </div>
              )}
              <div className="gr-receipt-net">
                <dt>Net silver</dt>
                <dd>
                  <Amount n={t.net} compact={false} highlight />
                </dd>
              </div>
              <div>
                <dt>Silver / hr</dt>
                <dd>
                  <Amount n={t.hourly} compact={false} />
                </dd>
              </div>
            </dl>
            {!!t.unpriced && (
              <div role={ack ? 'alert' : 'status'} className="gr-warning">
                {t.unpriced} unpriced {t.unpriced === 1 ? 'entry counts' : 'entries count'} as zero.
                {ack ? ' Save again to confirm.' : ''}
              </div>
            )}
            <div className="gr-edit-actions">
              <Button type="submit" disabled={busy} variant="primary">
                <Save size={16} />
                {ack && t.unpriced ? 'Save anyway' : editing ? 'Save changes' : 'Save session'}
              </Button>
              <Button variant="ghost" onClick={dismiss}>
                Cancel
              </Button>
            </div>
          </aside>
        </Form.Root>
      </Modal>
      <Modal
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Discard unsaved changes?"
        description="Only the edits in this session form will be lost."
      >
        <div className="row">
          <Button onClick={() => setConfirmClose(false)}>Keep editing</Button>
          <Button variant="danger" onClick={close}>
            Discard changes
          </Button>
        </div>
      </Modal>
    </>
  )
}
