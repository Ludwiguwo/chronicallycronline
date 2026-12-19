import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { createReader, createTracker, isLegible, parseLine } from './index.js';

const row = (item, quantity, confidence = 94) => ({ item, quantity, confidence });
const a = row('Cron Stone', 4);
const b = row('Caphras Stone', 3);
const c = row('Shard of the Furious Night', 2);
const d = row('Cron Stone', 5);
const empty = { accepted: [], review: [] };
const parse = text => parseLine({ text, confidence: 94 });

test('strict English multipliers and complete single System pickups', () => {
  assert.deepEqual(parse('Cron Stone x 4'), a);
  assert.deepEqual(parse('System You have obtained [Cron Stone] x4.'), a);
  assert.deepEqual(parse('[Cron Stone]x4.'), a);
  assert.deepEqual(parse('[Cron Stone].'), row('Cron Stone', 1));
  assert.deepEqual(parse('Traveler\u2019s Map  \u00d7 1,200'), row("Traveler's Map", 1200));
  for (const noise of ['Cron Stone', 'Cron Stone]', 'Marni', 'Buff x 2 00:12', 'x 5', '12:03:54']) {
    assert.equal(parse(noise), null, noise);
  }
  for (const quantity of ['1O', '1 2', '1,2', '12?', '-5', '0', '1000001', '1.5', '', '?']) {
    const read = parse('Cron Stone x ' + quantity);
    assert.deepEqual(read, row('Cron Stone', null));
    assert.equal(isLegible(read), false);
  }
});

test('a long readable name cannot mask a low-confidence number', () => {
  const result = parseLine({ text: 'Shard of the Furious Night x2', confidence: 94,
    words: [{ confidence: 96 }, { confidence: 45 }] });
  assert.equal(isLegible(result), false);
  assert.equal(result.confidence, 45);
  const clipped = parseLine({ text: 'Cron Stone x 1', confidence: 96, bbox: { x1: 590 } }, 590);
  assert.equal(isLegible(clipped), false);
});

test('baseline, overlap, scrolling, repeated identical pickups and repeated frames', () => {
  const tracker = createTracker();
  assert.deepEqual(tracker.push([a, b]), empty);
  assert.deepEqual(tracker.push([a, b], 12_000), empty);
  assert.deepEqual(tracker.push([a, b, b, c], 12_300).accepted, [b, c]);
  assert.deepEqual(tracker.push([b, c, a], 12_600).accepted, [a]);
  assert.deepEqual(tracker.push([c, a, a, a], 12_900).accepted, [a, a]);
  assert.deepEqual(tracker.push([c, a, a, a], 13_200), empty);
  assert.deepEqual(createTracker().push([c, a, a, a]), empty);
});

test('a burst of two new pickups may repeat the two that just scrolled away', () => {
  const tracker = createTracker();
  tracker.push([a, b, c]);
  assert.deepEqual(tracker.push([c, a, b]).accepted, [a, b]);
});

test('a new alternating cycle of repeated drops counts once per advance', () => {
  const tracker = createTracker();
  tracker.push([a, b, a]);
  assert.deepEqual(tracker.push([b, a, b]).accepted, [b]);
  assert.deepEqual(tracker.push([a, b, a]).accepted, [a]);
  assert.deepEqual(tracker.push([b, a, b]).accepted, [b]);
});

test('a typo, missing line or faded tail does not duplicate its neighbours when restored', () => {
  const tracker = createTracker();
  tracker.push([a, b, c], 0);
  assert.deepEqual(tracker.push([a, row('Caphras Stome', 3), c], 500), empty);
  assert.deepEqual(tracker.push([a, b, c], 900), empty);
  assert.deepEqual(tracker.push([a, c], 2800), empty);
  assert.deepEqual(tracker.push([a, b, c], 5300), empty);
  assert.deepEqual(tracker.push([a, b], 5700), empty);
  assert.deepEqual(tracker.push([a, b, c, d], 6100).accepted, [d]);
});

test('a garbled last row with an unchanged prefix does not create two new pickups', () => {
  const tracker = createTracker();
  tracker.push([a, b]);
  assert.deepEqual(tracker.push([a, row('Caphras Stome', 3)]), empty);
  assert.deepEqual(tracker.push([a, b]), empty);
  assert.deepEqual(tracker.push([b, b]).accepted, [b]);
});

test('a transient empty crop preserves overlap, a sustained blank allows a fresh pickup', () => {
  const tracker = createTracker();
  tracker.push([], 0);
  assert.deepEqual(tracker.push([a], 500).accepted, [a]);
  assert.deepEqual(tracker.push([], 900), empty);
  assert.deepEqual(tracker.push([a], 1400), empty);
  assert.deepEqual(tracker.push([], 1800), empty);
  assert.deepEqual(tracker.push([], 3500), empty);
  assert.deepEqual(tracker.push([a], 3900).accepted, [a]);
});

test('a noisy quantity goes to review once even if it becomes legible later', () => {
  const tracker = createTracker();
  const unclear = row(a.item, null, 31);
  const weak = row(b.item, 3, 54);
  tracker.push([]);
  assert.deepEqual(tracker.push([unclear, weak, c]), { accepted: [c], review: [unclear, weak] });
  assert.deepEqual(tracker.push([a, b, c]), empty);
  assert.deepEqual(tracker.push([a, b, c, c]).accepted, [c]);
});

test('offline OCR reads coloured, scaled pixels and rejects unclear amounts', async t => {
  const reader = await createReader();
  t.after(() => reader.close());
  for (const scale of [1, 1.25, 1.5]) {
    const width = Math.round(375 * scale), height = Math.round(145 * scale);
    const context = createCanvas(width, height).getContext('2d');
    context.fillStyle = '#192330';
    context.fillRect(0, 0, width, height);
    context.font = 16 * scale + 'px sans-serif';
    const lines = [
      ['Tainted Ruins Fragment x 3', '#ffffff'], ['Cron Stone x 4', '#ffbf21'],
      ['Shard of the Furious Night x 2', '#eee'], ['Caphras Stone x ?', '#44aaff'],
      ['Magical Shard x 5', '#ccffee'],
    ];
    lines.forEach(([text, color], i) => {
      context.fillStyle = color;
      context.fillText(text, Math.round(8 * scale), Math.round((23 + i * 28) * scale));
    });
    const rgba = context.getImageData(0, 0, width, height).data;
    const frame = { width, height, rgba };
    const tracker = createTracker();
    tracker.push([]);
    const { accepted, review } = tracker.push(await reader.read(frame));
    assert.deepEqual(accepted.map(r => [r.item, r.quantity]), [
      ['Tainted Ruins Fragment', 3], ['Cron Stone', 4],
      ['Shard of the Furious Night', 2], ['Magical Shard', 5],
    ]);
    assert.deepEqual(review.map(r => [r.item, r.quantity]), [['Caphras Stone', null]]);
    assert.deepEqual(tracker.push(await reader.read(frame)), empty);
    rgba.fill(0);
    assert.deepEqual(await reader.read(frame), []);
    for (let i = 0; i < rgba.length; i += 4) rgba[i] = i % 11 < 6 ? 240 : 20;
    assert.deepEqual(await reader.read(frame), []);
    await assert.rejects(reader.read({ ...frame, width: 9999 }), /Invalid loot crop/);
  }
});
