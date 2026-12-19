import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import english from '@tesseract.js-data/eng';
import { createWorker, OEM, PSM } from 'tesseract.js';
import { validCrop } from '../crop.js';

export { createTracker, isLegible } from './tracker.js';

// Invert the bright glyphs onto white. Use the brightest channel for coloured
// drops. Faint strokes near a bright core survive, flat scenery is suppressed.
function preprocess({ width, height, rgba }) {
  if (!validCrop({ width, height }) ||
      !(rgba instanceof Uint8Array || rgba instanceof Uint8ClampedArray) ||
      rgba.length !== width * height * 4) throw new RangeError('Invalid loot crop');

  const bright = new Uint8Array(width * height);
  for (let i = 0; i < bright.length; i++) {
    bright[i] = Math.max(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  }
  const pixels = new Uint8ClampedArray(bright.length).fill(255);
  let ink = 0, gaps = 0;
  for (let y = 1; y < height - 1; y++) {
    const start = ink;
    for (let i = y * width + 1; i < (y + 1) * width - 1; i++) {
      if (bright[i] < 69) continue;
      let high = 0, low = 110;
      for (let p = i - width; p <= i + width; p += width) {
        high = Math.max(high, bright[p - 1], bright[p], bright[p + 1]);
        low = Math.min(low, bright[p - 1], bright[p], bright[p + 1]);
      }
      const contrast = Math.min(bright[i], high - 55) - low / 2;
      pixels[i] = 128 + (120 - contrast) * 2.5;
      if (pixels[i] < 128) ink++;
    }
    if (ink - start < width * 0.06) gaps++;
  }
  // An opaque bright surface or dense noise with no line spacing can keep
  // OCR busy for seconds. A text feed has both strokes and empty space.
  if (ink < 20 || ink > width * height / 3 || (height > 30 && gaps < height / 20)) return null;

  // Bilinear enlargement and a white margin for Tesseract. PGM avoids
  // image codecs, temporary files and a native graphics dependency.
  const scale = width * height > 120000 ? 2 : 3;
  const stride = width * scale + 24;
  const rows = height * scale + 24;
  const header = 'P5\n' + stride + ' ' + rows + '\n255\n';
  const image = Buffer.alloc(header.length + stride * rows, 255);
  image.write(header, 'ascii');
  for (let y = 0; y < (height - 1) * scale; y++) {
    const row = Math.floor(y / scale) * width;
    const dy = (y % scale) / scale;
    let out = header.length + (y + 13) * stride + 13;
    let last = 255;
    for (let x = 1; x < width; x++) {
      const current = pixels[row + x] * (1 - dy) + pixels[row + x + width] * dy;
      image[out++] = Math.round(last);
      for (let dx = 1; dx < scale; dx++) {
        image[out++] = Math.round(last + (current - last) * dx / scale);
      }
      last = current;
    }
  }
  return { image, rightEdge: stride - 12 - scale * 2 };
}

export function parseLine({ text, confidence, words, bbox }, rightEdge = Infinity) {
  const line = text.trim().replace(/\s+/g, ' ').replaceAll('\u2019', "'")
    .replace(/^(?:System )?You have obtained /i, '');
  if (/\d+:\d+/.test(line)) return null;
  // A System pickup without a multiplier ends with "].". A cut-off
  // multiplier or an undecipherable digit never implies a single item.
  const single = line.endsWith('].');
  const match = /^(.*)(?:\]\s*|\s+)[xX\u00d7]\s*(.*?)\.?$/.exec(line);
  if (!single && !match) return null;
  let item = match ? match[1] : line.slice(0, -2);
  item = item.replace(/\]$/, '');
  item = item.replace(/^[\[{]\s*/, '').trim();
  if (item.length > 80 || !/[A-Za-z]{3}/.test(item)) return null;
  const amount = match ? match[2] : '1';
  const value = /^[1-9]\d*$|^[1-9]\d{0,2}(?:,\d{3})+$/.test(amount)
    ? Number(amount.replaceAll(',', '')) : null;
  const quantity = value && value <= 1000000 ? value : null;
  const clean = /^[A-Z0-9][A-Za-z0-9' ():&,.-]*$/.test(item) && !(bbox?.x1 >= rightEdge);
  // A high mean over a long name must not hide an uncertain final digit.
  const score = Math.min(confidence, words?.at(-1)?.confidence ?? confidence);
  return { item, quantity, confidence: clean ? Math.floor(score) : 0 };
}

export async function createReader() {
  const langPath = english.langPath + '_best_int';
  await access(join(langPath, 'eng.traineddata.gz'));
  // Use an explicit local model path. No CDN fallback or writable language cache.
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    langPath,
    cacheMethod: 'none',
    errorHandler() {}, // Tesseract also rejects the job. Let the caller handle it.
  });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: '300' });
  let fingerprint, previous;
  return {
    async read(frame) {
      const input = preprocess(frame);
      if (!input) return [];
      const key = crc32(input.image);
      if (key === fingerprint) return previous;
      const { data } = await worker.recognize(input.image, {}, { blocks: true });
      const lines = data.blocks.flatMap(b => b.paragraphs.flatMap(p => p.lines));
      previous = lines.sort((a, b) => a.bbox.y0 - b.bbox.y0)
        .map(line => parseLine(line, input.rightEdge)).filter(Boolean);
      fingerprint = key;
      return previous;
    },
    close: () => worker.terminate(),
  };
}
