import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import {
  ArrowLeftRight,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Copy,
  Expand,
  Shirt,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Button, Modal, Tabs } from '@/components/ui'
import { classImage } from '@/lib/classes'
import {
  facialFeatures,
  expressionName,
  headKeys,
  headRanges,
  faceKeys,
  faceRanges,
  gearKeys,
  gearNames,
  gearLabel,
  dyeNames,
  colorKeys,
  type Look,
} from './lookModel'
import { albumRoot, ExportLook, starterArt, wardrobeRoot } from './closet'
import { ClassChange } from './ClassChange'
import { lookKind, Share } from './sharing'
import './gallery.css'

const Studio = lazy(() => import('./Studio'))

export function Swatches({ look, all = false }: { look: Look; all?: boolean }) {
  return (
    <div className="lk-swatches" aria-label="Dyes">
      {(all ? colorKeys : colorKeys.slice(0, 5)).map((key) => (
        <span key={key} style={{ backgroundColor: look.dyes[key] }} title={dyeNames[key] + ' ' + look.dyes[key]} />
      ))}
    </div>
  )
}

export function PhotoGallery({ look, starter = false }: { look: Look; starter?: boolean }) {
  const [index, show] = useState(0)
  const [large, expand] = useState(false)
  const [zoom, setZoom] = useState(1)
  const imageArea = useRef<HTMLDivElement>(null)
  const [viewport, carousel] = useEmblaCarousel({ loop: true })
  useEffect(() => {
    if (!carousel) return
    const handle = () => show(carousel.selectedScrollSnap())
    carousel.on('select', handle)
    handle()
    return () => {
      carousel.off('select', handle)
    }
  }, [carousel])
  useEffect(() => {
    if (!large) return
    const handle = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
      if (e.key === 'ArrowRight') carousel?.scrollNext()
      else if (e.key === 'ArrowLeft') carousel?.scrollPrev()
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, z + 0.5))
      else if (e.key === '-') setZoom((z) => Math.max(1, z - 0.5))
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [large, carousel])
  useEffect(() => {
    if (!large) return
    const id = requestAnimationFrame(() => {
      const view = imageArea.current
      if (view) view.scrollTo((view.scrollWidth - view.clientWidth) / 2, (view.scrollHeight - view.clientHeight) / 2)
    })
    return () => cancelAnimationFrame(id)
  }, [zoom, large, index])
  const [tab, select] = useState(starter || look.photos.length ? 'photos' : '3d')
  const slides = [
    ...look.photos.map((src, i) => ({ src, caption: 'Photo ' + (i + 1) + ' · ' + look.title })),
    ...(starter ? [{ src: starterArt(look.character), caption: 'Original 3D study · ' + look.title }] : []),
    { src: classImage(look.character), caption: 'Class reference · Pearl Abyss · ' + look.character },
  ]
  const current = slides[index] || slides[0]
  const move = (by: number) => (by > 0 ? carousel?.scrollNext() : carousel?.scrollPrev())
  return (
    <div className="stack lk-gallery">
      <div className="row lk-between">
        <Tabs
          value={tab}
          onChange={select}
          aria-label="Gallery view"
          options={[
            {
              value: 'photos',
              label: (
                <>
                  <Camera size={16} />
                  Photos · {slides.length}
                </>
              ),
            },
            {
              value: '3d',
              label: (
                <>
                  <Box size={16} />
                  3D preview
                </>
              ),
            },
          ]}
        />
        {tab === 'photos' && (
          <Button
            size="sm"
            onClick={() => {
              setZoom(1)
              expand(true)
            }}
          >
            <Expand />
            Enlarge photo
          </Button>
        )}
      </div>
      {tab === '3d' ? (
        <Suspense fallback={<p role="status">Loading 3D preview…</p>}>
          <Studio look={look} compact />
        </Suspense>
      ) : (
        <>
          <figure
            className="panel lk-picture"
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault()
                move(e.key === 'ArrowRight' ? 1 : -1)
              }
            }}
            tabIndex={0}
            aria-label="Photo viewer. Use left and right arrows to browse."
          >
            <div className="lk-carousel" ref={viewport}>
              <div className="lk-slides">
                {slides.map(({ src, caption }, i) => (
                  <img key={i} src={src} alt={caption} aria-hidden={i !== index} />
                ))}
              </div>
            </div>
            {slides.length > 1 && (
              <>
                <Button size="icon" onClick={() => move(-1)} aria-label="Previous photo">
                  <ChevronLeft />
                </Button>
                <Button size="icon" onClick={() => move(1)} aria-label="Next photo">
                  <ChevronRight />
                </Button>
              </>
            )}
            <figcaption className="muted" aria-live="polite">
              {current.caption}
            </figcaption>
          </figure>
          <Modal
            open={large}
            onOpenChange={expand}
            className="lk-large-modal lk-expanded-photo"
            title={current.caption}
          >
            <div className="stack">
              <div
                ref={imageArea}
                tabIndex={0}
                role="group"
                aria-label="Expanded photo. Arrow keys change photos and plus or minus zooms."
                className="lk-full-photo"
              >
                <img
                  style={{ width: zoom * 100 + '%', height: zoom * 100 + '%' }}
                  src={current.src}
                  alt={current.caption}
                />
              </div>
              <div className="row lk-between">
                <div className="row">
                  <Button size="icon" disabled={slides.length < 2} onClick={() => move(-1)} aria-label="Previous photo">
                    <ChevronLeft />
                  </Button>
                  <span aria-live="polite">
                    {index + 1} / {slides.length}
                  </span>
                  <Button size="icon" disabled={slides.length < 2} onClick={() => move(1)} aria-label="Next photo">
                    <ChevronRight />
                  </Button>
                </div>
                <div className="row">
                  <Button
                    size="icon"
                    disabled={zoom <= 1}
                    onClick={() => setZoom((z) => z - 0.5)}
                    aria-label="Zoom out"
                  >
                    <ZoomOut />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setZoom(1)} aria-label="Reset photo zoom">
                    {Math.round(zoom * 100)}%
                  </Button>
                  <Button size="icon" disabled={zoom >= 3} onClick={() => setZoom((z) => z + 0.5)} aria-label="Zoom in">
                    <ZoomIn />
                  </Button>
                </div>
              </div>
            </div>
          </Modal>
          {slides.length > 1 && (
            <div className="row lk-thumbnails">
              {slides.map(({ src, caption }, i) => (
                <Button
                  key={i}
                  size="icon"
                  onClick={() => carousel?.scrollTo(i)}
                  aria-label={caption}
                  aria-pressed={i === index}
                >
                  <img src={src} alt="" />
                </Button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function AppearanceRecipe({ look }: { look: Look }) {
  const face = facialFeatures(look)
  const details = [
    ['Height', look.height + '%'],
    ['Build', look.breadth + '%'],
    ['Hair', look.hair],
    ['Jaw width', look.jaw + '%'],
    ['Expression preset', expressionName(face) ?? 'Custom'],
    ...faceKeys.map((k) => [faceRanges[k].label, face[k] + faceRanges[k].suffix]),
    ['Lips', face.lips],
    ['Wink', face.wink],
    ['Ears', face.ears],
    ['Earrings', face.earrings],
    ['Eyewear', face.glasses],
    ['Face detail', face.mark],
    ['Pose', look.pose],
    ...headKeys.map((k) => [headRanges[k].label, (look[k] ?? 0) + '°']),
    ['Lighting', look.scene],
  ]
  return (
    <Collapsible.Root className="lk-appearance">
      <Collapsible.Trigger asChild>
        <Button size="sm" variant="ghost">
          Face, body and scene
          <ChevronDown />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content>
        <dl className="lk-pieces">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

export function LookDetail({
  look,
  starter,
  subtitle,
  actions,
  save,
  editId,
  onTransfer,
}: {
  look: Look
  starter?: boolean
  subtitle: ReactNode
  actions?: ReactNode
  save: (look: Look) => void
  editId?: string
  onTransfer?: () => void
}) {
  return (
    <div className="lk-detail">
      <PhotoGallery key={look.title} look={look} starter={starter} />
      <div className="stack lk-look-info">
        <div className="row">
          <img className="lk-avatar" src={classImage(look.character)} alt="" />
          <div>
            <h3>{look.character}</h3>
            <div className="muted">{subtitle}</div>
          </div>
        </div>
        {look.description && <p className="lk-preserve">{look.description}</p>}
        <div className="row">
          {actions}
          <Share
            small
            kind={lookKind}
            data={look}
            details={look.photos.length ? 'This includes all attached photos.' : ''}
          />
          <ExportLook look={look} />
          <Button size="sm" asChild>
            <Link to={albumRoot + '/preset-swapper'} state={{ donor: { ...look, photos: [] } }} onClick={onTransfer}>
              <ArrowLeftRight />
              Use in swapper
            </Link>
          </Button>
        </div>
        <div className="lk-two">
          <Button onClick={() => save(look)}>
            <Copy />
            Save a copy
          </Button>
          <Button asChild variant="primary">
            <Link
              to={editId ? wardrobeRoot + '/edit/' + editId : wardrobeRoot + '/create'}
              state={editId ? null : { look }}
            >
              <Shirt />
              Dressing room
            </Link>
          </Button>
        </div>
        <section className="panel lk-pad stack">
          <div className="row lk-between">
            <h3>Outfit</h3>
            <Swatches look={look} all />
          </div>
          <dl className="lk-pieces">
            {gearKeys.map((key) => (
              <div key={key}>
                <dt>{gearNames[key]}</dt>
                <dd>{gearLabel(look, key)}</dd>
              </div>
            ))}
          </dl>
          <div className="lk-dyes">
            {colorKeys.map((key) => (
              <div key={key} title={dyeNames[key]}>
                <span style={{ backgroundColor: look.dyes[key] }} />
                {look.dyes[key]}
              </div>
            ))}
          </div>
          <AppearanceRecipe look={look} />
        </section>
        <p className="muted lk-caption">
          3D previews use original models. JSON files work in this companion only. Reference art and photos are separate
          from the mannequin.
        </p>
        <ClassChange name={look.character} />
      </div>
    </div>
  )
}

export function ImportPreview({ look, close, save }: { look: Look; close: () => void; save: (look: Look) => void }) {
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="lk-large-modal"
      title={look.title}
      description="Import preview. This won’t change your saved looks."
    >
      <LookDetail look={look} subtitle="Imported preset" save={save} onTransfer={close} />
    </Modal>
  )
}
