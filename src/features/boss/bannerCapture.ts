import type { PercentCrop } from 'react-image-crop'
import { framePixels, prepareImage, sameFrame, TextReader } from '@/companion/ocr'
import { freshBanner } from './banner'

export const upperStrip: PercentCrop = { unit: '%', x: 10, y: 8, width: 80, height: 18 }
export function usableCrop(crop: PercentCrop | undefined, window: boolean): crop is PercentCrop {
  if (!crop) return false
  const { x, y, width, height } = crop
  return (
    crop.unit === '%' &&
    x >= 0 &&
    y >= 0 &&
    width > 0 &&
    height > 0 &&
    x + width <= 100.001 &&
    y + height <= 100.001 &&
    (!window || width * height <= 5_000)
  )
}

export function supportedImage(file: File) {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) && file.size > 0 && file.size <= 18 * 1024 * 1024
}

export function screenshotTime(file: File, now: number) {
  // Clipboard images may omit the modification time. A timestamp can rule
  // out an old file but cannot establish when the in-game event happened.
  const at = file.lastModified || now
  return freshBanner(at, now) ? at : null
}

type Frame = { text: string; confidence: number }
type Reader = Pick<TextReader, 'recognize' | 'close'>
type Read = {
  element: HTMLVideoElement | HTMLImageElement
  area: PercentCrop
  invert: boolean
  watch: boolean
  receive: (result: Frame, at: number, baseline: boolean) => void
  failed: (message: string) => void
}

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop()
}

// One instance per open panel. Permission requests cannot be cancelled by the
// page, so check ownership again before accepting a stream or an OCR result.
export class BannerCapture {
  private session = new AbortController()
  private stream?: MediaStream
  private reader?: Reader
  private timer?: ReturnType<typeof setTimeout>
  private readonly createReader: () => Reader

  constructor(createReader: () => Reader = () => new TextReader()) {
    this.createReader = createReader
  }

  stop() {
    this.session.abort()
    this.session = new AbortController()
    clearTimeout(this.timer)
    this.reader?.close()
    this.reader = undefined
    if (this.stream) stopTracks(this.stream)
    this.stream = undefined
  }

  async choose(ended: () => void): Promise<MediaStream | string | null> {
    this.stop()
    const { signal } = this.session
    if (!navigator.mediaDevices?.getDisplayMedia) return 'Window sharing is unavailable here. Try a screenshot.'
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'window', frameRate: { ideal: 2, max: 6 } },
        audio: false,
      })
      if (signal.aborted) {
        stopTracks(stream)
        return null
      }
      this.stream = stream
      const [track] = stream.getVideoTracks()
      const surface = track?.getSettings?.().displaySurface
      if (!track || track.readyState === 'ended' || (surface && surface !== 'window')) {
        this.stop()
        return 'Choose a single game window. Screens and browser tabs are unsupported.'
      }
      const finish = () => {
        if (signal.aborted) return
        this.stop()
        ended()
      }
      track.addEventListener('ended', finish, { signal })
      stream.addEventListener('inactive', finish, { signal })
      return stream
    } catch {
      if (signal.aborted) return null
      this.stop()
      return 'Window sharing was cancelled or blocked. You can still use a screenshot.'
    }
  }

  read({ element, area, invert, watch, receive, failed }: Read) {
    const video = 'videoWidth' in element
    if (this.reader) return
    const dimensions = () =>
      video ? [element.videoWidth, element.videoHeight] : [element.naturalWidth, element.naturalHeight]
    const [width, height] = dimensions()
    const changed = () => {
      if (!video) return false
      const track = this.stream?.getVideoTracks()[0]
      const surface = track?.getSettings?.().displaySurface
      return (
        !track ||
        track.muted ||
        track.readyState === 'ended' ||
        (surface && surface !== 'window') ||
        element.srcObject !== this.stream ||
        element.videoWidth !== width ||
        element.videoHeight !== height ||
        element.readyState < 2 ||
        element.paused
      )
    }
    if (!usableCrop(area, video) || (watch && !video) || area.width * width <= 500 || area.height * height <= 500) {
      failed('Select a readable banner area first.')
      return
    }
    const reader = this.createReader()
    this.reader = reader
    let previous: Uint8ClampedArray | null = null
    let baseline = watch
    const fail = (message: string) => {
      if (this.reader !== reader) return
      this.stop()
      failed(message)
    }
    // Schedule after a result, never during recognition. The same timer guards
    // a slow worker and the gap between reads, so stop cancels either phase.
    const step = async () => {
      if (this.reader !== reader) return
      try {
        const stopped = 'The shared window changed or stopped. Choose it again and check the crop.'
        if (changed()) return fail(stopped)
        const at = Date.now()
        // A single short banner needs less enlargement than a multiline log.
        // Excessive upscaling split the final punctuation into stray letters.
        const canvas = prepareImage(element, area, invert, 2048)
        const pixels = watch ? framePixels(canvas) : null
        if (!pixels || !sameFrame(previous, pixels)) {
          previous = pixels
          this.timer = setTimeout(() => fail('Reading timed out. Try a smaller crop.'), 60_000)
          const result = await reader.recognize(canvas, () => {})
          if (this.reader !== reader) return
          if (changed()) return fail(stopped)
          clearTimeout(this.timer)
          receive(result, at, baseline)
          baseline = false
        }
        if (this.reader !== reader) return
        if (watch) this.timer = setTimeout(step, 1500)
        else {
          reader.close()
          this.reader = undefined
        }
      } catch {
        fail('Couldn’t read this image. Check the crop or paste the banner as text.')
      }
    }
    void step()
  }
}
