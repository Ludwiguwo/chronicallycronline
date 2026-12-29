import type { PercentCrop } from 'react-image-crop'
import type { Worker } from 'tesseract.js'

export const fullCrop: PercentCrop = { unit: '%', x: 0, y: 0, width: 100, height: 100 }
export function prepareImage(
  source: HTMLVideoElement | HTMLImageElement,
  area: PercentCrop,
  invert: boolean,
  maxWidth = 2500,
) {
  const width = 'videoWidth' in source ? source.videoWidth : source.naturalWidth
  const height = 'videoHeight' in source ? source.videoHeight : source.naturalHeight
  const sx = (area.x * width) / 100,
    sy = (area.y * height) / 100,
    sw = (width * area.width) / 100,
    sh = (height * area.height) / 100
  if (!(sw > 5 && sh > 5)) throw new Error('Choose a larger part of the image.')
  const scale = Math.min(2.5, maxWidth / sw, 1800 / sh)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(sw * scale)
  canvas.height = Math.round(sh * scale)
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Your browser did not provide an image canvas.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.filter = 'grayscale(100%) contrast(145%)' + (invert ? ' invert(1)' : '')
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
  return canvas
}
export class TextReader {
  private handle?: Promise<Worker>
  private closed = false
  private async open(log: (status: string, progress: number) => void) {
    const { createWorker, OEM, PSM } = await import('tesseract.js')
    if (this.closed) throw new Error('Reader closed')
    const path = location.origin + '/ocr/v7'
    const worker = await createWorker('eng', OEM.LSTM_ONLY, {
      corePath: path,
      langPath: path,
      workerPath: path + '/worker.min.js',
      workerBlobURL: false,
      logger: (event) => {
        if (!this.closed) log(event.status, event.progress)
      },
      errorHandler: () => {
        if (!this.closed) log('Couldn’t read this image.', 0)
      },
    })
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: '220' })
    return worker
  }
  async recognize(canvas: HTMLCanvasElement, log: (status: string, progress: number) => void) {
    this.handle ??= this.open(log)
    const worker = await this.handle
    if (this.closed) throw new Error('Reader closed')
    const output = await worker.recognize(canvas)
    return { text: output.data.text.trim(), confidence: Math.round(output.data.confidence) }
  }
  close() {
    this.closed = true
    this.handle?.then((w) => w.terminate()).catch(() => {})
    this.handle = undefined
  }
}

// Byte-for-byte equality on the prepared OCR input keeps the skip option
// conservative. A changed digit must not look like the previous frame.
export function framePixels(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  return ctx?.getImageData(0, 0, canvas.width, canvas.height).data ?? null
}
export function sameFrame(previous: Uint8ClampedArray | null, current: Uint8ClampedArray) {
  if (!previous || !current.length || previous.length !== current.length) return false
  for (let i = 0; i < current.length; i++) if (previous[i] !== current[i]) return false
  return true
}
