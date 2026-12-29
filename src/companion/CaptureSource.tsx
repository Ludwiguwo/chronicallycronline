import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react'
import { FileImage, Monitor, ScreenShareOff } from 'lucide-react'
import ReactCrop, { type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { Button } from '@/components/ui'
import { fullCrop } from './ocr'

type Options = {
  onStop: () => void
  onEnd: () => void
  onError: (message: string) => void
}

// Sources and crops never enter useSaved. Invalidate outstanding recognitions
// before replacing a source, including when a system chooser is still open.
export function useCaptureSource(options: Options) {
  const events = useRef(options)
  events.current = options
  const image = useRef<HTMLImageElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const media = useRef<MediaStream | null>(null)
  const generation = useRef(0)
  const mounted = useRef(true)
  const [source, setSource] = useState('')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [area, crop] = useState<PercentCrop>(fullCrop)
  const [choosing, choose] = useState(false)
  const release = useCallback(() => {
    generation.current++
    media.current?.getTracks().forEach((track) => track.stop())
    media.current = null
    if (!mounted.current) return
    choose(false)
    setStream(null)
    setSource('')
    setReady(false)
    events.current.onStop()
  }, [])
  const end = useCallback(() => {
    release()
    if (mounted.current) events.current.onEnd()
  }, [release])
  useEffect(() => {
    mounted.current = true
    window.addEventListener('pagehide', end)
    return () => {
      mounted.current = false
      window.removeEventListener('pagehide', end)
      release()
    }
  }, [release, end])
  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source)
    },
    [source],
  )
  useEffect(() => {
    const player = video.current
    if (!player || !stream) return
    player.srcObject = stream
    // Chromium can suspend muted autoplay as soon as the crop scrolls out of
    // view. Play the user-selected source explicitly so scans continue.
    void player.play().catch(() => {
      if (media.current !== stream) return
      release()
      events.current.onError('The window could not play. Choose a visible window or try a screenshot.')
    })
    const track = stream.getVideoTracks()[0]
    if (!track || track.readyState === 'ended') {
      end()
      return
    }
    track.addEventListener('ended', end)
    return () => {
      track.removeEventListener('ended', end)
      player.srcObject = null
    }
  }, [stream, end, release])

  function load(file: File) {
    if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type) || file.size > 18 * 1024 * 1024) {
      events.current.onError('Select a PNG, JPEG or WebP under 18 MB.')
      return
    }
    release()
    events.current.onError('')
    setSource(URL.createObjectURL(file))
    crop(fullCrop)
  }
  async function share() {
    release()
    events.current.onError('')
    if (!navigator.mediaDevices?.getDisplayMedia) {
      events.current.onError('Window capture is unavailable here. Choose a screenshot or paste text instead.')
      return
    }
    const request = generation.current
    choose(true)
    try {
      const next = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 4, max: 6 } },
        audio: false,
      })
      if (!mounted.current || generation.current !== request) {
        next.getTracks().forEach((track) => track.stop())
        return
      }
      if (!next.getVideoTracks().length) {
        next.getTracks().forEach((track) => track.stop())
        events.current.onError('Select a window that provides video.')
        return
      }
      media.current = next
      setStream(next)
      crop(fullCrop)
    } catch (error) {
      if (mounted.current && generation.current === request)
        events.current.onError(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'Window capture was cancelled or blocked.'
            : 'Could not start capture. Choose a screenshot instead.',
        )
    } finally {
      if (mounted.current && generation.current === request) choose(false)
    }
  }
  function paste(event: ClipboardEvent) {
    const file = event.clipboardData.files[0]
    if (file) {
      event.preventDefault()
      load(file)
    }
  }
  function reject(message: string) {
    release()
    events.current.onError(message)
  }
  function initialized() {
    const el = image.current
    if (el && el.naturalWidth * el.naturalHeight > 42_000_000)
      reject('Crop this image to less than 42 megapixels first.')
    else setReady(true)
  }
  return {
    image,
    video,
    source,
    stream,
    ready,
    area,
    crop: (value: PercentCrop) => crop(value),
    choosing,
    generation,
    mounted,
    release,
    end,
    share,
    load,
    paste,
    reject,
    initialized,
  }
}

export type CaptureSource = ReturnType<typeof useCaptureSource>
export function CaptureArea({
  capture,
  disabled,
  hint,
  subject = '',
}: {
  capture: CaptureSource
  disabled: boolean
  hint: string
  subject?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const { image, video, source, stream, area, crop, choosing, share, load, end, initialized, reject } = capture
  return (
    <>
      <div className="row">
        <input
          ref={input}
          hidden
          type="file"
          accept="image/png,image/webp,image/jpeg"
          aria-label={subject ? subject + ' screenshot' : 'Loot screenshot'}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) load(file)
          }}
        />
        <Button onClick={() => input.current?.click()} disabled={disabled || choosing}>
          <FileImage size={16} />
          Choose screenshot
        </Button>
        {stream ? (
          <Button variant="danger" onClick={end}>
            <ScreenShareOff size={16} />
            Stop sharing
          </Button>
        ) : (
          <Button onClick={share} loading={choosing} disabled={disabled}>
            <Monitor size={16} />
            Choose a window
          </Button>
        )}
      </div>
      {(source || stream) && (
        <>
          <p className="cc-note">{hint}</p>
          <div className="cr-crop">
            <ReactCrop
              crop={area}
              onChange={(_, percent) => crop(percent)}
              disabled={disabled}
              minWidth={10}
              minHeight={10}
              keepSelection
            >
              {stream ? (
                <video muted playsInline ref={video} onLoadedData={initialized} />
              ) : (
                <img
                  ref={image}
                  alt="Screenshot for local text recognition"
                  src={source}
                  onLoad={initialized}
                  onError={() => reject('Unable to decode this file.')}
                />
              )}
            </ReactCrop>
          </div>
        </>
      )}
    </>
  )
}
