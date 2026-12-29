import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Crop, MonitorPlay, Pin, ScreenShare, Square, X } from 'lucide-react'
import ReactCrop, { type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { toast } from 'sonner'
import { Button, Check, Modal } from '@/components/ui'
import { useFloatingWindow } from './floating'
import { fullCrop } from './ocr'
import './mirror.css'

type Selection = { area: PercentCrop; border: boolean }
const defaults: Selection = { area: fullCrop, border: true }
function stopMedia(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop())
}

function LiveView({
  stream,
  selection,
  ratio,
  stop,
}: {
  stream: MediaStream
  selection: Selection
  ratio: number
  stop: () => void
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const { area, border } = selection
  useEffect(() => {
    const video = ref.current!
    video.srcObject = stream
    return () => {
      video.srcObject = null
    }
  }, [stream])
  const aspect = (ratio * area.width) / area.height
  // Clip the original video with CSS instead of redrawing the source through a
  // background canvas. Image bytes never enter storage or the broadcast relay.
  return (
    <section className={'cr-mirror-view' + (border ? ' framed' : '')} aria-label="Window mirror">
      <div style={{ aspectRatio: aspect, width: 'min(100%, ' + 100 * aspect + 'vh)' }} className="cr-mirror-frame">
        <video
          autoPlay
          playsInline
          muted
          ref={ref}
          aria-label="Mirrored crop"
          style={{
            width: 10000 / area.width + '%',
            transform: 'translate(-' + area.x + '%,-' + area.y + '%)',
          }}
        />
      </div>
      <Button variant="secondary" size="icon" aria-label="Stop mirroring" onClick={stop}>
        <X size={15} />
      </Button>
    </section>
  )
}

export function WindowMirror() {
  const [editing, show] = useState(false)
  const [busy, choose] = useState(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [ratio, setRatio] = useState(0)
  const [error, setError] = useState('')
  const [settings, save] = useState(defaults)
  const [pending, change] = useState(defaults)
  const media = useRef<MediaStream | null>(null)
  const [previewReady, setPreviewReady] = useState(false)
  const bindPreview = useCallback(
    (element: HTMLVideoElement | null) => {
      if (!element) return
      element.srcObject = stream
      return () => {
        element.srcObject = null
      }
    },
    [stream],
  )
  const sequence = useRef(0)
  const release = useCallback(() => {
    sequence.current++
    const source = media.current
    media.current = null
    stopMedia(source)
    setStream(null)
    setRatio(0)
    setPreviewReady(false)
    setError('')
    choose(false)
    show(false)
    save(defaults)
    change(defaults)
  }, [])
  const { target, opening, open, close, pip } = useFloatingWindow({
    title: 'Window mirror',
    noun: 'mirror',
    bodyClass: 'cr-mirror-body',
    onLost: release,
  })
  const stop = useCallback(() => {
    close()
    release()
  }, [close, release])
  const supported = !!navigator.mediaDevices?.getDisplayMedia
  const live = !!target && !!stream
  const valid = previewReady && !!ratio && pending.area.width >= 1 && pending.area.height >= 1
  useEffect(() => {
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      sequence.current++
      stopMedia(media.current)
      media.current = null
    }
  }, [stop])
  useEffect(() => {
    const track = stream?.getVideoTracks()[0]
    if (!track) return
    const ended = () => {
      stop()
      toast.info('The shared window closed. Mirroring stopped.')
    }
    if (track.readyState === 'ended') {
      ended()
      return
    }
    track.addEventListener('ended', ended)
    return () => track.removeEventListener('ended', ended)
  }, [stream, stop])
  async function getSource() {
    const version = ++sequence.current
    choose(true)
    setError('')
    try {
      const selected = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 24, max: 30 } },
        audio: false,
      })
      if (sequence.current !== version) {
        stopMedia(selected)
        return
      }
      if (!selected.getVideoTracks().length) {
        stopMedia(selected)
        setError('This selection has no video. Choose a window or browser tab.')
        return
      }
      media.current = selected
      setStream(selected)
    } catch (e) {
      if (sequence.current !== version) return
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Window selection was cancelled or blocked.'
          : 'Could not access a window. Check your browser permissions.',
      )
    } finally {
      if (sequence.current === version) choose(false)
    }
  }
  async function start() {
    if (!valid || !stream) return
    const height = Math.round((440 * pending.area.height) / (ratio * pending.area.width))
    const version = sequence.current
    if (!live && !(await open(440, Math.max(145, Math.min(720, height))))) return
    if (sequence.current !== version) return
    save(pending)
    show(false)
  }
  function dismiss() {
    if (live) {
      change(settings)
      show(false)
    } else stop()
  }
  return (
    <>
      <div className="cr-mirror-action">
        <Button
          variant={live ? 'ghost' : 'secondary'}
          onClick={() => {
            change(settings)
            setPreviewReady(false)
            show(true)
          }}
        >
          {live ? (
            <>
              <Crop size={16} />
              Edit mirror
            </>
          ) : (
            <>
              <MonitorPlay size={16} />
              Window mirror
            </>
          )}
        </Button>
        {live && (
          <Button size="sm" variant="danger" onClick={stop}>
            <Square size={13} />
            Stop mirror
          </Button>
        )}
      </div>
      <Modal
        open={editing}
        onOpenChange={(v) => {
          if (!v) dismiss()
        }}
        title="Window mirror"
        description="Keep part of a guide, map or other window in view while you play. The preview stays on this device. Audio and OBS sharing are off for this window."
        className={'cr-mirror-dialog' + (stream ? ' has-source' : '')}
      >
        <div className="stack">
          {stream ? (
            <div className="cr-mirror-crop">
              <ReactCrop
                crop={pending.area}
                minWidth={18}
                minHeight={18}
                keepSelection
                onChange={(_, area) => change((v) => ({ ...v, area }))}
              >
                <video
                  ref={bindPreview}
                  autoPlay
                  muted
                  playsInline
                  aria-label="Window to crop"
                  onLoadedMetadata={(e) => {
                    const { videoWidth, videoHeight } = e.currentTarget
                    if (videoWidth > 0 && videoHeight > 0) {
                      setRatio(videoWidth / videoHeight)
                      setPreviewReady(true)
                    }
                  }}
                />
              </ReactCrop>
            </div>
          ) : (
            <p className="cc-note">
              {supported
                ? 'Choose only the window or tab you want to display. Use the handles to set its visible area. Closing the mirror or leaving the companion stops capture.'
                : 'Window sharing requires a compatible desktop browser on HTTPS or localhost.'}
            </p>
          )}
          {error && (
            <p role="alert" className="cc-error">
              {error}
            </p>
          )}
          {stream && (
            <div className="cc-form-row">
              <Check
                checked={pending.border}
                onChange={(border) => change((v) => ({ ...v, border }))}
                label="Show border"
              />
              <Button variant="ghost" size="sm" onClick={() => change((v) => ({ ...v, area: fullCrop }))}>
                Reset crop
              </Button>
            </div>
          )}
          <div className="cc-form-row">
            <Button variant="ghost" onClick={dismiss}>
              Cancel
            </Button>
            {stream ? (
              <Button variant="primary" loading={opening} disabled={!valid} onClick={start}>
                {live ? (
                  <>
                    <Crop size={15} />
                    Apply crop
                  </>
                ) : pip ? (
                  <>
                    <Pin size={15} />
                    Pin mirror
                  </>
                ) : (
                  <>
                    <MonitorPlay size={15} />
                    Open mirror
                  </>
                )}
              </Button>
            ) : (
              <Button variant="primary" disabled={!supported} loading={busy} onClick={getSource}>
                <ScreenShare size={15} />
                Choose window
              </Button>
            )}
          </div>
        </div>
      </Modal>
      {target &&
        stream &&
        !!ratio &&
        createPortal(<LiveView stream={stream} selection={settings} ratio={ratio} stop={stop} />, target.document.body)}
    </>
  )
}
