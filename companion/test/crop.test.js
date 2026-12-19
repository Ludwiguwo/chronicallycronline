import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { isBlack, pixels } from '../crop.js';
import { createReader, createTracker } from '../recognition/index.js';

test('only the selected log reaches OCR when a mirrored rare feed is visible', async t => {
  const video = createCanvas(810, 240);
  video.videoWidth = video.width;
  video.videoHeight = video.height;
  const context = video.getContext('2d');
  context.fillStyle = '#202020';
  context.fillRect(0, 0, video.width, video.height);
  context.font = '20px sans-serif';
  context.fillStyle = '#ffffff';
  const area = { x: 20, y: 30, width: 360, height: 150 };
  const reader = await createReader();
  t.after(() => reader.close());
  const tracker = createTracker();
  const scratch = createCanvas(1, 1);
  const scan = async () => tracker.push(await reader.read(pixels(video, area, scratch)));
  context.fillText('Cron Stone x 4', 36, 61);
  assert.deepEqual((await scan()).accepted, []);
  // The right panel mirrors this drop, then shows an unrelated rare-only item.
  for (const x of [36, 442]) context.fillText('Shard of the Furious Night x 2', x, 96);
  const { accepted } = await scan();
  assert.deepEqual(accepted.map(row => [row.item, row.quantity]), [['Shard of the Furious Night', 2]]);
  context.fillText('Deboreka Earring x 1', 442, 131);
  assert.deepEqual(await scan(), { accepted: [], review: [] });
});

test('wrong crop bounds fail before reading and black frames are distinguishable from blank text', () => {
  const video = createCanvas(1024, 800);
  video.videoWidth = video.width;
  video.videoHeight = video.height;
  const canvas = createCanvas(1, 1);
  const area = { x: 0, y: 0, width: 200, height: 40 };
  for (const bad of [{ x: -1 }, { y: 790 }, { width: 1 }, { height: 8 }, { width: 1000, height: 710 }]) {
    assert.throws(() => pixels(video, { ...area, ...bad }, canvas), /area/);
  }
  assert.ok(isBlack(pixels(video, area, canvas)));
  const context = video.getContext('2d');
  context.fillStyle = '#202020';
  context.fillRect(0, 0, video.width, video.height);
  assert.equal(isBlack(pixels(video, area, canvas)), false);
});
