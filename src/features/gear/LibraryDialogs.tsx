import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Check, Copy, Download, FileImage, Link2, LoaderCircle, Upload, Swords, Sprout } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal, Select, Switch } from '@/components/ui'
import { api, errorMessage, json } from '@/lib/api'
import { classNames } from '@/lib/classes'
import { calculate, maxBuilds, templateBuild, templates, uniqueId, withClass, type Build, type Template } from './build'
import {readPlannerInput} from './presetCodes'
import { documentFor, publicDocumentFor, readDocument, shareKind, sizeOf } from './validation'
import {
  hasPersonalData,
  mergePreset,
  presetNames,
  presetPaths,
  utilityParts,
  isUtility,
  weaponSlots,
  type PresetOptions,
  type PresetPart,
} from './presets'
import { entries, statNames, amount } from './stats'
import { Hint, ScoreStrip, Source, choices, options, usePlanner, type DialogType } from './shared'
import { download, exportImage, fileName } from './imageCard'
import { artifactByKey, stoneById } from './lightstones'
import { findBuilderSet } from './builderLightstones'
import { buffById } from './consumables'
import { crystalById } from './crystals'
import { pieceLabel, slots, slotNames, reforgeBonus } from './equipment'
import { byEffect } from './addons'
import { MaterialPrices } from './MaterialPrices'
import { knots } from './lifeGear'
import { utilityNames, hullName } from './vehicles'
import { nodeRows } from './nodeWar'
import {defaultBuildName} from './buildDisplay'
import { listingStage } from './equipment'

export function downloadJSON(value: unknown, name: string) {
  download(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }), name)
}
type Dismiss = { close: () => void }
function EditBuild({close}:Dismiss){
  const {b,library,change}=usePlanner()
  const placeholder=defaultBuildName(library.builds,b.id)
  const [name,setName]=useState(b.name===placeholder?'':b.name)
  const [notes,setNotes]=useState(b.notes)
  // Older exports allowed 800 characters. Keep those notes editable in full.
  const limit=Math.max(500,b.notes.length)
  function finish(){
    const next=name.trim()||placeholder
    if((next===b.name&&notes===b.notes)||change({name:next,notes}))close()
  }
  return <Modal open onOpenChange={v=>!v&&finish()} title={name.trim()||placeholder} className="gp-dialog gp-edit-build">
    <form onSubmit={event=>{event.preventDefault();finish()}}>
      <div className="gp-edit-fields">
        <label><span>Build name<small>{name.length} / 75</small></span>
          <Input autoFocus aria-label="Build name" placeholder={placeholder} value={name} maxLength={75} onChange={event=>setName(event.target.value)}/>
        </label>
        <label><span>Build note<small>{notes.length} / {limit}</small></span>
          <textarea className="ui-input gp-notes" aria-label="Build note" value={notes} maxLength={limit} onChange={event=>setNotes(event.target.value)}/>
        </label>
      </div>
      <footer><Button type="submit">Close</Button></footer>
    </form>
  </Modal>
}
function Create({ mode, close }: { mode: 'new' | 'copy' } & Dismiss) {
  const { b, library, insert } = usePlanner()
  const creating=mode==='new'
  const [name,setName]=useState(creating?defaultBuildName(library.builds):b.name.slice(0,68)+' · copy')
  const [kind, setKind] = useState<Build['kind']>()
  const [independent,setIndependent]=useState(false)
  const [cls, setCls] = useState(b.cls)
  const [template, setTemplate] = useState<Template>('empty')
  const draft = useMemo(() => withClass(templateBuild(template, 'draft'), cls), [template, cls])
  if (creating && !kind) {
    const create = (kind: NonNullable<Build['kind']>) => {
      if (insert({ ...draft, kind, id: uniqueId(), name },independent?undefined:b.id)) close()
    }
    return <Modal open onOpenChange={v=>!v&&close()} title="What kind of build?" className="gp-choose-build">
      <div className="gp-kinds">
        <Button onClick={()=>create('combat')} variant="ghost">
          <Swords size={23}/><span><b>Combat</b><small>Weapons, armor and accessories. Scored on AP, AAP and DP.</small></span>
        </Button>
        <Button onClick={()=>create('life')} variant="ghost">
          <Sprout size={23}/><span><b>Lifeskill</b><small>A separate gear loadout for each lifeskill. Scored on mastery.</small></span>
        </Button>
        <Switch label="Use a separate character" checked={independent} onChange={setIndependent}/>
        <Button size="sm" variant="ghost" onClick={()=>setKind('combat')}>Start from a template</Button>
      </div>
    </Modal>
  }
  const label = creating ? 'Create build' : 'Save copy'
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      title={creating ? 'New build' : 'Save a copy'}
      description={creating?"Templates start a separate character with their own progress.":"This copy shares character progress and has its own equipment and presets."}
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const saved = insert({ ...(creating ? { ...draft, kind: template === 'life' ? 'life' as const : kind } : b), id: uniqueId(), name: name.trim() },creating?undefined:b.id,!creating)
          if (saved) {
            toast.success('Build saved')
            close()
          }
        }}
      >
        <Input
          label="Build name"
          autoFocus
          maxLength={75}
          value={name}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setName(e.target.value)}
        />
        {creating && (
          <>
            <div className="gear-fields">
              <Select label="Class" value={cls} options={options(classNames)} onChange={setCls} />
              <Select
                label="Start with"
                value={template}
                options={choices(templates)}
                onChange={(v) => setTemplate(v as Template)}
              />
            </div>
            <ScoreStrip compact s={calculate(draft)} />
            <small className="muted">Presets include class and level bonuses. You can edit each item after creating the build.</small>
          </>
        )}
        <div className="gear-actions">
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            {label}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
const utilityScope = {
  lifeGear:
    'Includes the orb, knots, socket state, tools, clothing, life artifact pairs and entered item bonuses. Base mastery stays separate.',
  horse: 'Includes all five horse slots and any entered base stats and item bonuses.',
  ship: 'Includes all saved hulls, fittings, base stats and item bonuses.',
  nodeWar: 'Includes your manual pre-cap totals, changed limits and class skill exceptions.',
}
function useScope() {
  const { part } = usePlanner()
  const path = useLocation().pathname.replace(/\/+$/, '')
  return utilityParts.find((key) => path === presetPaths[key]) ?? part
}
function Share({ close }: Dismiss) {
  const { b } = usePlanner()
  const scope = useScope()
  const [part, setPart] = useState<PresetPart>(scope)
  const [backup, setBackup] = useState(false)
  const hasReforges = weaponSlots.some((slot) => b.gear[slot]?.reforges?.length)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState<'link' | 'image' | ''>('')
  const [copied, setCopied] = useState(false)
  const doc = publicDocumentFor(b, part)
  const full = part === 'build'
  const publish = async () => {
    setBusy('link')
    try {
      const data = await json<{ id: string }>('/api/share', { kind: shareKind, data: doc })
      setUrl(new URL(presetPaths[part] + '?share=' + encodeURIComponent(data.id), window.location.origin).toString())
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy('')
    }
  }
  const png = async () => {
    setBusy('image')
    try {
      await exportImage(b)
    } catch {
      toast.error('Image unavailable. Try exporting this build as JSON.')
    } finally {
      setBusy('')
    }
  }
  return (
    <Modal open onOpenChange={(v) => !v && close()} title="Share or export" description={b.name}>
      <div className="stack">
        <Select
          label="Export scope"
          value={part}
          disabled={!!busy}
          options={choices(presetNames).map((o) => ({
            ...o,
            disabled:
              (o.value === 'reforms' && !hasReforges) || (o.value !== scope && isUtility(o.value) && !b[o.value]),
          }))}
          onChange={(p) => {
            setPart(p as PresetPart)
            setBackup(false)
            setUrl('')
            setCopied(false)
          }}
        />
        <Hint>
          Anyone with the link can view this snapshot.{' '}
          {full
            ? 'The full build includes notes, character name, treasures, life and mount loadouts, and Node War entries.'
            : isUtility(part)
              ? utilityScope[part]
              : part === 'addons'
                ? 'Includes the class, level, effects and timing notes.'
                : part === 'consumables'
                  ? 'Includes selected buffs, session length and custom durations.'
                  : part === 'loadout'
                    ? 'Includes artifacts, lightstones, crystals, consumables and slotted reforge stones. Your equipment stays separate.'
                    : part === 'reforms'
                      ? 'Includes slotted stones and the weapon slots, families and stages they came from.'
                      : 'Only the preset and its name are included.'}{' '}
          Public links exclude prices and inventory.
        </Hint>
        {!url ? (
          <Button variant="primary" onClick={publish} disabled={!!busy} loading={busy === 'link'}>
            <Link2 size={16} />
            Create public link
          </Button>
        ) : (
          <div className="gear-copy-link">
            <Input aria-label="Share link" value={url} readOnly onFocus={(e) => e.target.select()} />
            <Button
              variant="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url)
                  setCopied(true)
                  toast.success('Link copied')
                } catch {
                  toast.error('Select the link and copy it manually.')
                }
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        )}
        <hr />
        {hasPersonalData(b, part) && (
          <Switch checked={backup} onChange={setBackup} label="Include build prices and inventory in JSON only" />
        )}
        <div className="row">
          <Button
            onClick={() => downloadJSON(backup ? documentFor(b, part) : doc, fileName(b.name) + '-' + part + '.json')}
          >
            <Download size={16} />
            Export JSON
          </Button>
          <Button onClick={png} disabled={!!busy} loading={busy === 'image'}>
            <FileImage size={16} />
            Build image
          </Button>
        </div>
        <small className="muted">
          The image shows character equipment and combat stats. It omits notes, prices, character name and separate
          life, mount and Node War entries.
        </small>
      </div>
    </Modal>
  )
}
function Preview({
  part,
  build,
  settings,
  update,
}: {
  part: PresetPart
  build: Build
  settings: PresetOptions
  update: (next: PresetOptions) => void
}) {
  const { b } = usePlanner()
  const { build: merged, warnings } = mergePreset(b, build, part, settings)
  const labels: (string | undefined)[] = []
  const labelPiece = (p: { id: number; level: number }) => listingStage(p.id, p.level) + ' · ' + utilityNames.get(p.id)
  if ((part === 'lifeGear' || part === 'build') && build.lifeGear) {
    const life = build.lifeGear
    if (life.orb !== undefined) labels.push('Evergreen Orb +' + life.orb)
    if (life.pairs) {
      labels.push(life.separate ? 'Separate skill pairs active' : 'Skill pairs stored but inactive')
      for (const [skill, pair] of Object.entries(life.pairs)) {
        if (!pair) continue
        labels.push(
          skill +
            ' · ' +
            pair.artifacts.filter(Boolean).length +
            ' artifacts and ' +
            pair.stones.filter(Boolean).length +
            ' stones',
        )
      }
    }
    labels.push(...life.knots.map((k) => knots[k].name + (life.claw ? '' : ' (inactive)')))
    for (const p of Object.values(life.tools)) if (p) labels.push(labelPiece(p))
  }
  if ((part === 'horse' || part === 'build') && build.horse)
    labels.push(
      'Horse · ' + Object.keys(build.horse.base).length + ' base stats',
      ...Object.values(build.horse.parts).map(labelPiece),
    )
  if ((part === 'ship' || part === 'build') && build.ship) {
    labels.push('Active hull · ' + hullName(build.ship.hull))
    for (const layout of Object.values(build.ship.layouts)) labels.push(...Object.values(layout.parts).map(labelPiece))
  }
  if ((part === 'nodeWar' || part === 'build') && build.nodeWar) {
    const plan = build.nodeWar
    labels.push('Node War · ' + Object.keys(plan.limits).length + ' custom limits')
    for (const [key, name, , unit] of nodeRows)
      if (plan.totals[key] !== undefined || plan.limits[key] !== undefined)
        labels.push(name + ' ' + (plan.totals[key] ?? 'Build') + ' / ' + (plan.limits[key] ?? 'Tier 1') + unit)
  }
  if (part === 'artifacts' || part === 'loadout')
    labels.push(
      ...build.artifacts.map((k) => artifactByKey.get(k)?.name),
      findBuilderSet(build.stones)?.name,
      ...build.stones.map((id) => stoneById[id]?.name),
    )
  if (part === 'crystals' || part === 'loadout') labels.push(...build.crystals.map((id) => crystalById.get(id)?.name))
  if (part === 'consumables' || part === 'loadout')
    labels.push(build.session.minutes + ' min', ...build.session.ids.map((n) => buffById.get(n)?.name))
  if (part === 'reforms' || part === 'loadout') {
    for (const slot of weaponSlots) {
      const row = build.gear[slot]?.reforges
      if (row?.length)
        labels.push(
          slotNames[slot] +
            ' • ' +
            row
              .map((id) => {
                const [[key, value]] = entries(reforgeBonus(id))
                return statNames[key] + ' ' + amount(key, value)
              })
              .join(', '),
        )
    }
  }
  if (part === 'addons')
    labels.push(
      ...build.addons
        .filter((a) => a.skill || a.effects.some(Boolean))
        .map(
          (a) =>
            (a.skill || 'Unnamed skill') +
            ' · Tier ' +
            a.tier +
            ' · ' +
            a.effects
              .map((k) => byEffect.get(k)?.label)
              .filter(Boolean)
              .join(', '),
        ),
    )
  if (part === 'build')
    labels.push(...slots.filter((k) => !!build.gear[k]).map((k) => pieceLabel(build.gear[k], build.cls)))
  return (
    <div className="gear-preview">
      <div>
        <h3>{build.name}</h3>
        <div className="muted">
          {presetNames[part]} · {merged.cls} · Lv. {merged.level}
        </div>
      </div>
      <ScoreStrip compact s={calculate(merged)} />
      <div className="gear-scroll-small">{labels.filter(Boolean).join(' · ') || 'Empty setup'}</div>
      {part === 'build' && build.notes && <p className="muted">{build.notes}</p>}
      {part !== 'build' && (
        <small className="muted">
          Previewed with {b.name}.
          {isUtility(part)
            ? ' ' + utilityScope[part]
            : part === 'addons'
              ? ' Applies the shared class, level and specialization. Incompatible market weapons are unequipped. Switching to or from Shai also changes the awakening slot.'
              : part === 'loadout' || part === 'reforms'
                ? ' Only matching reforge slots change. Weapons, stages and prices are preserved.'
                : ''}
        </small>
      )}
      {hasPersonalData(build, part) && (
        <Switch
          label="Import the saved prices and inventory"
          checked={!!settings.personal}
          onChange={(personal) => update({ ...settings, personal })}
        />
      )}
      {(part === 'crystals' || part === 'loadout') && JSON.stringify(build.unlocks) !== JSON.stringify(b.unlocks) && (
        <Switch
          label="Copy quest, heart and outfit unlocks"
          checked={!!settings.unlocks}
          onChange={(unlocks) => update({ ...settings, unlocks })}
        />
      )}
      {!!warnings.length && <Hint>{warnings.join(' ')}</Hint>}
    </div>
  )
}
function Import({ close, share }: Dismiss & { share: string }) {
  const { b, insert, library } = usePlanner()
  const [settings, update] = useState<PresetOptions>({})
  const [preview, setPreview] = useState<ReturnType<typeof readDocument>>(null)
  const [raw, setRaw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(!!share)
  const [retry, setRetry] = useState(0)
  const [name, setName] = useState('')
  useEffect(() => {
    if (!share) return
    if (!/^[a-zA-Z0-9_-]{1,120}$/.test(share)) {
      setError('Invalid share link.')
      setBusy(false)
      return
    }
    const ac = new AbortController()
    setBusy(true)
    setError('')
    api<{ kind: string; data: unknown }>('/api/share/' + encodeURIComponent(share), {
      signal: AbortSignal.any([ac.signal, AbortSignal.timeout(15000)]),
    })
      .then(({ kind, data }) => {
        if (ac.signal.aborted) return
        const value = kind === shareKind ? readDocument(data) : null
        if (value) {
          setPreview(value)
          setName(value.build.name)
        } else setError('This link does not contain a compatible gear build or preset.')
      })
      .catch((e) => {
        if (!ac.signal.aborted) setError(errorMessage(e))
      })
      .finally(() => {
        if (!ac.signal.aborted) setBusy(false)
      })
    return () => ac.abort()
  }, [share, retry])
  const load = (s: string) => {
    setError('')
    setPreview(null)
    try {
      if (sizeOf(s) > 450000) throw new Error()
      const doc = readPlannerInput(JSON.parse(s),b)
      if (!doc) throw new Error()
      setPreview(doc)
      setName(doc.build.name)
    } catch {
      setError('Choose a valid gear JSON export or paste a Garmoth preset code.')
    }
  }
  const full = library.builds.length >= maxBuilds
  const merged = preview && mergePreset(b, preview.build, preview.part, settings)
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      title={share ? 'Shared loadout' : 'Import build or preset'}
      description="Review a gear JSON export or Garmoth preset code. Importing creates a separate build."
    >
      <div className="stack">
        {busy && (
          <div className="row">
            <LoaderCircle className="ui-spin" size={17} />
            Opening shared build…
          </div>
        )}
        {!share && !preview && (
          <>
            <Input
              label="Choose JSON file"
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                if (file.size > 450000) {
                  setError('Maximum file size is 450 KB.')
                  return
                }
                try {
                  load(await file.text())
                } catch {
                  setError('Cannot read this file.')
                }
              }}
            />
            <label className="ui-field">
              <span>Or paste JSON</span>
              <textarea rows={5} value={raw} maxLength={450000} onChange={(e) => setRaw(e.target.value)} />
            </label>
            <Button onClick={() => load(raw)} disabled={!raw.trim()}>
              <Upload size={15} />
              Review import
            </Button>
          </>
        )}
        {error && (
          <div role="alert" className="gear-negative">
            {error}
            {share && (
              <Button size="sm" onClick={() => setRetry((x) => x + 1)}>
                Retry
              </Button>
            )}
          </div>
        )}
        {preview && (
          <>
            <Preview {...preview} settings={settings} update={update} />
            <Input label="Save as" value={name} maxLength={75} onChange={(e) => setName(e.target.value)} />
            {full && <Hint>This library already contains 20 builds. Remove one before importing another.</Hint>}
          </>
        )}
        <div className="gear-actions">
          <Button onClick={close}>Cancel</Button>
          {preview && (
            <Button
              variant="primary"
              disabled={full || !name.trim() || !merged?.canApply}
              onClick={() => {
                if (merged?.canApply && insert({ ...merged.build, id: uniqueId(), name: name.trim() })) {
                  toast.success('Imported as a new build')
                  close()
                }
              }}
            >
              Import as new build
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
function Apply({ close }: Dismiss) {
  const { b, library, change } = usePlanner()
  const scope = useScope()
  const [part, setPart] = useState<PresetPart>(scope === 'build' ? 'loadout' : scope)
  const [settings, update] = useState<PresetOptions>({})
  const others = library.builds.filter((o) => o.id !== b.id)
  const [id, setId] = useState(others[0]?.id ?? '')
  const source = others.find((o) => o.id === id)
  const merged = source && mergePreset(b, source, part, settings)
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      title="Load preset from another build"
      description={'Replace the ' + presetNames[part].toLowerCase() + ' on ' + b.name + '.'}
    >
      <div className="stack">
        <Select
          label="Source build"
          value={id}
          onChange={(value) => {
            setId(value)
            update({})
          }}
          options={others.map((o) => ({ value: o.id, label: o.name }))}
        />
        <Select
          label="Preset"
          value={part}
          options={choices(presetNames).filter((o) => o.value !== 'build')}
          onChange={(v) => {
            setPart(v as PresetPart)
            update({})
          }}
        />
        {source && <Preview part={part} build={source} settings={settings} update={update} />}
        <div className="gear-actions">
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!merged?.canApply}
            onClick={() => {
              if (merged?.canApply && change(merged.build, 'Preset loaded')) close()
            }}
          >
            Load preset
          </Button>
        </div>
      </div>
    </Modal>
  )
}
export function LibraryDialogs({ which, share, close }: { which: DialogType; share: string } & Dismiss) {
  const { b, remove, library } = usePlanner()
  if (which === 'prices') return <MaterialPrices close={close} />
  if(which==='rename')return <EditBuild close={close}/>
  if (which === 'new' || which === 'copy') return <Create mode={which} close={close} />
  if (which === 'share') return <Share close={close} />
  if (which === 'import') return <Import close={close} share={share} />
  if (which === 'apply') return <Apply close={close} />
  if (which === 'delete')
    return (
      <Modal
        open
        onOpenChange={(v) => !v && close()}
        title="Delete build?"
        description={
          'This removes ' +
          b.name +
          ' and all of its presets. ' +
          (library.builds.length === 1 ? 'An empty build will take its place.' : 'This cannot be undone.')
        }
      >
        <div className="gear-actions">
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              remove()
              close()
            }}
          >
            Delete build
          </Button>
        </div>
      </Modal>
    )
  return (
    <Modal open onOpenChange={(v) => !v && close()} title="Data & calculations">
      <div className="stack gear-copy">
        <p>
          Class, level, gear, passives, journals and active buffs contribute to the displayed totals. Select a stat to pin it or hover over it to see its sources.
        </p>
        <p>
          Displayed AP and AAP combine the weapon with shared bonuses. Gear score is DP plus the rounded-down average of
          AP and AAP. Combat AP uses the active specialization and its brackets.
        </p>
        <p>
          Equipment levels, class variants and effects come from the public Garmoth planner. Market prices depend on your region. Extra market listings use stats you enter manually. Verify recent changes and unlisted bonuses in game.
        </p>
        <div className="row">
          <Source id={456}>Bonus stats</Source>
          <Source id={415}>Sovereign</Source>
          <Source id={475}>Edana</Source>
          <Source id={160}>Slumbering Origin</Source>
          <Source id={419}>Kharazad</Source>
          <Source id={480}>Ekleta & Apeiron</Source>
          <Source id={433}>Preonne</Source>
          <Source id={319}>Crystals</Source>
          <Source id={246}>Lightstone sets</Source>
        </div>
      </div>
    </Modal>
  )
}
