import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { accentKey, awakeKey, accents, readableAccent, contrast } = await import('../src/lib/display.ts')
const { planRestore } = await import('../src/lib/backup.ts')
test('site palette and custom colors stay readable on slate and primary buttons', () => {
  for (const value of Object.values(accents)) assert.equal(readableAccent(value), value)
  for (const value of [
    '#ffcc11',
    '#000000',
    '#101216',
    '#8b00ca',
    '#0000ff',
    '#652023',
    '#008899',
    '#00ff99',
    '#de0011',
    '#ffffff',
  ]) {
    const safe = readableAccent(value)
    assert.ok(contrast(safe) >= 4.5)
    assert.ok(contrast(safe, '#231b0f') >= 4.5)
    assert.equal(readableAccent(safe), safe)
  }
  assert.equal(readableAccent('#72E2B9'), accents.Jade)
  for (const bad of ['#fff', 'rgb(0 255 0)', 'url(image)', 'blue', null, 234, true])
    assert.equal(readableAccent(bad), accents.Amber)
})
test('appearance and sleep settings restore only validated values', () => {
  const plan = (data) => planRestore({ version: 1, exportedAt: new Date().toISOString(), data }, {}, false, 'guest')
  const valid = plan({ [accentKey]: '#beecfd', [awakeKey]: false })
  assert.equal(valid.ready.length, 2)
  const bad = plan({ [accentKey]: 'url(https://example.org)', [awakeKey]: 1 })
  assert.equal(bad.ready.length, 0)
  assert.deepEqual(bad.skipped, [accentKey, awakeKey])
})
