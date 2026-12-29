import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { DndContext, PointerSensor, useSensor, useSensors, useDraggable } from '@dnd-kit/core'
import { Resizable } from 're-resizable'
import { ContextMenu } from 'radix-ui'
import { HexColorPicker } from 'react-colorful'
import {
  Check,
  ChevronDown,
  EyeOff,
  GripHorizontal,
  ImagePlus,
  Lock,
  LockOpen,
  MoveDiagonal2,
  Pin,
  PinOff,
  RotateCcw,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Select, Switch, Tabs } from '@/components/ui'
import { art } from '@/lib/feeds'
import { countdown } from '@/lib/format'
import { useWidth } from './Board'
import { TimerOptions } from './TimerWidgets'
import { RankOptions } from './LeagueWidget'
import { OverlaySettingsPanel, useOverlayWidgets, type Dashboard } from './Overlay'
import {
  canvasSize,
  geometry,
  movePanel,
  resizePanel,
  minPanel,
  overlayAccent,
  overlaySchema,
  setPanel,
  setVisibility,
  visibleWidgets,
  widgetNames,
  type OverlaySettings,
  type Widget,
  type Placement,
} from './overlay'
import './editor.css'

type Props = { metrics: Dashboard; initial: OverlaySettings; cancel: () => void; save: (v: OverlaySettings) => void }
type Adjust = (v: OverlaySettings) => void
const formats = [
  { value: 'list', label: 'Compact list' },
  { value: 'board', label: 'Board' },
]
const groups = [
  { value: 'none', label: 'Independent' },
  { value: 'one', label: 'Move with group 1' },
  { value: 'two', label: 'Move with group 2' },
  { value: 'three', label: 'Move with group 3' },
]
const resize = {
  top: false,
  left: false,
  right: true,
  bottom: true,
  topRight: false,
  bottomLeft: false,
  bottomRight: true,
  topLeft: false,
}
const directions: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function EditablePanel({
  item,
  selected,
  options,
  change,
  select,
  scale,
  children,
}: {
  item: Widget
  selected: boolean
  options: OverlaySettings
  change: Adjust
  select: () => void
  scale: number
  children: ReactNode
}) {
  const row = geometry(options, item)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item, disabled: row.locked })
  const last = visibleWidgets(options).length === 1
  const name = widgetNames[item]
  const lock = () => change(setPanel(options, item, { locked: !row.locked }))
  const hide = () => change(setVisibility(options, item, false))
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div
          ref={setNodeRef}
          className="cr-edit-frame"
          data-pinned={row.pinned}
          data-selected={selected}
          data-dragging={isDragging}
          onPointerDownCapture={select}
          onFocusCapture={select}
          style={{ left: row.x, top: row.y, '--gold': row.tint } as CSSProperties}
        >
          <Resizable
            enable={row.locked ? false : resize}
            size={{ width: row.width, height: row.height }}
            minWidth={minPanel.width}
            minHeight={minPanel.height}
            grid={options.snap ? [10, 10] : [1, 1]}
            scale={scale}
            maxWidth={canvasSize.width - row.x}
            maxHeight={canvasSize.height - row.y}
            className="cr-map-widget"
            style={{ borderRadius: options.radius }}
            handleClasses={{ bottomRight: 'cr-size-corner' }}
            handleComponent={{ bottomRight: <MoveDiagonal2 size={17} aria-label={'Resize ' + name} /> }}
            onResizeStop={(_, __, ___, d) => change(resizePanel(options, item, d.width, d.height))}
          >
            <div className="cr-map-title">
              <Button
                size="sm"
                variant="ghost"
                {...attributes}
                {...listeners}
                aria-label={'Move ' + name}
                className="cr-map-grab"
                disabled={row.locked}
                title="Arrow keys to move. Shift and arrow keys to resize."
                onKeyDown={(e) => {
                  if (!Object.hasOwn(directions, e.key)) return
                  e.preventDefault()
                  const [dx, dy] = directions[e.key]
                  const distance = options.snap ? 10 : 1
                  change((e.shiftKey ? resizePanel : movePanel)(options, item, dx * distance, dy * distance))
                }}
              >
                <GripHorizontal size={17} />
                {name}
              </Button>
              <Button size="icon" variant="ghost" onClick={lock} aria-label={(row.locked ? 'Unlock ' : 'Lock ') + name}>
                {row.locked ? <Lock size={15} /> : <LockOpen size={15} />}
              </Button>
              <Button size="icon" variant="ghost" onClick={hide} disabled={last} aria-label={'Hide ' + name}>
                <X size={15} />
              </Button>
            </div>
            <div className="cr-map-content">{children}</div>
          </Resizable>
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="cc-menu cr-board-menu">
          <ContextMenu.Label className="cc-menu-label">{name}</ContextMenu.Label>
          <ContextMenu.Item className="cc-menu-item" onSelect={select}>
            <Check size={15} />
            Widget options
          </ContextMenu.Item>
          <ContextMenu.Item className="cc-menu-item" onSelect={lock}>
            {row.locked ? <LockOpen size={15} /> : <Lock size={15} />}
            {row.locked ? 'Unlock' : 'Lock position'}
          </ContextMenu.Item>
          <ContextMenu.Item
            className="cc-menu-item"
            onSelect={() => change(setPanel(options, item, { pinned: !row.pinned }))}
          >
            {row.pinned ? <PinOff size={15} /> : <Pin size={15} />}
            {row.pinned ? 'Unpin widget' : 'Pin above others'}
          </ContextMenu.Item>
          <ContextMenu.Item className="cc-menu-item" onSelect={hide} disabled={last}>
            <EyeOff size={15} />
            Hide widget
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
function PanelOptions({
  item,
  options,
  change,
  choose,
}: {
  item: Widget
  options: OverlaySettings
  change: Adjust
  choose: (key: Widget) => void
}) {
  const row = geometry(options, item)
  const visible = !options.hidden.includes(item)
  const update = (patch: Partial<Placement>) => change(setPanel(options, item, patch))
  const [local, scope] = useState(false)
  const color = local ? (row.tint ?? overlayAccent(options)) : overlayAccent(options)
  function position(key: 'x' | 'y' | 'width' | 'height', label: string, max: number, min = 0) {
    const value = row[key]
    return (
      <Input
        label={label}
        type="number"
        key={key + item + value}
        disabled={row.locked || !visible}
        defaultValue={value}
        onFocus={(e) => e.target.select()}
        min={min}
        max={max}
        step={options.snap ? 10 : 1}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={(e) => {
          const number = e.target.value ? Number(e.target.value) : value
          const delta = Math.min(max, Math.max(min, number)) - value
          e.target.value = String(value)
          change(
            key === 'x' || key === 'y'
              ? movePanel(options, item, key === 'x' ? delta : 0, key === 'y' ? delta : 0)
              : resizePanel(options, item, key === 'width' ? delta : 0, key === 'height' ? delta : 0),
          )
        }}
      />
    )
  }
  return (
    <div className="stack cr-panel-options">
      <Select
        aria-label="Widget to edit"
        value={item}
        options={options.order.map((k) => ({
          value: k,
          label: widgetNames[k] + (options.hidden.includes(k) ? ' · hidden' : ''),
        }))}
        onChange={(v) => choose(v as Widget)}
      />
      <Switch
        label="Show widget"
        checked={visible}
        disabled={visible && visibleWidgets(options).length === 1}
        onChange={(v) => change(setVisibility(options, item, v))}
      />
      {visible && (
        <>
          <div className="cr-panel-fields">
            {position('x', 'Left', canvasSize.width - row.width)}
            {position('y', 'Top', canvasSize.height - row.height)}
            {position('width', 'Width', canvasSize.width - row.x, minPanel.width)}
            {position('height', 'Height', canvasSize.height - row.y, minPanel.height)}
          </div>
          <TimerOptions item={item} options={options} change={change} />
          <RankOptions item={item} options={options} change={change} />
          <Switch label="Lock position and size" checked={row.locked} onChange={(locked) => update({ locked })} />
          <Select
            aria-label="Movement group"
            value={row.group}
            options={groups}
            onChange={(group) => update({ group: group as Placement['group'] })}
          />
          {row.group !== 'none' && (
            <small>Visible widgets in this group move together. Unlock all members to move them.</small>
          )}
          <Switch label="Pin above other widgets" checked={row.pinned} onChange={(pinned) => update({ pinned })} />
          <Switch label="Fade near pointer" checked={row.fade} onChange={(fade) => update({ fade })} />
          {row.fade && (
            <Input
              type="number"
              label="Pointer distance for all widgets"
              min={0}
              max={100}
              value={options.proximity}
              onChange={(e) =>
                change({ ...options, proximity: Math.min(100, Math.max(0, Math.floor(Number(e.target.value)))) })
              }
            />
          )}
        </>
      )}
      <details className="cr-board-colors">
        <summary>
          <i style={{ background: color }} />
          Widget colors
          <ChevronDown size={15} />
        </summary>
        <Switch label="Only this widget" checked={local} onChange={scope} />
        <HexColorPicker
          color={color}
          onChange={(v) => (local ? update({ tint: v }) : change({ ...options, color: v }))}
        />
        <div className="cc-form-row">
          <code>{color.toUpperCase()}</code>
          <Button
            size="sm"
            onClick={() => (local ? update({ tint: undefined }) : change({ ...options, color: undefined }))}
          >
            Reset color
          </Button>
        </div>
      </details>
      <Select
        label="Panel corners"
        value={String(options.radius)}
        options={[0, 6, 10, 16, 24].map((r) => ({ value: String(r), label: r ? r + ' px' : 'Square' }))}
        onChange={(r) => change({ ...options, radius: Number(r) })}
      />
    </div>
  )
}
export default function OverlayEditor({ metrics, initial, cancel, save }: Props) {
  const [value, change] = useState(initial)
  const [selected, choose] = useState<Widget>(() => visibleWidgets(value)[0])
  const [background, custom] = useState('')
  const [drag, dragging] = useState<{ key: Widget; x: number; y: number }>()
  const host = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const width = useWidth(host)
  const scale = width / canvasSize.width
  const options = drag ? movePanel(value, drag.key, drag.x, drag.y) : value
  const { items, content } = useOverlayWidgets(metrics, options, true)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const board = value.layout === 'board'
  useEffect(
    () => () => {
      if (background) URL.revokeObjectURL(background)
    },
    [background],
  )
  function onFile(input: HTMLInputElement) {
    const next = input.files?.[0]
    input.value = ''
    if (!next) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(next.type) || next.size > 12 * 1024 * 1024) {
      toast.error('Use a JPG, PNG or WebP under 12 MB.')
      return
    }
    custom(URL.createObjectURL(next))
  }
  return (
    <div className="cr-editor-body">
      <div className="cr-editor-tools">
        <Tabs
          value={value.layout}
          aria-label="Overlay layout"
          options={formats}
          onChange={(layout) => change({ ...value, layout: layout === 'board' ? 'board' : 'list' })}
        />
        <div className="row">
          {board && (
            <Switch label="Snap to grid" checked={value.snap} onChange={(snap) => change({ ...value, snap })} />
          )}
          {background ? (
            <Button size="sm" onClick={() => custom('')}>
              <X size={15} />
              Remove image
            </Button>
          ) : (
            <Button size="sm" onClick={() => file.current?.click()}>
              <ImagePlus size={16} />
              Preview on screenshot
            </Button>
          )}
          <input
            type="file"
            ref={file}
            hidden
            accept="image/png,image/jpeg,image/webp"
            aria-label="Overlay background screenshot"
            onChange={(e) => onFile(e.target)}
          />
        </div>
      </div>
      <div className="cr-board-workspace">
        <div>
          <div
            className="cr-editor-stage"
            ref={host}
            style={
              {
                backgroundImage: 'url("' + (background || art('dusk')) + '")',
                '--gold': overlayAccent(options),
              } as CSSProperties
            }
          >
            {board && width > 0 ? (
              <DndContext
                sensors={sensors}
                onDragCancel={() => dragging(undefined)}
                onDragStart={(e) => choose(e.active.id as Widget)}
                onDragMove={(e) => dragging({ key: e.active.id as Widget, x: e.delta.x / scale, y: e.delta.y / scale })}
                onDragEnd={(e) => {
                  dragging(undefined)
                  change(movePanel(value, e.active.id as Widget, e.delta.x / scale, e.delta.y / scale))
                }}
              >
                <div
                  className="cr-mini cr-panel-map"
                  data-grid={value.snap}
                  style={{ transform: 'scale(' + scale + ')' }}
                >
                  {items.map((item) => (
                    <EditablePanel
                      key={item}
                      item={item}
                      scale={scale}
                      options={options}
                      selected={selected === item}
                      select={() => choose(item)}
                      change={change}
                    >
                      {content[item]}
                    </EditablePanel>
                  ))}
                </div>
              </DndContext>
            ) : (
              !board && (
                <div className="cr-mini cr-list-preview">
                  <div className="cr-mini-time">
                    <strong>{countdown(metrics.seconds * 1000)}</strong>
                  </div>
                  {items.map((item) => (
                    <section
                      key={item}
                      aria-label={widgetNames[item]}
                      style={{ '--gold': geometry(value, item).tint } as CSSProperties}
                    >
                      {content[item]}
                    </section>
                  ))}
                </div>
              )
            )}
          </div>
          <p className="cc-note">
            {board
              ? 'Drag a title to move a widget or its bottom corner to resize. Focus a title to use arrow keys. Hold Shift to resize. Windows below 680 px switch to the compact list.'
              : 'Drag rows on the right to reorder. Switch to Board for free placement and resizing.'}
          </p>
          <p className="cc-note">Preview images stay on this device and disappear when you close the editor.</p>
        </div>
        <aside className="cr-board-sidebar">
          {board ? (
            <PanelOptions item={selected} options={value} change={change} choose={choose} />
          ) : (
            <div className="cr-mini">
              <OverlaySettingsPanel options={value} change={change} />
            </div>
          )}
        </aside>
      </div>
      <div className="cr-editor-tools">
        {board ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => change({ ...value, panels: {}, snap: true, radius: 10, proximity: 12 })}
          >
            <RotateCcw size={14} />
            Reset positions
          </Button>
        ) : (
          <span />
        )}
        <div className="row">
          <Button onClick={cancel}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              const parsed = overlaySchema.safeParse(value)
              if (parsed.success) save(parsed.data)
              else toast.error('Check the widget positions and colors.')
            }}
          >
            <Check size={15} />
            Apply layout
          </Button>
        </div>
      </div>
    </div>
  )
}
