import type { Card } from './cards'

export const cardWidth = 1200
export const cardHeight = (card: Card) => 650 + (card.details.length ? 84 + card.details.length * 54 : 0)
const heading = '"Manrope Variable", "Inter Variable", sans-serif'
const body = '"Inter Variable", system-ui, sans-serif'
const amber = '#f6c575'
const pale = '#f5f6f7'
const muted = '#b0b9c9'

/** One shared canvas is the on-screen preview and the source of the downloaded PNG. */
export function paintCard(ctx: CanvasRenderingContext2D, card: Card, image?: HTMLImageElement) {
  const w = cardWidth,
    h = cardHeight(card)
  const margin = 58
  const text = (
    line: string,
    x: number,
    y: number,
    size: number,
    width: number,
    color = pale,
    weight = 600,
    display = false,
    right = false,
  ) => {
    ctx.textAlign = right ? 'right' : 'left'
    ctx.fillStyle = color
    let px = size
    const font = () => {
      ctx.font = weight + ' ' + px + 'px ' + (display ? heading : body)
    }
    font()
    while (ctx.measureText(line).width > width && px > Math.max(19, size * 0.65)) {
      px--
      font()
    }
    if (ctx.measureText(line).width > width && !/^-?[0-9,: ×]+$/.test(line)) {
      const letters = Array.from(line)
      while (letters.length && ctx.measureText(letters.join('') + '…').width > width) letters.pop()
      line = letters.join('') + '…'
    }
    ctx.fillText(line, x, y, width)
  }
  ctx.fillStyle = '#13171e'
  ctx.fillRect(0, 0, w, h)
  if (image?.naturalWidth && image.naturalHeight) {
    const scale = Math.max(w / image.naturalWidth, 460 / image.naturalHeight)
    const iw = image.naturalWidth * scale,
      ih = image.naturalHeight * scale
    ctx.drawImage(image, (w - iw) / 2, (460 - ih) * 0.36, iw, ih)
  }
  const shade = ctx.createLinearGradient(0, 0, w, 0)
  shade.addColorStop(0, 'rgba(13,17,24,.96)')
  shade.addColorStop(0.55, 'rgba(13,17,24,.76)')
  shade.addColorStop(1, 'rgba(13,17,24,.24)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  const fade = ctx.createLinearGradient(0, 0, 0, 435)
  fade.addColorStop(0, 'rgba(19,23,30,.24)')
  fade.addColorStop(0.5, 'rgba(19,23,30,.02)')
  fade.addColorStop(1, '#13171e')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = amber
  ctx.fillRect(margin, 52, 5, 26)
  text(card.kind === 'session' ? 'GRIND JOURNAL' : 'GRIND LEAGUE', margin + 20, 74, 23, 520, amber, 730)
  text(card.title, margin, 161, 58, w - margin * 2, pale, 790, true)
  text(card.subtitle, margin, 206, 25, w - margin * 2, '#d7dce5', 520)
  text(card.unit, margin, 295, 26, 650, '#d7dce5', 500)
  text(card.main, margin, 384, 86, w - 2 * margin, card.main.startsWith('-') ? '#ff9b97' : amber, 790, true)
  const line = (y: number) => {
    ctx.fillStyle = '#333b47'
    ctx.fillRect(margin, y, w - margin * 2, 1.5)
  }
  line(429)
  const cell = (w - margin * 2 + 20) / 4
  card.stats.forEach((stat, i) => {
    const x = margin + i * cell
    text(stat.label, x, 490, 24, cell - 18, muted, 510)
    text(stat.value, x, 538, 34, cell - 20, pale, 720, true)
  })
  if (card.details.length) {
    line(577)
    text(card.kind === 'session' ? 'Items and costs' : 'Most played', margin, 629, 23, 580, amber, 650)
    if (card.kind === 'session') {
      text('Quantity × unit price', w - margin - 284, 629, 23, 360, muted, 530, false, true)
      text('Net silver', w - margin, 629, 23, 258, muted, 530, false, true)
    }
    card.details.forEach((row, i) => {
      const y = 692 + i * 54
      const isItem = card.kind === 'session'
      text(row.label, margin, y, 25, isItem ? (row.calculation ? 406 : 770) : 345, pale, 520)
      if (row.calculation) text(row.calculation, w - margin - 284, y, 24, 370, muted, 550, false, true)
      text(
        row.value,
        w - margin,
        y,
        25,
        isItem ? 258 : 710,
        row.value.startsWith('-') ? '#ff9b97' : pale,
        660,
        false,
        true,
      )
    })
  }
  line(h - 72)
  text('ChronicallyCronline', margin, h - 27, 24, 405, pale, 760, true)
  text(card.footnote, w - margin, h - 28, 22, 650, muted, 500, false, true)
}
