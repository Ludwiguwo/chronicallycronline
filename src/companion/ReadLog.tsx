import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Check as Tick, ScanText, Square } from 'lucide-react'
import { ScrollArea } from 'radix-ui'
import { toast } from 'sonner'
import { CaptureArea, useCaptureSource } from './CaptureSource'
import type { PercentCrop } from 'react-image-crop'
import { useRareFlash } from './useRareFlash'
import { Button, Check, Input, ItemIcon, Modal } from '@/components/ui'
import { silver } from '@/lib/format'
import type { Listing, Source } from '@/features/market/model'
import type { Spot } from '@/features/grind/catalog'
import { useDropPrices } from '@/features/grind/dropPrices'
import { newSession, totals, type Region } from '@/features/grind/session'
import {
  addLoot,
  sessionFor,
  type Draft,
  type LootItem,
  type Candidate,
  type MatchedLine,
  itemKey,
  matchLoot,
  changedLines,
  parseLoot,
  batchLimit,
} from './loot'
import { fullCrop, prepareImage, TextReader, framePixels, sameFrame } from './ocr'

type Props = {
  draft: Draft
  region: Region
  spot?: Spot
  catalog?: Source<Listing[]>
  index: Map<string, LootItem | null>
  close: () => void
  append: (values: MatchedLine[], announced?: boolean) => boolean
  cue: (lines: MatchedLine[], live: boolean) => boolean
}
export function ReadLog({ draft, region, spot, catalog, index, close, append, cue }: Props) {
  const [invert, setInvert] = useState(false)
  const [flip, setFlip] = useState(false)
  const [skip, setSkip] = useState(true)
  const [rareArea, setRareArea] = useState<PercentCrop | null>(null)
  const [pickingRare, setPickingRare] = useState(false)

  const [base] = useState(() => newSession(region))
  const pixels = useRef<Uint8ClampedArray | null>(null)

  const [working, setWorking] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const [text, setText] = useState('')
  const [confidence, setConfidence] = useState<number>()
  const [watching, setWatching] = useState(false)
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const [allLines, setLines] = useState<Candidate[]>([])
  const [review, setReview] = useState(false)
  const [corrected, setCorrected] = useState<Record<string, number>>({})
  const reader = useRef<TextReader | null>(null)

  const last = useRef<Candidate[]>([])
  const active = useRef(false)
  const added = useRef(0)
  const announced = useRef(false)
  const cueLive = useRef<(lines: Candidate[]) => boolean>(() => false)
  const timer = useRef<number>(0)

  const candidates = useMemo(() => (review ? allLines : parseLoot(text)), [review, allLines, text])
  const { apply } = useDropPrices(region)
  cueLive.current = (lines) =>
    cue(
      matchLoot(lines, index, spot, catalog, region).map((row) => {
        const value = apply(row.value)
        return { ...row, value, known: row.known || value !== row.value }
      }),
      true,
    )
  const rows = useMemo(
    () =>
      matchLoot(candidates, index, spot, catalog, region).map((line) => {
        const value = apply(line.value)
        return { ...line, value, known: line.known || value !== line.value }
      }),
    [candidates, index, spot, catalog, region, apply],
  )
  const included = (key: string, known: boolean) => (Object.hasOwn(choices, key) ? choices[key] : known)
  const count = (key: string, quantity: number) => (Object.hasOwn(corrected, key) ? corrected[key] : quantity)
  const chosen = rows.filter((r) => included(itemKey(r.value.item), r.known))
  const accepted = chosen.map((row) => ({
    ...row,
    value: { ...row.value, quantity: count(itemKey(row.value.item), row.value.quantity) },
  }))
  const quantityOk =
    accepted.length > 0 &&
    accepted.every((r) => Number.isSafeInteger(r.value.quantity) && r.value.quantity > 0 && r.value.quantity <= 1e8)
  const after = quantityOk ? addLoot(draft, accepted) : null
  const valid = !!after
  const amounts = after ? totals(sessionFor(base, after, 1)) : null
  const net = amounts ? amounts.net - totals(sessionFor(base, draft, 1)).net : 0

  const capture = useCaptureSource({
    onStop: () => {
      setPickingRare(false)
      setRareArea(null)
      pixels.current = null
      halt()
      reader.current?.close()
      reader.current = null
      setWorking(false)
      setConfidence(undefined)
      setStatus('')
    },
    onEnd: () => setStatus('Capture stopped. Review the lines below.'),
    onError: setError,
  })
  const { image, video, source, stream, ready, area, generation, mounted, release } = capture
  const haveSource = !!source || !!stream
  const flash = useRareFlash(capture, watching, rareArea)
  const choosingFlash = flash.on && pickingRare && !watching
  const currentCrop = choosingFlash ? { ...capture, area: rareArea ?? area, crop: setRareArea } : capture
  function halt() {
    active.current = false
    window.clearTimeout(timer.current)
    setWatching(false)
  }
  useEffect(
    () => () => {
      active.current = false
      window.clearTimeout(timer.current)
      reader.current?.close()
    },
    [],
  )
  function edit(value: string) {
    setText(value)
    setChoices({})
    setCorrected({})
    setReview(false)
    setLines([])
  }
  async function read(continuous = false) {
    const el = video.current ?? image.current
    if (!ready || !el || !mounted.current) return
    setWorking(true)
    setError('')
    setStatus('Preparing image…')
    const request = generation.current
    let guard = 0
    try {
      if (continuous) flash.beforeRead.current()
      const capturedAt = performance.now()
      const canvas = prepareImage(el, area, invert)
      if (continuous && skip) {
        const current = framePixels(canvas)
        if (current && sameFrame(pixels.current, current)) {
          setStatus(added.current + ' log lines collected. No change in the crop.')
          if (active.current) timer.current = window.setTimeout(() => void read(true), 3500)
          return
        }
        pixels.current = current
      }
      reader.current ??= new TextReader()
      const result = await Promise.race([
        reader.current.recognize(canvas, (step, p) =>
          setStatus(
            step === 'recognizing text' ? 'Reading text · ' + Math.round(p * 100) + '%' : 'Preparing local reader…',
          ),
        ),
        new Promise<never>((_, reject) => {
          guard = window.setTimeout(() => reject(new Error('Text recognition timed out. Try a smaller crop.')), 60000)
        }),
      ])
      if (!mounted.current || generation.current !== request) return
      if (continuous && !active.current) return
      setConfidence(result.confidence)
      if (!continuous) {
        edit(result.text)
        setStatus(
          result.text ? 'Review the recognized items.' : 'No text found. Tighten the crop or switch the text color.',
        )
      } else {
        const parsed = parseLoot(result.text)
        if (flip) parsed.reverse()
        if (parsed.length) {
          const delta = changedLines(last.current, parsed).slice(0, batchLimit - added.current)
          if (delta.length && (flash.cues.consume(capturedAt) || cueLive.current(delta))) announced.current = true
          last.current = parsed
          added.current = Math.min(batchLimit, added.current + delta.length)
          setLines((values) => [...values, ...delta].slice(0, batchLimit))
          setStatus(added.current + ' log lines collected. Repeated lines may need correction.')
        } else setStatus('Waiting for visible loot lines…')
        if (added.current >= batchLimit) {
          release()
          setStatus('Reached 2,000 lines. Capture stopped. Review and add this batch.')
        } else if (active.current) timer.current = window.setTimeout(() => void read(true), 3500)
      }
    } catch (e) {
      if (!mounted.current || generation.current !== request) return
      reader.current?.close()
      reader.current = null
      halt()
      setStatus('')
      setError(
        e instanceof Error && /^(Text recognition timed out|Choose a larger)/.test(e.message)
          ? e.message
          : 'Couldn’t read this image. Try the screenshot again or paste the log as text.',
      )
    } finally {
      clearTimeout(guard)
      if (mounted.current && generation.current === request) setWorking(false)
    }
  }
  function start() {
    setChoices({})
    setCorrected({})
    setText('')
    setLines([])
    setReview(true)
    setPickingRare(false)
    announced.current = false
    pixels.current = null
    last.current = []
    added.current = 0
    active.current = true
    setWatching(true)
    void read(true)
  }
  function accept() {
    if (!valid || watching || working) return
    if (append(accepted, review && announced.current)) {
      release()
      toast.success('Added ' + accepted.length + ' loot types to your draft')
      close()
    }
  }
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) {
          release()
          close()
        }
      }}
      className="cr-reader"
      title="Read item log"
      description="Paste item names in English or your menu language. Image recognition reads English and runs on this device. Review all quantities before adding loot."
    >
      <div className="stack" onPaste={!watching && !working ? capture.paste : undefined}>
        <CaptureArea
          capture={currentCrop}
          disabled={watching || working}
          hint={
            choosingFlash
              ? 'Select the rare item log for highlight detection. Keep chat outside both crops.'
              : 'Drag over the item log to crop it. Keep private chat outside the selected area.'
          }
        />
        {flash.on && (
          <div className="cc-form-row">
            <small className="cc-note">Rare flash · {rareArea ? 'Separate crop' : 'Uses the item log crop'}</small>
            {!watching && (
              <div className="row">
                {rareArea && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={working}
                    onClick={() => {
                      setRareArea(null)
                      setPickingRare(false)
                    }}
                  >
                    Use item log crop
                  </Button>
                )}
                <Button size="sm" disabled={working || !ready} onClick={() => setPickingRare((v) => !v)}>
                  {choosingFlash ? 'Back to item log' : 'Set rare log crop'}
                </Button>
              </div>
            )}
          </div>
        )}
        {haveSource && (
          <>
            <div className="cc-form-row">
              <div className="row">
                <Check
                  checked={invert}
                  disabled={working || watching}
                  onChange={setInvert}
                  label="Light text on dark"
                />
                {stream && (
                  <Check
                    checked={skip}
                    onChange={setSkip}
                    disabled={working || watching}
                    label="Skip unchanged frames"
                  />
                )}
                {stream && (
                  <Check checked={flip} onChange={setFlip} disabled={working || watching} label="Newest first" />
                )}
                <Button
                  variant="ghost"
                  disabled={watching || working}
                  size="sm"
                  onClick={() => currentCrop.crop(fullCrop)}
                >
                  Reset crop
                </Button>
              </div>
              <div className="row">
                <Button
                  onClick={() => void read()}
                  loading={working && !watching}
                  disabled={!ready || watching || choosingFlash}
                >
                  <ScanText size={16} />
                  Read once
                </Button>
                {stream &&
                  (watching ? (
                    <Button variant="danger" onClick={capture.end}>
                      <Square size={14} />
                      Stop & review
                    </Button>
                  ) : (
                    <Button disabled={!ready || working || choosingFlash} variant="primary" onClick={start}>
                      <Camera size={15} />
                      Watch log
                    </Button>
                  ))}
              </div>
            </div>
            {stream && (
              <p className="cc-note">
                Watch log starts a new batch with the visible lines and checks the crop every few seconds. Keep this
                panel open. Overlapping lines, scrolling and hidden tabs can change the totals.
              </p>
            )}
          </>
        )}
        {error && (
          <p className="cc-error" role="alert">
            {error}
          </p>
        )}
        {status && (
          <p className="cr-status" role="status">
            {status}
            {confidence !== undefined && !working ? ' · OCR confidence ' + confidence + '%' : ''}
          </p>
        )}
        <label className="ui-field">
          <span>
            {review ? 'Collected lines' : 'Loot text'}
            <small className="muted">{candidates.length} parsed</small>
          </span>
          <textarea
            className="ui-input"
            aria-label="Loot text"
            rows={haveSource ? 3 : 6}
            maxLength={batchLimit * 181}
            readOnly={watching || working}
            placeholder={'Black Stone x45\nYou have obtained [Caphras Stone] x5.\nMemory Fragment x2'}
            value={review ? allLines.map((v) => v.item + ' x' + v.quantity).join('\n') : text}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        {!!rows.length && (
          <>
            <p className="cc-note">
              Check the quantities. Your custom prices take priority over PC {region} base prices. Unmatched items start
              unselected.
            </p>
            <ScrollArea.Root className="cr-match-area">
              <ScrollArea.Viewport className="cr-match-view">
                {rows.map((row) => {
                  const { value } = row,
                    key = itemKey(value.item)
                  const checked = included(key, row.known)
                  return (
                    <div key={key} className="cr-match">
                      <Check
                        checked={checked}
                        onChange={(v) => setChoices((prev) => ({ ...prev, [key]: v }))}
                        aria-label={'Include ' + value.item}
                        disabled={watching}
                      />
                      <ItemIcon id={value.id} size={29} name={value.item} />
                      <div>
                        <strong>{value.item}</strong>
                        <small>
                          {row.known && value.id && !value.price
                            ? 'Item #' + value.id + ' · Enter price'
                            : row.known
                              ? (value.quote?.source.startsWith('Custom')
                                  ? value.quote.source
                                  : row.trash
                                    ? 'Junk loot'
                                    : value.channel === 'vendor'
                                      ? 'Vendor'
                                      : 'Market') +
                                ' · ' +
                                silver(value.price) +
                                ' each'
                              : 'Unmatched · manual price'}
                        </small>
                      </div>
                      <Input
                        type="number"
                        min={1}
                        max={1e8}
                        disabled={watching || !checked}
                        aria-label={'Quantity of ' + value.item}
                        value={count(key, value.quantity)}
                        onChange={(e) => setCorrected((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                      />
                    </div>
                  )
                })}
              </ScrollArea.Viewport>
              <ScrollArea.Scrollbar className="cr-scrollbar" orientation="vertical">
                <ScrollArea.Thumb className="cr-thumb" />
              </ScrollArea.Scrollbar>
            </ScrollArea.Root>
            {amounts && (
              <div className="cr-projection" aria-label="Estimated loot value" role="group">
                <div>
                  <small>Selected net silver</small>
                  <strong>
                    {net > 0 ? '+' : ''}
                    {silver(net)}
                  </strong>
                </div>
                <div>
                  <small>Draft after review</small>
                  <strong>{silver(amounts.net)}</strong>
                </div>
                <small>
                  {watching
                    ? 'Provisional. Stop and review before adding loot.'
                    : 'Includes your payout settings and costs.'}
                  {amounts.unpriced ? ' Unpriced entries count as zero.' : ''}
                </small>
              </div>
            )}
            {chosen.length > 0 && !valid && (
              <p role="alert" className="cc-error">
                {quantityOk
                  ? 'This batch would exceed the draft limit. Review combined counts and keep up to 80 loot and supply entries.'
                  : 'Each quantity must be a whole number between 1 and 100,000,000.'}
              </p>
            )}
          </>
        )}
        <div className="cc-form-row">
          <span className="cc-note">
            {text.split(/\r?\n/).filter((s) => s.trim()).length > batchLimit && !review
              ? 'Only the first 2,000 lines are parsed.'
              : chosen.length + ' of ' + rows.length + ' types selected'}
          </span>
          <Button variant="primary" disabled={!valid || working || watching} onClick={accept}>
            <Tick size={16} />
            Add to loot
          </Button>
        </div>
      </div>
    </Modal>
  )
}
