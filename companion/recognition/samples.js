// Local verification with separately sourced, unmodified public images.
// node recognition/samples.js /path/to/bdo-drop-log.png /path/to/calibration.png
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createReader, createTracker } from './index.js';

const [floating, system] = process.argv.slice(2);
if (!floating) throw new Error('Supply paths to bdo-drop-log.png and optionally calibration.png.');
const start = performance.now();
const reader = await createReader();
console.log('Reader startup (ms)', Math.round(performance.now() - start));

async function verify(file, x, y, width, height, expected) {
  const image = await loadImage(await readFile(file));
  const context = createCanvas(width, height).getContext('2d');
  context.drawImage(image, -x, -y);
  const frame = { width, height, rgba: context.getImageData(0, 0, width, height).data };
  const tracker = createTracker();
  tracker.push([]);
  const begin = performance.now();
  const rows = await reader.read(frame);
  const readMs = Math.round(performance.now() - begin);
  const { accepted, review } = tracker.push(rows);
  const next = performance.now();
  for (let i = 0; i < 10; i++) {
    assert.deepEqual(tracker.push(await reader.read(frame)), { accepted: [], review: [] });
  }
  const repeatedMs = (performance.now() - next) / 10;
  console.log({ width, height, readMs, repeatedMs, accepted: accepted.length, review });
  assert.deepEqual(rows.map(row => [row.item, row.quantity]), expected);
}

try {
  const tainted = 'Tainted Ruins Fragment';
  await verify(floating, 44, 182, 207, 85, [[tainted, 5], [tainted, 3]]);
  if (system) {
    const tungrad = 'Tungrad Ruins Fragment';
    await verify(system, 203, 35, 261, 379, [
      [tungrad, 12], [tungrad, 4], ['Magical Shard', 3], ['Cron Stone', 1],
      ...[6, 4, 5, 4, 8, 12, 4, 5].map(amount => [tungrad, amount]),
      ['Sharp Black Crystal Shard', 5], ['Cron Stone', 4], ['Caphras Stone', 15], ['Cron Stone', 4],
    ]);
  }
} finally {
  await reader.close();
}
