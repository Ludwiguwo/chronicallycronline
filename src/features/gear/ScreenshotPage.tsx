import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Download, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { Button, Check, Empty, Modal, Select } from '@/components/ui'
import { download } from './imageCard'
import { usePlanner } from './shared'
import { useSessionField } from './plannerSession'
import { LifeSkillSelect } from './LifeSkillSelect'
import { calculate } from './build'
import { lifeSkills, lifeSkill, emptyLifeGear, type LifeSkill } from './lifeGear'
import { usePrices } from './usePrices'
import {
  screenshotMasteries,
  screenshotData,
  screenshotDefaults,
  screenshotDescription,
  screenshotPriceRequests,
  screenshotSections,
  screenshotSilver,
  type ScreenshotData,
  type ScreenshotOptions,
} from './screenshot'
import { renderScreenshot } from './screenshotCanvas'
import './screenshot.css'

type Preview = { data: ScreenshotData; blob: Blob; url: string; missing: number }
const controls = Object.keys(screenshotSections) as (keyof ScreenshotOptions)[]

function usePng(data: ScreenshotData) {
  const [preview, setPreview] = useState<Preview>()
  const [failed, setFailed] = useState<ScreenshotData>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!data.hasContent) return
    let disposed = false
    let url = ''
    renderScreenshot(data)
      .then(({ blob, missing }) => {
        if (disposed) return
        url = URL.createObjectURL(blob)
        setPreview({ data, blob, url, missing })
      })
      .catch(() => {
        if (!disposed) setFailed(data)
      })
    return () => {
      disposed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [data, attempt])
  return {
    // Removing a private field must immediately invalidate the preceding image.
    preview: preview?.data === data ? preview : undefined,
    failed: failed === data,
    retry: () => {
      setPreview(undefined)
      setFailed(undefined)
      retry((n) => n + 1)
    },
  }
}

function ScreenshotArea({ data, preview, waiting }: { data: ScreenshotData; preview?: Preview; waiting: boolean }) {
  // On phones, stack two crops of the PNG instead of scaling its text down to half size.
  const column = (x: number, width: number, height: number) => (
    <div className="gear-shot-column" style={{ maxWidth: width, aspectRatio: width + ' / ' + height }}>
      {preview && (
        <img
          src={preview.url}
          alt=""
          draggable={false}
          style={{ width: (100 * data.width) / width + '%', left: (-100 * x) / width + '%' }}
        />
      )}
    </div>
  )
  return (
    <figure
      className={clsx('gear-shot-figure', data.gear && data.rightHeight && 'gear-shot-pair')}
      style={{ maxWidth: data.width }}
      aria-label="Screenshot preview"
      aria-busy={waiting || !preview}
    >
      {data.gear && column(0, 399, data.gearHeight)}
      {data.rightHeight > 0 && column(data.rightX, 384, data.rightHeight)}
      <figcaption className="sr-only">{screenshotDescription(data)}</figcaption>
    </figure>
  )
}

function canCopy() {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.write === 'function' &&
    typeof ClipboardItem !== 'undefined' &&
    (typeof ClipboardItem.supports !== 'function' || ClipboardItem.supports('image/png'))
  )
}

async function copyPng(blob: Blob) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    toast.success('Copied to your clipboard!')
  } catch {
    toast.info('Your browser blocked copying. Download the PNG or copy the preview image.')
  }
}

function BuildPicker() {
  const { b, library, pick } = usePlanner()
  const builds = library.builds
  const index = builds.findIndex((other) => other.id === b.id)
  return (
    <div className="gear-shot-build">
      <span>Build</span>
      <div>
        <Button
          size="icon"
          aria-label="Previous build"
          disabled={index <= 0}
          onClick={() => pick(builds[index - 1].id)}
        >
          <ChevronLeft size={19} />
        </Button>
        <Select
          aria-label="Screenshot build"
          options={builds.map(({ id, name }) => ({ value: id, label: name }))}
          value={b.id}
          onChange={pick}
        />
        <Button
          size="icon"
          aria-label="Next build"
          disabled={index >= builds.length - 1}
          onClick={() => pick(builds[index + 1].id)}
        >
          <ChevronRight size={19} />
        </Button>
      </div>
    </div>
  )
}

export default function ScreenshotPage() {
  const { b } = usePlanner()
  // The section switches apply to the whole screenshot session, including
  // hidden fields. Selecting another build clears the old PNG and dialog.
  const [options, setOptions] = useState(screenshotDefaults)
  return (
    <ScreenshotEditor
      key={b.id}
      options={options}
      toggle={(key, checked) => setOptions((prev) => ({ ...prev, [key]: checked }))}
    />
  )
}

function LifePicker({ skill, choose }: { skill: LifeSkill; choose: (value: LifeSkill) => void }) {
  const index = lifeSkills.indexOf(skill)
  return (
    <div className="gear-shot-build">
      <span>Lifeskill</span>
      <div>
        <Button
          size="icon"
          aria-label="Previous lifeskill"
          disabled={index <= 0}
          onClick={() => choose(lifeSkills[index - 1])}
        >
          <ChevronLeft size={19} />
        </Button>
        <LifeSkillSelect label="Screenshot lifeskill" value={skill} choose={choose} />
        <Button
          size="icon"
          aria-label="Next lifeskill"
          disabled={index >= lifeSkills.length - 1}
          onClick={() => choose(lifeSkills[index + 1])}
        >
          <ChevronRight size={19} />
        </Button>
      </div>
    </div>
  )
}

function ScreenshotEditor({
  options,
  toggle,
}: {
  options: ScreenshotOptions
  toggle: (key: keyof ScreenshotOptions, checked: boolean) => void
}) {
  const { b: original, summary: current } = usePlanner()
  const life = original.kind === 'life'
  const [skill, choose] = useState(() => lifeSkill(original))
  // Changing the export preview must leave the saved skill untouched.
  const b = useMemo(
    () =>
      !life || skill === lifeSkill(original)
        ? original
        : { ...original, lifeGear: { ...(original.lifeGear ?? emptyLifeGear), skill } },
    [original, life, skill],
  )
  const summary = useMemo(() => (b === original ? current : calculate(b)), [b, original, current])
  const masteries = useMemo(() => (life ? screenshotMasteries(b, summary) : []), [life, b, summary])
  const [selections, select] = useSessionField('screenshotMasteries')
  const selected = selections.get(b.id)
  const checkedRows = selected ?? masteries.slice(0, 5).map((row) => row.name)
  const [opened, open] = useState<string>()
  const showSilver = options.gear && options.silver
  const prices = usePrices(showSilver ? screenshotPriceRequests(b) : { basic: '', variants: '' })
  const waiting = showSilver && prices.loading
  const silver = useMemo(
    () => (showSilver && !waiting ? screenshotSilver(b, prices.book) : undefined),
    [
      b,
      showSilver,
      waiting,
      prices.book.prices,
      prices.book.variants,
      prices.book.variantSids,
      prices.book.manual,
      prices.book.region,
    ],
  )
  const data = useMemo(
    () => screenshotData(b, summary, options, silver, selected),
    [b, summary, options, silver, selected],
  )
  const { preview, failed, retry } = usePng(data)
  const copy = canCopy()
  return (
    <div className="gear-screenshot">
      <div className="gear-shot-layout">
        <section className="gear-shot-frame" aria-label="Screenshot area">
          <h2>Screenshot Area</h2>
          {!data.hasContent ? (
            <Empty title="Nothing to capture" description="Select Gear or a section with equipped items." />
          ) : failed ? (
            <Empty title="Couldn’t render the image" description="Your browser needs canvas and PNG support.">
              <Button onClick={retry}>
                <RefreshCw size={15} /> Try again
              </Button>
            </Empty>
          ) : (
            <ScreenshotArea data={data} preview={preview} waiting={waiting} />
          )}
        </section>
        <section className="gear-shot-panel" aria-label="Screenshot options">
          <BuildPicker />
          {life && <LifePicker skill={skill} choose={choose} />}
          <div className="gear-shot-checks">
            {controls
              .filter((key) => !life || key !== 'crystals')
              .map((key) => (
                <Check
                  key={key}
                  label={screenshotSections[key]}
                  checked={options[key]}
                  onChange={(checked) => toggle(key, checked)}
                />
              ))}
          </div>
          {data.inactiveCrystals > 0 && (
            <small className="gear-shot-inactive">
              The list includes {data.inactiveCrystals}{' '}
              {data.inactiveCrystals === 1 ? 'crystal in a locked socket' : 'crystals in locked sockets'}. Only active
              crystals count toward stats.
            </small>
          )}
          {!!data.gear?.plannedStones.length && (
            <small className="gear-shot-inactive">
              Lightstones beside empty artifact slots appear on the wheel. They count toward silver but add no stats.
            </small>
          )}
          {life && masteries.length > 0 && (
            <div className="gear-shot-masteries">
              <span>Masteries</span>
              <div className="gear-shot-checks" role="group" aria-label="Masteries">
                {masteries.map((row) => (
                  <Check
                    key={row.name}
                    label={row.name}
                    checked={checkedRows.includes(row.name)}
                    onChange={(on) =>
                      select((prev) =>
                        new Map(prev).set(
                          b.id,
                          on ? [...checkedRows, row.name] : checkedRows.filter((label) => label !== row.name),
                        ),
                      )
                    }
                  />
                ))}
              </div>
            </div>
          )}
          <div className="gear-shot-actions">
            <Button
              variant="primary"
              className="gear-shot-take"
              disabled={!preview || waiting}
              loading={waiting || (!preview && data.hasContent && !failed)}
              onClick={() => {
                if (!preview) return
                open(preview.url)
                if (copy) void copyPng(preview.blob)
              }}
            >
              Take Screenshot
            </Button>
            <small>{copy ? 'Copies the preview as a PNG.' : 'Opens a PNG you can download.'}</small>
            {waiting && <small role="status">Loading silver prices…</small>}
            {showSilver && prices.error && (
              <Button size="sm" variant="ghost" onClick={prices.refresh}>
                <RefreshCw size={14} /> Retry missing prices
              </Button>
            )}
            {preview && preview.missing > 0 && (
              <div role="status">
                <small>Some artwork could not load.</small>
                <Button size="sm" variant="ghost" onClick={retry}>
                  <RefreshCw size={14} /> Retry
                </Button>
              </div>
            )}
          </div>
        </section>
      </div>
      {preview && preview.url === opened && (
        <Modal open onOpenChange={(value) => !value && open(undefined)} title="Screenshot" className="gear-shot-modal">
          <img src={preview.url} alt={screenshotDescription(data)} />
          <div className="gear-shot-save">
            {copy && (
              <Button onClick={() => void copyPng(preview.blob)}>
                <Copy size={16} /> Copy image
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => {
                try {
                  download(preview.blob, 'gear-screenshot.png')
                } catch {
                  toast.error('The download could not start. Save the preview image instead.')
                }
              }}
            >
              <Download size={16} /> Download PNG
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
