import { useEffect, useRef, useState, type Dispatch } from 'react'
import { CheckCircle2, FileImage, Inbox, Monitor, ScanText, ScreenShareOff, X } from 'lucide-react'
import { Form } from 'radix-ui'
import ReactCrop, { type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { fullCrop } from '@/companion/ocr'
import { Button, Check, Tabs } from '@/components/ui'
import {
  bannerLifetime,
  bannerTextLimit,
  freshBanner,
  parseBanner,
  type Banner,
  type BannerAction,
  type BannerInbox,
  type BannerSource,
} from './banner'
import { BannerCapture, screenshotTime, supportedImage, upperStrip, usableCrop } from './bannerCapture'
import './banner.css'

const sources = { text: 'Paste text', screenshot: 'Screenshot', window: 'Window' }
const modes = Object.entries(sources).map(([value, label]) => ({ value, label }))
type Props = {
  region: string
  now: number
  inbox: BannerInbox
  dispatch: Dispatch<BannerAction>
  review: (item: Banner) => void
  close: () => void
}

export function BannerReader({ region, now, inbox, dispatch, review, close }: Props) {
  const [mode, setMode] = useState<BannerSource>('text')
  const [text, setText] = useState('')
  const [at, setAt] = useState(0)
  const [url, setUrl] = useState('')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [area, setArea] = useState<PercentCrop>()
  const [invert, setInvert] = useState(true)
  const [ready, setReady] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'choosing' | 'reading' | 'watching'>('idle')
  const [error, setError] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [capture] = useState(() => new BannerCapture())
  const file = useRef<HTMLInputElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const watching = phase === 'watching'
  const busy = phase !== 'idle'
  const pending = inbox.pending
  const selected = usableCrop(area, !!stream)

  useEffect(() => {
    const checked = Date.now()
    if (pending.some((item) => !freshBanner(item.at, checked))) dispatch({ type: 'expire', now: checked })
  }, [dispatch, now, pending])

  useEffect(() => {
    const hide = () => {
      capture.stop()
      close()
    }
    window.addEventListener('pagehide', hide)
    return () => {
      window.removeEventListener('pagehide', hide)
      capture.stop()
    }
  }, [capture, close])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  useEffect(() => {
    const player = video.current
    if (!player || !stream) return
    player.srcObject = stream
    // Chromium can suspend muted autoplay when the crop preview is hidden.
    // Play explicitly while this reader owns the user-selected window.
    void player.play().catch(() => {
      if (player.srcObject === stream) reset('The shared window could not play. Try a screenshot.')
    })
    return () => {
      player.srcObject = null
    }
  }, [stream])

  function reset(message = '') {
    capture.stop()
    setText('')
    setAt(0)
    setUrl('')
    setStream(null)
    setArea(undefined)
    setReady(false)
    setPhase('idle')
    setError(message)
    setShowNote(false)
  }
  function load(input: File) {
    if (!supportedImage(input)) {
      reset('Choose a PNG, JPEG or WebP up to 18 MB.')
      return
    }
    const captured = screenshotTime(input, Date.now())
    if (captured === null) {
      reset('Choose a screenshot from the last two minutes or check your device clock.')
      return
    }
    reset()
    setMode('screenshot')
    setAt(captured)
    setUrl(URL.createObjectURL(input))
  }
  async function share() {
    reset()
    setPhase('choosing')
    const result = await capture.choose(() => reset())
    if (!result) return
    if (typeof result === 'string') reset(result)
    else {
      setStream(result)
      setPhase('idle')
    }
  }
  function check(value: string, captured: number, confidence?: number, baseline?: boolean) {
    const signal = parseBanner(value, confidence)
    dispatch({
      type: 'read',
      signal,
      source: mode,
      at: captured,
      now: Date.now(),
      confidence,
      baseline,
    })
    if (mode === 'text' && 'target' in signal) setText('')
    setShowNote(true)
  }
  function read(watch: boolean) {
    const element = video.current ?? image.current
    if (busy || !ready || !selected || !element) return
    if (url && !freshBanner(at, Date.now())) {
      reset('This screenshot expired. Choose a recent image.')
      return
    }
    setPhase(watch ? 'watching' : 'reading')
    setShowNote(false)
    capture.read({
      element,
      area,
      invert,
      watch,
      receive: (result, captured, baseline) => {
        check(result.text, url ? at : captured, result.confidence, watch ? baseline : undefined)
        if (!watch) setPhase('idle')
      },
      failed: reset,
    })
  }

  return (
    <section className="bo-banner" id="bo-banner-reader" aria-label="Notification banner reader">
      <div className="bo-between">
        <div>
          <h3 className="bo-line">
            <ScanText size={17} />
            English notification banners
          </h3>
          <small>PC {region} · Text and images stay on this device. Nothing posts automatically.</small>
        </div>
        <Button size="sm" variant="ghost" onClick={close}>
          <X size={15} />
          Close reader
        </Button>
      </div>
      <div className="bo-banner-layout">
        <div
          className="stack bo-banner-source"
          onPaste={(e) => {
            const input = e.clipboardData.files[0]
            if (input && !busy && mode !== 'window') {
              e.preventDefault()
              load(input)
            } else if (
              e.target instanceof HTMLTextAreaElement &&
              e.target.selectionStart === 0 &&
              e.target.selectionEnd === text.length
            ) {
              setAt(Date.now())
            }
          }}
        >
          <Tabs
            className="bo-segment"
            aria-label="Banner source"
            value={mode}
            options={modes}
            onChange={(v) => {
              reset()
              setMode(v as BannerSource)
            }}
          />
          {mode === 'text' ? (
            <Form.Root
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                if (!text.trim()) return
                check(text, at)
              }}
            >
              <Form.Field name="banner" className="ui-field">
                <Form.Label>Banner text</Form.Label>
                <Form.Control asChild>
                  <textarea
                    className="ui-input"
                    rows={3}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="A Blue Whale has appeared in the Balenos Sea!"
                    value={text}
                    onChange={(e) => {
                      const value = e.target.value
                      if (!text.trim()) setAt(Date.now())
                      setText(value.slice(0, bannerTextLimit + 1))
                      setShowNote(false)
                      setError(value.length > bannerTextLimit ? 'Use one short announcement at a time.' : '')
                    }}
                  />
                </Form.Control>
              </Form.Field>
              <div className="bo-between">
                <small>Paste one current appearance announcement.</small>
                <div className="row">
                  {text && (
                    <Button size="sm" variant="ghost" onClick={() => reset()}>
                      Clear
                    </Button>
                  )}
                  <Button type="submit" disabled={!text.trim() || !!error}>
                    Check banner
                  </Button>
                </div>
              </div>
            </Form.Root>
          ) : (
            <>
              {mode === 'screenshot' ? (
                <div className="row">
                  <input
                    hidden
                    ref={file}
                    type="file"
                    aria-label="Banner screenshot"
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
                  {url ? (
                    <Button variant="ghost" onClick={() => reset()}>
                      Remove image
                    </Button>
                  ) : (
                    <small>Use a recent PNG, JPEG or WebP up to 18 MB.</small>
                  )}
                </div>
              ) : (
                <>
                  <div className="row">
                    {stream || phase === 'choosing' ? (
                      <Button variant="danger" onClick={() => reset()}>
                        <ScreenShareOff size={16} />
                        {stream ? 'Stop sharing' : 'Cancel sharing'}
                      </Button>
                    ) : (
                      <Button onClick={share}>
                        <Monitor size={16} />
                        Choose a window
                      </Button>
                    )}
                    {stream && (
                      <strong className="bo-positive">
                        {watching ? 'Watching for new banners' : 'Sharing window'}
                      </strong>
                    )}
                  </div>
                  <small>
                    {watching
                      ? 'The first frame is skipped. Keep the game visible and this reader open. Hidden tabs can miss events.'
                      : 'Choose only your game window. Your browser shares the full window without audio. Only the selected area is read.'}
                  </small>
                </>
              )}
              {(stream || url) && (
                <>
                  {!watching && <small>Drag around one banner. Keep chat and private details outside the crop.</small>}
                  <div className={watching ? 'sr-only' : 'bo-banner-crop'} aria-hidden={watching || undefined}>
                    <ReactCrop
                      crop={area}
                      onChange={(_, percent) => setArea(percent)}
                      disabled={busy}
                      minWidth={10}
                      minHeight={10}
                      keepSelection
                    >
                      {stream ? (
                        <video
                          ref={video}
                          muted
                          autoPlay
                          playsInline
                          aria-label="Shared window preview"
                          onLoadedData={() => setReady(true)}
                          onResize={() => {
                            if (!ready) return
                            if (busy) reset('The shared window resized. Choose it again and check the crop.')
                            else setArea(undefined)
                          }}
                          onError={() => reset('Unable to preview this window. Try a screenshot.')}
                        />
                      ) : (
                        <img
                          ref={image}
                          alt="Local screenshot for banner recognition"
                          src={url}
                          key={url}
                          onLoad={(e) => {
                            if (e.currentTarget.naturalWidth * e.currentTarget.naturalHeight > 42_000_000) {
                              reset('Crop this image to less than 42 megapixels first.')
                            } else setReady(true)
                          }}
                          onError={() => reset('This image could not be decoded.')}
                        />
                      )}
                    </ReactCrop>
                  </div>
                  {!watching && (
                    <>
                      <div className="row">
                        <Button size="sm" onClick={() => setArea(upperStrip)} disabled={busy || !ready}>
                          Select upper strip
                        </Button>
                        {stream && (
                          <Button
                            size="sm"
                            onClick={() => setArea({ ...fullCrop, y: 25, height: 50 })}
                            disabled={busy || !ready}
                          >
                            Select middle strip
                          </Button>
                        )}
                        {url && (
                          <Button size="sm" onClick={() => setArea(fullCrop)} disabled={busy || !ready}>
                            Entire screenshot
                          </Button>
                        )}
                        {area && (
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setArea(undefined)}>
                            Reset crop
                          </Button>
                        )}
                      </div>
                      {stream && area && !selected && <small>Select at most half the window.</small>}
                      <div className="bo-between">
                        <Check label="Light text on dark" checked={invert} onChange={setInvert} disabled={busy} />
                        <div className="row">
                          <Button
                            disabled={!ready || !selected}
                            loading={phase === 'reading'}
                            onClick={() => read(false)}
                          >
                            <ScanText size={16} />
                            {stream ? 'Read once' : 'Read screenshot'}
                          </Button>
                          {stream && (
                            <Button variant="primary" disabled={!ready || !selected || busy} onClick={() => read(true)}>
                              Watch banners
                            </Button>
                          )}
                        </div>
                      </div>
                      {stream && (
                        <small>Watch skips the first frame and checks changed crops about every two seconds.</small>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
          {error && (
            <p className="bo-caution" role="alert">
              {error}
            </p>
          )}
          {showNote && inbox.note && <small role="status">{inbox.note}</small>}
        </div>
        <section className="bo-banner-inbox" aria-label="Banner review queue">
          <div className="bo-between">
            <h3 className="bo-line">
              <Inbox size={17} />
              Review queue
            </h3>
            <strong className="bo-accent">{pending.length} pending</strong>
          </div>
          <small>
            Check each sighting in-game. Entries expire after two minutes. Closing the reader clears this queue.
          </small>
          {!pending.length && (
            <div className="bo-line bo-banner-wait">
              <CheckCircle2 size={16} />
              Nothing to review
            </div>
          )}
          {pending.map((item) => (
            <div className="bo-banner-item" key={item.target}>
              <div className="bo-grow">
                <strong>{item.target}</strong>
                {item.mentionedArea && <small>{item.mentionedArea}</small>}
                <small>
                  {sources[item.source]}
                  {item.confidence !== undefined && ' · OCR confidence ' + item.confidence + '%'} ·{' '}
                  {Math.max(0, Math.ceil((bannerLifetime - Math.max(now - item.at, 0)) / 1000))}s left
                </small>
              </div>
              <Button size="sm" aria-label={'Review ' + item.target} onClick={() => review(item)}>
                Review
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={'Dismiss ' + item.target}
                onClick={() => dispatch({ type: 'dismiss', item })}
              >
                <X size={16} />
              </Button>
            </div>
          ))}
        </section>
      </div>
    </section>
  )
}
