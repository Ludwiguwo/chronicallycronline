import { classImage } from '@/lib/classes'
import { classOf, ranked, roster, styleOf, tierTitle, type TierList } from './tierModel'

const margin = 34
const header = 130
const gap = 12
const leftColumn = 190
const cellWidth = 129
const cellHeight = 152
const columns = 9
const width = margin * 2 + leftColumn + columns * cellWidth + 16

export function tierImageLayout(list: TierList) {
  let y = header
  const rows = list.rows.map((row) => {
    const height = 28 + cellHeight * Math.max(1, Math.ceil(row.slots.length / columns))
    const rect = {
      y,
      height,
      cells: row.slots.map((_, i) => ({
        x: margin + leftColumn + (i % columns) * cellWidth,
        y: y + 14 + Math.floor(i / columns) * cellHeight,
      })),
    }
    y += height + gap
    return rect
  })
  return { rows, width, height: y + 48 }
}

async function loadPortrait(name: string) {
  const image = new Image()
  image.src = classImage(name)
  try {
    await image.decode()
    return image
  } catch {
    return null
  }
}

export async function tierImage(list: TierList) {
  const names = [...new Set(ranked(list).map(classOf))]
  const images = new Map(await Promise.all(names.map(async (n) => [n, await loadPortrait(n)] as const)))
  await document.fonts.ready
  const layout = tierImageLayout(list)
  const canvas = document.createElement('canvas')
  canvas.width = layout.width
  canvas.height = layout.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const box = (x: number, y: number, w: number, h: number, color: string, r = 9) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = color
    ctx.fill()
  }
  const text = (
    s: string,
    x: number,
    y: number,
    size: number,
    color = '#f4f5f7',
    maxWidth = width - 2 * margin,
    center = false,
  ) => {
    ctx.font = '600 ' + size + 'px "Inter Variable", sans-serif'
    ctx.textAlign = center ? 'center' : 'left'
    ctx.fillStyle = color
    const flat = s.replace(/\s+/gu, ' ').trim()
    const letters = Array.from(flat)
    while (letters.length && ctx.measureText(letters.join('')).width > maxWidth - 5) letters.pop()
    ctx.fillText(letters.join('') + (letters.length < Array.from(flat).length ? '…' : ''), x, y, maxWidth)
  }
  const muted = '#aeb5c0'
  const gold = '#f2bb64'
  const placed = ranked(list).length
  box(0, 0, width, canvas.height, '#101216', 0)
  text(tierTitle(list), margin, 58, 34)
  text(
    list.category +
      '    /    ' +
      placed +
      ' of ' +
      roster(list).length +
      ' ' +
      (list.mode === 'specs' ? 'specializations' : 'classes') +
      ' ranked' +
      (list.grindSpot ? '    /    ' + list.grindSpot : ''),
    margin,
    96,
    19,
    muted,
  )
  let ordinal = 0
  list.rows.forEach((row, i) => {
    const { y, height, cells } = layout.rows[i]
    box(margin, y, width - margin * 2, height, '#191c22')
    box(margin, y, 7, height, row.color, 3)
    const center = margin + leftColumn / 2
    text(row.label, center, y + height / 2, 28, row.color, leftColumn - 26, true)
    text(row.slots.length + ' ranked', center, y + height / 2 + 27, 15, muted, leftColumn - 26, true)
    if (!row.slots.length) text('Empty tier', margin + leftColumn, y + height / 2 + 5, 16, muted)
    row.slots.forEach((id, j) => {
      const { x, y: top } = cells[j]
      const name = classOf(id)
      const image = images.get(name)
      const left = x + 13
      ctx.save()
      box(left, top, 103, 103, '#2c323b')
      ctx.clip()
      if (image) {
        const dim = Math.min(image.naturalWidth, image.naturalHeight)
        ctx.drawImage(
          image,
          (image.naturalWidth - dim) * 0.5,
          (image.naturalHeight - dim) * 0.18,
          dim,
          dim,
          left,
          top,
          103,
          103,
        )
      }
      ctx.restore()
      box(left + 74, top, 29, 25, gold, 6)
      text(String(++ordinal), left + 88, top + 18, 14, '#20170a', 27, true)
      text(name, x + 64, top + 124, 15, '#f4f5f7', cellWidth - 5, true)
      text(styleOf(id), x + 64, top + 143, 13, muted, cellWidth - 5, true)
    })
  })
  text('ChronicallyCronline   /   Class tier lists', margin, canvas.height - 22, 16, gold)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'),
  )
}
