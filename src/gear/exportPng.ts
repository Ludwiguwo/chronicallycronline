import type { Card } from './exportShare';

const width = 864;
const padding = 28;
const gap = 12;
const scale = 2;

function lines(ctx: CanvasRenderingContext2D, value: string, limit: number) {
  const result: string[] = [];
  let line = '';
  for (const word of value.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width <= limit) {
      line = next;
      continue;
    }
    if (line) result.push(line);
    line = word;
    if (ctx.measureText(word).width <= limit) continue;
    line = '';
    for (const character of word) {
      if (line && ctx.measureText(line + character).width > limit) {
        result.push(line);
        line = '';
      }
      line += character;
    }
  }
  if (line) result.push(line);
  return result;
}

export async function downloadGearPng(card: Card, preview: HTMLElement) {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  const ctx = context;

  const styles = getComputedStyle(preview);
  const color = (token: string) => styles.getPropertyValue(token).trim();
  const surface = color('--bg-surface');
  const canvasColor = color('--bg-canvas');
  const border = color('--border-1');
  const ink = color('--ink-1');
  const muted = color('--ink-3');
  const accent = color('--accent-ink');
  const sans = color('--font-sans');
  const serif = color('--font-serif');
  const font = {
    brand: '600 13px ' + sans,
    title: '650 36px ' + serif,
    heading: '600 17px ' + sans,
    label: '600 14px ' + sans,
    detail: '400 12px ' + sans,
    stat: '650 24px ' + sans,
  };
  const full = width - 2 * padding;
  const column = (full - gap) / 2;
  const paint: (() => void)[] = [];

  function box(x: number, y: number, w: number, h: number, fill: string, outline?: string) {
    paint.push(() => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fillStyle = fill;
      ctx.fill();
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.stroke();
      }
    });
  }

  function text(value: string, x: number, y: number, family: string, fill: string, maxWidth: number, leading: number) {
    ctx.font = family;
    const wrapped = lines(ctx, value, maxWidth);
    paint.push(() => {
      ctx.font = family;
      ctx.fillStyle = fill;
      wrapped.forEach((line, i) => ctx.fillText(line, x, y + leading * i));
    });
    return wrapped.length * leading;
  }

  const logo = preview.querySelector('img');
  if (logo?.complete && logo.naturalWidth) {
    paint.push(() => ctx.drawImage(logo, padding, padding, 28, 28));
  }
  text('Chronically Cronline', padding + 38, padding + 18, font.brand, muted, full - 38, 17);
  let y = padding + 67;
  y += text(card.title, padding, y, font.title, ink, full, 40);
  if (card.stats.length) {
    for (const stats of [card.stats.slice(0, 3), card.stats.slice(3)]) {
      if (!stats.length) continue;
      const statWidth = (full - (stats.length - 1) * gap) / stats.length;
      stats.forEach(({ label, value }, i) => {
        const x = padding + i * (statWidth + gap);
        box(x, y, statWidth, 66, surface, border);
        text(value, x + 12, y + 31, font.stat, accent, statWidth - 24, 26);
        text(label, x + 12, y + 51, font.detail, muted, statWidth - 24, 15);
      });
      y += 66 + gap;
    }
    y += 8;
  }
  for (const section of card.sections) {
    y += 22;
    text(section.title, padding, y, font.heading, ink, full, 22);
    y += 12;
    if (!section.rows.length && section.empty) {
      text(section.empty, padding, y + 17, font.detail, muted, full, 16);
      y += 38;
    }
    for (let i = 0; i < section.rows.length; i += 2) {
      const rowPaint = paint.length;
      let height = 0;
      const rows = section.rows.slice(i, i + 2);
      rows.forEach(({ label, detail }, index) => {
        const x = padding + index * (column + gap) + 10;
        let rowHeight = text(label, x, y + 21, font.label, ink, column - 20, 17);
        if (detail) rowHeight += text(detail, x, y + 22 + rowHeight, font.detail, muted, column - 20, 16);
        height = Math.max(height, rowHeight + 20);
      });
      const rowText = paint.splice(rowPaint);
      rows.forEach((_, index) => box(padding + index * (column + gap), y, column, height, surface, border));
      paint.push(...rowText);
      y += height + 6;
    }
  }

  y += 24;
  text('Independent Black Desert fan site · Black Desert is a trademark of Pearl Abyss Corp.',
    padding, y, font.detail, muted, full, 16);
  canvas.width = width * scale;
  canvas.height = (y + padding) * scale;
  ctx.scale(scale, scale);
  ctx.fillStyle = canvasColor;
  ctx.fillRect(0, 0, width, canvas.height / scale);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 4);
  paint.forEach(draw => draw());

  const blob = await new Promise<Blob | null>(accept => canvas.toBlob(accept, 'image/png'));
  if (!blob) throw new Error('PNG unavailable');
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const filename = card.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  anchor.href = url;
  anchor.download = (filename || 'gear-build') + '.png';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
