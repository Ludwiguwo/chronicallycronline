import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import * as THREE from 'three'
import { Collapsible } from 'radix-ui'
import {
  Camera,
  ChevronDown,
  Download,
  Move3d,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Scan,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { Button, Tabs } from '@/components/ui'
import {
  cameraDefaults,
  clamp,
  compareLooks,
  geometryKey,
  moveCamera,
  portraitCamera,
  scenery,
  setVisible,
  views,
  wrapAngle,
  type CameraSettings,
  type Look,
  type View,
} from './lookModel'
import { createMannequin } from './mannequin'
import { disposeModel } from './geometry'
import { getCamera, lights } from './renderer'
import { drawSoftware, still } from './snapshot'
import { Range } from './Range'
import { download, fileName, options } from './common'
import './studio.css'

type Viewer = { update: (look: Look, view: CameraSettings, fit?: Look) => void; dispose: () => void }
export function createStudioViewer(host: HTMLDivElement): Viewer {
  let canvas = document.createElement('canvas')
  let renderer: THREE.WebGLRenderer | undefined
  let model: THREE.Group | undefined
  let look: Look, view: CameraSettings, fit: Look | undefined
  let geometry = ''
  let requested = ''
  const scene = new THREE.Scene()
  let frame = 0
  let disposed = false
  function fallback() {
    canvas.removeEventListener('webglcontextlost', fallback)
    renderer?.dispose()
    renderer = undefined
    canvas = document.createElement('canvas')
    host.replaceChildren(canvas)
    renderSoon()
  }
  function draw() {
    frame = 0
    if (!look || !host.clientWidth || !host.clientHeight || disposed) return
    // Coalesce slider and color-input updates before building the mesh.
    if (!model || requested !== geometry) {
      if (model) {
        scene.remove(model)
        disposeModel(model)
      }
      model = createMannequin(look)
      geometry = requested
      scene.add(model)
    }
    const ratio = Math.min(renderer ? 2 : 1.35, window.devicePixelRatio || 1)
    const width = Math.max(1, Math.round(host.clientWidth * ratio))
    const height = Math.max(1, Math.round(host.clientHeight * ratio))
    const camera = getCamera(look, view, width / height, fit)
    const floor = new THREE.Vector3().project(camera)
    host.parentElement?.style.setProperty('--lk-floor-y', 50 - floor.y * 50 + '%')
    if (renderer) {
      try {
        if (width !== canvas.width || height !== canvas.height) renderer.setSize(width, height, false)
        lights(camera, look)
        scene.add(camera)
        renderer.render(scene, camera)
        scene.remove(camera)
      } catch {
        scene.remove(camera)
        fallback()
      }
    } else {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      drawSoftware(canvas, model, camera, width, height)
    }
  }
  function renderSoon() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw)
  }
  host.replaceChildren(canvas)
  try {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (gl) {
      renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
      renderer.setClearColor(0, 0)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      canvas.addEventListener('webglcontextlost', fallback)
    }
  } catch {
    fallback()
  }
  const observer = new ResizeObserver(renderSoon)
  observer.observe(host)
  return {
    update(next, settings, other) {
      const identity = look === next ? requested : geometryKey(next)
      const sameFit = fit?.height === other?.height && fit?.breadth === other?.breadth && fit?.pose === other?.pose
      const unchanged = requested === identity && view === settings && look?.scene === next.scene && sameFit
      look = next
      requested = identity
      fit = other
      view = settings
      if (!unchanged) renderSoon()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', fallback)
      if (model) disposeModel(model)
      renderer?.dispose()
      renderer?.forceContextLoss()
      host.replaceChildren()
    },
  }
}

function Canvas({
  look,
  view,
  update,
  label,
  fit,
}: {
  look: Look
  view: CameraSettings
  update: (v: CameraSettings) => void
  label: string
  fit?: Look
}) {
  const host = useRef<HTMLDivElement>(null)
  const instance = useRef<Viewer | null>(null)
  const touches = useRef(new Map<number, [number, number]>())
  const current = useRef(view)
  useEffect(() => {
    const engine = createStudioViewer(host.current!)
    instance.current = engine
    return () => {
      engine.dispose()
      instance.current = null
    }
  }, [])
  useEffect(() => {
    current.current = view
    instance.current?.update(look, view, fit)
  }, [look, view, fit])
  useEffect(() => {
    const canvas = host.current!
    const onWheel = (event: WheelEvent) => {
      if (document.activeElement !== canvas || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      const delta = event.deltaY * (event.deltaMode === 0 ? 0.12 : 3)
      const next = { ...current.current, zoom: Math.round(clamp(current.current.zoom - delta, 65, 195)) }
      current.current = next
      update(next)
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [update])
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    touches.current.set(e.pointerId, [e.clientX, e.clientY])
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const tracked = touches.current
    const start = tracked.get(e.pointerId)
    if (!start) return
    const other = Array.from(tracked).find(([id]) => id !== e.pointerId)?.[1]
    const next = other
      ? {
          ...current.current,
          zoom: clamp(
            Math.round(
              current.current.zoom +
                Math.hypot(e.clientX - other[0], e.clientY - other[1]) -
                Math.hypot(start[0] - other[0], start[1] - other[1]),
            ),
            65,
            195,
          ),
        }
      : moveCamera(current.current, start[0] - e.clientX, e.clientY - start[1])
    tracked.set(e.pointerId, [e.clientX, e.clientY])
    current.current = next
    update(next)
  }
  const keys = (e: KeyboardEvent) => {
    const settings = { ...view }
    switch (e.key) {
      case 'ArrowLeft':
        settings.angle = wrapAngle(view.angle - 15)
        break
      case 'ArrowRight':
        settings.angle = wrapAngle(view.angle + 15)
        break
      case 'ArrowUp':
        settings.tilt = clamp(view.tilt + 3, -20, 26)
        break
      case 'ArrowDown':
        settings.tilt = clamp(view.tilt - 3, -20, 26)
        break
      case '+':
      case '=':
        settings.zoom = clamp(view.zoom + 10, 65, 195)
        break
      case '-':
        settings.zoom = clamp(view.zoom - 10, 65, 195)
        break
      case 'Home':
        Object.assign(settings, cameraDefaults)
        break
      default:
        return
    }
    e.preventDefault()
    update(settings)
  }
  const [main, edge, halo] = scenery[look.scene]
  return (
    <div
      className="lk-viewport"
      style={{
        background:
          'radial-gradient(ellipse at 38% 30%, ' +
          halo +
          '47, transparent 53%),radial-gradient(ellipse at 47% 47%, ' +
          main +
          ', ' +
          edge +
          ')',
      }}
    >
      {view.view === 'Full' && <div className="lk-floor" />}
      <div
        className="lk-canvas"
        ref={host}
        role="group"
        aria-label={
          label + ' · ' + look.character + ' outfit. Arrows rotate and tilt, plus and minus zoom, Home resets.'
        }
        tabIndex={0}
        onKeyDown={keys}
        onPointerDown={down}
        onPointerMove={move}
        onLostPointerCapture={(e) => {
          touches.current.delete(e.pointerId)
        }}
        onDoubleClick={() => update(cameraDefaults)}
      />
      <div className="lk-view-name">{label}</div>
      <div className="lk-drag-hint">
        <Move3d size={14} /> Drag to rotate
      </div>
    </div>
  )
}

function Differences({ look, comparison, swap }: { look: Look; comparison: Look; swap: boolean }) {
  const changes = swap ? compareLooks(comparison, look) : compareLooks(look, comparison)
  if (!changes.length) return <p className="lk-identical muted">These designs have identical settings.</p>
  return (
    <Collapsible.Root className="lk-differences">
      <Collapsible.Trigger asChild>
        <Button variant="ghost">
          Compare details · {changes.length} {changes.length === 1 ? 'change' : 'changes'}
          <ChevronDown />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Setting</th>
              <th>{swap ? 'Before' : 'Editing'}</th>
              <th>{swap ? 'After' : 'Reference'}</th>
            </tr>
          </thead>
          <tbody>
            {changes.map(({ label, current, reference, dye }) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {[current, reference].map((value, i) => (
                  <td key={i}>
                    {dye && <span className="lk-dye-dot" style={{ backgroundColor: value }} />}
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

export default function Studio({
  look,
  comparison,
  capture,
  uploading = false,
  faceMode = false,
  compact = false,
  swap = false,
  reveal = false,
}: {
  look: Look
  comparison?: Look
  capture?: (canvas: HTMLCanvasElement) => void
  uploading?: boolean
  faceMode?: boolean
  compact?: boolean
  swap?: boolean
  reveal?: boolean
}) {
  const [view, changeView] = useState(() => (faceMode ? portraitCamera(look) : cameraDefaults))
  const [spinning, spin] = useState(false)
  const setView = useCallback((next: CameraSettings) => {
    spin(false)
    changeView(next)
  }, [])
  const previousView = useRef<CameraSettings | null>(faceMode ? cameraDefaults : null)
  useEffect(() => {
    if (faceMode && !previousView.current) {
      previousView.current = view
      setView(portraitCamera(look))
    } else if (!faceMode && previousView.current) {
      setView(previousView.current)
      previousView.current = null
    }
  }, [faceMode, look, view, setView])
  useEffect(() => {
    if (!spinning) return
    let frame = 0
    let last = performance.now()
    const turn = (now: number) => {
      const elapsed = now - last
      if (elapsed >= 1000 / 30) {
        changeView((v) => ({ ...v, angle: wrapAngle(v.angle + Math.min(elapsed, 80) * 0.018) }))
        last = now
      }
      frame = requestAnimationFrame(turn)
    }
    frame = requestAnimationFrame(turn)
    return () => cancelAnimationFrame(frame)
  }, [spinning])
  const [processing, setProcessing] = useState(false)
  const shown = reveal ? setVisible(look, 'head', false) : look
  const reference = reveal && comparison ? setVisible(comparison, 'head', false) : comparison
  const zoom = (by: number) => setView({ ...view, zoom: clamp(view.zoom + by, 65, 195) })
  const rotate = (by: number) => setView({ ...view, angle: wrapAngle(view.angle + by) })
  function snapshot(save: boolean) {
    setProcessing(true)
    requestAnimationFrame(() => {
      try {
        const image = still(shown, view, save ? 1200 : 720, save ? 1500 : 900, reference)
        if (save)
          image.toBlob((blob) => {
            if (blob) download(blob, fileName(look.title) + '.png')
            else toast.error('The image could not be exported.')
          }, 'image/png')
        else capture?.(image)
      } catch {
        toast.error('Could not render a snapshot.')
      } finally {
        setProcessing(false)
      }
    })
  }
  return (
    <section className={clsx('panel lk-studio', { 'lk-studio-small': compact })}>
      <div className="row lk-between lk-stage-top">
        <Tabs
          value={view.view}
          options={options(views)}
          aria-label="Camera framing"
          onChange={(v) => setView({ ...view, view: v as View, zoom: 100 })}
        />
        {!compact && (
          <div className="row">
            {!!capture && (
              <Button size="sm" onClick={() => snapshot(false)} disabled={processing || uploading}>
                <Camera />
                Add photo
              </Button>
            )}
            <Button size="sm" disabled={processing} onClick={() => snapshot(true)}>
              <Download />
              {swap ? 'After PNG' : 'PNG'}
            </Button>
          </div>
        )}
      </div>
      <div className={clsx('lk-stage', { 'lk-comparing': comparison })}>
        {swap && reference && (
          <Canvas look={reference} view={view} update={setView} fit={shown} label={'Before · ' + reference.title} />
        )}
        <Canvas
          look={shown}
          fit={reference}
          view={view}
          update={setView}
          label={swap ? 'After · ' + look.title : comparison ? 'Editing · ' + look.title : look.character}
        />
        {!swap && reference && (
          <Canvas look={reference} view={view} update={setView} fit={shown} label={'Reference · ' + reference.title} />
        )}
      </div>
      <div className="lk-studio-controls">
        <div className="row lk-between">
          <div className="row">
            <Button size="icon" aria-label="Rotate left" onClick={() => rotate(-22.5)}>
              <RotateCcw />
            </Button>
            <Button size="icon" aria-label="Rotate right" onClick={() => rotate(22.5)}>
              <RotateCw />
            </Button>
            <Button size="icon" aria-label="Zoom out" disabled={view.zoom <= 65} onClick={() => zoom(-10)}>
              <ZoomOut />
            </Button>
            <span className="lk-zoom">{view.zoom}%</span>
            <Button size="icon" aria-label="Zoom in" disabled={view.zoom >= 195} onClick={() => zoom(10)}>
              <ZoomIn />
            </Button>
            <Button size="icon" aria-label="Reset camera" onClick={() => setView(cameraDefaults)}>
              <Scan />
            </Button>
          </div>
          {!compact && (
            <div className="row lk-camera-actions">
              {[
                ['Front', 0],
                ['Side', 90],
                ['Back', 180],
              ].map(([label, angle]) => (
                <Button
                  variant="ghost"
                  size="sm"
                  key={label}
                  aria-pressed={!spinning && Math.round(Math.abs(view.angle)) === angle}
                  onClick={() => setView({ ...view, angle: Number(angle), tilt: 2 })}
                >
                  {label}
                </Button>
              ))}
              <Button size="sm" onClick={() => spin((v) => !v)} aria-pressed={spinning}>
                {spinning ? <Pause /> : <Play />}
                {spinning ? 'Pause' : 'Turntable'}
              </Button>
            </div>
          )}
        </div>
        {!compact && (
          <div className="lk-camera-sliders">
            <Range
              label="Rotation"
              min={-180}
              max={180}
              value={Math.round(view.angle)}
              suffix="°"
              reset={0}
              change={(angle) => setView({ ...view, angle })}
            />
            <Range
              label="Zoom"
              min={65}
              max={195}
              value={view.zoom}
              suffix="%"
              reset={100}
              change={(zoom) => setView({ ...view, zoom })}
            />
          </div>
        )}
      </div>
      {comparison && <Differences look={look} comparison={comparison} swap={swap} />}
    </section>
  )
}
