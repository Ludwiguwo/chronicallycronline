import { useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  Check,
  Columns2,
  Eye,
  Images,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  ScanFace,
  Shirt,
  Shuffle,
  Trash2,
  Undo2,
  Upload,
  UserRound,
} from 'lucide-react'
import { Popover } from 'radix-ui'
import { toast } from 'sonner'
import { Button, Empty, Input, PageTitle, Select, Switch, Tabs } from '@/components/ui'
import { classImage, classNames, classes } from '@/lib/classes'
import {
  ImportLook,
  ExportLook,
  useCloset,
  usePhotos,
  uploadPhoto,
  compressPhoto,
  wardrobeRoot,
  albumRoot,
  starterPath,
} from './closet'
import {
  attachPhoto,
  defaultLook,
  lookSchema,
  readLook,
  dyeNames,
  equipment,
  gearKeys,
  gearNames,
  removable,
  setVisible,
  hairChoices,
  hairStyles,
  headKeys,
  headRanges,
  matchingSet,
  paletteNames,
  palettes,
  poses,
  sceneNames,
  setNames,
  sets,
  skinChoices,
  template,
  visibleGear,
  colorKeys,
  type Dyes,
  type Look,
  type LookRecord,
} from './lookModel'
import { ClassChange } from './ClassChange'
import { postPath } from './communityModel'
import { Confirm, lookKind, Publish, Share, useShared } from './sharing'
import { ImportPreview, LookDetail } from './gallery'
import { options } from './common'
import { useEditHistory } from './history'
import { Range } from './Range'
import { PhotoCrop } from './PhotoCrop'
import { ExpressionPanel, FacePanel } from './FacePanel'
import Studio from './Studio'
import './wardrobe.css'

type Edit = (value: Look, group?: string) => void
type Props = { look: Look; edit: Edit }
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]
const sorted = [...classNames].sort()
const baseClasses = options(sorted)

function GearVisibility({ look, edit }: Props) {
  const count = look.hidden?.length ?? 0
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button size="sm" aria-label="Equipment visibility">
          <Eye /> {count ? count + ' hidden' : 'Visibility'}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={7}
          collisionPadding={14}
          className="panel stack lk-visibility"
          aria-label="Equipment visibility"
        >
          <h3>Show equipment</h3>
          {removable.map((key) => (
            <Switch
              key={key}
              label={gearNames[key] + ' · ' + look.gear[key]}
              checked={look.gear[key] !== 'None' && !look.hidden?.includes(key)}
              disabled={look.gear[key] === 'None'}
              onChange={(visible) => edit(setVisible(look, key, visible))}
            />
          ))}
          <p className="muted">Hidden pieces stay equipped. Visibility saves with your look.</p>
          <Button size="sm" disabled={!count} onClick={() => edit({ ...look, hidden: [] })}>
            Show all pieces
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Outfit({ look, edit }: Props) {
  const active = matchingSet(look.gear)
  return (
    <>
      <div className="row lk-between">
        <h3>Outfit sets</h3>
        <span className="muted">{active || 'Mixed set'}</span>
      </div>
      <div className="lk-sets">
        {setNames.map((name, i) => (
          <Button
            key={name}
            variant="ghost"
            className="lk-set"
            aria-pressed={name === active}
            onClick={() => edit({ ...look, gear: { ...sets[name] }, hidden: [] })}
          >
            <img src={'/looks/set-' + i + '.webp'} alt="" />
            <span>{name}</span>
            {name === active && <Check />}
          </Button>
        ))}
      </div>
      <div className="row lk-between">
        <h3>Individual pieces</h3>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            edit({
              ...look,
              gear: { ...sets[pick(setNames)] },
              hidden: [],
              dyes: { ...look.dyes, ...palettes[pick(paletteNames)] },
            })
          }
        >
          <Shuffle />
          Randomize
        </Button>
      </div>
      <div className="lk-two lk-gear">
        {gearKeys.map((key) => (
          <Select
            key={key}
            label={gearNames[key]}
            value={look.gear[key]}
            options={options(equipment[key])}
            onChange={(value) =>
              edit({
                ...look,
                gear: { ...look.gear, [key]: value },
                hidden: look.hidden?.filter((item) => item !== key),
              })
            }
          />
        ))}
      </div>
      <p className="muted lk-caption">Sets change the pieces and keep your dyes. Color previews are illustrative.</p>
    </>
  )
}

function DyesPanel({ look, edit }: Props) {
  const [selected, select] = useState<keyof Dyes>('main')
  const [input, write] = useState<string>()
  const color = look.dyes[selected]
  const set = (hex: string) => edit({ ...look, dyes: { ...look.dyes, [selected]: hex } }, 'dye-' + selected)
  const choices =
    selected === 'skin'
      ? skinChoices
      : selected === 'hair'
        ? hairChoices
        : [...new Set(paletteNames.map((name) => palettes[name][selected === 'eyes' ? 'gem' : selected]))]
  return (
    <>
      <div className="row lk-between">
        <h3>Color palettes</h3>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => edit({ ...look, dyes: { ...look.dyes, ...palettes[pick(paletteNames)] } })}
        >
          <Shuffle />
          Shuffle
        </Button>
      </div>
      <div className="lk-palettes">
        {paletteNames.map((name) => (
          <Button
            variant="ghost"
            size="sm"
            key={name}
            aria-pressed={Object.entries(palettes[name]).every(([k, v]) => look.dyes[k as keyof Dyes] === v)}
            onClick={() => {
              write(undefined)
              edit({ ...look, dyes: { ...look.dyes, ...palettes[name] } })
            }}
          >
            <span className="lk-strip">
              {Object.values(palettes[name]).map((v, i) => (
                <span key={i} style={{ background: v }} />
              ))}
            </span>
            {name}
          </Button>
        ))}
      </div>
      <h3>Custom dyes</h3>
      <div className="lk-channels">
        {colorKeys.map((key) => (
          <Button
            variant="ghost"
            key={key}
            onClick={() => {
              write(undefined)
              select(key)
            }}
            aria-pressed={key === selected}
          >
            <span style={{ background: look.dyes[key] }} />
            {dyeNames[key]}
          </Button>
        ))}
      </div>
      <div className="row lk-edit-dye">
        <Input
          type="color"
          className="lk-color"
          value={color}
          aria-label={'Choose ' + dyeNames[selected] + ' color'}
          onChange={(e) => {
            write(undefined)
            set(e.target.value)
          }}
        />
        <Input
          value={input ?? color}
          maxLength={7}
          aria-label="Hex color"
          spellCheck={false}
          aria-invalid={input !== undefined && !/^#?[\da-f]{6}$/i.test(input)}
          onBlur={() => write(undefined)}
          onChange={(e) => {
            const raw = e.target.value
            write(raw)
            if (/^#?[\da-f]{6}$/i.test(raw)) set('#' + raw.replace('#', '').toLowerCase())
          }}
        />
        <Button
          size="sm"
          aria-label="Reset dye"
          onClick={() => {
            write(undefined)
            set(template(look.character).dyes[selected])
          }}
        >
          <RotateCcw />
          Reset
        </Button>
      </div>
      <div className="row lk-samples">
        {choices.map((hex) => (
          <Button
            variant="ghost"
            key={hex}
            size="icon"
            style={{ background: hex }}
            aria-label={'Apply ' + hex}
            aria-pressed={color === hex}
            onClick={() => {
              write(undefined)
              set(hex)
            }}
          >
            {hex === color && <Check />}
          </Button>
        ))}
      </div>
      <p className="muted lk-caption">
        Palettes keep hair, skin and eye colors. Use the individual channels to change those.
      </p>
    </>
  )
}

function Character({ look, edit }: Props) {
  const [keep, setKeep] = useState(false)
  const change = (name: string) =>
    edit(
      keep ? { ...look, character: name } : { ...template(name), description: look.description, photos: look.photos },
    )
  return (
    <>
      <div className="row lk-character">
        <img className="lk-avatar" src={classImage(look.character)} alt="" />
        <Select label="Class" options={baseClasses} value={look.character} onChange={change} />
      </div>
      <Switch label="Keep this design when switching class" checked={keep} onChange={setKeep} />
      <div className="lk-class-grid">
        {sorted.map((name) => (
          <Button key={name} variant="ghost" aria-pressed={name === look.character} onClick={() => change(name)}>
            <img loading="lazy" src={classImage(name)} alt="" />
            {name}
          </Button>
        ))}
      </div>
      <h3>Mannequin</h3>
      <Select
        label="Hair"
        value={look.hair}
        onChange={(v) => edit({ ...look, hair: v as Look['hair'] })}
        options={options(hairStyles)}
      />
      {!look.hidden?.includes('head') && (look.gear.head === 'Great helm' || look.gear.head === 'Hood') && (
        <div className="row lk-between">
          <span className="muted">Headpiece hides the hair.</span>
          <Button size="sm" onClick={() => edit(setVisible(look, 'head', false))}>
            Hide headpiece
          </Button>
        </div>
      )}
      <Range
        label="Height"
        min={85}
        max={115}
        suffix="%"
        value={look.height}
        reset={100}
        change={(height) => edit({ ...look, height }, 'height')}
      />
      <Range
        label="Build"
        min={80}
        max={125}
        suffix="%"
        value={look.breadth}
        reset={100}
        change={(breadth) => edit({ ...look, breadth }, 'build')}
      />
      <Range
        label="Jaw width"
        min={80}
        max={120}
        suffix="%"
        value={look.jaw}
        reset={100}
        change={(jaw) => edit({ ...look, jaw }, 'jaw')}
      />
      <p className="muted lk-caption">
        Class portraits are references. Original mannequin proportions and outfits are independent of in-game
        restrictions.
      </p>
      <ClassChange keepEditor name={look.character} />
      <div>
        <Button size="sm" variant="ghost" asChild>
          <a
            target="_blank"
            rel="noreferrer"
            href={'https://www.naeu.playblackdesert.com/GameInfo/Class?classType=' + classes[look.character]}
          >
            Official {look.character} guide <ArrowUpRight />
          </a>
        </Button>
      </div>
    </>
  )
}

export function Scene({ look, edit }: Props) {
  return (
    <>
      <h3>Pose</h3>
      <Tabs
        value={look.pose}
        className="lk-poses"
        onChange={(v) => edit({ ...look, pose: v as Look['pose'] })}
        options={options(poses)}
        aria-label="Pose"
      />
      {headKeys.map((key) => (
        <Range
          key={key}
          {...headRanges[key]}
          value={look[key] ?? 0}
          suffix="°"
          reset={0}
          change={(value) => edit({ ...look, [key]: value }, key)}
        />
      ))}
      <ExpressionPanel look={look} edit={edit} />
      {visibleGear(look).head === 'Great helm' && (
        <Button size="sm" onClick={() => edit(setVisible(look, 'head', false))}>
          <Eye />
          Hide helm to see expression
        </Button>
      )}
      <h3>Lighting</h3>
      <div className="lk-scenes">
        {sceneNames.map((name) => (
          <Button
            key={name}
            variant="ghost"
            onClick={() => edit({ ...look, scene: name })}
            aria-pressed={look.scene === name}
          >
            <span className={'lk-backdrop lk-bg-' + starterPath(name)} />
            {name}
          </Button>
        ))}
      </div>
      <h3>Camera controls</h3>
      <p className="muted">
        Drag to rotate and tilt. Click the model and scroll to zoom, or pinch on touchscreens. Double-click the scene to
        reset.
      </p>
      <p className="muted">
        With the viewer focused, use the arrow keys to rotate, + and − to zoom, and Home to reset.
      </p>
    </>
  )
}

function Photos({ look, edit, busy, add }: Props & { busy: boolean; add: (file: File) => Promise<void> }) {
  return (
    <>
      <div className="row lk-between">
        <h3>Gallery · {look.photos.length} / 3</h3>
        <Button size="sm" asChild disabled={busy || look.photos.length >= 3}>
          <label className="lk-upload">
            <Upload />
            {busy ? 'Processing…' : 'Upload photo'}
            <input
              aria-label="Choose gallery photo"
              type="file"
              className="sr-only"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy || look.photos.length >= 3}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void add(file)
                e.target.value = ''
              }}
            />
          </label>
        </Button>
      </div>
      <p className="muted lk-caption">
        Add up to three of your own screenshots or use Add photo above the 3D preview. Photos are compressed and
        included in exports, shared links and public posts.
      </p>
      {look.photos.map((src, i) => (
        <div className="lk-photo-row" key={i}>
          <img src={src} alt={'Gallery photo ' + (i + 1)} />
          <div className="stack">
            {i === 0 ? (
              <strong>Cover photo</strong>
            ) : (
              <Button
                size="sm"
                onClick={() => edit({ ...look, photos: [src, ...look.photos.filter((_, k) => k !== i)] })}
              >
                Make cover
              </Button>
            )}
            <PhotoCrop look={look} index={i} edit={edit} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => edit({ ...look, photos: look.photos.filter((_, k) => k !== i) })}
            >
              <Trash2 />
              Remove
            </Button>
          </div>
        </div>
      ))}
      <label className="ui-field">
        <span>Notes</span>
        <textarea
          className="ui-input lk-area"
          maxLength={540}
          rows={5}
          value={look.description}
          onChange={(e) => edit({ ...look, description: e.target.value }, 'description')}
          placeholder="Inspiration, dye recipe or customization details"
        />
      </label>
    </>
  )
}

function Editor({
  initial,
  record,
  records,
  save,
}: {
  initial: Look
  record?: LookRecord
  records: LookRecord[]
  save: (look: Look, replace?: string) => string | undefined
}) {
  const { present: look, edit, canUndo, canRedo, undo, redo } = useEditHistory(initial)
  const [tab, select] = useState('Outfit')
  const [comparing, compare] = useState(false)
  const [comparison, choose] = useState('original')
  const [file, preview] = useState<Look>()
  const [uploading, setUploading] = useState(false)
  const navigate = useNavigate()
  const selected = records.find((r) => r.id === comparison)?.look
  const right = selected ?? (comparison === 'starter' ? template(look.character) : initial)
  const valid = !!look.title.trim()
  const add = (look: Look, replace?: string) => {
    const id = save(look, replace)
    if (id) {
      preview(undefined)
      navigate(wardrobeRoot + '/edit/' + id, { replace: !!replace })
    }
  }
  // Decoding may finish after a tab switch or another edit. Always append to
  // the latest committed design, and ignore results after leaving the editor.
  const current = useRef<Props | null>(null)
  useLayoutEffect(() => {
    current.current = { look, edit }
    return () => {
      current.current = null
    }
  }, [look, edit])
  const attach = (data: string) => {
    const active = current.current
    if (!active) return
    const next = attachPhoto(active.look, data)
    if (!next) {
      select('Photos')
      toast.message('Your gallery is full. Remove a photo to make room.')
      return
    }
    active.edit(next)
    toast.success('Added to your gallery')
  }
  const upload = async (file: File) => {
    setUploading(true)
    try {
      attach(await uploadPhoto(file))
    } catch {
      if (current.current) toast.error('Choose a JPEG, PNG or WebP under 8 MB and 24 megapixels.')
    } finally {
      setUploading(false)
    }
  }
  const capture = (canvas: HTMLCanvasElement) => {
    attach(compressPhoto(canvas))
    select('Photos')
  }
  const editor = { look, edit }
  return (
    <div className="stack lk-page">
      <PageTitle
        title="Dressing room"
        description="Mix original 3D outfits and dyes. Companion presets can’t be loaded into Black Desert."
        actions={
          <>
            <Button asChild>
              <Link to={albumRoot + '/mine'}>
                <Images />
                My looks · {records.length}
              </Link>
            </Button>
            <Share
              kind={lookKind}
              data={look}
              disabled={!valid || uploading}
              details={look.photos.length ? 'This includes all attached photos.' : ''}
            />
            {record && (
              <Button disabled={!valid || uploading} onClick={() => add(look)}>
                <Plus />
                Save as new
              </Button>
            )}
            <Button variant="primary" disabled={!valid || uploading} onClick={() => add(look, record?.id)}>
              <Save />
              {record ? 'Save changes' : 'Save look'}
            </Button>
          </>
        }
      />
      <div className="lk-wardrobe">
        <div className="stack lk-workspace">
          <div className="row lk-between">
            <div className="row">
              <Button size="icon" aria-label="Undo" title="Undo" onClick={undo} disabled={!canUndo}>
                <Undo2 />
              </Button>
              <Button size="icon" aria-label="Redo" title="Redo" onClick={redo} disabled={!canRedo}>
                <Redo2 />
              </Button>
              <Confirm
                small
                title="Reset design?"
                description="Restore this class’s starting outfit and appearance. Your photos and notes will stay."
                action="Reset"
                onConfirm={() =>
                  edit({ ...template(look.character), description: look.description, photos: look.photos })
                }
              >
                <RotateCcw />
                Reset
              </Confirm>
            </div>
            <div className="row">
              <GearVisibility {...editor} />
              <Button size="sm" aria-pressed={comparing} onClick={() => compare(!comparing)}>
                <Columns2 />
                {comparing ? 'Close comparison' : 'Compare'}
              </Button>
            </div>
          </div>
          {comparing && (
            <Select
              label="Compare with"
              value={comparison}
              onChange={choose}
              options={[
                { label: 'Original version', value: 'original' },
                { label: look.character + ' starting outfit', value: 'starter' },
                ...records.map((r) => ({ value: r.id, label: r.look.title + ' · ' + r.look.character })),
              ]}
            />
          )}
          <Studio
            look={look}
            comparison={comparing ? right : undefined}
            capture={capture}
            uploading={uploading}
            faceMode={tab === 'Face'}
          />
          <div className="row lk-between">
            <div className="row">
              <ImportLook onRead={preview} />
              <ExportLook look={look} />
            </div>
            <Button asChild size="sm" variant="ghost">
              <Link to={albumRoot + '/presets'}>
                <Images />
                Browse presets
              </Link>
            </Button>
          </div>
        </div>
        <div className="panel lk-side">
          <div className="lk-identity row">
            <Button
              className="lk-class-button"
              title="Change class"
              aria-label={'Change class · ' + look.character}
              variant="ghost"
              onClick={() => select('Character')}
            >
              <img className="lk-avatar" src={classImage(look.character)} alt="" />
            </Button>
            <Input
              label={look.character + ' · Look name'}
              value={look.title}
              aria-invalid={!valid}
              placeholder="Name this look"
              maxLength={72}
              onChange={(e) => edit({ ...look, title: e.target.value }, 'title')}
            />
          </div>
          <Tabs
            className="lk-editor-tabs"
            value={tab}
            onChange={select}
            aria-label="Editing tools"
            options={[
              {
                value: 'Outfit',
                label: (
                  <>
                    <Shirt />
                    Outfit
                  </>
                ),
              },
              {
                value: 'Dyes',
                label: (
                  <>
                    <Palette />
                    Dyes
                  </>
                ),
              },
              {
                value: 'Character',
                label: (
                  <>
                    <UserRound />
                    Class
                  </>
                ),
              },
              {
                value: 'Face',
                label: (
                  <>
                    <ScanFace />
                    <span>
                      Face<span className="sr-only"> and hair</span>
                    </span>
                  </>
                ),
              },
              {
                value: 'Scene',
                label: (
                  <>
                    <Eye />
                    Scene
                  </>
                ),
              },
              {
                value: 'Photos',
                label: (
                  <>
                    <Images />
                    Photos
                  </>
                ),
              },
            ]}
          />
          <div className="stack lk-settings">
            {tab === 'Outfit' ? (
              <Outfit {...editor} />
            ) : tab === 'Dyes' ? (
              <DyesPanel {...editor} />
            ) : tab === 'Character' ? (
              <Character {...editor} />
            ) : tab === 'Face' ? (
              <FacePanel {...editor} />
            ) : tab === 'Scene' ? (
              <Scene {...editor} />
            ) : (
              <Photos {...editor} busy={uploading} add={upload} />
            )}
          </div>
          <div className="row lk-between lk-publish">
            <div className="muted lk-caption">
              {uploading
                ? 'Processing photo…'
                : look.photos.length
                  ? look.photos.length + ' attached photos'
                  : 'No attached photos'}
            </div>
            <Publish
              data={look}
              kind={lookKind}
              disabled={!valid || uploading}
              details={look.photos.length ? 'This includes all photos. Only publish images you own.' : ''}
              onSuccess={(id) => navigate(postPath(lookKind, id))}
            />
          </div>
        </div>
      </div>
      {file && <ImportPreview look={file} close={() => preview(undefined)} save={add} />}
    </div>
  )
}

export default function Wardrobe() {
  const { pathname, state, key } = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [, section, id] = pathname.split('/').filter(Boolean)
  const { records, save } = useCloset()
  const current = records.find((r) => r.id === (section === 'edit' ? id : section))
  const photos = usePhotos(current?.id)
  const shareId = params.get('share')
  const shared = useShared(shareId, lookKind, lookSchema)
  if (shareId) {
    if (!shared) return <p role="status">Loading preset…</p>
    if (!shared.data)
      return (
        <Empty title="Preset unavailable" description={shared.error}>
          <Button asChild>
            <Link to={wardrobeRoot}>Open dressing room</Link>
          </Button>
        </Empty>
      )
    return (
      <div className="stack lk-page">
        <PageTitle title={shared.data.title} />
        <LookDetail
          look={shared.data}
          subtitle="Shared look"
          save={(look) => {
            const id = save(look)
            if (id) navigate(wardrobeRoot + '/edit/' + id)
          }}
        />
      </div>
    )
  }
  if (section === 'edit' && !current)
    return (
      <Empty title="Look not found" description="This save isn’t available on this profile.">
        <Button asChild>
          <Link to={wardrobeRoot}>Start a new look</Link>
        </Button>
      </Empty>
    )
  if (params.get('import') === 'album') return <Navigate to={albumRoot + '/presets'} replace />
  const named = classNames.find((c) => starterPath(c) === starterPath(params.get('class') || section || ''))
  const initial = current
    ? { ...current.look, photos }
    : (readLook(state?.look) ?? (named ? template(named) : defaultLook()))
  return <Editor key={key} initial={initial} records={records} record={current} save={save} />
}
