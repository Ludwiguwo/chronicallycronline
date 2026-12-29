import { specLabel } from './character'
import { classImage } from '@/lib/classes'
import { calculate, socketedStones, type Build } from './build'
import { pieceIcon, pieceLabel, slotNames, slots } from './equipment'
import { gearItemUrl } from './itemArtwork'
import { findBuilderSet } from './builderLightstones'
import { activeCrystals } from './crystals'
import { buffById } from './consumables'
import { addonEffects } from './addons'
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  try {
    a.click()
  } finally {
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
}
export const fileName = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'gear-build'
export function loadImage(src?: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    const finish = (result: HTMLImageElement | null) => {
      clearTimeout(timer)
      img.onload = null
      img.onerror = null
      resolve(result)
    }
    const timer = setTimeout(() => finish(null), 5000)
    img.onload = () => finish(img)
    img.onerror = () => finish(null)
    img.src = src
  })
}

export async function canvasPng(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Image export unavailable')
  return blob
}
// Generate a portable build sheet from public icons. No screen captures,
// private notes, treasure progress, or remote player data enter the image.
export async function exportImage(b: Build) {
  const s = calculate(b)
  const canvas = document.createElement('canvas')
  canvas.width = 2160
  canvas.height = 1544
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const [portrait, ...items] = await Promise.all([
    loadImage(classImage(b.cls)),
    ...slots.map((k) => {
      const piece = b.gear[k]
      const id = piece ? pieceIcon(piece, b.cls) : undefined
      return loadImage(id ? gearItemUrl(id) : undefined)
    }),
  ])
  ctx.scale(2, 2)
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const label = (v: string, x: number, y: number, size: number, color = '#eef1f7', bold = 500, max = 950) => {
    ctx.font = bold + ' ' + size + 'px "Inter Variable", sans-serif'
    ctx.fillStyle = color
    let text = v
    if (ctx.measureText(text).width > max) {
      while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1)
      text += '…'
    }
    ctx.fillText(text, x, y)
  }
  const gold = '#f2bb64',
    muted = '#a3aab6'
  box(0, 0, 1080, 772, '#101216')
  if (portrait) ctx.drawImage(portrait, 32, 28, 102, 142)
  label(b.name, 157, 72, 36, '#ffffff', 720, 620)
  label('Lv. ' + b.level + '  ·  ' + b.cls + '  ·  ' + specLabel(b.cls, b.spec), 158, 104, 19, muted)
  label('ChronicallyCronline', 828, 54, 19, gold, 710)
  ;[
    ['AP', s.ap],
    ['AAP', s.aap],
    ['DP', s.dp],
    ['Gear score', s.score],
    ['Monster AP', s.pve],
    ['PvP AP', s.pvp],
  ].forEach(([name, n], i) => {
    label(String(name), 158 + i * 153, 136, 14, muted, 550)
    label(String(n), 158 + i * 153, 165, 25, i === 3 ? gold : '#fff', 680)
  })
  const rows = Math.ceil(slots.length / 2)
  slots.forEach((slot, i) => {
    const x = i < rows ? 32 : 552,
      y = 196 + (i % rows) * 62
    const p = b.gear[slot]
    box(x, y, 496, 57, '#1b1e25')
    if (items[i]) ctx.drawImage(items[i]!, x + 10, y + 8, 41, 41)
    label(slotNames[slot], x + 65, y + 21, 13, muted)
    label(pieceLabel(p && { ...p, name: undefined }, b.cls), x + 65, y + 44, 17, p ? '#f7f7f8' : muted, 640, 420)
  })
  const set = findBuilderSet(socketedStones(b))
  const count = activeCrystals(b.crystals, b.gear, b.unlocks).filter(Boolean).length
  const addons = addonEffects(b.addons, b.level)
  label(
    [
      set?.name ?? 'No lightstone set',
      count + ' active crystals',
      (b.addonsOn ? addons.unique.length : 0) + ' add-on effects',
    ].join('   ·   '),
    32,
    665,
    18,
    '#fff',
    640,
  )
  label(
    b.buffsOn && b.session.ids.length
      ? b.session.ids.map((id) => buffById.get(id)?.name).join('   ·   ')
      : 'No consumables',
    32,
    700,
    17,
    muted,
    500,
    1010,
  )
  label('Planning estimate   /   ' + new Date().toLocaleDateString(), 32, 744, 14, gold, 600)
  download(await canvasPng(canvas), fileName(b.name) + '.png')
}
