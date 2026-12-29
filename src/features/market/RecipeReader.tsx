import { useEffect, useMemo, useRef, useState } from 'react'
import { FileImage, ScanText } from 'lucide-react'
import { Form } from 'radix-ui'
import ReactCrop, { type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { Button, Check, ItemIcon, Modal } from '@/components/ui'
import { fullCrop, prepareImage, TextReader } from '@/companion/ocr'
import { useMarket } from './common'
import { previewQuantities, recipeTextLimit, type ReviewedQuantity } from './recipeImport'
import { grades, type RecipeOverrides, type Trade } from './recipes'

type Props = {
  trade: Trade
  overrides: RecipeOverrides
  save: (rows: ReviewedQuantity[]) => void
  close: () => void
}
export default function RecipeReader({ trade, overrides, save, close }: Props) {
  const { identities: byId, region } = useMarket()
  const file = useRef<HTMLInputElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const worker = useRef<TextReader | null>(null)
  const timeout = useRef<number>(0)
  const [source, setSource] = useState('')
  const [crop, setCrop] = useState<PercentCrop>(fullCrop)
  const [light, setLight] = useState(true)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [checked, choose] = useState<Record<number, boolean>>({})
  const {
    proposed,
    ignored,
    error: problem,
  } = useMemo(() => previewQuantities(text, trade, byId, overrides), [text, trade, byId, overrides])
  const isSelected = (row: ReviewedQuantity) => checked[row.id] ?? !row.paired
  const selected = proposed.filter(isSelected)
  const paired = proposed.filter((row) => row.paired)
  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source)
    },
    [source],
  )
  useEffect(
    () => () => {
      window.clearTimeout(timeout.current)
      worker.current?.close()
      worker.current = null
    },
    [],
  )
  function replace(next: string) {
    setText(next)
    // An additional scan must not reselect rows the player deliberately skipped.
    choose((current) => (next.trim() ? Object.fromEntries(Object.entries(current).filter(([, value]) => !value)) : {}))
  }
  function load(input: File) {
    if (busy) return
    if (!['image/png', 'image/webp', 'image/jpeg'].includes(input.type) || input.size > 18 * 1024 * 1024) {
      setError('Use a PNG, JPEG or WebP screenshot up to 18 MB.')
      return
    }
    setError('')
    setStatus('')
    setReady(false)
    setCrop(fullCrop)
    setSource(URL.createObjectURL(input))
  }
  async function read() {
    if (!ready || busy || !image.current) return
    const reader = (worker.current ??= new TextReader())
    setBusy(true)
    setStatus('Preparing local reader…')
    setError('')
    try {
      const canvas = prepareImage(image.current, crop, light)
      const result = await Promise.race([
        reader.recognize(canvas, (step, p) => {
          if (step === 'recognizing text' && worker.current === reader)
            setStatus('Reading image · ' + Math.round(p * 100) + '%')
        }),
        new Promise<never>((_, reject) => {
          timeout.current = window.setTimeout(
            () => reject(new Error('Timed out. Try selecting a smaller area.')),
            60000,
          )
        }),
      ])
      if (worker.current !== reader) return
      if (!result.text) {
        setStatus('No text found. Adjust the crop or switch the text color.')
        return
      }
      const appended = [text.trimEnd(), result.text].filter(Boolean).join('\n')
      if (appended.length > recipeTextLimit)
        throw new Error('The result exceeds 50,000 characters. Try a smaller crop.')
      replace(appended)
      setStatus('Text added · OCR confidence ' + result.confidence + '%. Check each number against the screenshot.')
    } catch (e) {
      if (worker.current !== reader) return
      reader.close()
      worker.current = null
      setStatus('')
      setError(
        e instanceof Error && /^(Timed out|The result exceeds|Choose a larger)/.test(e.message)
          ? e.message
          : 'Couldn’t read this image. Try cropping again or paste your recipes as text.',
      )
    } finally {
      window.clearTimeout(timeout.current)
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="mk-dialog mk-reader"
      title="Add packing quantities"
      description={
        'PC ' +
        region +
        ' · All ' +
        trade +
        ' ranks. Reviewed counts replace community estimates. Publisher and saved counts stay unchanged. Images and text stay on this device.'
      }
    >
      <Form.Root
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy && selected.length) save(selected)
        }}
        onPaste={(e) => {
          const input = e.clipboardData.files[0]
          if (input) {
            e.preventDefault()
            load(input)
          }
        }}
      >
        <div className="row">
          <input
            hidden
            ref={file}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            onChange={(e) => {
              const input = e.target.files?.[0]
              e.target.value = ''
              if (input) load(input)
            }}
          />
          <Button onClick={() => file.current?.click()} disabled={busy}>
            <FileImage size={16} />
            Choose screenshot
          </Button>
          {source ? (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setSource('')
                setStatus('')
                setError('')
              }}
            >
              Remove image
            </Button>
          ) : (
            <span className="mk-note">Or paste a screenshot here.</span>
          )}
        </div>
        {source && (
          <>
            <p className="mk-note">Crop to the English recipe lines for a single box. Leave unrelated numbers out.</p>
            <div className="mk-reader-crop">
              <ReactCrop
                crop={crop}
                onChange={(_, area) => setCrop(area)}
                disabled={busy}
                minWidth={10}
                minHeight={10}
                keepSelection
              >
                <img
                  key={source}
                  ref={image}
                  alt="Local recipe screenshot"
                  src={source}
                  onLoad={(e) => {
                    if (e.currentTarget.naturalWidth * e.currentTarget.naturalHeight > 42_000_000) {
                      setSource('')
                      setError('Crop the image to 42 megapixels or less first.')
                    } else setReady(true)
                  }}
                  onError={() => {
                    setSource('')
                    setError('Unable to decode this file.')
                  }}
                />
              </ReactCrop>
            </div>
            <div className="mk-between">
              <Check checked={light} onChange={setLight} label="Light text on dark" disabled={busy} />
              <div className="row">
                <Button size="sm" variant="ghost" onClick={() => setCrop(fullCrop)} disabled={busy}>
                  Reset crop
                </Button>
                <Button size="sm" onClick={() => void read()} disabled={!ready} loading={busy}>
                  {!busy && <ScanText size={16} />} Read crop
                </Button>
              </div>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="mk-down">
            {error}
          </p>
        )}
        {status && (
          <p role="status" className="mk-note">
            {status}
          </p>
        )}
        <Form.Field name="quantities" className="ui-field">
          <Form.Label>Recipe text · items per box</Form.Label>
          <Form.Control asChild>
            <textarea
              className="ui-input"
              value={text}
              readOnly={busy}
              rows={source ? 3 : 5}
              spellCheck={false}
              maxLength={recipeTextLimit}
              placeholder={'English dish name × count\n#itemID, count'}
              onChange={(e) => replace(e.target.value)}
            />
          </Form.Control>
          <small>Enter one name or item ID and a count per line. Correct mistakes here before saving.</small>
        </Form.Field>
        {problem && (
          <p role="alert" className="mk-down">
            {problem}
          </p>
        )}
        {!!ignored.length && (
          <div className="mk-reader-errors">
            <strong className="mk-warning">
              {ignored.length} {ignored.length === 1 ? 'line' : 'lines'} skipped
            </strong>
            {ignored.map((row) => (
              <small key={row.line}>
                Line {row.line} · {row.reason}
              </small>
            ))}
          </div>
        )}
        {!!proposed.length && (
          <>
            <div className="mk-between">
              <strong>Review quantities</strong>
              {!!paired.length && (
                <Check
                  label="Include all 3-to-1 substitutions"
                  disabled={busy}
                  checked={paired.every(isSelected)}
                  onChange={(value) =>
                    choose((current) => ({
                      ...current,
                      ...Object.fromEntries(paired.map((row) => [row.id, value])),
                    }))
                  }
                />
              )}
            </div>
            <div className="mk-reader-list">
              {proposed.map((row) => (
                <div key={row.id} className="mk-reader-row">
                  <Check
                    aria-label={'Include ' + row.name}
                    disabled={busy}
                    checked={isSelected(row)}
                    onChange={(value) => choose((current) => ({ ...current, [row.id]: value }))}
                  />
                  <ItemIcon id={row.id} size={30} />
                  <div>
                    {row.name}
                    <small>
                      {grades[row.grade]} · #{row.id}
                      {row.paired ? ' · 3-to-1 substitution' : ''}
                    </small>
                  </div>
                  <strong>× {row.units}</strong>
                </div>
              ))}
            </div>
          </>
        )}
        <div className="mk-actions">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy || !selected.length}>
            Save {selected.length || ''} {selected.length === 1 ? 'recipe' : 'recipes'}
          </Button>
        </div>
      </Form.Root>
    </Modal>
  )
}
