import { specLabel, characterOptions, preferredSpec, plannerClassOrder, type Spec } from './character'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { slug } from '@/features/looks/patchData'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { usePlannerSortable } from './usePlannerDrag'
import {
  Archive,
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  GripVertical,
  LockKeyhole,
  Search,
  Trash2,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { Button, Input, Modal, Select, Switch } from '@/components/ui'
import { classImage } from '@/lib/classes'
import {
  addonEffects, addonKey,
  addonTemplates,
  applyAddonTemplate,
  availableSkills,
  blankAddon,
  editAddon,
  effectDuration,
  effectTier,
  effects,
  legacyEffects,
  skillTier,
  type Addon,
} from './addons'
import { findSkill, searchSkills } from './skillCatalog'
import { SkillEvidence, SkillPicker, SkillReference } from './SkillPicker'
import { describe } from './stats'
import { Hint, Numeric, Source, StatRows, TitleRow, options, usePlanner } from './shared'
import { LoadoutPanel } from './LoadoutPanel'
import { SkillIcon } from './LoadoutIcons'
import { AddonPicker, AddonEffect, effectText } from './AddonPicker'
import { withClass, withSpecialization } from './build'
import { classEmblemUrl } from './itemArtwork'
import { specializationAddons } from './loadoutArtwork'
const rowIds = ['row-1', 'row-2', 'row-3', 'row-4', 'row-5', 'row-6']
function SkillRow({ index }: { index: number }) {
  const { b, change } = usePlanner()
  const [advanced, setAdvanced] = useState(false)
  const [pickerQuery, setPickerQuery] = useState<string | null>(null)
  const pickerButton = useRef<HTMLButtonElement>(null)
  const closePicker = () => {
    setPickerQuery(null)
    requestAnimationFrame(() => pickerButton.current?.focus({ preventScroll: true }))
  }
  const current = b.addons[index]
  const taken = b.addons
    .filter((_, i) => i !== index)
    .map((a) => a.skill.toLowerCase().trim())
    .filter(Boolean)
  const hints = searchSkills(b.cls, b.spec)
  const duplicate = !!current.skill && b.addons.some((row,i)=>i!==index&&addonKey(row)===addonKey(current))
  const locked = index >= availableSkills(b.level)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = usePlannerSortable({
    id: rowIds[index],
  })
  const save = (patch: Partial<Addon>) => change({ addons: b.addons.toSpliced(index, 1, editAddon(current,patch)) })
  const selected = taken.map((name) => findSkill(b.cls, name))
  const skillSelect = hints.filter((skill) => !selected.includes(skill)).map((skill) => skill.name)
  return (
    <div
      ref={setNodeRef}
      className="gear-addon-row"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : 1,
        zIndex: isDragging ? 3 : undefined,
      }}
    >
      <div className="gear-between">
        <div className="gear-item-line">
          <Button
            variant="ghost"
            size="icon"
            className="gear-grip"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={'Move skill ' + (index + 1)}
          >
            <GripVertical size={17} />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Edit skill and effects ' + (index + 1)}
            aria-haspopup="dialog"
            onClick={() => setAdvanced(true)}
          >
            {current.skill ? (
              <SkillIcon cls={b.cls} skill={current.skill} size={28} />
            ) : (
              <SlidersHorizontal size={15} />
            )}
            Skill {index + 1}
          </Button>
          <small className={locked ? 'gear-highlight' : 'muted'}>
            {locked && <LockKeyhole size={12} />} Lv. {50 + index * 2}
          </small>
        </div>
        <div className="row">
          <Select
            aria-label={'Tier for skill ' + (index + 1)}
            value={String(current.tier)}
            options={[1, 2, 3].map((n) => ({ label: 'Tier ' + n, value: String(n) }))}
            onChange={(v) => save({ tier: +v })}
          />
          <Button
            size="icon"
            variant="ghost"
            aria-label={'Clear skill ' + (index + 1)}
            onClick={() => save(blankAddon())}
          >
            <Trash2 size={15} />
          </Button>
        </div>
      </div>
      <div className="gear-pair gear-skill-name">
        <Input
          aria-label={'Skill ' + (index + 1) + ' name'}
          placeholder="Enter skill name"
          value={current.skill}
          maxLength={80}
          onChange={(e) => save({ skill: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              setPickerQuery(current.skill.trim())
            }
          }}
        />
        <div className="gear-skill-actions">
          <Button
            size="sm"
            ref={pickerButton}
            onClick={() => setPickerQuery('')}
            aria-label={'Find skill ' + (index + 1)}
            aria-haspopup="dialog"
          >
            <Search size={15} aria-hidden />
            Find skill
          </Button>
          {!!hints.length && (
            <Select
              value=""
              placeholder="Suggestions"
              aria-label={'Suggestions for skill ' + (index + 1)}
              options={options(skillSelect)}
              disabled={!skillSelect.length}
              onChange={(skill) => save({ skill })}
            />
          )}
        </div>
      </div>
      {advanced && <AddonPicker index={index} close={() => setAdvanced(false)} />}
      {pickerQuery !== null && (
        <SkillPicker
          index={index}
          initialQuery={pickerQuery}
          close={closePicker}
          onPick={(skill) => {
            save({ skill })
            closePicker()
          }}
        />
      )}
      <SkillEvidence index={index} setTier={(tier) => save({ tier })} />
      {duplicate && (
        <small className="gear-negative">This skill is already in your rotation. Choose another skill.</small>
      )}
      {locked && <small className="muted">This slot becomes active at Lv. {50 + index * 2}.</small>}
      <div className="gear-fields">
        {current.effects.map((key, n) => {
          const values = [
            { value: '', label: 'Choose an effect' },
            ...effects.map((e) => ({
              label: describe(e.stats),
              value: e.key,
              disabled: current.effects[1 - n] === e.key,
            })),
          ]
          const duration = effectDuration(key, effectTier(current,n))
          return (
            <div className="gear-skill-effect" key={n}>
              <Select
                aria-label={'Skill ' + (index + 1) + ' effect ' + (n + 1)}
                value={key}
                options={values}
                onChange={(value) =>
                  save({ effects: n === 0 ? [value, current.effects[1]] : [current.effects[0], value] })
                }
              />
              {key && (
                <small className="muted">
                  {legacyEffects.has(key)
                    ? 'Legacy effect'
                    : duration
                      ? duration + 's · Tier ' + effectTier(current,n)
                      : key === 'bleeding'
                        ? 'Check duration'
                        : 'On hit'}
                </small>
              )}
            </div>
          )
        })}
      </div>
      <Collapsible.Root>
        <Collapsible.Trigger className="gear-inline-trigger">
          <ChevronDown size={14} />
          {current.note || 'Add timing or combo note'}
        </Collapsible.Trigger>
        <Collapsible.Content>
          <Input
            aria-label={'Skill ' + (index + 1) + ' rotation note'}
            className="gear-full"
            maxLength={150}
            value={current.note}
            placeholder="Duration, input or rotation position"
            onChange={(e) => save({ note: e.target.value })}
          />
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  )
}
export default function AddonsPage() {
  const { b, change, open, library } = usePlanner()
  const [seconds, setSeconds] = useState(8)
  const [reuse, setReuse] = useState(false)
  const [clear, setClear] = useState(false)
  const active = addonEffects(b.addons, b.level)
  const legacy = b.addons.some((row) => row.effects.some((key) => legacyEffects.has(key)))
  const available = availableSkills(b.level)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const move = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    change({ addons: arrayMove(b.addons, rowIds.indexOf(String(active.id)), rowIds.indexOf(String(over.id))) })
  }
  return (
    <div className="gear-layout">
      <aside className="stack">
        <section className="panel gear-block">
          <div className="gear-item-line">
            <img className="gear-avatar" src={classImage(b.cls)} alt="" />
            <div>
              <h2>{b.cls}</h2>
              <small className="muted">
                {specLabel(b.cls, b.spec)} · Lv. {b.level}
              </small>
            </div>
          </div>
          <Link className="gear-source" to={'/patch-notes/' + slug(b.cls)}>
            {b.cls} patch notes <ArrowRight size={14} aria-hidden />
          </Link>
          <LoadoutPanel kind="addons" editor={AddonEditor} toolbar />
          <Switch
            label="Include on-hit effects in gear stats"
            checked={b.addonsOn}
            onChange={(addonsOn) => change({ addonsOn })}
          />
          <div className="gear-between">
            <h3>Effect coverage</h3>
            <span className="muted">{active.unique.length} unique</span>
          </div>
          <StatRows stats={active.stats} empty="Choose a skill and its on-hit effects." />
          {active.duplicates > 0 && (
            <Hint>
              {active.duplicates} repeated {active.duplicates === 1 ? 'effect' : 'effects'}. Each counts once. Equal
              durations refresh. Shorter effects wait for longer ones to expire.
            </Hint>
          )}
          <small className="muted">
            Assumes all selected effects are active at once. Unnamed, repeated and level-locked skills are excluded.
          </small>
          {legacy && (
            <Hint>
              PC Asia removed monster AP and human damage add-ons in{' '}
              <SkillReference id={7955}>July 2025</SkillReference>. Legacy values still count here for preset
              comparison.
            </Hint>
          )}
          {library.builds.length > 1 && (
            <Button size="sm" onClick={() => open('apply')}>
              <Archive size={15} />
              Load preset from build
            </Button>
          )}
        </section>
        <section className="panel gear-block">
          <TitleRow right={<b className="gear-highlight">Tier {skillTier(seconds, reuse)}</b>}>Tier lookup</TitleRow>
          <Numeric
            label="Max rank cooldown (seconds)"
            min={0}
            step={0.1}
            max={999}
            value={seconds}
            onChange={setSeconds}
          />
          <Switch checked={reuse} onChange={setReuse} label="Usable during cooldown" />
          <small className="muted">
            Use the max-rank Prime cooldown when available. Skills over 5s and below 13s are tier 2. At 13s or more,
            check whether you can reuse the skill during cooldown.
          </small>
          <div className="gear-between">
            <Source id={187}>Skill add-on rules</Source>
            <SkillReference id={5771}>Tier durations</SkillReference>
          </div>
        </section>
      </aside>
      <section className="panel gear-block">
        <TitleRow
          right={
            <Button variant="ghost" size="sm" onClick={() => setClear(true)}>
              Clear all
            </Button>
          }
        >
          Rotation · {available} / 6 unlocked
        </TitleRow>
        <div className="gear-between">
          <small className="muted">Drag the handle to reorder your skills.</small>
          <Select
            placeholder="Apply effect template"
            value=""
            aria-label="Apply effect template"
            options={options(Object.keys(addonTemplates))}
            onChange={(v) =>
              change(
                { addons: applyAddonTemplate(b.addons, v as keyof typeof addonTemplates) },
                'Effects applied. Check skill names and tiers.',
              )
            }
          />
        </div>
        <Hint>
          Find skills by specialization or type a name. PC Asia notes give dated examples. Estimated tiers and durations
          use the November 2023 rules. Verify eligibility and values with a Skill Instructor.
        </Hint>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
          <SortableContext items={rowIds} strategy={verticalListSortingStrategy}>
            <div className="gear-rotation">
              {rowIds.map((id, i) => (
                <SkillRow key={id} index={i} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </section>
      <Modal
        open={clear}
        onOpenChange={setClear}
        title="Clear the rotation?"
        description="All six skills, their effects and timing notes will be removed."
      >
        <div className="gear-actions">
          <Button onClick={() => setClear(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              change({ addons: b.addons.map(() => blankAddon()) })
              setClear(false)
            }}
          >
            Clear rotation
          </Button>
        </div>
      </Modal>
    </div>
  )
}

function CompactSkillRow({ index }: { index: number }) {
  const { b, change } = usePlanner()
  const [open, setOpen] = useState(false)
  const row = b.addons[index]
  const locked = index >= availableSkills(b.level)
  const duplicate = !!row.skill && b.addons.slice(0, index).some((r) => addonKey(r) === addonKey(row))
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = usePlannerSortable({ id: rowIds[index] })
  return (
    <div
      ref={setNodeRef}
      className="gl-rotation-row"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : 1,
        zIndex: isDragging ? 3 : undefined,
      }}
    >
      <Button
        size="icon"
        variant="ghost"
        className="gl-handle"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={'Move skill ' + (index + 1)}
      >
        <GripVertical size={16} />
      </Button>
      <Button
        variant="ghost"
        className="gl-rotation-choice"
        aria-label={'Edit skill ' + (index + 1) + (row.skill ? ' · ' + row.skill : '')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        onContextMenu={(e) => {
          if (row.skill) {
            e.preventDefault()
            change({ addons: b.addons.toSpliced(index, 1, blankAddon()) })
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault()
            change({ addons: b.addons.toSpliced(index, 1, blankAddon()) })
          }
        }}
      >
        {row.skill ? (
          <SkillIcon cls={b.cls} skill={row.skill} size={40} />
        ) : (
          <span className="gl-empty-skill">
            <Plus size={20} />
          </span>
        )}
        <span className="gl-rotation-name gl-choice-title">
          <strong>{row.skill || 'Skill Add-on Available'}</strong>
          {(row.skill || locked) && <small>
            {row.skill ? 'Tier ' + row.tier : ''}
            {locked && <> <LockKeyhole size={12} /> Lv. {50 + index * 2}</>}
          </small>}
          {duplicate && <small className="gear-negative">Repeated skill</small>}
        </span>
        <span className="gl-rotation-effects">
          {row.effects.map((key, i) => (
            <AddonEffect key={i} label={effectText(key, effectTier(row,i)) || (!row.skill ? '' : '–')} />
          ))}
          {row.note && <small>{row.note}</small>}
        </span>
        {row.skill ? <ArrowLeftRight size={16} /> : <Plus size={16} />}
      </Button>
      {open && <AddonPicker index={index} close={() => setOpen(false)} />}
    </div>
  )
}

export function AddonEditor() {
  const { b, change } = usePlanner()
  const [target, setTarget] = useState<{ cls: string; spec: Spec }>()
  const active = addonEffects(b.addons, b.level)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const move = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    change({ addons: arrayMove(b.addons, rowIds.indexOf(String(active.id)), rowIds.indexOf(String(over.id))) })
  }
  const styles = characterOptions(b.cls,b.spec)
  const updateStyle = (spec: Spec) => {
    if (b.spec===spec) return
    change({...withSpecialization(b,spec),addons:specializationAddons(b.cls,spec,b.addons)})
  }
  const chooseClass=(cls:string)=>{
    if (cls===b.cls)return
    const preferred=preferredSpec(cls)
    const spec=characterOptions(cls,preferred).length===1?preferred:b.spec
    setTarget({cls,spec})
  }
  const updateClass = (cls: string, spec: Spec) => {
    change({ ...withSpecialization(withClass(b,cls), spec), addonsOn: b.addonsOn })
    setTarget(undefined)
  }
  return (
    <div className="gl-addon-editor">
      <div className="gl-addon-class">
        <img src={classEmblemUrl(b.cls)} width={34} height={34} alt="" />
        <Select
          aria-label="Class"
          value={b.cls}
          onChange={chooseClass}
          options={options(plannerClassOrder)}
        />
        {styles.length>1&&<Select
          aria-label="Specialization"
          value={b.spec}
          onChange={(spec) => updateStyle(spec as Spec)}
          options={styles}
        />}
        <small className="muted">Lv. {b.level}</small>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
        <SortableContext items={rowIds} strategy={verticalListSortingStrategy}>
          <div className="gl-rotation">
            {rowIds.map((id, i) => (
              <CompactSkillRow index={i} key={id} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <Collapsible.Root className="gl-rotation-settings">
        <div className="gl-between">
        <Collapsible.Trigger asChild><Button size="sm" variant="ghost"><SlidersHorizontal size={13}/>Rotation options</Button></Collapsible.Trigger>
        <Switch label="Apply effects" checked={b.addonsOn} onChange={(addonsOn) => change({ addonsOn })} />
        </div>
        <Collapsible.Content className="gl-between gl-rotation-footer">
        <small className="muted">
          {active.unique.length} unique effects · {active.duplicates} repeated
        </small>
        <Select
          aria-label="Apply effect template"
          value=""
          placeholder="Apply effect template"
          options={options(Object.keys(addonTemplates))}
          onChange={(v) => change({ addons: applyAddonTemplate(b.addons, v as keyof typeof addonTemplates) })}
        />
      </Collapsible.Content>
      </Collapsible.Root>
      {b.addonsOn && <small className="muted">Stats include each active effect once, assuming they all apply at the same time.</small>}
      {active.unique.some((k) => legacyEffects.has(k)) && (
        <Hint>This rotation includes legacy effects. Check availability with a Skill Instructor.</Hint>
      )}
      {target && (
        <Modal
          open
          onOpenChange={(v) => !v && setTarget(undefined)}
          title={'Switch to ' + target.cls + ' · ' + specLabel(target.cls, target.spec) + '?'}
          description="Changing class clears this preset’s six skills, effects and timing notes. The equipped character stays the same."
        >
          <div className="gear-actions">
            <Button onClick={() => setTarget(undefined)}>Cancel</Button>
            <Button variant="danger" onClick={() => updateClass(target.cls, target.spec)}>
              Switch and clear
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
export function AddonPanel() {
  return <LoadoutPanel kind="addons" editor={AddonEditor} />
}
