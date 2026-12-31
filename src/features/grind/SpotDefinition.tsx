import { useState, type FormEvent } from 'react'
import { CheckCircle, Coins, Download, Plus, Save, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Input, ItemIcon, Modal, Select } from '@/components/ui'
import { useAuth, useProfile } from '@/lib/state'
import { silver } from '@/lib/format'
import { errorMessage } from '@/lib/api'
import { publishPost } from './boards'
import { dateLabel, Field, options } from './common'
import {
  availableName,
  customDropLimit,
  definitionFromRun,
  definitionSchema,
  newDefinition,
  planSpot,
  type CustomSpot,
  type Definition,
  type SpotPost,
} from './community'
import { activities, trackerChoice, skills, type Activity } from './session'
import { useCustomSpots, useGrind } from './state'
import { SignIn } from './LeagueShare'
import { dropIcons } from './dropIcons'

export const activityChoices = Object.entries(activities).map(([value, label]) => ({ value, label }))

export function SpotDrop({ name }: { name: string }) {
  const icon = Object.hasOwn(dropIcons, name) ? dropIcons[name] : 0
  return (
    <span className="gr-drop">
      <ItemIcon id={icon} size={22} />
      {name}
    </span>
  )
}
export function DefinitionPreview({ data }: { data: Definition }) {
  return (
    <div className="stack gr-definition">
      <div className="gr-field-note">
        <h3>{data.name}</h3>
        <span className="gr-caption">
          {[activities[data.mode], data.skill, data.territory].filter(Boolean).join(' · ')}
        </span>
      </div>
      {data.description && <p>{data.description}</p>}
      <dl className="gr-stat-grid">
        {!data.skill && (
          <div>
            <dt>Suggested AP / DP</dt>
            <dd>
              {data.ap || '—'} / {data.dp || '—'}
            </dd>
          </div>
        )}
        <div>
          <dt>Vendor loot</dt>
          <dd>{data.vendor || '—'}</dd>
        </div>
        <div>
          <dt>Silver per unit</dt>
          <dd>{data.price ? silver(data.price) : '—'}</dd>
        </div>
      </dl>
      {!!data.drops.length && (
        <div className="row">
          {data.drops.map((name) => (
            <SpotDrop key={name} name={name} />
          ))}
        </div>
      )}
    </div>
  )
}

export type SpotRequest = { edit?: CustomSpot; from?: SpotPost; mode?: Activity }
export function SpotForm({
  request,
  close,
  saved,
}: {
  request: SpotRequest
  close: () => void
  saved: (spot: CustomSpot) => void
}) {
  const { region, regional } = useGrind()
  const library = useCustomSpots()
  const { edit, from } = request
  const [original] = useState<Definition>(() => {
    if (edit) return definitionSchema.parse(edit)
    if (from) return { ...from.data, name: availableName(library.all, region, from.data) }
    return newDefinition(request.mode)
  })
  const [draft, setDraft] = useState(original)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [discard, setDiscard] = useState(false)
  const [base, setBase] = useState('')
  const recent = regional.slice(0, 40)
  const isLife = draft.mode === 'life'
  const title = edit ? 'Edit private spot' : from ? 'Import custom spot' : 'Create custom spot'
  function patch(changes: Partial<Definition>) {
    setDraft((current) => ({ ...current, ...changes }))
    setError('')
  }
  function changeMode(value: string) {
    const mode = value as Activity
    patch({ mode, skill: mode === 'life' ? skills[0] : undefined, ...(mode === 'life' ? { ap: 0, dp: 0 } : {}) })
  }
  function chooseRun(id: string) {
    const run = recent.find((s) => s.id === id)
    if (!run) return
    const template = definitionFromRun(run)
    setDraft({ ...template, name: availableName(library.all, region, template) })
    setBase(run.id)
    setError('')
  }
  function addDrop() {
    const name = pending.trim()
    if (!name) return
    if (draft.drops.some((d) => d.toLowerCase() === name.toLowerCase())) {
      setError('That drop is already included.')
      return
    }
    if (draft.drops.length >= customDropLimit) {
      setError('Save up to ' + customDropLimit + ' suggested drops.')
      return
    }
    patch({ drops: [...draft.drops, name] })
    setPending('')
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (library.corrupt) {
      setError('Back up your custom spots before changing this library.')
      return
    }
    const row = pending.trim() ? { ...draft, drops: [...draft.drops, pending.trim()] } : draft
    const plan = planSpot(library.all, region, row, { edit, from })
    if (!plan.ok) {
      setError(plan.error)
      return
    }
    library.setSaved(plan.spots)
    toast.success(from ? 'Private copy imported.' : edit ? 'Custom spot updated.' : 'Saved to your private spots.')
    saved(plan.item)
  }
  function dismiss() {
    if (pending.trim() || JSON.stringify(draft) !== JSON.stringify(original)) setDiscard(true)
    else close()
  }
  return (
    <>
      <Modal
        open
        onOpenChange={(state) => !state && dismiss()}
        title={title}
        className="gr-dialog gr-detail"
        description={
          from
            ? 'From ' +
              from.author +
              ' · ' +
              dateLabel(from.createdAt) +
              '. Review the player’s suggestions and save an independent private copy.'
            : edit
              ? 'Only this private definition changes. Past sessions and published snapshots keep their original values.'
              : 'Save a private template for your journal and timer. You can publish it separately.'
        }
      >
        <form className="stack gr-definition" onSubmit={submit}>
          {!edit && !from && !!recent.length && (
            <div className="gr-field-note">
              <Select
                label="Start from a recent session (optional)"
                value={base}
                onChange={chooseRun}
                disabled={draft !== original || !!pending}
                options={[
                  { value: '', label: 'Blank spot' },
                  ...recent.map((s) => ({ value: s.id, label: s.spot + ' · ' + dateLabel(s.date, true) })),
                ]}
              />
              <span className="gr-caption">
                Copy the activity, spot, vendor price and up to 12 item names. Quantities, costs, notes and character
                details stay out.
              </span>
            </div>
          )}
          <div className="gr-fields gr-two">
            <Select
              label="Activity"
              value={draft.mode}
              options={activityChoices.filter(trackerChoice(draft.mode))}
              onChange={changeMode}
            />
            {isLife && (
              <Select
                label="Life skill"
                value={draft.skill ?? skills[0]}
                options={options(skills)}
                onChange={(v) => patch({ skill: v as Definition['skill'] })}
              />
            )}
            <Input
              label="Territory"
              maxLength={64}
              value={draft.territory}
              placeholder="Optional"
              onChange={(e) => patch({ territory: e.target.value })}
            />
          </div>
          <div className="gr-field-note">
            <Input
              label="Spot name"
              required
              maxLength={90}
              value={draft.name}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder={isLife ? 'Name your route' : 'Name your rotation'}
            />
            {from && original.name !== from.data.name && (
              <span className="gr-caption">
                “{from.data.name}” is already used. We suggested another name for your copy.
              </span>
            )}
          </div>
          <Input
            label="Description"
            maxLength={480}
            value={draft.description}
            onChange={(e) => patch({ description: e.target.value })}
            placeholder="Starting point, rotation or other tips"
          />
          {!isLife && (
            <div className="gr-fields gr-two">
              <Field label="Suggested AP" value={draft.ap} max={9999} onChange={(ap) => patch({ ap })} />
              <Field label="Suggested DP" value={draft.dp} max={9999} onChange={(dp) => patch({ dp })} />
            </div>
          )}
          <section className="gr-subsection">
            <h3>
              <Coins size={16} />
              Vendor loot
            </h3>
            <div className="gr-fields gr-two">
              <Input
                label="Item name"
                placeholder="Optional"
                maxLength={96}
                value={draft.vendor}
                onChange={(e) => patch({ vendor: e.target.value })}
              />
              <Field
                label="Silver per unit"
                value={draft.price}
                max={10_000_000_000_000}
                onChange={(price) => patch({ price })}
              />
            </div>
            <p className="gr-caption">
              Leave the price empty if unknown. Check the in-game vendor value before logging.
            </p>
          </section>
          <section className="gr-subsection">
            <h3>
              Suggested drops{' '}
              <span className="gr-count">
                {draft.drops.length} / {customDropLimit}
              </span>
            </h3>
            <div className="gr-new-drop">
              <Input
                aria-label="Suggested drop"
                maxLength={96}
                placeholder="Item name"
                value={pending}
                onChange={(e) => setPending(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    addDrop()
                  }
                }}
              />
              <Button onClick={addDrop} disabled={!pending.trim() || draft.drops.length >= customDropLimit}>
                <Plus size={14} />
                Add drop
              </Button>
            </div>
            {!!draft.drops.length && (
              <div className="row gr-quick-items">
                {draft.drops.map((name) => (
                  <Button
                    key={name}
                    size="sm"
                    onClick={() => patch({ drops: draft.drops.filter((d) => d !== name) })}
                    aria-label={'Remove ' + name}
                  >
                    {name}
                    <X size={14} />
                  </Button>
                ))}
              </div>
            )}
            <p className="gr-caption">
              These names become quick picks in the editor. Saving a spot never adds loot or creates a session.
            </p>
          </section>
          {error && (
            <p role="alert" className="gr-warning">
              {error}
            </p>
          )}
          <div className="row">
            <Button type="submit" variant="primary">
              {from ? <Download size={15} /> : <Save size={15} />}
              {from ? 'Import private copy' : edit ? 'Save changes' : 'Save private spot'}
            </Button>
            <Button variant="ghost" onClick={dismiss}>
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        open={discard}
        onOpenChange={setDiscard}
        title="Discard spot changes?"
        description="Only unsaved edits to this spot will be lost."
      >
        <div className="row">
          <Button onClick={() => setDiscard(false)}>Keep editing</Button>
          <Button variant="danger" onClick={close}>
            Discard changes
          </Button>
        </div>
      </Modal>
    </>
  )
}

export function PublishDefinition({
  spot,
  close,
  published,
}: {
  spot: CustomSpot
  close: () => void
  published: (postId: string) => void
}) {
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const profile = useProfile()
  async function submit() {
    if (!consent || !profile || busy || spot.sourceId) return
    setBusy(true)
    try {
      const id = await publishPost('grind-spots', spot.region, spot)
      if (profile.id !== useAuth.getState().profile?.id) return
      published(id)
      toast.success('Custom spot published on ' + spot.region + '.')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onOpenChange={(v) => !v && !busy && close()}
      title="Publish this spot?"
      className="gr-dialog gr-detail"
      description={
        'This snapshot will appear in Discover for ' +
        spot.region +
        '. Other players can keep their imported copies, even if you withdraw the original.'
      }
    >
      <div className="stack">
        <DefinitionPreview data={spot} />
        <p className="gr-caption">
          This publishes all details above with your account ID, account name, region and posting time. Private session
          history and future changes stay private.
        </p>
        {profile ? (
          <>
            <Check
              disabled={busy}
              checked={consent}
              onChange={setConsent}
              label={'Publish this custom spot publicly as ' + profile.name + '.'}
            />
            <Button variant="primary" loading={busy} disabled={!consent} onClick={submit}>
              <Send size={15} />
              Publish spot
            </Button>
          </>
        ) : (
          <SignIn />
        )}
        <Button variant="ghost" disabled={busy} onClick={close}>
          Cancel
        </Button>
      </div>
    </Modal>
  )
}

export function ImportedLabel() {
  return (
    <span className="gr-caption gr-saved-label">
      <CheckCircle size={14} />
      In your library
    </span>
  )
}
