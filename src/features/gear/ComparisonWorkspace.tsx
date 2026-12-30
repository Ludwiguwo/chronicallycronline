import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { Collapsible, ToggleGroup } from 'radix-ui'
import { PiArrowsLeftRightBold, PiSquaresFourBold } from 'react-icons/pi'
import { useLocation } from 'react-router-dom'
import { CopyPlus, FileUp, Gem, Plus, RotateCcw, SlidersHorizontal, Swords, UserRoundPen } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, ItemIcon, Modal, Select } from '@/components/ui'
import { api } from '@/lib/api'
import {
  calculate,
  maxBuilds,
  uniqueId,
  withArtifact,
  withClass,
  withPiece,
  withSpecialization,
  type Build,
} from './build'
import { specLabel, characterOptions, preferredSpec, plannerClassOrder } from './character'
import { slots, slotNames, type Slot } from './equipment'
import { GearWheel, extraNames, type ExtraSlot, type WheelSlot } from './GearWheel'
import { BuildList, BuildScore } from './BuildList'
import { characterBuilds, removeBuild } from './characterBuilds'
import { classChangeDetails } from './classChange'
import { LifeWheel, LifeEditor } from './LifeBuilder'
import { isSharedSlot, lifeSlots, type LifeSlot } from './lifeBuilderItems'
import { emptyLifeGear, lifeSkill } from './lifeGear'
import { skillSlots } from './lifeBuilderModel'
import { EquipmentEditor } from './EquipmentEditor'
import { buffById } from './consumables'
import { BuffIcon, SkillIcon } from './LoadoutIcons'
import { CrystalPanel } from './CrystalPage'
import { ConsumablePanel } from './ConsumablesPage'
import { AddonPanel } from './AddonsPage'
import { useCrystalName } from './LoadoutPanel'
import { snapshotShelves } from './loadoutHistory'
import { createPlannerSession, useSessionField } from './plannerSession'
import { useSingleColumn } from './plannerViewport'
import { buffPresetOrder } from './presetCodes'
import { ArtifactPanel } from './ArtifactsPage'
import { classEmblemUrl } from './itemArtwork'
import { readDocument, shareKind } from './validation'
import { shareKey } from './comparisonRows'
import {
  sharedSource as shared,
  newComparison,
  changeComparison,
  comparisonDraft,
  comparisonSource,
} from './comparisonSession'
import { Hint, Numeric, Planner, Tip, options, usePlanner, type PlannerContext } from './shared'

function useComparisonState() {
  const { b, library, changeSaved, saveLoadouts, insert, remove, reorder } = usePlanner()
  const comparing = useLocation().pathname.includes('/compare/')
  const [session, dispatch] = useReducer(changeComparison, undefined, newComparison)
  const source = useMemo(() => comparisonSource(session, b, library), [session, b, library])
  const { id, second, toggle } = source
  const previewSession = useMemo(() => (source.linked ? undefined : createPlannerSession()), [source.linked])
  const forgetDrafts = (buildId: string) => {
    previewSession?.setState((state) => ({ drafts: state.drafts.filter((draft) => draft.buildId !== buildId) }))
  }
  // Fix the right selection when entering Compare, not on every left-side pick.
  useEffect(() => {
    if (comparing && session.chosen !== id) dispatch({ type: 'select', id })
  }, [comparing, session.chosen, id])
  function change(patch: Partial<Build>, message?: string) {
    const checked = comparisonDraft(second, patch)
    if (!checked) {
      toast.error('The comparison could not be updated. Check the selected equipment and levels.')
      return false
    }
    if (source.linked) return changeSaved?.(id, checked, message) ?? false
    dispatch({ type: 'edit', id, build: checked })
    if (message) toast.success('Comparison · ' + message)
    return true
  }
  const clone: PlannerContext['insert'] = (copy, original) => {
    if (!original || source.library.builds.length >= maxBuilds) return false
    if (source.linked) {
      if (!insert(copy, original, true, true)) return false
      dispatch({ type: 'select', id: copy.id })
    } else dispatch({ type: 'clone', id: original, copy })
    return true
  }
  function removeRight(target = id) {
    if (source.linked) {
      if (remove(target) === false) return false
      if (id === target) dispatch({ type: 'select', id: removeBuild(source.library, target).active })
    } else {
      forgetDrafts(target)
      dispatch({ type: 'remove', id: target })
    }
    return true
  }
  function reorderRight(from: string, to: string) {
    if (source.linked) reorder?.(from, to)
    else dispatch({ type: 'reorder', from, to })
  }
  const editPresets: PlannerContext['saveLoadouts'] = (kind, value, patch) => {
    if (source.linked) return saveLoadouts?.(kind, value, patch, id) ?? false
    if (patch && !comparisonDraft(second, patch)) {
      toast.error('The comparison could not be updated. Check the selected preset.')
      return false
    }
    dispatch({ type: 'shelf', kind, value, patch })
    return true
  }
  return {
    ...source,
    change,
    clone,
    removeRight,
    reorderRight,
    editPresets,
    previewSession,
    previewShelves: source.linked ? undefined : session.shelves,
    setChosen: (chosen: string) =>
      dispatch({
        type: 'select',
        id: chosen,
        library: { ...library, active: id },
        shelves: source.linked && chosen.startsWith('@') ? snapshotShelves(second) : undefined,
      }),
    toggleLink: () => dispatch(toggle.type === 'unlink' ? { ...toggle, shelves: snapshotShelves(second) } : toggle),
    loadShare: (build: Build) => {
      if (session.imported) forgetDrafts(session.imported.id)
      dispatch({
        type: 'share',
        build,
        library: { ...library, active: id },
        shelves: source.linked ? snapshotShelves(second) : undefined,
      })
    },
    reset: () => {
      forgetDrafts(second.id)
      dispatch({ type: 'reset', id })
    },
  }
}
const Comparison = createContext<ReturnType<typeof useComparisonState> | null>(null)
export function ComparisonProvider({ children }: { children: ReactNode }) {
  const state = useComparisonState()
  return <Comparison.Provider value={state}>{children}</Comparison.Provider>
}
export function useComparison() {
  const state = useContext(Comparison)
  if (!state) throw new Error('Comparison screens require a ComparisonProvider')
  return state
}

function CharacterDialog({
  build,
  change,
  close,
  comparison = false,
  linked = false,
}: {
  build: Build
  change: PlannerContext['change']
  close: () => void
  comparison?: boolean
  linked?: boolean
}) {
  const [cls, setCls] = useState(build.cls)
  const [spec, setSpec] = useState(build.spec)
  const [level, setLevel] = useState(build.level)
  const { library } = usePlanner()
  const shared = library.characterGroups?.find((ids) => ids.includes(build.id))?.length ?? 1
  return (
    <Modal
      open
      className="ga-modal"
      onOpenChange={(v) => !v && close()}
      title={comparison ? 'Change comparison character' : 'Edit active character'}
      description={
        comparison && !linked
          ? 'Only the comparison on the right will change.'
          : shared > 1
            ? 'Changes apply to all ' + shared + ' builds on this character.'
            : 'Changes are saved to ' + build.name + '.'
      }
    >
      <div className="gear-tight">
        <Select
          label={comparison ? 'Comparison class' : 'Class'}
          options={options(plannerClassOrder)}
          value={cls}
          onChange={(next) => {
            setCls(next)
            setSpec(preferredSpec(next))
          }}
        />
        <div className="gear-fields">
          <Select
            label={comparison ? 'Comparison specialization' : 'Specialization'}
            options={characterOptions(cls, spec)}
            value={spec}
            onChange={(v) => setSpec(v as Build['spec'])}
          />
          <Numeric
            label={comparison ? 'Comparison level' : 'Character level'}
            value={level}
            onChange={setLevel}
            min={1}
            max={75}
          />
        </div>
        {cls !== build.cls && (
          <Hint>
            {classChangeDetails(
              shared > 1 && (!comparison || linked) ? characterBuilds(library, build.id) : [build],
              cls,
              false,
            )}
          </Hint>
        )}
        <Button
          variant="primary"
          onClick={() => {
            if (change({ ...withSpecialization(withClass(build, cls), spec), level })) close()
          }}
        >
          {comparison ? 'Update comparison' : 'Save character'}
        </Button>
      </div>
    </Modal>
  )
}

function SharedDialog({ close }: { close: () => void }) {
  const { loadShare, linked, toggleLink } = useComparison()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const pasted = value.trimStart().startsWith('{')
  const key = pasted ? undefined : shareKey(value)
  async function load(upload?: File) {
    if ((!key && !pasted && !upload) || busy) return
    setBusy(true)
    setError('')
    const task = new AbortController()
    controller.current = task
    try {
      let data: unknown
      if (upload || pasted) {
        if ((upload?.size ?? new TextEncoder().encode(value).length) > 450000)
          return setError('Choose a build file under 450 KB.')
        data = JSON.parse(upload ? await upload.text() : value)
      } else if (key) {
        const result = await api<{ kind: string; data: unknown }>('/api/share/' + encodeURIComponent(key), {
          signal: AbortSignal.any([task.signal, AbortSignal.timeout(15000)]),
        })
        if (result.kind === shareKind) data = result.data
      }
      const doc = readDocument(data)
      if (task.signal.aborted) return
      if (!doc || doc.part !== 'build')
        return setError('Choose a complete gear build. Single presets cannot be compared here.')
      loadShare(doc.build)
      close()
    } catch {
      if (!task.signal.aborted)
        setError(
          upload || pasted
            ? 'Choose a complete ChronicallyCronline build in JSON format.'
            : 'Could not open this share. Check the key and try again.',
        )
    } finally {
      if (!task.signal.aborted) setBusy(false)
    }
  }
  return (
    <Modal
      open
      className="ga-modal ga-character-share"
      onOpenChange={(v) => !v && close()}
      title="Change Character"
      description="Compare a ChronicallyCronline build in a temporary copy. Your saved builds will stay unchanged."
    >
      <div className="ga-share-body">
        {!linked && (
          <>
            <div className="ga-share-revert">
              <span>Revert</span>
              <Button
                disabled={busy}
                onClick={() => {
                  toggleLink()
                  close()
                }}
              >
                Revert to Original
              </Button>
            </div>
            <span className="ga-or">OR</span>
          </>
        )}
        <div className="ga-share-source">
          <Input
            label="Build link, share key or JSON"
            placeholder="Character Planner URL"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={450000}
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError('')
            }}
            disabled={busy}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void load()
            }}
          />
          <input
            ref={file}
            type="file"
            hidden
            accept=".json,application/json"
            aria-label="Build JSON file"
            onChange={(event) => {
              const chosen = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (chosen) void load(chosen)
            }}
          />
          <Button
            size="icon"
            variant="ghost"
            disabled={busy}
            aria-label="Open a build JSON file"
            title="Open a build JSON file"
            onClick={() => file.current?.click()}
          >
            <FileUp size={17} />
          </Button>
        </div>
        {error ? (
          <span className="gear-negative" role="alert">
            {error}
          </span>
        ) : value && !key && !pasted ? (
          <span className="muted">Use a ChronicallyCronline share link, key or exported build file.</span>
        ) : null}
        <Button loading={busy} disabled={!key && !pasted} onClick={() => void load()}>
          Change Character
        </Button>
      </div>
    </Modal>
  )
}

type EditPanel =
  | { type: 'piece'; slot: Slot | ExtraSlot }
  | { type: 'life'; slot: LifeSlot; socket?: number }
  | { type: 'artifact'; slot: 0 | 1; socket?: 0 | 1 | 2 | 3 }
  | { type: 'consumables' | 'crystals' | 'addons' }
function LoadoutEditor({ editor, close }: { editor: EditPanel; close: () => void }) {
  const { previewShelves } = usePlanner()
  const slot = editor.type === 'piece' ? editor.slot : undefined
  const name =
    editor.type === 'life'
      ? lifeSlots[editor.slot]
      : slot
        ? (slotNames[slot as Slot] ?? extraNames[slot as ExtraSlot])
        : editor.type === 'artifact'
          ? 'Artifacts & lightstones'
          : editor.type === 'consumables'
            ? 'Consumables'
            : editor.type === 'addons'
              ? 'Skill add-ons'
              : 'Crystals'
  const preset = editor.type === 'crystals' || editor.type === 'addons' || editor.type === 'consumables'
  return (
    <Modal
      open
      title={name}
      onOpenChange={(v) => !v && close()}
      className={'ga-modal ga-editor gear-root ' + (preset ? 'ga-preset-editor' : 'ga-piece-editor')}
    >
      <div className="ga-editor-body">
        {previewShelves && <small className="ga-temporary">Comparison only · Relinking discards these edits</small>}
        {editor.type === 'life' ? (
          <LifeEditor slot={editor.slot} socket={editor.socket} />
        ) : editor.type === 'piece' ? (
          <EquipmentEditor slot={editor.slot} close={close} />
        ) : editor.type === 'artifact' ? (
          <ArtifactPanel slot={editor.slot} socket={editor.socket} />
        ) : editor.type === 'crystals' ? (
          <CrystalPanel />
        ) : editor.type === 'addons' ? (
          <AddonPanel />
        ) : (
          <ConsumablePanel />
        )}
      </div>
    </Modal>
  )
}
export function removeSlot(b: Build, slot: WheelSlot): Partial<Build> {
  if (slot === 'artifact1' || slot === 'artifact2')
    return { artifacts: withArtifact(b, slot === 'artifact1' ? 0 : 1, '').artifacts }
  if (slots.includes(slot as Slot)) return { gear: withPiece(b, slot as Slot, undefined).gear }
  const extras = { ...b.extras }
  delete extras[slot]
  return { extras }
}

export function AnalysisLoadout({
  heading,
  children,
  label = 'Active loadout',
  hideBuffs = false,
  equipmentOnly = false,
  compact = false,
  linked = true,
  comparison = false,
  showCreate = true,
}: {
  heading?: ReactNode
  children?: ReactNode
  label?: string
  hideBuffs?: boolean
  equipmentOnly?: boolean
  compact?: boolean
  linked?: boolean
  comparison?: boolean
  showCreate?: boolean
}) {
  const context = usePlanner()
  const { b, change } = context
  const crystalName = useCrystalName()
  const [editor, setEditor] = useState<EditPanel>()
  const [selectedSlot, selectSlot] = useSessionField('combatSlot')
  const [lifeSlot, selectLife] = useSessionField('lifeSlot')
  const openSlot = (slot: WheelSlot, panel: EditPanel) => {
    selectSlot(slot)
    setEditor(panel)
  }
  const [character, editCharacter] = useState(false)
  const life = b.kind === 'life'
  const ids = buffPresetOrder(b.session.ids)
  const inactive = !b.buffsOn || hideBuffs
  function toggleBlessing(key: 'moon' | 'sun') {
    const current = b.blessings ?? { moon: false, sun: false }
    change({ blessings: { ...current, [key]: !current[key] } })
  }
  return (
    <>
      <section className={'ga-loadout panel' + (compact ? ' ga-compact' : '')} aria-label={label}>
        {heading}
        {!comparison && !compact && (
          <div className="ga-loadout-title ga-active-title">
            <img src={classEmblemUrl(b.cls)} alt="" />
            <b title={b.name}>{b.name}</b>
            <small>
              Lv. {b.level} · {b.cls} · {specLabel(b.cls, b.spec)}
            </small>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Edit active character"
              title="Edit active character"
              onClick={() => editCharacter(true)}
            >
              <UserRoundPen size={16} />
            </Button>
          </div>
        )}
        {character && (
          <CharacterDialog
            comparison={comparison}
            linked={linked}
            build={b}
            change={change}
            close={() => editCharacter(false)}
          />
        )}
        {!equipmentOnly && (
          <div className="ga-use-row">
            {compact && (
              <Tip text={b.name + ' · Lv. ' + b.level + ' ' + b.cls + ' · ' + specLabel(b.cls, b.spec)}>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={comparison ? 'Edit comparison character' : 'Edit active character'}
                  onClick={() => editCharacter(true)}
                >
                  <img width={19} height={19} src={classEmblemUrl(b.cls)} alt={b.cls} />
                </Button>
              </Tip>
            )}
            <Button
              className="ga-consumables"
              variant="ghost"
              aria-label={'Edit consumables · ' + label}
              onClick={() => setEditor({ type: 'consumables' })}
            >
              {ids.length ? (
                <>
                  <span className={'ga-consumable-icons' + (inactive ? ' gear-inactive' : '')}>
                    {ids.map((id) => {
                      const item = buffById.get(id)
                      return item ? <BuffIcon item={item} key={id} size={24} /> : null
                    })}
                  </span>
                  {inactive && <small>Inactive</small>}
                </>
              ) : (
                <span>No Consumables</span>
              )}
              <Plus size={14} />
            </Button>
            {compact && life && (
              <Tip text="Crystals">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={'Edit crystals · ' + label}
                  onClick={() => setEditor({ type: 'crystals' })}
                >
                  <Gem size={16} />
                </Button>
              </Tip>
            )}
            {compact && !life && (
              <Tip text="Skill add-ons">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={'Edit skill add-ons · ' + label}
                  onClick={() => setEditor({ type: 'addons' })}
                >
                  <Swords size={16} />
                </Button>
              </Tip>
            )}
          </div>
        )}
        {life ? (
          <LifeWheel
            compact
            selected={isSharedSlot(lifeSlot) || skillSlots(lifeSkill(b)).includes(lifeSlot) ? lifeSlot : 'armor'}
            open={(slot, socket) => {
              selectLife(slot)
              setEditor({ type: 'life', slot, socket })
            }}
            choose={(skill) => {
              if (change({ lifeGear: { ...(b.lifeGear ?? emptyLifeGear), skill } })) selectLife('armor')
            }}
          />
        ) : (
          <>
            <GearWheel
              build={b}
              selected={selectedSlot ?? 'helmet'}
              crystalName={crystalName}
              onSlot={(slot) => openSlot(slot, { type: 'piece', slot })}
              onExtra={(slot) => openSlot(slot, { type: 'piece', slot })}
              onArtifact={(slot) =>
                openSlot(slot ? 'artifact2' : 'artifact1', { type: 'artifact', slot: slot ? 1 : 0 })
              }
              onStone={(socket) =>
                openSlot(socket > 1 ? 'artifact2' : 'artifact1', { type: 'artifact', slot: socket > 1 ? 1 : 0, socket })
              }
              onCrystals={() => setEditor({ type: 'crystals' })}
              onBlessing={toggleBlessing}
              onClearStone={(i) => change({ stones: b.stones.toSpliced(i, 1, 0) })}
              onUnequip={(slot) => change(removeSlot(b, slot))}
            />
            {hideBuffs ? (
              <Planner.Provider value={{ ...context, summary: calculate({ ...b, buffsOn: false }) }}>
                <BuildScore />
              </Planner.Provider>
            ) : (
              <BuildScore />
            )}
          </>
        )}
        {!compact && (
          <Button
            size="sm"
            variant="ghost"
            className="ga-addon"
            aria-label={'Edit skill add-ons · ' + label}
            onClick={() => setEditor({ type: 'addons' })}
          >
            {b.addons.some((x) => x.skill) ? (
              <>
                <span className={'ga-consumable-icons' + (b.addonsOn ? '' : ' gear-inactive')}>
                  {b.addons.map((a, i) =>
                    a.skill ? <SkillIcon cls={b.cls} skill={a.skill} key={i} size={22} /> : null,
                  )}
                </span>
                {!b.addonsOn && <small>Inactive</small>}
              </>
            ) : (
              <>
                <Swords size={14} />
                Skill add-ons
              </>
            )}
          </Button>
        )}
        {children}
        {editor && <LoadoutEditor editor={editor} close={() => setEditor(undefined)} />}
      </section>
      {!comparison && <BuildList showCreate={showCreate} />}
    </>
  )
}

export function ComparisonWorkspace({
  children,
  title,
  hideBuffs = false,
  duel = false,
  showOptions = false,
  controls,
}: {
  children: ReactNode
  title: string
  hideBuffs?: boolean
  duel?: boolean
  showOptions?: boolean
  controls?: ReactNode
}) {
  const outer = usePlanner()
  const { library, insert } = outer
  const {
    second,
    id,
    setChosen,
    choices,
    linked,
    edited,
    change,
    clone,
    removeRight,
    reorderRight,
    editPresets,
    previewShelves,
    previewSession,
    toggleLink,
    reset,
    library: rightLibrary,
  } = useComparison()
  const [sharing, open] = useState(false)
  const mobile = useSingleColumn()
  const [panel, setPanel] = useState('results')
  const right: PlannerContext = {
    ...outer,
    library: rightLibrary,
    b: second,
    summary: calculate(second),
    change,
    pick: setChosen,
    insert: clone,
    remove: removeRight,
    reorder: reorderRight,
    updateOthers: undefined,
    changeSaved: undefined,
    separateCharacter: undefined,
    draftSession: previewSession,
    previewShelves,
    saveLoadouts: editPresets,
  }
  const full = library.builds.length >= maxBuilds
  function save() {
    const name = edited || !id.startsWith('@') || linked ? second.name.slice(0, 68) + ' · Copy' : second.name
    insert({ ...second, id: uniqueId(), name })
  }
  return (
    <div className="ga-analysis ga-comparison">
      <Collapsible.Root defaultOpen={showOptions}>
        <header className="ga-page-heading">
          <h2>{title}</h2>
          <div className="ga-toolbar">
            <Collapsible.Trigger asChild>
              <Button size="icon" variant="ghost" aria-label="Comparison options" title="Comparison options">
                <SlidersHorizontal size={17} />
              </Button>
            </Collapsible.Trigger>
            <Tip
              text={
                linked
                  ? 'Both columns edit saved builds. Unlink to experiment on the right without saving.'
                  : 'Only the left column saves changes. Relink to return to the saved builds and discard right-side edits.'
              }
            >
              <Button className="ga-link-button" size="sm" onClick={toggleLink} aria-pressed={linked}>
                {linked ? 'Linked' : 'Unlinked'}
              </Button>
            </Tip>
            <Button size="sm" onClick={() => open(true)} title="Compare a shared build">
              Change character
            </Button>
          </div>
        </header>
        <Collapsible.Content className="ga-settings panel" forceMount>
          <div className="ga-choices">
            <Select value={id} aria-label="Compare with build" onChange={setChosen} options={choices} />
            <Button size="sm" disabled={full} title={full ? 'Build library is full' : undefined} onClick={save}>
              <CopyPlus size={14} />
              {!edited && id.startsWith('@') && id !== shared ? 'Save example' : 'Save as copy'}
            </Button>
            <Button
              size="icon"
              aria-label="Revert comparison"
              title="Revert comparison"
              disabled={!edited}
              onClick={reset}
            >
              <RotateCcw size={15} />
            </Button>
            <div className="ga-library-actions">
              <small>
                {linked
                  ? 'Both columns save changes. Unlink to try a change on the right.'
                  : 'The right column is a copy. Relinking discards its changes.'}
              </small>
              <Button size="sm" disabled={full} aria-label="Create New Build" onClick={() => outer.open('new')}>
                <Plus size={14} />
                Create New Build
              </Button>
            </div>
          </div>
          {controls}
        </Collapsible.Content>
      </Collapsible.Root>
      <div className="ga-compare" data-panel={mobile ? panel : undefined}>
        <aside className="ga-left">
          <AnalysisLoadout
            key={outer.b.id}
            compact
            showCreate={false}
            label={duel ? 'Attacker' : 'Active loadout'}
            hideBuffs={hideBuffs}
          />
        </aside>
        <section className={'ga-middle' + (controls ? ' ga-result' : ' panel')}>{children}</section>
        <aside className="ga-right">
          <Planner.Provider value={right}>
            <AnalysisLoadout
              key={id}
              compact
              comparison
              linked={linked}
              label={duel ? 'Defender' : 'Comparison loadout'}
              hideBuffs={hideBuffs}
              heading={
                id.startsWith('@') ? (
                  <div className="ga-temporary-title">{choices.find((c) => c.value === id)?.label}</div>
                ) : undefined
              }
            />
            <BuildList selectedId={id} onPick={setChosen} temporary={!linked} showCreate={false} />
          </Planner.Provider>
        </aside>
      </div>
      {mobile && (
        <ToggleGroup.Root
          type="single"
          className="ga-mobile-tabs"
          aria-label="Comparison panels"
          value={panel}
          onValueChange={(next) => {
            if (!next) return
            setPanel(next)
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
        >
          <ToggleGroup.Item value="left" aria-label="Left build">
            <PiSquaresFourBold size={24} />
          </ToggleGroup.Item>
          <ToggleGroup.Item value="results" aria-label="Comparison results">
            <PiArrowsLeftRightBold size={24} />
          </ToggleGroup.Item>
          <ToggleGroup.Item value="right" aria-label="Right build">
            <PiSquaresFourBold size={24} />
          </ToggleGroup.Item>
        </ToggleGroup.Root>
      )}
      {sharing && <SharedDialog close={() => open(false)} />}
    </div>
  )
}
export function AnalysisIcon({
  item,
  size = 28,
}: {
  item: { id?: number; art?: string; name: string }
  size?: number
}) {
  if (item.id) return <ItemIcon id={item.id} name={item.name} size={size} />
  return item.art ? <img className="ga-bound-art" src={item.art} width={size} height={size} alt={item.name} /> : null
}
export function formatValue(n: number, suffix = '') {
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 }) + suffix
}
export function PairedStat({
  label,
  left,
  right,
  suffix = '',
  lower = false,
  delta = left - right,
}: {
  label: ReactNode
  left: number
  right: number
  suffix?: string
  lower?: boolean
  delta?: number
}) {
  const value = (n: number, change: number) => {
    const difference = Number(change.toFixed(2))
    return (
      <span>
        <b>{formatValue(n, suffix)}</b>
        {difference !== 0 && (
          <small className={(lower ? difference < 0 : difference > 0) ? 'gear-positive' : 'gear-negative'}>
            {difference > 0 ? '+' : ''}
            {formatValue(difference, suffix)}
          </small>
        )}
      </span>
    )
  }
  return (
    <div className="ga-pair ga-numbers">
      {value(left, delta)}
      <span>{label}</span>
      {value(right, -delta)}
    </div>
  )
}
