import { canvasPng, loadImage } from './imageCard'
import { classEmblemUrl, emptySlotUrl, gearItemUrl } from './itemArtwork'
import { lifeEmptyUrl } from './lifeBuilderPresentation'
import type { LifeSlot } from './lifeBuilderItems'
import { damageTypes } from './railCaps'
import {
  ringSlots,
  screenshotSlots,
  type ScreenshotData,
  type ScreenshotItem,
  type ScreenshotSlot,
  type EquippedItem,
} from './screenshot'

const surface = '#25282c'
const inset = '#1d1f23'
const slotBackground = '#141617'
const white = '#fdfdfd'
const muted = '#b7babf'
const blue = '#4299e1'
// Full-size two-column exports use 2× density. Very large consumable
// selections stay within the pixel and dimension limits of mobile canvas.
export const screenshotScale = (data: ScreenshotData) =>
  Math.min(2, Math.sqrt(16_000_000 / (data.width * data.height)), 16_000 / data.height)

type Position = {
  slot: ScreenshotSlot | LifeSlot
  x: number
  y: number
  size: number
  item?: EquippedItem
  empty?: string
  mirror: boolean
}
function positions(data: ScreenshotData) {
  const life = data.gear?.life
  const result: Position[] = []
  const lifeMap: Partial<Record<ScreenshotSlot, LifeSlot>> = {
    chest: 'armor',
    ear1: 'earring1',
    ear2: 'earring2',
    alchemy: 'alchemy_stone',
    main: 'orb',
    sub: 'knot',
  }
  for (const ring of ringSlots) {
    if (life && (ring === 'awake' || (ring === 'sub' && !life.knot))) continue
    const slot = life ? (lifeMap[ring] ?? ring) : ring
    const clone =
      life && ['helmet', 'gloves', 'shoes'].includes(ring)
        ? 'armor'
        : ring.startsWith('outfit_') && ring !== 'outfit_armor'
          ? 'outfit_armor'
          : undefined
    const [x, y] = screenshotSlots[ring]
    const item = data.items.find((o) => o.slot === (clone ?? slot))
    const empty = life && !clone ? lifeEmptyUrl(slot as LifeSlot) : emptySlotUrl(ring)
    result.push({ slot, x, y, size: ring.startsWith('outfit_') ? 45 : 49, item, empty, mirror: !!clone })
  }
  if (life)
    life.tools.forEach((slot, i) =>
      result.push({
        slot,
        x: (399 - 59 * life.tools.length) / 2 + 5 + i * 59,
        y: 414,
        size: 49,
        empty: lifeEmptyUrl(slot),
        item: data.items.find((o) => o.slot === slot),
        mirror: false,
      }),
    )
  return result
}

function itemSource({ src, id }: ScreenshotItem) {
  return src ?? (id && id > 0 ? gearItemUrl(id) : undefined)
}

export function screenshotSources(data: ScreenshotData) {
  const sources = new Set<string>()
  const add = (item: ScreenshotItem) => {
    const src = itemSource(item)
    if (src) sources.add(src)
  }
  if (data.gear) {
    sources.add(data.gear.life?.emblem ?? classEmblemUrl(data.gear.cls))
    for (const { item, empty } of positions(data)) {
      if (!item && empty) sources.add(empty)
    }
    if (data.gear.silver) sources.add(gearItemUrl(1))
    data.iconBuffs.forEach(add)
    data.gear.plannedStones.forEach(add)
  }
  for (const item of data.items) {
    add(item)
    for (const child of item.children) {
      if (child.kind === 'stone' || (data.details.length && child.kind !== 'cup')) add(child)
    }
  }
  data.crystals.forEach(add)
  return [...sources]
}

type Artwork = Map<string, HTMLImageElement | null>
function painter(ctx: CanvasRenderingContext2D, art: Artwork) {
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string | CanvasGradient,
    radius = 4,
    stroke?: string,
  ) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.stroke()
    }
  }
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    weight = 400,
    color = white,
    align: CanvasTextAlign = 'left',
    max = 370,
  ) => {
    ctx.font = weight + ' ' + size + 'px "Poppins", "Inter Variable", sans-serif'
    ctx.textAlign = align
    ctx.fillStyle = color
    if (ctx.measureText(value).width > max) {
      const suffix = value.match(/ Lv\. \d+$/)?.[0] ?? ''
      const letters = Array.from(value.slice(0, value.length - suffix.length))
      while (letters.length && ctx.measureText(letters.join('') + '…' + suffix).width > max) letters.pop()
      value = letters.join('') + '…' + suffix
    }
    ctx.fillText(value, x, y)
  }
  const metric = (value: string, x: number, y: number, size: number, width: number, weight = 600) => {
    ctx.font = weight + ' ' + size + 'px "Poppins", "Inter Variable", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = white
    // Preserve every digit, even when a player enters unusually large manual bonuses.
    ctx.fillText(value, x, y, width)
  }
  const image = (src: string, x: number, y: number, size: number, alpha = 1) => {
    const img = art.get(src)
    if (!img) return false
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.drawImage(img, x, y, size, size)
    ctx.restore()
    return true
  }
  const itemIcon = (item: ScreenshotItem, x: number, y: number, size: number, color: string) => {
    box(x, y, size, size, color)
    box(x + 2, y + 2, size - 4, size - 4, slotBackground, 2)
    const src = itemSource(item)
    if (!src || !image(src, x + 2, y + 2, size - 4)) {
      text('—', x + size / 2, y + size / 2, 12, 500, muted, 'center')
    }
  }
  return { ctx, box, image, itemIcon, text, metric }
}

type Pen = ReturnType<typeof painter>
function drawRing({ ctx, box, text, image, itemIcon }: Pen, data: ScreenshotData, top: number) {
  ctx.save()
  ctx.translate(0, top)
  box(29.5, 16, 340, 340, 'transparent', 170, '#393c42')
  box(66, 53, 267, 267, '#ffffff06', 134)
  image(data.gear!.life?.emblem ?? classEmblemUrl(data.gear!.cls), 89.5, 79, 220, 0.05)
  for (const { slot, item, x, y, size, empty, mirror } of positions(data)) {
    const middle = x + size / 2
    let marks = 0
    const socketMark = (color: string) => {
      const left = x + 4 + marks++ * 6
      box(left - 1, y + 3, 6.5, 6.5, '#000a', 3.25)
      box(left, y + 4, 4.5, 4.5, color, 2.25)
    }
    const lightstone = (stone: ScreenshotItem, socket: number) => {
      socketMark(blue)
      itemIcon(stone, slot === 'artifact1' ? 58 : 319, y + socket * 26, 22, blue)
    }
    ctx.save()
    if (mirror) {
      ctx.globalAlpha = 0.5
      ctx.filter = 'grayscale(100%)'
    }
    if (!item) {
      ctx.setLineDash([2, 2])
      box(x, y, size, size, slotBackground, 4, '#595d62')
      if (empty) image(empty, middle - 22, y + size / 2 - 22, 44, 0.5)
      ctx.restore()
      if (slot === 'artifact1' || slot === 'artifact2') {
        for (const stone of data.gear!.plannedStones) {
          if (stone.index < 2 === (slot === 'artifact1')) lightstone(stone, stone.index % 2)
        }
      }
      continue
    }
    const color = item.color ?? muted
    const wash = ctx.createLinearGradient(x, y, x + size, y + size)
    wash.addColorStop(0, color + '4d')
    wash.addColorStop(0.75, 'transparent')
    box(x, y, size, size, slotBackground, 4, color)
    box(x, y, size, size, wash)
    const src = itemSource(item)
    if (!src || !image(src, middle - 22, y + size / 2 - 22, 44))
      text(item.badge ? 'No art' : '—', middle, y + (item.badge ? size - 7 : size / 2), 10, 500, muted, 'center')
    if (item.badge) {
      text(item.badge, middle, y + size / 2, 20, 600, '#fff', 'center')
      ctx.strokeStyle = '#f56565'
      ctx.lineWidth = 1
      ctx.lineJoin = 'round'
      ctx.strokeText(item.badge, middle, y + size / 2)
    }
    if (item.caphras) {
      ctx.save()
      ctx.fillStyle = white
      ctx.font = '600 13px Lato, Roboto, Arial, sans-serif'
      ctx.shadowColor = '#000'
      ctx.shadowOffsetX = ctx.shadowOffsetY = ctx.shadowBlur = 1
      ctx.textAlign = 'left'
      ctx.fillText(String(item.caphras), x + 2, y + size - 7)
      ctx.restore()
    }
    item.children.forEach((child) => {
      if (child.kind === 'stone') lightstone(child, child.socket)
      else if (child.kind !== 'cup') socketMark('#f56565')
    })
    ctx.restore()
  }
  ctx.restore()
}

function drawGear(pen: Pen, data: ScreenshotData) {
  const { gear } = data
  if (!gear) return
  const { ctx, box, text, image, itemIcon, metric } = pen
  box(0, 0, 399, data.gearHeight, surface)
  ctx.save()
  ctx.clip()
  let y = 0
  if (gear.header) {
    box(0, y, 399, 36, inset, 0)
    text(gear.header, 199.5, 18, 18, 400, white, 'center')
    y += 36
  }
  drawRing(pen, data, y)
  y += 422
  gear.score.forEach(([label, value], i) => {
    const x = 56 + i * 95.75
    text(label, x, y + 12, 16, 400, white, 'center')
    metric(value, x, y + 40, 24, 88, 700)
  })
  if (gear.life) {
    if (gear.life.tools.length) y += 56
    for (const row of gear.life.masteries) {
      box(8, y, 383, 36, inset, 8)
      text(row.name, 16, y + 18, 16, 400, white, 'left', 244)
      text(row.value.toLocaleString('en-US'), row.exp ? 346 : 383, y + 18, 18, 600, white, 'right', 78)
      if (row.exp) text(Number(row.exp.toFixed(2)) + '%', 383, y + 18, 12, 400, muted, 'right', 40)
      y += 44
    }
    y += 8
  } else y += 64
  if (gear.stats) {
    for (const [label, value] of gear.stats.attack) {
      box(8, y, 383, 36, inset, 8)
      text(label, 16, y + 18, 16)
      text(value, 383, y + 18, 18, 600, white, 'right')
      y += 44
    }
    for (const [label, ...values] of gear.stats.defense) {
      box(8, y, 383, 48, inset, 8)
      text(label, 16, y + 24, 16)
      damageTypes.forEach((channel, i) => {
        const x = 262 + i * 50.75
        text(channel, x, y + 12, 12, 400, muted, 'center')
        metric(values[i], x, y + 32, 16, 46)
      })
      y += 56
    }
    gear.stats.resists.forEach(([label, value], i) => {
      const x = 8 + i * 99.75
      box(x, y, 83.75, 64, inset, 8)
      text(label, x + 42, y + 18, 13, 400, muted, 'center')
      metric(value, x + 42, y + 42, 20, 76)
    })
    y += 76
  }
  if (gear.buffs.length) {
    data.iconBuffs.forEach((buff, i) => {
      const row = Math.floor(i / 8)
      const count = Math.min(8, data.iconBuffs.length - row * 8)
      const x = (399 - count * 48) / 2 + (i % 8) * 48 + 2
      itemIcon(buff, x, y + row * 48, 44, '#444950')
    })
    y += Math.ceil(data.iconBuffs.length / 8) * 48
    for (const buff of data.textBuffs) {
      text(buff.label, 199.5, y + 12, 14, 500, muted, 'center')
      y += 24
    }
    y += 8
  }
  if (gear.silver) {
    box(0, y, 399, 52, inset, 0)
    const size = gear.silver.length > 24 ? 15 : 20
    ctx.font = '600 ' + size + 'px "Poppins", "Inter Variable", sans-serif'
    const x = 199.5 + (Math.min(ctx.measureText(gear.silver).width, 330) - 52) / 2
    metric(gear.silver, 173.5, y + 26, size, 330)
    if (!image(gearItemUrl(1), x + 8, y + 4, 44)) text('silver', x + 8, y + 26, 14, 500, muted)
  }
  ctx.restore()
}

function drawDetails({ box, text, itemIcon }: Pen, data: ScreenshotData) {
  const { rightX: x, detailsHeight, crystalsHeight } = data
  let y = 0
  if (detailsHeight) {
    box(x, y, 384, detailsHeight, surface)
    y += 8
    for (const item of data.details) {
      itemIcon(item, x + 8, y, 32, item.color ?? muted)
      text(item.label, x + 48, y + 16, 14, 400, item.color ?? white, 'left', 328)
      y += 32
      for (const child of item.children) {
        itemIcon(child, x + 40, y, 28, child.kind === 'stone' ? blue : '#f56565')
        text(child.label, x + 76, y + 14, 14, 400, '#d7d7d9', 'left', 300)
        y += 28
      }
      y += 4
    }
  }
  if (crystalsHeight) {
    y = detailsHeight ? detailsHeight + 12 : 0
    box(x, y, 384, crystalsHeight, surface)
    y += 8
    for (const crystal of data.crystals) {
      itemIcon(crystal, x + 8, y, 32, crystal.color)
      text(crystal.label, x + 48, y + 16, 12, 400, crystal.color, 'left', 328)
      y += 36
    }
  }
}

// Render once at a fixed pixel density. The responsive preview, copy, and download
// use the exact same PNG, independent of browser zoom, scrolling, and screen size.
export async function renderScreenshot(data: ScreenshotData) {
  if (!data.hasContent) throw new Error('No screenshot sections selected')
  const sources = screenshotSources(data)
  const [images] = await Promise.all([
    Promise.all(sources.map(async (src) => [src, await loadImage(src)] as const)),
    ...[400, 500, 600, 700].map((weight) => document.fonts?.load(weight + ' 16px "Poppins"').catch(() => undefined)),
  ])
  const canvas = document.createElement('canvas')
  const scale = screenshotScale(data)
  canvas.width = Math.floor(data.width * scale)
  canvas.height = Math.floor(data.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.scale(scale, scale)
  const pen = painter(ctx, new Map(images))
  drawGear(pen, data)
  drawDetails(pen, data)
  return { blob: await canvasPng(canvas), missing: images.filter(([, img]) => !img).length }
}
