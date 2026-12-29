import { createContext, useContext, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { RadioGroup, Collapsible } from 'radix-ui'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensors,
  useSensor,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  Gem,
  GripVertical,
  ImageDown,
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
import { silver } from '@/lib/format'
import { calculate, partPaths, type Build } from './build'
import { publicDocumentFor, readDocument } from './validation'
import { describe, entries, matches, type Stats } from './stats'
import {formatStat,presetStatGroups} from './railModel'
import { activeCrystals, crystalById, crystalEffects } from './crystals'
import { buffById, buffEffects, buffLabel, shopping, type PriceMap } from './consumables'
import { addonEffects, effectTier } from './addons'
import { effectText } from './addonEffects'
import { builderTabIcons, classEmblemUrl } from './itemArtwork'
import { specLabel } from './character'
import { fileName, download } from './imageCard'
import { usePrices } from './usePrices'
import { Planner, SearchBox, StatRows, Tip, usePlanner } from './shared'
import { BuffIcon, CrystalIcon, SkillIcon } from './LoadoutIcons'
import {
  activeLoadout,
  blankLoadout,
  currentId,
  draftLoadout,
  filledLoadout,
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

const DraftPreset = createContext<string|undefined>(undefined)
const glyphs = { crystals: Gem, consumables: FlaskConical, addons: Swords }
const storageKey = (kind: LoadoutKind) => 'gear.loadouts.' + kind + '.v1'
const fullMessage = 'You have 20 presets. Delete a preset to make room.'
function useShelf(kind: LoadoutKind, b: Build) {
  const [raw, setRaw] = useSaved<unknown>(storageKey(kind), null)
  const shelf = useMemo(() => readShelf(raw, kind, b), [raw, kind, b])
  return [shelf, (value: LoadoutShelf) => setRaw(saveShelf(value, kind))] as const
}
function compatible(b: Build, other: Build, kind: LoadoutKind) {
  return kind !== 'addons' || (b.cls === other.cls && b.spec === other.spec)
}
function useShelfPrices(kind: LoadoutKind, shelf: LoadoutShelf, b: Build) {
  const ids =
    kind === 'addons'
      ? []
      : [
          ...new Set(
            [b, ...shelf.entries.map((e) => e.build)]
              .flatMap((x) => (kind === 'crystals' ? x.crystals : x.session.ids))
              .filter((id) => id > 0),
          ),
        ]
  return usePrices({ basic: ids.sort((a, b) => a - b).join(','), variants: '' }).book.prices
}

function PresetDetails({
  kind,
  b,
  quotes,
  small = false,
}: {
  kind: LoadoutKind
  b: Build
  quotes: PriceMap
  small?: boolean
}) {
  const { b: active } = usePlanner()
  const size = small ? 28 : 42
  const items: { key: string; icon: ReactNode; tip: string }[] = []
  let total: ReactNode = null
  if (kind === 'crystals') {
    let value = 0,
      missing = 0
    for (const [i, id] of b.crystals.entries()) {
      const c = crystalById.get(id)
      if (!c) continue
      if (quotes[id] === undefined) missing++
      else value += quotes[id]
      items.push({
        key: String(i),
        icon: <CrystalIcon item={c} size={size} />,
        tip: [c.name, describe(c.stats), c.detail].filter(Boolean).join(' · '),
      })
    }
    if (items.length > missing)
      total = (
        <span className="gl-price" title={missing ? missing + ' crystals without prices' : 'Silver cost'}>
          {silver(value, true)}
          {missing ? '*' : ''}
        </span>
      )
  } else if (kind === 'consumables') {
    for (const id of b.session.ids) {
      const item = buffById.get(id)
      if (item)
        items.push({
          key: String(id),
          icon: <BuffIcon item={item} size={size} />,
          tip: [buffLabel(item), describe(item.stats), item.detail].filter(Boolean).join(' · '),
        })
    }
    const bill = shopping({ ...b.session, prices: active.session.prices }, quotes)
    total = items.length ? (
      <span className="gl-price" title={bill.missing ? bill.missing + ' items without prices' : 'Silver per hour'}>
        {bill.missing === items.length ? '—' : silver(bill.hourly, true) + (bill.missing ? '*' : '')}
        <span>/hr</span>
      </span>
    ) : null
  } else {
    for (const [i, row] of b.addons.entries())
      if (row.skill.trim()) {
        const details = row.effects.map((key,n) => effectText(key, effectTier(row,n))).filter(Boolean)
        items.push({
          key: String(i),
          icon: <SkillIcon cls={b.cls} skill={row.skill} size={size} />,
          tip: [row.skill, 'Tier ' + row.tier, ...details].join(' · '),
        })
      }
  }
  const count = items.length
  const label = kind === 'addons' ? 'skill' : kind === 'crystals' ? 'crystal' : 'buff'
  return (
    <span className={clsx('gl-preview', small && 'gl-preview-sm')}>
      <span className="gl-preview-art">
        {items.slice(0, small ? 4 : items.length).map(({ key, icon, tip }) => (
          <Tip text={tip} key={key}>
            <span className="gl-icon-wrap" {...(!small ? { tabIndex: 0 } : {})}>
              {icon}
            </span>
          </Tip>
        ))}
        {small && count > 4 && <span className="gl-more">+{count - 4}</span>}
      </span>
      {count ? (
        <span className="gl-preview-meta">
          {!small && kind === 'addons' && (
            <>
              {b.cls} ({specLabel(b.cls, b.spec)}) ·{' '}
            </>
          )}
          {(!small || !total) && (
            <>
              {count} {label}
              {count !== 1 ? 's' : ''}
            </>
          )}
          {!small && total && ' · '}
          {total}
        </span>
      ) : (
        !small && (
          <span className="gl-preview-empty">
            No {kind === 'addons' ? 'Addons' : kind === 'crystals' ? 'Crystals' : 'Buffs'}
          </span>
        )
      )}
    </span>
  )
}

type Props = { kind: LoadoutKind; editor: ComponentType; toolbar?: boolean }
export function LoadoutPanel({ kind, editor, toolbar = false }: Props) {
  const { b, change } = usePlanner()
  const [shelf, persist] = useShelf(kind, b)
  const selected = activeLoadout(shelf, b, kind)
  const all = selected?.id === currentId ? [selected, ...shelf.entries] : shelf.entries
  const [editing, setEditing] = useState<LoadoutEntry>()
  const prices = useShelfPrices(kind, shelf, b)
  const Glyph = glyphs[kind]
  const fresh = () => ({
    id: newId,
    build: { ...blankLoadout(b, kind), name: 'Preset #' + (shelf.entries.length + 1) },
  })
  const create = () => (shelf.entries.length >= loadoutLimit ? toast.error(fullMessage) : setEditing(fresh()))
  const open = () => setEditing(selected ?? all.find((e) => compatible(b, e.build, kind)) ?? all[0] ?? fresh())
  const equip = (entry?: LoadoutEntry, next = shelf, editingId?: string) => {
    if (entry?.id === currentId) return true
    if (selected?.id === currentId && filledLoadout(b, kind) && editingId !== currentId) {
      const snapshot = upsertLoadout(next, currentId, b)
      if (!snapshot) {
        toast.error('Save the current build preset or make room before switching.')
        return false
      }
      next = snapshot
    }
    const patch = loadoutPatch(b, entry?.build ?? blankLoadout(b, kind), kind, !!editingId)
    if (!patch) {
      toast.error('This skill preset needs the same class and specialization.')
      return false
    }
    const links = { ...next.links }
    if (entry) links[b.id] = entry.id
    else delete links[b.id]
    const unchanged = sameLoadout(b, { ...b, ...patch }, kind)
    if ((!unchanged || editingId || kind !== 'crystals') && !change(patch)) return false
    persist({ ...next, links })
    return true
  }
  const manager = editing && (
    <PresetManager
      key={b.id}
      kind={kind}
      editor={editor}
      initial={editing}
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
          Manage presets
        </Button>
        {manager}
      </>
    )
  return (
    <div className="gl-loadout" data-kind={kind}>
      {selected ? (
        <div className="gl-current">
          <div className="gl-between">
            <span className="gl-preset-title">
              <Glyph size={18} />
              <strong>{selected.build.name}</strong>
            </span>
            <div className="gl-row">
              <Button size="sm" onClick={() => setEditing(selected)}>
                <Pencil size={14} />
                Edit
              </Button>
              <Tip text="Unlink this preset">
                <Button size="icon" aria-label="Unlink preset" onClick={() => equip()}>
                  <Link2Off size={15} />
                </Button>
              </Tip>
            </div>
          </div>
          <PresetDetails b={b} kind={kind} quotes={prices} />
        </div>
      ) : (
        <div className="gl-none">
          <Glyph size={25} aria-hidden />
          <strong>No preset selected</strong>
          <span>Pick one of your presets below, or create a new one.</span>
        </div>
      )}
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
          const ready = compatible(b, entry.build, kind)
          return (
            <div key={entry.id} className={clsx('gl-radio-row', selected?.id === entry.id && 'is-selected')}>
              <RadioGroup.Item value={entry.id} aria-label={entry.build.name} disabled={!ready}>
                <span className="gl-radio">
                  <RadioGroup.Indicator />
                </span>
                <span className="gl-choice-title">
                  <strong>{entry.build.name}</strong>
                  {!ready && (
                    <small>
                      {entry.build.cls} · {specLabel(entry.build.cls, entry.build.spec)}
                    </small>
                  )}
                </span>
                <PresetDetails b={entry.build} kind={kind} small quotes={prices} />
              </RadioGroup.Item>
              <Tip text="Edit preset">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={'Edit ' + entry.build.name}
                  onClick={() => setEditing(entry)}
                >
                  <Pencil size={15} />
                </Button>
              </Tip>
            </div>
          )
        })}
      </RadioGroup.Root>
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
  shelf: LoadoutShelf
  persist: (shelf: LoadoutShelf) => void
  equip: (entry: LoadoutEntry | undefined, next: LoadoutShelf, editingId: string) => boolean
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
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entry.id })
  return (
    <div
      ref={setNodeRef}
      className={clsx('gl-saved-row', active && 'is-selected')}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : 1,
        zIndex: isDragging ? 3 : undefined,
      }}
    >
      <Button variant="ghost" aria-pressed={active} onClick={onSelect}>
        <span className="gl-saved-title"><strong>{entry.build.name}</strong>
        {kind === 'addons' && (
          <small>
            {entry.build.cls} ({specLabel(entry.build.cls, entry.build.spec)})
          </small>
        )}
        </span>
        {filledLoadout(entry.build, kind) ? (
          <PresetDetails b={entry.build} kind={kind} small quotes={quotes} />
        ) : (
          <span className="gl-preview-empty">
            No {kind === 'addons' ? 'Addons' : kind === 'crystals' ? 'Crystals' : 'Buffs'}
          </span>
        )}
        {kind === 'addons' && <img className="gl-saved-emblem" alt="" src={classEmblemUrl(entry.build.cls)} width={25} height={25}/>}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="gl-handle"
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
function PresetManager({ kind, editor: Editor, initial, shelf, persist, equip, quotes, close }: ManagerProps) {
  const planner = usePlanner()
  const { b, library } = planner
  const [entry, select] = useState(initial)
  const [draft, setDraft] = useState(() => draftLoadout(b, initial.build, kind, true))
  const [dirty, setDirty] = useState(false)
  const [confirm, ask] = useState<Confirm>()
  const [exporting, setExporting] = useState(false)
  const file = useRef<HTMLInputElement>(null)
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
  const switchEntry = (e: LoadoutEntry, isNew = false) => {
    select(e)
    setDraft(draftLoadout(b, e.build, kind, true))
    setDirty(isNew)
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
  const changesUnlocks = kind === 'crystals' && (
    draft.unlocks.heart !== b.unlocks.heart ||
    draft.unlocks.quest !== b.unlocks.quest ||
    draft.unlocks.outfit !== b.unlocks.outfit
  )
  const isSaved = shelf.entries.some((e) => e.id === entry.id)
  const title = loadoutNames[kind] + ' presets'
  const icon = builderTabIcons[kind === 'crystals' ? 'Crystals' : kind === 'addons' ? 'Addons' : 'Consumables']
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
    if (apply) {
      if (!equip(saved, next, entry.id)) return
      toast.success(name + ' equipped')
      close()
      return
    }
    persist(next)
    switchEntry(saved)
    toast.success(name + ' saved')
  }
  const remove = () =>
    ask({
      title: 'Delete ' + entry.build.name + '?',
      description: 'The saved preset will be removed. Equipped copies stay on their builds.',
      label: 'Delete preset',
      run: () => {
        const next = removeLoadout(shelf, entry.id)
        persist(next)
        const other = next.entries[0]
        if (other) switchEntry(other)
        else close()
      },
    })
  const importFile = async (value?: File) => {
    if (!value) return
    try {
      if (value.size > 450 * 1024) throw Error()
      const doc = readDocument(JSON.parse(await value.text()))
      if (!doc || doc.part !== kind) throw Error()
      guard(() => create(doc.build))
    } catch {
      toast.error('Choose an exported ' + loadoutNames[kind].toLowerCase() + ' preset JSON file.')
    }
  }
  const exportFile = () => {
    const doc = validated()
    if (doc)
      download(
        new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }),
        fileName(name) + '-' + kind + '.json',
      )
  }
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
      onOpenChange={(v) => !v && guard(close)}
      title={title}
      className={clsx('gl-manager', 'gl-manager-' + kind)}
    >
      <div className="gl-manager-grid">
        <aside className="gl-library">
          <div className="gl-between gl-caption">
            <span className="gl-row"><img src={icon} width={24} height={24} alt=""/>{title}</span>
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
                      if (e.id !== entry.id) guard(() => switchEntry(e))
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
            <Button size="sm" onClick={() => file.current?.click()}>
              <Upload size={14} />
              Import
            </Button>
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                void importFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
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
            <small aria-hidden>{100-draft.name.length}</small>
            </div>
            <div className="gl-row">
              <Button size="sm" title="Export public preset JSON" onClick={exportFile}>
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
              <DraftPreset.Provider value={entry.id}><Editor key={entry.id} /></DraftPreset.Provider>
            </Planner.Provider>
          </div>
          <div className="gl-edit-footer">
            {changesUnlocks && <div className="gl-between gl-unlock-warning">
              <small>Equipping will also change socket unlocks.</small>
              <Button variant="ghost" size="sm" onClick={()=>edit({unlocks:b.unlocks})}>Use build unlocks</Button>
            </div>}
            <Button variant="ghost" size="sm" onClick={() => guard(close)}>
              Cancel
            </Button>
            {!ready && <small className="muted">Equip on a matching class and specialization.</small>}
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

export function PresetCost({ label, value, missing, count, children }: { label:string, value:string, missing:number, count:number, children:ReactNode }) {
  return <Collapsible.Root className="gl-box gl-price-box gl-cost">
    <Collapsible.Trigger asChild>
      <Button variant="ghost" aria-label={label+' · '+value} className="gl-cost-toggle">
        <span className="gl-caption">{label}</span>
        <strong>{value}</strong><ChevronDown size={16}/>
      </Button>
    </Collapsible.Trigger>
    <Collapsible.Content className="gl-cost-details">
      <small className={missing?'gl-warning':'muted'}>{count-missing} / {count} priced{missing?' · Missing quotes excluded':''}</small>
      {children}
    </Collapsible.Content>
  </Collapsible.Root>
}

export function LoadoutStats({ kind, children }: { kind: LoadoutKind; children?: ReactNode }) {
  const { b } = usePlanner()
  const [shelf] = useShelf(kind, b)
  const [query, search] = useState('')
  const [compare, setCompare] = useState('')
  const currentId=useContext(DraftPreset)
  const candidates = shelf.entries.filter(e=>e.id!==currentId&&compatible(b,e.build,kind))
  const other = candidates.find((e) => e.id === compare)
  const stats = loadoutStats(b, kind)
  const notes = detailRows(b, kind)
  const shown = notes.filter((r) => matches(query, r.name, r.detail))
  const prior = other && loadoutStats(draftLoadout(b, other.build, kind), kind)
  const previous = prior ? presetStatGroups(prior) : []
  const current = presetStatGroups(stats)
  const sections=[...new Set([...current,...previous].map(group=>group.name))].flatMap(name=>{
    const activeRows=current.find(g=>g.name===name)?.rows??[]
    const priorRows=previous.find(g=>g.name===name)?.rows??[]
    const rows=[...new Set([...activeRows,...priorRows].map(row=>row.name))].filter(label=>matches(query,name,label)).map(label=>{
      const active=activeRows.find(r=>r.name===label),before=priorRows.find(r=>r.name===label)
      const value=active?.value??0
      return {label,value,unit:active?.unit??before?.unit??'',diff:Number((value-(before?.value??0)).toFixed(6))}
    })
    return rows.length?[{name,rows}]:[]
  })
  return (
    <aside className="gl-effects">
      {children}
      <Select
        value={other?.id??''}
        disabled={!candidates.length}
        aria-label="Compare presets"
        onChange={setCompare}
        options={[
          { value: '', label: 'Compare Presets' },
          ...candidates.map((e) => ({ label: e.build.name, value: e.id })),
        ]}
      />
      <SearchBox placeholder="Search for Stats" value={query} onChange={search} />
      <div className="gl-stat-table">
        {sections.map(({name,rows})=><section className="gl-stat-section" key={name}>
          <div className="gl-caption gl-between"><span>{name}</span>{other&&<span>Difference</span>}</div>
          {rows.map(({label,value,unit,diff})=>
            <div className="gl-stat" key={label}>
              <span>{label}</span>
              <b>{formatStat(value,unit)}</b>
              {other&&<small title={'Compared with '+other.build.name}
                className={diff > 0 ? 'gear-positive' : diff < 0 ? 'gear-negative' : 'muted'}>
                {diff ? (diff>0?'+':'')+formatStat(diff,unit) : '—'}
              </small>}
            </div>
          )}
        </section>)}
        <DetailRows rows={shown} />
        {!sections.length && !shown.length && (query||filledLoadout(b,kind)) && (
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
