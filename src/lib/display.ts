import { z } from 'zod'
export const accentKey = 'appearance.accent'
export const awakeKey = 'preferences.keepAwake'
export const accents = {
  Amber: '#f2bb64',
  Jade: '#72e2b9',
  Frost: '#8abfff',
  Rose: '#ffa39e',
  Pearl: '#ebeef5',
  Violet: '#c2adff',
}
export const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i)

function channels(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}
function light(hex: string) {
  const [r, g, b] = channels(hex).map((component) => {
    const v = component / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(color: string, background = '#2c323b') {
  const a = light(color) + 0.05,
    b = light(background) + 0.05
  return Math.max(a, b) / Math.min(a, b)
}

export function readableAccent(raw: unknown) {
  const valid = hexColor.safeParse(raw)
  if (!valid.success) return accents.Amber
  const color = valid.data.toLowerCase()
  if (contrast(color) >= 4.5) return color
  const rgb = channels(color)
  // Mix the smallest whole step of white that keeps text readable on slate.
  for (let n = 1; n < 256; n++) {
    const candidate =
      '#' +
      rgb
        .map((v) =>
          Math.round(v + ((255 - v) * n) / 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    if (contrast(candidate) >= 4.5) return candidate
  }
  return accents.Pearl
}
