import { useMemo, useRef, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ToggleGroup, Switch } from 'radix-ui'
import { FaXmark, FaPlus, FaCheck } from 'react-icons/fa6'
import { Input } from '@/components/ui'
import { customDropLimit, planSpot, type CustomSpot } from '../community'
import { useGrind } from '../state'
import { Action, ItemArt, Tip } from './controls'
import { dropChoices, matchDrop } from './DropSearch'
import { categoryName, lifeCategories, editableItems, makeLifeSpot, suggested } from './discovery'
import { GradedDrop } from './Prices'
import { GroupIcon } from './Navigation'
import { spotGroups, type TrackerDrop } from './locations'

export function CategoryIcon({ category }: { category: string }) {
  const group = spotGroups.life.find((g) => g.label === category)
  return <GroupIcon glyph={group?.glyph ?? 'custom'} />
}
function SortableDrop({ item, index, remove }: { item: TrackerDrop; index: number; remove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.key })
  return (
    <div
      ref={setNodeRef}
      className="gt-order-drop"
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 1 }}
    >
      <Tip text={item.name + (index === 0 ? ' · Spot icon' : '')}>
        <button type="button" className="gt-drag-drop" {...attributes} {...listeners} aria-label={'Move ' + item.name}>
          <GradedDrop item={item} size={42} />
        </button>
      </Tip>
      <button type="button" className="gt-drop-remove" aria-label={'Delete ' + item.name} onClick={remove}>
        <FaXmark />
      </button>
    </div>
  )
}
type Props = {
  library: CustomSpot[]
  edit?: CustomSpot
  dirty: (active: boolean) => void
  commit: (result: ReturnType<typeof planSpot>) => void
  cancel: () => void
}
export default function CreateSpot({ library, edit, dirty, commit, cancel }: Props) {
  const { region } = useGrind()
  const [name, rename] = useState(edit?.name ?? '')
  const [category, choose] = useState(edit?.territory || lifeCategories[0])
  const [items, setItems] = useState(() => (edit ? editableItems(edit) : ([] as TrackerDrop[])))
  const [text, search] = useState('')
  const [discover, offer] = useState(!!edit?.offerDiscovery)
  const [error, warn] = useState('')
  const searchField = useRef<HTMLInputElement>(null)
  const dragging = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const options = useMemo(() => {
    const first = suggested[category] ?? []
    const choices = [...new Map([...first, ...dropChoices].map((d) => [d.key, d])).values()]
    return text.trim() ? choices.filter((d) => matchDrop(d, text)) : choices
  }, [text, category])
  const [limit, more] = useState(90)
  const maxLength = Math.max(79, edit?.name.length ?? 0)
  const hasData = !!(items.length || name || category !== lifeCategories[0] || discover)
  function change() {
    dirty(true)
    warn('')
  }
  function toggle(item: TrackerDrop) {
    const active = items.some((i) => i.key === item.key)
    if (!active && items.length >= customDropLimit) {
      warn('Choose up to ' + customDropLimit + ' items.')
      return
    }
    setItems(active ? items.filter((i) => i.key !== item.key) : [...items, item])
    change()
  }
  function save() {
    if (!name.trim()) {
      warn('Enter a spot name.')
      return
    }
    if (!items.length) {
      warn('Choose at least one item.')
      return
    }
    const draft = makeLifeSpot(name, category, items, edit)
    const result = planSpot(library, region, draft, {
      edit,
      trackerColumns: items.map((i) => i.key),
      offerDiscovery: discover,
    })
    if (!result.ok) {
      warn(result.error)
      return
    }
    commit(result)
  }
  function reset() {
    if (edit) {
      cancel()
      return
    }
    rename('')
    choose(lifeCategories[0])
    setItems([])
    search('')
    offer(false)
    warn('')
    dirty(false)
  }
  return (
    <div className="gt-create-body">
      <section className="gt-create-options">
        <Input
          ref={searchField}
          placeholder="Search items"
          aria-label="Search items"
          value={text}
          onChange={(e) => {
            search(e.target.value)
            more(90)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && options.length && !e.nativeEvent.isComposing) {
              e.preventDefault()
              toggle(options[0])
              search('')
              more(90)
            }
          }}
        />
        <p>The items that other users pick most for this category come first. Press Enter to add the top result.</p>
        <div
          className="gt-create-scroll"
          key={category + text}
          onScroll={(e) => {
            const el = e.currentTarget
            if (el.scrollTop + el.clientHeight + 150 >= el.scrollHeight && limit < options.length) more((v) => v + 90)
          }}
        >
          <div className="gt-create-grid">
            {options.slice(0, limit).map((item) => {
              const active = items.some((d) => d.key === item.key)
              return (
                <button
                  type="button"
                  key={item.key}
                  aria-pressed={active}
                  onClick={() => toggle(item)}
                  title={item.name}
                >
                  <GradedDrop item={item} size={32} />
                  <span className="gt-grade" data-grade={item.grade}>
                    {item.name}
                  </span>
                  {active ? <FaCheck /> : <FaPlus />}
                </button>
              )
            })}
          </div>
          {limit < options.length && (
            <Action small onClick={() => more((v) => v + 90)}>
              Show more items
            </Action>
          )}
          {!options.length && <p>No items found</p>}
        </div>
      </section>
      <section className="gt-create-settings">
        <div>
          <label>
            <span className="gt-custom-label">Spot name</span>
            <span className="gt-name-field">
              <Input
                aria-label="Spot name"
                value={name}
                onChange={(e) => {
                  rename(e.target.value)
                  change()
                }}
                maxLength={maxLength}
              />
              <small>{maxLength - name.length}</small>
            </span>
          </label>
          <div>
            <h3 className="gt-custom-label">Category</h3>
            <ToggleGroup.Root
              type="single"
              className="gt-create-categories"
              aria-label="Spot category"
              value={category}
              onValueChange={(v) => {
                if (v) {
                  choose(v)
                  more(90)
                  change()
                }
              }}
            >
              {[...new Set([...lifeCategories, category])].map((c) => (
                <ToggleGroup.Item key={c} value={c}>
                  <CategoryIcon category={c} />
                  {categoryName(c)}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
          </div>
          <div className="gt-create-chosen">
            <div>
              <h3 className="gt-custom-label">
                Items <span className="gt-bad">({items.length})</span>
              </h3>
              {!!items.length && (
                <button
                  type="button"
                  onClick={() => {
                    setItems([])
                    change()
                  }}
                >
                  Remove all
                </button>
              )}
            </div>
            {items.length ? (
              <>
                <DndContext
                  sensors={dragging}
                  collisionDetection={closestCenter}
                  onDragEnd={({ active, over }) => {
                    if (over && over.id !== active.id) {
                      setItems((prev) =>
                        arrayMove(
                          prev,
                          prev.findIndex((d) => d.key === active.id),
                          prev.findIndex((d) => d.key === over.id),
                        ),
                      )
                      change()
                    }
                  }}
                >
                  <SortableContext items={items.map((i) => i.key)} strategy={rectSortingStrategy}>
                    <div className="gt-arrange">
                      {items.map((item, index) => (
                        <SortableDrop key={item.key} item={item} index={index} remove={() => toggle(item)} />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
                <p>Drag the items to sort them. The first item is the icon of the spot.</p>
              </>
            ) : (
              <p className="gt-choose-hint">Click an item in the list to add it.</p>
            )}
          </div>
          {!edit?.sourceId && !edit?.publicationId && (
            <div className="gt-discover-opt">
              <label>
                <Switch.Root
                  className="gt-switch"
                  aria-label="Show in Discover"
                  checked={discover}
                  onCheckedChange={(v) => {
                    offer(v)
                    change()
                  }}
                >
                  <Switch.Thumb>{discover ? <FaCheck /> : <FaXmark />}</Switch.Thumb>
                </Switch.Root>
                Show in Discover
              </label>
              <p>
                After two sessions you can review this spot and publish it for other players. Your sessions stay
                private.
              </p>
            </div>
          )}
        </div>
        <footer>
          {error && (
            <p className="gt-bad" role="alert">
              {error}
            </p>
          )}
          <div className="gt-inline">
            {(edit || hasData) && <Action onClick={reset}>{edit ? 'Cancel' : 'Start over'}</Action>}
            <Action tone="green" onClick={save}>
              {edit ? 'Save changes' : 'Save'}
            </Action>
          </div>
        </footer>
      </section>
    </div>
  )
}
