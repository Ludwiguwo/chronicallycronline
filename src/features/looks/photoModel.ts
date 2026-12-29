import type { PercentCrop } from 'react-image-crop'

// The editor uses percentage coordinates so a responsive image can be changed
// at any window size. Pixel boundaries are measured on the decoded WebP.
export function initialCrop(width: number, height: number, aspect: number | undefined): PercentCrop {
  const fit = aspect && width > 0 && height > 0 ? (aspect * height) / width : 1
  const w = Math.min(1, fit) * 100
  const h = Math.min(1, 1 / fit) * 100
  return { unit: '%', x: (100 - w) / 2, y: (100 - h) / 2, width: w, height: h }
}
export function cropPixels(width: number, height: number, area: PercentCrop) {
  const { x, y, width: w, height: h } = area
  if (![width, height, x, y, w, h].every(Number.isFinite) || width <= 0 || height <= 0 || w <= 0 || h <= 0) return null
  const bound = (v: number, limit: number) => Math.min(limit, Math.max(0, Math.round((v * limit) / 100)))
  const left = bound(x, width),
    top = bound(y, height)
  const right = bound(x + w, width),
    bottom = bound(y + h, height)
  if (right - left < 2 || bottom - top < 2) return null
  return { x: left, y: top, width: right - left, height: bottom - top }
}
