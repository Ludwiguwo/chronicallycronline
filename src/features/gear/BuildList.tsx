import { useMemo, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensors,
  useSensor,
  type Announcements,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { usePlannerSortable } from './usePlannerDrag'
import { Copy, EllipsisVertical, GripVertical, Pencil, Plus, Settings, Shield, StickyNote, Trash2 } from 'lucide-react'
import { FaCheck, FaInfinity } from 'react-icons/fa6'
import NumberFlow from '@number-flow/react'
import { RadioGroup } from 'radix-ui'
import { Button, Check, Modal } from '@/components/ui'
import { useSaved } from '@/lib/state'
import {
  defaultBuildName,
  defaultDisplay,
  displayLabel,
  displayScores,
  species,
  stripMarker,
  type Display,
} from './buildDisplay'
import { calculate, maxBuilds, uniqueId, type Build } from './build'
import { gearGrade, pieceIcon, pieceByKey, pieceLabel } from './equipment'
import { ArtTile } from './GearWheel'
import { lifeScores, lifeSkill, lifeSkillUrl } from './lifeGear'
import { Menu, Tip, usePlanner } from './shared'
import { BuildRemoval } from './BuildRemoval'
import './builder.css'

function useDisplay() {
  return useSaved<Display>('gear.stat-display.v1', defaultDisplay)
}
export function BuildScore() {
  const { b, summary: s } = usePlanner()
  const [mode] = useDisplay()
  const scores = useMemo(() => displayScores(b, s, mode), [b, s, mode])
  return (
    <div className="gear-score gp-score" aria-label="Build stats">
      {scores.map((n, i) => {
        const marker = mode.score && i !== 3 ? stripMarker(n, i === 2) : null
        const label = ['AP', 'AAP', 'DP', 'Score'][i]
        return (
          <div key={i} title={typeof marker === 'number' ? 'Next bracket at ' + (marker + n) : label}>
            <span>{label}</span>
            <b>
              <NumberFlow value={n} locales="en-US" format={{ useGrouping: false }} />
              {typeof marker === 'number' && <sup>+{marker}</sup>}
              {marker === 'reached' && (
                <sup className="gp-reached" title="Bracket reached">
                  <FaCheck role="img" aria-label="Bracket reached" />
                </sup>
              )}
              {marker === 'maximum' && (
                <sup className="gp-maximum" title="Highest bracket reached">
                  <FaInfinity role="img" aria-label="Highest bracket reached" />
                </sup>
              )}
            </b>
          </div>
        )
      })}
    </div>
  )
}
function DisplayControls() {
  const [mode, set] = useDisplay()
  const [show, toggle] = useState(false)
  const value = mode.score ? 'score' : mode.adventure ? 'adventure' : mode.species
  const choose = (key: string) => {
    set({
      score: key === 'score',
      adventure: key === 'adventure',
      species: Object.hasOwn(species, key) ? (key as keyof typeof species) : 'none',
    })
    toggle(false)
  }
  const option = (key: string, name: string) => (
    <RadioGroup.Item
      key={key}
      value={key}
      data-kind={key}
      onClick={() => {
        if (key === value) toggle(false)
      }}
    >
      <span>
        <RadioGroup.Indicator />
      </span>
      {name}
    </RadioGroup.Item>
  )
  return (
    <>
      {!mode.score && <small className="gp-mode">{displayLabel(mode)} AP</small>}
      <Tip text="Show Gear Score">
        <Button
          className="gp-shield"
          aria-label="Show Gear Score"
          aria-pressed={mode.score}
          size="icon"
          onClick={() => choose('score')}
        >
          <Shield size={16} />
        </Button>
      </Tip>
      <Tip text="Stat Display Settings">
        <Button
          className="gp-display-trigger"
          aria-pressed={!mode.score}
          size="icon"
          aria-label="Stat Display Settings"
          onClick={() => toggle(true)}
        >
          <Settings size={16} />
        </Button>
      </Tip>
      <Modal open={show} onOpenChange={toggle} title="Stat Display Settings" className="gp-dialog gp-display-options">
        <RadioGroup.Root value={value} onValueChange={choose} className="gp-display-modes" aria-label="Stat display">
          {option('score', 'Gear Score')}
          <Check className="gp-total-label" label="Total Stats" checked disabled onChange={() => {}} />
          <div className="gp-display-detail">
            <small>Additional Stats</small>
            <Check label="Extra AP Against Monsters" checked disabled onChange={() => {}} />
            <small>Extra AP Against Species</small>
            {Object.entries(species).map(([key, label]) => option(key, label))}
          </div>
          <small>Other</small>
          {option('adventure', 'Adventure AP')}
        </RadioGroup.Root>
        <footer>
          <Button onClick={() => toggle(false)}>Close</Button>
        </footer>
      </Modal>
    </>
  )
}
type Props = { selectedId?: string; onPick?: (id: string) => void; temporary?: boolean; showCreate?: boolean }
function Row({
  build,
  selectedId,
  onPick,
  mode,
  requestDelete,
}: { build: Build; mode: Display; requestDelete: (id: string) => void } & Props) {
  const { b, library, pick, open, insert } = usePlanner()
  const active = (selectedId ?? b.id) === build.id
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } =
    usePlannerSortable({
      id: build.id,
      disabled: library.builds.length < 2,
    })
  const select = () => {
    if (!active) (onPick ?? pick)(build.id)
  }
  const summary = useMemo(() => calculate(build), [build])
  const life = build.kind === 'life'
  const skill = lifeSkill(build)
  const scores = life ? lifeScores(build, summary) : []
  const p = build.gear.main
  const item = pieceByKey.get(p?.key ?? '')
  const [ap, aap, dp, score] = useMemo(() => displayScores(build, summary, mode), [build, summary, mode])
  const manage = (op: 'rename' | 'copy' | 'delete') => {
    if (op === 'copy') {
      const name =
        build.name === defaultBuildName(library.builds, build.id) ? defaultBuildName(library.builds) : build.name
      insert({ ...build, id: uniqueId(), name }, build.id, true)
      return
    }
    if (op === 'delete') return requestDelete(build.id)
    if (build.id !== b.id) pick(build.id)
    open(op)
  }
  return (
    <div
      ref={setNodeRef}
      className="gp-build-row"
      data-active={active}
      data-mode={mode.score ? undefined : mode.adventure ? 'adventure' : mode.species}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined }}
    >
      {library.builds.length > 1 && (
        <Button
          ref={setActivatorNodeRef}
          aria-label={'Move ' + build.name}
          variant="ghost"
          size="icon"
          className="gp-order"
          onClick={select}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={18} />
        </Button>
      )}
      <Button className="gp-pick-build" variant="ghost" aria-pressed={active} onClick={select}>
        {life ? (
          <img className="gp-life-main" src={lifeSkillUrl(skill)} alt={skill} />
        ) : (
          <ArtTile
            id={p && pieceIcon(p, build.cls)}
            name={pieceLabel(p, build.cls)}
            slot="main"
            piece={p}
            grade={gearGrade(item, build.cls)}
          />
        )}
        <span className="gp-build-text">
          <b>
            {build.name}
            {build.notes && <StickyNote size={13} className="gp-row-note" aria-label="Has note" />}
            {life && <small className="gp-life-tag">Lifeskill</small>}
          </b>
          {life ? (
            scores.length > 0 && (
              <span className="gp-life-scores">
                {scores.slice(0, 3).map((row) => (
                  <span key={row.skill}>
                    <img src={lifeSkillUrl(row.skill)} alt={row.skill} />
                    {row.mastery}
                  </span>
                ))}
                {scores.length > 3 && <span>+{scores.length - 3}</span>}
              </span>
            )
          ) : (
            <span>
              <b>{ap}</b> AP <b>{aap}</b> AAP <b>{dp}</b> DP
            </span>
          )}
        </span>
        {!life && (
          <span className="gp-build-gs">
            <b>{score}</b> GS
          </span>
        )}
      </Button>
      <Menu
        label={'Manage ' + build.name}
        iconOnly
        items={[
          ...(onPick ? [] : [{ label: 'Rename', icon: <Pencil size={15} />, action: () => manage('rename') }]),
          {
            label: 'Clone',
            icon: <Copy size={15} />,
            action: () => manage('copy'),
            disabled: library.builds.length >= maxBuilds,
          },
          { label: 'Delete', icon: <Trash2 size={15} />, action: () => manage('delete'), danger: true },
        ]}
      >
        <EllipsisVertical size={16} />
      </Menu>
    </div>
  )
}
export function BuildList({ selectedId, onPick, temporary = false, showCreate = true }: Props = {}) {
  const { library, open, reorder } = usePlanner()
  const [mode] = useDisplay()
  const [deleting, requestDelete] = useState<string>()
  const [mouse, keyboard] = [
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  ]
  const sensors = useSensors(mouse, keyboard)
  const ids = library.builds.map((o) => o.id)
  const announcements = useMemo<Announcements>(() => {
    const name = (key: string | number) => library.builds.find((x) => x.id === key)?.name ?? 'Build'
    const position = (key: string | number) =>
      'position ' + (library.builds.findIndex((x) => x.id === key) + 1) + ' of ' + library.builds.length
    return {
      onDragStart: ({ active }) => 'Picked up ' + name(active.id) + '.',
      onDragOver: ({ active, over }) => (over ? name(active.id) + ' at ' + position(over.id) + '.' : undefined),
      onDragEnd: ({ active, over }) =>
        over ? name(active.id) + ' dropped at ' + position(over.id) + '.' : 'Move cancelled.',
      onDragCancel: () => 'Move cancelled.',
    }
  }, [library.builds])
  return (
    <div className="gp-builds">
      <div className="gp-builds-heading">
        <h3>Builds</h3>
        <span>
          ({ids.length}/{maxBuilds})
        </span>
        <DisplayControls />
      </div>
      <DndContext
        sensors={sensors}
        accessibility={{ announcements }}
        collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => {
          if (over && over.id !== active.id) reorder?.(String(active.id), String(over.id))
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="gp-build-rows">
            {library.builds.map((build) => (
              <Row
                key={build.id}
                build={build}
                mode={mode}
                selectedId={selectedId}
                onPick={onPick}
                requestDelete={requestDelete}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {showCreate && (
        <Button
          className="gp-create"
          aria-label="Create New Build"
          disabled={ids.length >= maxBuilds}
          onClick={() => open('new')}
        >
          <Plus size={18} />
          Create New Build
        </Button>
      )}
      {deleting && <BuildRemoval id={deleting} temporary={temporary} close={() => requestDelete(undefined)} />}
    </div>
  )
}
