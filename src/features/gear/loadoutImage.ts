import type { Build } from './build'
import { effectTier } from './addons'
import { effectText } from './addonEffects'
import { crystalById, crystalIconId, crystalOrder, crystalSlotLabel, lockReason } from './crystals'
import { buffById, buffCategory, buffLabel, durationLabel } from './consumables'
import { buffPresetOrder } from './presetCodes'
import { specLabel } from './character'
import { gearItemUrl, classEmblemUrl } from './itemArtwork'
import { buffIconUrl, skillIconUrl } from './loadoutArtwork'
import { loadoutNames, type LoadoutKind } from './loadoutPresets'
import { canvasPng, download, fileName, loadImage } from './imageCard'

// A preset image is a shareable list. It deliberately omits character names,
// private shopping quantities, silver overrides and skill rotation notes.
export function loadoutImageRows(b: Build, kind: LoadoutKind) {
  if (kind === 'crystals')
    return crystalOrder.flatMap((i) => {
      const id = b.crystals[i]
      const item = crystalById.get(id)
      return item
        ? [
            {
              name: item.name,
              detail: crystalSlotLabel(i, b.unlocks) + (lockReason(i, b.gear, b.unlocks) ? ' · Inactive' : ''),
              src: gearItemUrl(crystalIconId(id)),
            },
          ]
        : []
    })
  if (kind === 'consumables')
    return buffPresetOrder(b.session.ids).map((id) => {
      const item = buffById.get(id)!
      return {
        name: buffLabel(item),
        detail: (item.section ?? buffCategory(item)) + ' · ' + durationLabel(b.session.durations[id] ?? item.minutes),
        src: buffIconUrl(id),
      }
    })
  return b.addons.flatMap((row, i) => {
    if (!row.skill.trim()) return []
    const effects = row.effects.map((key, index) => effectText(key, effectTier(row, index))).filter(Boolean)
    return [
      {
        name: i + 1 + '. ' + row.skill + ' · Tier ' + row.tier,
        detail: effects.join('   /   ') || 'No effects',
        src: skillIconUrl(b.cls, row.skill) ?? classEmblemUrl(b.cls),
      },
    ]
  })
}

// Large food and elixir selections need extra columns to stay inside the
// canvas dimensions and pixel budgets of mobile browsers.
export function loadoutSize(count: number) {
  const columns = count <= 8 ? 1 : Math.max(2, Math.ceil(Math.sqrt((count * 66) / 620)))
  const cell = columns === 1 ? 720 : 510
  const w = cell * columns + 48,
    h = 136 + Math.max(1, Math.ceil(count / columns)) * 66
  return { columns, cell, w, h, scale: Math.min(2, Math.sqrt(16_000_000 / (w * h)), 8192 / Math.max(w, h)) }
}

export async function exportLoadout(b: Build, kind: LoadoutKind) {
  const rows = loadoutImageRows(b, kind)
  const icons = await Promise.all(rows.map((row) => loadImage(row.src)))
  const { columns, cell, w, h, scale } = loadoutSize(rows.length)
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(w * scale)
  canvas.height = Math.floor(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable')
  ctx.scale(scale, scale)
  ctx.fillStyle = '#141619'
  ctx.fillRect(0, 0, w, h)
  const line = (s: string, x: number, y: number, width: number, color: string, font: string) => {
    ctx.font = font
    ctx.fillStyle = color
    let label = s
    while (label && ctx.measureText(label + (label === s ? '' : '…')).width > width) label = label.slice(0, -1)
    ctx.fillText(label + (label === s ? '' : '…'), x, y)
  }
  line(loadoutNames[kind].toUpperCase() + ' PRESET', 26, 30, w - 52, '#ff7774', 'bold 12px sans-serif')
  line(b.name, 26, 66, w - 52, '#f1f3f5', 'bold 26px sans-serif')
  if (kind === 'addons') line(b.cls + ' · ' + specLabel(b.cls, b.spec), 26, 88, w - 52, '#c7cbd4', '14px sans-serif')
  rows.forEach((row, i) => {
    const x = 24 + (i % columns) * cell,
      y = 98 + Math.floor(i / columns) * 66
    ctx.fillStyle = '#21252b'
    ctx.fillRect(x, y, cell - 6, 60)
    if (icons[i]) ctx.drawImage(icons[i]!, x + 9, y + 8, 44, 44)
    line(row.name, x + 66, y + 24, cell - 83, '#f1f3f5', 'bold 15px sans-serif')
    line(row.detail, x + 66, y + 44, cell - 83, '#b0b4bd', '13px sans-serif')
  })
  if (!rows.length) line('Empty preset', 26, 131, w - 52, '#a4a8b1', '15px sans-serif')
  line('ChronicallyCronline', 26, h - 15, w - 52, '#a4a8b1', 'bold 12px sans-serif')
  download(await canvasPng(canvas), fileName(b.name) + '-' + kind + '.png')
}
