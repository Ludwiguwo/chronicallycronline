import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import { RadioGroup, Collapsible, ToggleGroup } from 'radix-ui'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensors,
  useSensor,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { usePlannerSortable } from './usePlannerDrag'
import {
  ArrowLeftRight,
  ChartNoAxesColumn,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  Gem,
  GripVertical,
  ImageDown,
  Layers,
  Link2Off,
  Pencil,
  Plus,
  Swords,
  Trash2,
  Upload,
} from 'lucide-react'
import clsx from 'clsx'
import { toast } from 'sonner'
import { Button, Input, Modal, Select } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { compactSilver } from './railSilver'
import { calculate, partPaths, type Build } from './build'
import { publicDocumentFor, readDocument } from './validation'
import { entries, matches, type Stats } from './stats'
import { formatStat } from './railModel'
import { crystalStacks, pairedStats, type PricedPreset } from './presetDifferences'
import { regionalCrystalPrices } from './crystalPrices'
import { PresetComparison } from './PresetComparison'
import { activeCrystals, presetUnlocks, crystalById, crystalEffects } from './crystals'
import {
  buffById,
  buffEffects,
  buffLabel,
  buffQuote,
  buffMarketId,
  pendingBuffPrices,
  regionalBuffPrices,
  shopping,
  type PriceMap,
} from './consumables'
import { addonEffects } from './addons'
import { AddonPreview } from './AddonPreview'
import { builderTabIcons, classEmblemUrl } from './itemArtwork'
import { specLabel } from './character'
import { ImportPreset, ExportPreset } from './PresetTransfer'
import { buffPresetOrder } from './presetCodes'
import { usePrices } from './usePrices'
import { Planner, SearchBox, StatRows, Tip, usePlanner } from './shared'
import { BuffIcon, CrystalIcon, SkillIcon } from './LoadoutIcons'
import { BuffPreview, CrystalPreview } from './LoadoutPreview'
import { useSessionField, type PresetDraft } from './plannerSession'
import { useSingleColumn } from './plannerViewport'
import {
  activeLoadout,
  blankLoadout,
  currentId,
  draftLoadout,
  filledLoadout,
  linkedLoadout,
  loadoutKey,
  loadoutLimit,
  loadoutNames,
  loadoutPatch,
  newId,
  noneId,
  readShelf,
  removeLoadout,
  sameLoadout,
  saveShelf,
  upsertLoadout,
  type LoadoutEntry,
  type LoadoutKind,
  type LoadoutShelf,
} from './loadoutPresets'
import './loadouts/gear.css'

const DraftPreset = createContext<string | undefined>(undefined)
const presetIcon = (kind: LoadoutKind) =>
  builderTabIcons[kind === 'crystals' ? 'Crystals' : kind === 'addons' ? 'Addons' : 'Consumables']
const glyphs = { crystals: Gem, consumables: FlaskConical, addons: Swords }
const fullMessage = 'You have 20 presets. Delete a preset to make room.'
function useShelf(kind: LoadoutKind, b: Build) {
  const { saveLoadouts, change, previewShelves } = usePlanner()
  const [raw, setRaw] = useSaved<unknown>(loadoutKey(kind), null)
  const shelf = useMemo(() => previewShelves?.[kind] ?? readShelf(raw, kind, b), [previewShelves, raw, kind, b])
  const persist = (value: LoadoutShelf, patch?: Partial<Build>) => {
    if (saveLoadouts) return saveLoadouts(kind, value, patch)
    if (previewShelves) return false
    if (patch && !change(patch)) return false
    setRaw(saveShelf(value, kind))
    return true
  }
  return [shelf, persist] as const
}
export function useCrystalName() {
  const { b } = usePlanner()
  const [shelf] = useShelf('crystals', b)
  return linkedLoadout(shelf, b, 'crystals')?.build.name
}
function compatible(b: Build, other: Build, kind: LoadoutKind) {
  return kind !== 'addons' || b.cls === other.cls
}
function useShelfPrices(kind: LoadoutKind, shelf: LoadoutShelf, b: Build) {
  const ids =
    kind === 'addons'
      ? []
      : [
          ...new Set(
            [b, ...shelf.entries.map((e) => e.build)]
              .flatMap((x) => (kind === 'crystals' ? x.crystals : x.session.ids.map(buffMarketId)))
              .filter((id) => id > 0),
          ),
        ]
  const { book, region, loading } = usePrices({ basic: ids.sort((a, b) => a - b).join(','), variants: '' })
  const prices =
    kind === 'crystals'
      ? regionalCrystalPrices(book.prices, region)
      : kind === 'consumables'
        ? regionalBuffPrices(book.prices, region)
        : book.prices
  return { prices, loading }
}

// The width left after the actual name and regional price determines how
// many 28px icons fit. Keep one position for the overflow count if needed.
function usePresetSpace(measure: boolean) {
  const ref = useRef<HTMLSpanElement>(null)
  const [slots, setSlots] = useState(9)
  useLayoutEffect(() => {
    const node = ref.current
    if (!measure || !node || typeof ResizeObserver === 'undefined') return
    const resize = () => setSlots(Math.floor((node.clientWidth + 4) / 32))
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    return () => observer.disconnect()
  }, [measure])
  return { ref, slots }
}
function PresetDetails({
  kind,
  b,
  quotes,
  loading,
  mode,
}: {
  kind: LoadoutKind
  b: Build
  quotes: PriceMap
  loading?: boolean
  mode: 'row' | 'library' | { name: string; actions: ReactNode }
}) {
  const { b: active } = usePlanner()
  const small = mode === 'row'
  const library = mode === 'library'
  const { ref, slots } = usePresetSpace(small)
  const size = small ? 28 : library ? 32 : 44
  const items: { key: string; icon: ReactNode; tip: ReactNode; count?: number; dawn?: boolean; inactive?: boolean }[] =
    []
  let total: ReactNode = null
  if (kind === 'crystals') {
    const equipped = activeCrystals(b.crystals, active.gear, presetUnlocks(active.unlocks, b.unlocks, b.crystals))
    let value = 0,
      missing = 0
    for (const { id, count, inactive } of crystalStacks(b.crystals, library ? undefined : equipped)) {
      const c = crystalById.get(id)
      if (!c) continue
      if (quotes[id] === undefined) missing += count
      else value += quotes[id] * count
      items.push({
        key: String(id) + (inactive ? '-inactive' : ''),
        count,
        inactive,
        dawn: c.group === 'Dawn',
        icon: <CrystalIcon item={c} size={size} />,
        tip: (
          <CrystalPreview
            item={c}
            active={equipped}
            price={quotes[id]}
            reason={inactive ? 'Locked socket · Inactive for this build' : undefined}
          />
        ),
      })
    }
    if (loading && b.crystals.some((id) => id > 0 && quotes[id] === undefined))
      total = (
        <span className="gl-price" aria-busy="true" title="Loading market prices">
          …
        </span>
      )
    else if (b.crystals.filter(Boolean).length > missing)
      total = (
        <span className="gl-price" title={missing ? missing + ' crystals without prices' : 'Silver cost'}>
          {compactSilver(value)}
          {missing ? '*' : ''}
          <span> Silver</span>
        </span>
      )
  } else if (kind === 'consumables') {
    for (const id of buffPresetOrder(b.session.ids)) {
      const item = buffById.get(id)
      if (item)
        items.push({
          key: String(id),
          icon: <BuffIcon item={item} size={size} />,
          tip: (
            <BuffPreview
              item={item}
              duration={b.session.durations[id] ?? item.minutes}
              {...buffQuote(item, quotes, active.session.prices)}
            />
          ),
        })
    }
    const bill = !library && items.length ? shopping({ ...b.session, prices: active.session.prices }, quotes) : null
    total =
      bill && pendingBuffPrices(bill.rows, !!loading) ? (
        <span className="gl-price" aria-busy="true" title="Loading market prices">
          …<span>/hr</span>
        </span>
      ) : bill ? (
        <span className="gl-price" title={bill.missing ? bill.missing + ' items without prices' : 'Silver per hour'}>
          {bill.missing === items.length ? '—' : compactSilver(bill.hourly) + (bill.missing ? '*' : '')}
          <span>/hr</span>
        </span>
      ) : null
  } else {
    for (const [i, row] of b.addons.entries())
      if (row.skill.trim()) {
        items.push({
          key: String(i),
          icon: <SkillIcon cls={b.cls} skill={row.skill} size={size} />,
          tip: <AddonPreview cls={b.cls} row={row} />,
        })
      }
  }
  const visible = small && slots < items.length ? Math.max(0, slots - 1) : items.length
  const tile = ({ key, icon, tip, count, inactive }: (typeof items)[number]) => (
    <Tip item text={tip} key={key}>
      <span className="gl-icon-wrap" data-inactive={inactive} {...(!small && !library ? { tabIndex: 0 } : {})}>
        {icon}
        {inactive && <span className="gl-sr-only">Inactive</span>}
        {count && count > 1 ? <b className="gl-stack-count">{count}</b> : null}
      </span>
    </Tip>
  )
  const icons = (
    <span className="gl-preview-art" ref={ref}>
      {items.slice(0, visible).map(tile)}
      {items.length > visible && <span className="gl-more">+{items.length - visible}</span>}
    </span>
  )
  const count = items.length
  const skills = count + (count === 1 ? ' skill' : ' skills')
  if (library) return <span className="gl-preview gl-preview-library">{icons}</span>
  if (small)
    return (
      <span className="gl-preview gl-preview-sm">
        {icons}
        {kind === 'addons' && count ? <span className="gl-preview-meta">{skills}</span> : total}
      </span>
    )
  const crystalGroup = (dawn: boolean) => {
    const group = items.filter((item) => item.dawn === dawn)
    if (!group.length) return null
    return (
      <span className="gl-stack gl-inline-crystals">
        <span className="gl-between gl-caption">
          {dawn ? 'Kharazad' : 'Crystals'}
          <span>
            {group.reduce((sum, item) => sum + (item.count ?? 1), 0)} / {dawn ? 6 : 17}
          </span>
        </span>
        <span className="gl-preview-art">{group.map(tile)}</span>
      </span>
    )
  }
  return (
    <div className="gl-current">
      <div className="gl-between">
        <span
          aria-hidden="true"
          className="gl-preset-glyph"
          style={{ backgroundImage: 'url(' + presetIcon(kind) + ')' }}
        />
        <span className="gl-preset-title">
          <strong title={mode.name}>{mode.name}</strong>
          {!!count && (
            <span className="gl-preview-meta">
              {kind === 'addons' && (
                <>
                  {b.cls} ({specLabel(b.cls, b.spec)}) · {skills}
                </>
              )}
              {kind === 'consumables' && (
                <>
                  {count} {count === 1 ? 'buff' : 'buffs'} ·{' '}
                </>
              )}
              {total}
            </span>
          )}
        </span>
        {mode.actions}
      </div>
      {!count ? (
        <span className="gl-preview-empty">
          No {kind === 'addons' ? 'Addons' : kind === 'crystals' ? 'Crystals' : 'Buffs'}
        </span>
      ) : kind === 'crystals' ? (
        <>
          {crystalGroup(false)}
          {crystalGroup(true)}
        </>
      ) : (
        icons
      )}
    </div>
  )
}

type Props = { kind: LoadoutKind; editor: ComponentType; toolbar?: boolean }
export function LoadoutPanel({ kind, editor, toolbar = false }: Props) {
  const { b } = usePlanner()
  const [shelf, persist] = useShelf(kind, b)
  const selected = activeLoadout(shelf, b, kind)
  const matching = shelf.entries.filter((e) => compatible(b, e.build, kind))
  const all = selected?.id === currentId ? [selected, ...matching] : matching
  const [editing, setEditing] = useState<{ entry: LoadoutEntry; restored?: Build; library?: boolean }>()
  const [pending, setPending] = useSessionField('drafts')
  const drafts = pending.filter((x) => x.buildId === b.id && x.kind === kind)
  const takeDraft = (e: LoadoutEntry) => {
    const found = drafts.find((x) => x.entry.id === e.id)
    if (!found) return
    setPending((list) => list.filter((x) => x !== found))
    return found
  }
  const begin = (e: LoadoutEntry, library = false) => {
    toast.dismiss('gear-preset-change')
    const saved = takeDraft(e)
    if (!saved) {
      setEditing({ entry: e, library })
      return
    }
    const original = shelf.entries.find((x) => x.id === e.id)
    if (
      e.id !== newId &&
      e.id !== currentId &&
      (!original ||
        original.build.name !== saved.entry.build.name ||
        !sameLoadout(original.build, saved.entry.build, kind))
    ) {
      toast.info('The saved preset changed. Your draft will open as a new copy.')
      setEditing({ entry: { id: newId, build: saved.draft }, restored: saved.draft })
    } else setEditing({ entry: e, restored: saved.draft })
  }
  const suspend = (entry: LoadoutEntry, draft: Build) => {
    setPending((list) => [
      ...list.filter((x) => x.buildId !== b.id || x.kind !== kind || x.entry.id !== entry.id),
      { buildId: b.id, kind, entry, draft },
    ])
    setEditing(undefined)
    toast.info('Draft kept for this planner session.')
  }
  const { prices, loading } = useShelfPrices(kind, shelf, b)
  const Glyph = glyphs[kind]
  const fresh = () => ({
    id: newId,
    build: { ...blankLoadout(b, kind), name: 'Preset #' + (shelf.entries.length + 1) },
  })
  const create = () => (shelf.entries.length >= loadoutLimit ? toast.error(fullMessage) : begin(fresh()))
  const open = () => begin(drafts.at(-1)?.entry ?? selected ?? all[0] ?? shelf.entries[0] ?? fresh(), true)
  const equip = (entry?: LoadoutEntry, next = shelf, editingId?: string) => {
    if (entry?.id === currentId) return true
    if (
      selected?.id === currentId &&
      filledLoadout(b, kind) &&
      editingId !== currentId &&
      !next.entries.some((e) => sameLoadout(b, e.build, kind))
    ) {
      const snapshot = upsertLoadout(next, currentId, b)
      if (!snapshot) {
        toast.error('Save the current build preset or make room before switching.')
        return false
      }
      next = snapshot
    }
    const patch = loadoutPatch(b, entry?.build ?? blankLoadout(b, kind), kind, !!editingId)
    if (!patch) {
      toast.error('This skill preset needs a matching class.')
      return false
    }
    const links = { ...next.links }
    if (entry) links[b.id] = entry.id
    else delete links[b.id]
    return persist({ ...next, links }, patch)
  }
  const manager = editing && (
    <PresetManager
      key={b.id}
      kind={kind}
      editor={editor}
      initial={editing.entry}
      startInLibrary={editing.library}
      restored={editing.restored}
      takeDraft={takeDraft}
      suspend={suspend}
      close={() => setEditing(undefined)}
      shelf={shelf}
      persist={persist}
      equip={equip}
      quotes={prices}
    />
  )
  if (toolbar)
    return (
      <>
        <Button size="sm" onClick={open} aria-label={'Manage ' + loadoutNames[kind].toLowerCase() + ' presets'}>
          <Glyph size={15} />
          {drafts.length ? 'Resume draft' : 'Manage presets'}
        </Button>
        {manager}
      </>
    )
  return (
    <div className="gl-loadout" data-kind={kind}>
      {selected ? (
        <PresetDetails
          b={kind === 'addons' ? selected.build : b}
          kind={kind}
          quotes={prices}
          loading={loading}
          mode={{
            name: selected.build.name,
            actions: (
              <div className="gl-row">
                <Button size="sm" onClick={() => begin(selected)}>
                  <Pencil size={14} />
                  Edit
                </Button>
                <Tip text="Unlink this preset">
                  <Button size="icon" aria-label="Unlink preset" onClick={() => equip()}>
                    <Link2Off size={15} />
                  </Button>
                </Tip>
              </div>
            ),
          }}
        />
      ) : (
        <div className="gl-none">
          <Glyph size={25} aria-hidden />
          <strong>No preset selected</strong>
          <span>Pick one of your presets below, or create a new one.</span>
        </div>
      )}
      {all.length > 0 && (
        <>
          <div className="gl-between gl-caption">
            <span>Your own presets</span>
            <span>{all.length}</span>
          </div>
          <RadioGroup.Root
            className="gl-radio-list"
            aria-label={loadoutNames[kind] + ' presets'}
            value={selected?.id ?? noneId}
            onValueChange={(v) => equip(all.find((e) => e.id === v))}
          >
            <div className={clsx('gl-radio-row', !selected && 'is-selected')}>
              <RadioGroup.Item value={noneId} aria-label="None">
                <span className="gl-radio">
                  <RadioGroup.Indicator />
                </span>
                None
              </RadioGroup.Item>
            </div>
            {all.map((entry) => {
              return (
                <div key={entry.id} className={clsx('gl-radio-row', selected?.id === entry.id && 'is-selected')}>
                  <RadioGroup.Item value={entry.id} aria-label={entry.build.name}>
                    <span className="gl-radio">
                      <RadioGroup.Indicator />
                    </span>
                    <span className="gl-choice-title">
                      <strong>{entry.build.name}</strong>
                    </span>
                    <PresetDetails b={entry.build} kind={kind} mode="row" quotes={prices} loading={loading} />
                  </RadioGroup.Item>
                  <Tip text="Edit preset">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={'Edit ' + entry.build.name}
                      onClick={() => begin(entry)}
                    >
                      <Pencil size={15} />
                    </Button>
                  </Tip>
                </div>
              )
            })}
          </RadioGroup.Root>
        </>
      )}
      {drafts.map((x) => (
        <Button key={x.entry.id} className="gl-resume" variant="ghost" size="sm" onClick={() => begin(x.entry)}>
          <Pencil size={14} /> Resume draft · {x.draft.name || 'Untitled preset'}
        </Button>
      ))}
      <div className="gl-preset-actions">
        <Button onClick={open}>Manage presets</Button>
        <Button onClick={create}>
          <Plus size={16} />
          Create New
        </Button>
      </div>
      {manager}
    </div>
  )
}

type ManagerProps = Props & {
  initial: LoadoutEntry
  startInLibrary?: boolean
  restored?: Build
  suspend: (entry: LoadoutEntry, draft: Build) => void
  takeDraft: (e: LoadoutEntry) => PresetDraft | undefined
  shelf: LoadoutShelf
  persist: (shelf: LoadoutShelf) => boolean
  equip: (entry: LoadoutEntry | undefined, next: LoadoutShelf, editingId?: string) => boolean
  quotes: PriceMap
  close: () => void
}
function SavedPresetRow({
  entry,
  kind,
  active,
  quotes,
  onSelect,
}: {
  entry: LoadoutEntry
  kind: LoadoutKind
  active: boolean
  quotes: PriceMap
  onSelect: () => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    usePlannerSortable({ id: entry.id })
  const { b } = usePlanner()
  return (
    <div
      ref={setNodeRef}
      className={clsx('gl-saved-row', active && 'is-selected')}
      data-incompatible={!compatible(b, entry.build, kind) || undefined}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : 1,
        zIndex: isDragging ? 3 : undefined,
      }}
    >
      <Button variant="ghost" aria-pressed={active} onClick={onSelect}>
        <span className="gl-saved-title">
          <strong>{entry.build.name}</strong>
          {kind === 'addons' && (
            <small>
              {entry.build.cls} ({specLabel(entry.build.cls, entry.build.spec)})
            </small>
          )}
        </span>
        {filledLoadout(entry.build, kind) ? (
          <PresetDetails b={entry.build} kind={kind} mode="library" quotes={quotes} />
        ) : (
          <span className="gl-preview-empty">
            No {kind === 'addons' ? 'Addons' : kind === 'crystals' ? 'Crystals' : 'Buffs'}
          </span>
        )}
        {kind === 'addons' && (
          <img className="gl-saved-emblem" alt="" src={classEmblemUrl(entry.build.cls)} width={25} height={25} />
        )}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="gl-handle"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={'Move ' + entry.build.name}
      >
        <GripVertical size={16} />
      </Button>
    </div>
  )
}

type Confirm = { title: string; description: string; label: string; run: () => void }
function PresetManager({
  kind,
  editor: Editor,
  initial,
  startInLibrary,
  restored,
  suspend,
  takeDraft,
  shelf,
  persist,
  equip,
  quotes,
  close,
}: ManagerProps) {
  const planner = usePlanner()
  const { b, library } = planner
  const mobile = useSingleColumn()
  const [panel, setPanel] = useState(mobile && startInLibrary ? 'Presets' : 'Edit')
  const [entry, select] = useState(initial)
  const [draft, setDraft] = useState(() => draftLoadout(b, restored ?? initial.build, kind, true))
  const [dirty, setDirty] = useState(!!restored)
  const [confirm, ask] = useState<Confirm>()
  const [exporting, setExporting] = useState(false)
  const [transfer, setTransfer] = useState<'import' | 'export'>()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const move = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const a = shelf.entries.findIndex((e) => e.id === active.id),
      z = shelf.entries.findIndex((e) => e.id === over.id)
    if (a >= 0 && z >= 0) persist({ ...shelf, entries: arrayMove(shelf.entries, a, z) })
  }
  const guard = (run: () => void) => {
    if (!dirty) {
      run()
      return
    }
    ask({
      title: 'Discard your edits?',
      description: 'The equipped build and your saved presets will stay as they are.',
      label: 'Discard edits',
      run,
    })
  }
  const switchEntry = (e: LoadoutEntry, isNew = false, resume?: Build) => {
    setPanel('Edit')
    select(e)
    setDraft(draftLoadout(b, resume ?? e.build, kind, true))
    setDirty(isNew || !!resume)
  }
  const create = (source?: Build) => {
    if (shelf.entries.length >= loadoutLimit) {
      toast.error(fullMessage)
      return
    }
    const build = source ?? { ...blankLoadout(b, kind), name: 'Preset #' + (shelf.entries.length + 1) }
    switchEntry({ id: newId, build }, !!source)
  }
  const edit = (patch: Partial<Build>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
    setDirty(true)
    return true
  }
  const ready = compatible(b, draft, kind)
  const changesUnlocks =
    kind === 'crystals' &&
    (draft.unlocks.heart !== b.unlocks.heart ||
      draft.unlocks.quest !== b.unlocks.quest ||
      draft.unlocks.outfit !== b.unlocks.outfit)
  const isSaved = shelf.entries.some((e) => e.id === entry.id)
  const models = library.builds.some((other) => other.id === b.id) ? library.builds : [...library.builds, b]
  const linked = models.filter((other) => linkedLoadout(shelf, other, kind)?.id === entry.id)
  const linkedHere = linked.some((other) => other.id === b.id)
  const targets = linked.filter((other) => other.id !== b.id && compatible(other, draft, kind))
  const replacement = shelf.entries.find((other) => other.id !== entry.id && compatible(b, other.build, kind))
  const title = loadoutNames[kind] + ' presets'
  const icon = presetIcon(kind)
  const name = draft.name.trim()
  const validated = () => {
    if (!name) {
      toast.error('Enter a preset name.')
      return
    }
    const doc = publicDocumentFor({ ...draft, name }, kind)
    if (!readDocument(doc)) {
      toast.error('Check the name, items and effects in this preset.')
      return
    }
    return doc
  }
  const save = (apply: boolean) => {
    if (!validated()) return
    const clean = { ...draft, name }
    const next = upsertLoadout(shelf, entry.id, clean)
    if (!next) {
      toast.error(fullMessage)
      return
    }
    const saved = next.entries.find((e) => e.id === entry.id) ?? next.entries.at(-1)!
    if (ready ? !equip(saved, next, entry.id) : !persist(next)) return
    if (apply) close()
    else switchEntry(saved)
    const updated = targets.length + Number(ready)
    const message = updated > 1 ? name + ' updated on ' + updated + ' builds' : name + (apply ? ' equipped' : ' saved')
    toast.success(planner.previewShelves ? 'Comparison only · ' + message : message, {
      id: 'gear-preset-change',
    })
  }
  const remove = () =>
    ask({
      title: 'Delete ' + entry.build.name + '?',
      description: [
        linked.length
          ? 'This removes the preset from ' + linked.length + ' linked build' + (linked.length === 1 ? '' : 's') + '.'
          : 'The saved preset will be removed.',
        linkedHere && replacement ? 'This build will switch to ' + replacement.build.name + '.' : '',
      ]
        .filter(Boolean)
        .join(' '),
      label: 'Delete preset',
      run: () => {
        const next = removeLoadout(shelf, entry.id)
        if (linkedHere ? !equip(replacement, next) : !persist(next)) return
        const other = replacement ?? next.entries[0]
        if (other) switchEntry(other)
        else close()
      },
    })
  const exportPng = async () => {
    if (!validated()) return
    setExporting(true)
    try {
      const { exportLoadout } = await import('./loadoutImage')
      await exportLoadout({ ...draft, name }, kind)
    } catch {
      toast.error('Unable to create the preset image.')
    } finally {
      setExporting(false)
    }
  }
  const availableBuilds = library.builds.filter((other) => filledLoadout(other, kind))
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) {
          if (dirty) suspend(entry, draft)
          else close()
        }
      }}
      title={title}
      className={clsx('gl-manager', 'gl-manager-' + kind)}
    >
      <div className="gl-manager-grid" data-panel={mobile ? panel : undefined}>
        <aside className="gl-library">
          <div className="gl-between gl-caption">
            <span className="gl-row">
              <img src={icon} width={24} height={24} alt="" />
              {title}
            </span>
            <span>
              {shelf.entries.length} / {loadoutLimit}
            </span>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
            <SortableContext items={shelf.entries.map((e) => e.id)} strategy={verticalListSortingStrategy}>
              <div className="gl-presets">
                {shelf.entries.map((e) => (
                  <SavedPresetRow
                    key={e.id}
                    entry={e}
                    kind={kind}
                    quotes={quotes}
                    active={entry.id === e.id}
                    onSelect={() => {
                      if (e.id === entry.id) setPanel('Edit')
                      else
                        guard(() => {
                          if (compatible(b, e.build, kind) && !equip(e, shelf)) return
                          switchEntry(e, false, takeDraft(e)?.draft)
                        })
                    }}
                  />
                ))}
                {!shelf.entries.length && <p className="muted">Create a preset or import one from a file.</p>}
              </div>
            </SortableContext>
          </DndContext>
          {!!availableBuilds.length && (
            <Select
              value=""
              placeholder="Copy from a build"
              aria-label="Copy from a build"
              options={availableBuilds.map((o) => ({ value: o.id, label: o.name }))}
              onChange={(v) => guard(() => create(availableBuilds.find((o) => o.id === v)))}
            />
          )}
          <div className="gl-preset-actions">
            <Button size="sm" onClick={() => guard(() => create())}>
              <Plus size={15} />
              Create New
            </Button>
            <Button size="sm" onClick={() => setTransfer('import')}>
              <Upload size={14} />
              Import
            </Button>
          </div>
        </aside>
        <section className="gl-edit">
          <div className="gl-edit-tools">
            <div className="gl-preset-name">
              <Input
                aria-label="Preset name"
                placeholder="Preset name"
                value={draft.name}
                onChange={(e) => edit({ name: e.target.value })}
                maxLength={100}
              />
              <small aria-hidden>{100 - draft.name.length}</small>
            </div>
            <div className="gl-row">
              <Button
                size="sm"
                title="Export preset code or JSON"
                onClick={() => {
                  if (validated()) setTransfer('export')
                }}
              >
                <Download size={15} />
                Export
              </Button>
              <Tip text="Save as image">
                <Button variant="ghost" size="icon" loading={exporting} onClick={exportPng} aria-label="Save as image">
                  <ImageDown size={16} />
                </Button>
              </Tip>
              <Tip text="Duplicate preset">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Duplicate preset"
                  onClick={() => create({ ...draft, name: name.slice(0, 93) + ' · copy' })}
                >
                  <Copy size={16} />
                </Button>
              </Tip>
              <Tip text="Delete preset">
                <Button variant="ghost" size="icon" aria-label="Delete preset" disabled={!isSaved} onClick={remove}>
                  <Trash2 size={16} />
                </Button>
              </Tip>
            </div>
          </div>
          <div className="gl-editor-scroll">
            <Planner.Provider value={{ ...planner, part: kind, b: draft, summary: calculate(draft), change: edit }}>
              <DraftPreset.Provider value={entry.id}>
                <Editor key={entry.id} />
              </DraftPreset.Provider>
            </Planner.Provider>
          </div>
          <div className="gl-edit-footer">
            {changesUnlocks && (
              <div className="gl-between gl-unlock-warning">
                <small>Equipping will also change socket unlocks.</small>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => edit({ unlocks: presetUnlocks(b.unlocks, draft.unlocks, draft.crystals) })}
                >
                  Use build unlocks
                </Button>
              </div>
            )}
            <Button variant="ghost" size="sm" onClick={() => guard(close)}>
              Cancel
            </Button>
            {planner.previewShelves && <small className="gl-comparison-note">Comparison only</small>}
            {!ready && <small className="muted">Equip on a matching class.</small>}
            {!!targets.length && (
              <Tip text={targets.map((x) => x.name).join(' · ')}>
                <small tabIndex={0} className="gl-linked-notice">
                  Also updates {targets.length} linked build{targets.length === 1 ? '' : 's'}
                </small>
              </Tip>
            )}
            <span className="gl-row">
              <Button size="sm" disabled={!name || (!dirty && isSaved)} onClick={() => save(false)}>
                Save
              </Button>
              <Button variant="primary" size="sm" disabled={!ready || !name} onClick={() => save(true)}>
                Save &amp; equip
              </Button>
            </span>
          </div>
        </section>
      </div>
      {mobile && (
        <ToggleGroup.Root
          type="single"
          className="gl-manager-nav"
          aria-label="Preset panels"
          value={panel}
          onValueChange={(v) => {
            if (v) setPanel(v)
          }}
        >
          <ToggleGroup.Item value="Presets">
            <Layers size={18} />
            Presets
          </ToggleGroup.Item>
          <ToggleGroup.Item value="Edit">
            <Pencil size={18} />
            Edit
          </ToggleGroup.Item>
          {kind !== 'addons' && (
            <ToggleGroup.Item value="Stats">
              <ChartNoAxesColumn size={18} />
              Stats
            </ToggleGroup.Item>
          )}
        </ToggleGroup.Root>
      )}
      {transfer === 'import' && (
        <ImportPreset
          kind={kind}
          build={b}
          close={() => setTransfer(undefined)}
          review={(build) => {
            setTransfer(undefined)
            guard(() => create(build))
          }}
        />
      )}
      {transfer === 'export' && (
        <ExportPreset kind={kind} build={{ ...draft, name }} close={() => setTransfer(undefined)} />
      )}
      {confirm && (
        <Modal open onOpenChange={(v) => !v && ask(undefined)} title={confirm.title} description={confirm.description}>
          <div className="gear-actions">
            <Button onClick={() => ask(undefined)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                ask(undefined)
                confirm.run()
              }}
            >
              {confirm.label}
            </Button>
          </div>
        </Modal>
      )}
    </Modal>
  )
}

export function loadoutStats(b: Build, kind: LoadoutKind): Stats {
  switch (kind) {
    case 'crystals':
      return crystalEffects(activeCrystals(b.crystals, b.gear, b.unlocks))
    case 'consumables':
      return buffEffects(b.session.ids)
    case 'addons':
      return addonEffects(b.addons, b.level).stats
  }
}

// Some concrete game effects have no numeric field in the stat model.
// Keep them visible without folding them into an unrelated bonus.
function detailRows(b: Build, kind: LoadoutKind) {
  const ids =
    kind === 'crystals' ? activeCrystals(b.crystals, b.gear, b.unlocks) : kind === 'consumables' ? b.session.ids : []
  return [...new Set(ids)].flatMap((id) => {
    const item = kind === 'crystals' ? crystalById.get(id) : buffById.get(id)
    if (!item?.detail) return []
    return [
      {
        id,
        name: 'minutes' in item ? buffLabel(item) : item.name,
        detail: item.detail,
        count: ids.filter((n) => n === id).length,
      },
    ]
  })
}
function DetailRows({ rows }: { rows: ReturnType<typeof detailRows> }) {
  return (
    <>
      {rows.map((row) => (
        <div key={row.id} className="gl-effect-note">
          <small>
            {row.name}
            {row.count > 1 && ' ×' + row.count}
          </small>
          <span>{row.detail}</span>
        </div>
      ))}
    </>
  )
}
export function LoadoutTotals({ kind }: { kind: LoadoutKind }) {
  const { b } = usePlanner()
  const stats = loadoutStats(b, kind)
  const rows = detailRows(b, kind)
  return (
    <>
      {(entries(stats).length > 0 || rows.length === 0) && <StatRows stats={stats} />}
      <DetailRows rows={rows} />
    </>
  )
}

export function PresetCost({
  label,
  value,
  missing,
  count,
  pending = false,
  children,
}: {
  label: string
  value: string
  missing: number
  count: number
  pending?: boolean
  children: ReactNode
}) {
  return (
    <Collapsible.Root className="gl-box gl-price-box gl-cost">
      <Collapsible.Trigger asChild>
        <Button variant="ghost" aria-label={label + ' · ' + value} className="gl-cost-toggle">
          <span className="gl-caption">{label}</span>
          <strong aria-busy={pending}>{value}</strong>
          <ChevronDown size={16} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="gl-cost-details">
        {pending ? (
          <small className="muted">Loading market prices…</small>
        ) : (
          <small className={missing ? 'gl-warning' : 'muted'}>
            {count - missing} / {count} priced{missing ? ' · Missing quotes excluded' : ''}
          </small>
        )}
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

export function LoadoutStats({
  kind,
  children,
  quotes,
  loading,
}: {
  kind: PricedPreset
  children?: ReactNode
  quotes: PriceMap
  loading?: boolean
}) {
  const { b } = usePlanner()
  const [shelf] = useShelf(kind, b)
  const [query, search] = useState('')
  const [compare, setCompare] = useState('')
  const [open, show] = useState(false)
  const currentId = useContext(DraftPreset)
  const candidates = shelf.entries.filter((e) => e.id !== currentId && compatible(b, e.build, kind))
  const other = candidates.find((e) => e.id === compare)
  const stats = loadoutStats(b, kind)
  const notes = detailRows(b, kind)
  const shown = notes.filter((r) => matches(query, r.name, r.detail))
  const prior = other && loadoutStats(draftLoadout(b, other.build, kind), kind)
  const sections = pairedStats(stats, prior ?? {})
    .map((group) => ({ ...group, rows: group.rows.filter((row) => matches(query, group.name, row.label)) }))
    .filter((g) => g.rows.length)
  const saved = shelf.entries.find((e) => e.id === currentId)
  const changed = saved && (!sameLoadout(b, saved.build, kind) || b.name !== saved.build.name)
  const primary = { id: ':draft', build: { ...b, name: b.name.trim() || 'Unnamed preset' } }
  const options = [primary, ...candidates]
  if (changed) options.push({ ...saved, build: { ...saved.build, name: saved.build.name + ' (saved)' } })
  return (
    <aside className="gl-effects">
      {children}
      <div className={clsx('gl-compare-actions', other && 'is-active')}>
        <Button
          disabled={options.length < 2}
          onClick={() => show(true)}
          title={options.length < 2 ? 'Create or edit a second preset to compare' : undefined}
        >
          <ArrowLeftRight size={15} />
          Compare Presets
        </Button>
        <Select
          value={other?.id ?? ''}
          disabled={!candidates.length}
          aria-label="Compare presets"
          onChange={setCompare}
          options={[
            { value: '', label: 'No inline comparison' },
            ...candidates.map((e) => ({ label: e.build.name, value: e.id })),
          ]}
        />
      </div>
      {open && options.length > 1 && (
        <PresetComparison
          kind={kind}
          entries={options}
          initial={[primary.id, other?.id ?? options[1].id]}
          current={primary.id}
          target={b}
          quotes={quotes}
          loading={loading}
          close={() => show(false)}
        />
      )}
      {other && (
        <div className="gl-between gl-quick-compare">
          <span>Compared with {other.build.name}</span>
          <Button size="sm" variant="ghost" onClick={() => setCompare('')}>
            Clear
          </Button>
        </div>
      )}
      <SearchBox placeholder="Search for Stats" value={query} onChange={search} />
      <div className="gl-stat-table">
        {sections.map(({ name, rows }) => (
          <section className="gl-stat-section" key={name}>
            <div className="gl-caption gl-between">
              <span>{name}</span>
              {other && <span>Difference</span>}
            </div>
            {rows.map(({ key, label, value, unit, diff }) => (
              <div className="gl-stat" key={key}>
                <span>{label}</span>
                <b>{formatStat(value, unit)}</b>
                {other && (
                  <small
                    title={'Compared with ' + other.build.name}
                    className={diff > 0 ? 'gear-positive' : diff < 0 ? 'gear-negative' : 'muted'}
                  >
                    {diff ? (diff > 0 ? '+' : '') + formatStat(diff, unit) : '—'}
                  </small>
                )}
              </div>
            ))}
          </section>
        ))}
        <DetailRows rows={shown} />
        {!sections.length && !shown.length && (query || filledLoadout(b, kind)) && (
          <p className="gl-preview-empty">
            {entries(stats).length || notes.length ? 'No matching stats' : 'No active effects'}
          </p>
        )}
      </div>
      <Button asChild size="sm" variant="ghost">
        <Link to={partPaths[kind]} target="_blank" rel="noopener noreferrer">
          Full planner
          <ExternalLink size={14} />
        </Link>
      </Button>
    </aside>
  )
}
