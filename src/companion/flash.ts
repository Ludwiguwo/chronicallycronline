import { changedFraction } from './signals'

export const flashWidth = 72
export const flashHeight = 36
const size = flashWidth * flashHeight
type Pixels = Uint8ClampedArray

// Use a small color sample, independent of the high contrast grayscale OCR
// image. Count newly gold pixels row by row to distinguish a localized band
// from a bright cut, a moving cursor or existing gold text.
const amber = (pixels: Pixels, i: number) => {
  const r = pixels[i],
    g = pixels[i + 1],
    b = pixels[i + 2]
  return r >= 177 && g >= 112 && r - g >= 9 && r - g <= 112 && g - b >= 37 && r - b >= 68
}
function band(pixels: Pixels, previous?: Pixels) {
  let gold = 0,
    added = 0,
    bands = 0,
    run = 0
  for (let y = 0; y < flashHeight; y++) {
    let row = 0
    for (let x = 0; x < flashWidth; x++) {
      const i = (y * flashWidth + x) * 4
      if (!amber(pixels, i)) continue
      gold++
      if (previous && !amber(previous, i)) {
        row++
        added++
      }
    }
    run = row >= flashWidth * 0.18 ? run + 1 : 0
    bands = Math.max(bands, run)
  }
  return { gold, newBand: bands >= 2 && added >= size * 0.018 && added <= size * 0.38 }
}

export class FlashDetector {
  private previous?: Pixels
  private gold = 0
  private last = -Infinity
  private lastCue = -Infinity
  private floor?: number
  private settled = 0

  reset() {
    this.previous = undefined
    this.floor = undefined
    this.settled = 0
    this.last = -Infinity
  }

  observe(pixels: Pixels, at: number) {
    if (pixels.length !== size * 4 || !Number.isFinite(at)) {
      this.reset()
      return false
    }
    if (at <= this.last || at - this.last > 1500) this.reset()
    const previous = this.previous
    const before = this.gold
    const { gold, newBand } = band(pixels, previous)
    this.previous = pixels
    this.last = at
    this.gold = gold
    if (!previous) return false
    const motion = changedFraction(previous, pixels)
    if (motion > 0.52) {
      this.settled = 0
      this.floor = undefined
      return false
    }
    if (this.floor !== undefined) {
      // A persistent highlight must leave the crop before we re-arm.
      if (gold <= this.floor + size * 0.009) this.floor = undefined
      return false
    }
    const ready = this.settled > 0
    this.settled = motion < 0.16 ? this.settled + 1 : 0
    if (!ready || !newBand || gold - before < size * 0.014) return false
    this.floor = before
    if (at - this.lastCue < 2700) return false
    this.lastCue = at
    return true
  }
}

// Only suppress one changed batch captured *after* the cue. OCR on a
// previously grabbed frame can still be in flight when a flash arrives.
export class FlashCues {
  private pending?: number
  heard(at: number) {
    this.pending = at
  }
  consume(capturedAt: number) {
    if (this.pending === undefined || capturedAt < this.pending) return false
    const age = capturedAt - this.pending
    this.pending = undefined
    return age <= 6000
  }
  reset() {
    this.pending = undefined
  }
}
