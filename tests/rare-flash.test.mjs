import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { FlashDetector, FlashCues, flashWidth: width, flashHeight: height } = await import('../src/companion/flash.ts')
const { dropSoundSchema } = await import('../src/companion/dropRules.ts')
const gold = [248, 180, 51, 255]
function scene(x = 0, y = 0, w = 0, h = 0, color = gold) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) pixels.set(color, (row * width + col) * 4)
  }
  return pixels
}
const dark = scene(),
  flash = scene(11, 14, 33, 5)
test('a new gold band gives a cue once and must fade before the next cue', () => {
  const watch = new FlashDetector()
  const frames = [dark, dark, flash, flash, flash, flash, flash, flash, dark, dark, flash, dark, dark, flash]
  assert.deepEqual(
    frames.map((pixels, i) => watch.observe(pixels, i * 500)),
    [false, false, true, false, false, false, false, false, false, false, true, false, false, false],
  )
})
test('an existing highlight, full frame change, single icon and gray text stay silent', () => {
  for (const next of [
    scene(0, 0, width, height),
    scene(3, 3, 7, 10),
    scene(4, 4, 43, 9, [235, 235, 235, 255]),
    scene(0, 3, width, 1),
  ]) {
    const watch = new FlashDetector()
    assert.ok([dark, dark, next, next].every((pixels, i) => !watch.observe(pixels, i * 350)))
  }
  const watch = new FlashDetector()
  assert.ok([flash, flash, flash, flash].every((pixels, i) => !watch.observe(pixels, i * 350)))
})
test('a gap, paused stream or invalid frame requires a fresh baseline', () => {
  const watch = new FlashDetector()
  for (const [at, pixels] of [
    [0, dark],
    [100, dark],
    [3000, flash],
    [3100, dark],
    [3200, dark],
    [3300, dark.slice(0, 32)],
    [3400, flash],
    [3500, dark],
    [3600, dark],
  ]) {
    assert.equal(watch.observe(pixels, at), false)
  }
  watch.reset()
  assert.equal(watch.observe(flash, 3700), false)
})
test('a flash covers only the next changed batch captured up to six seconds later', () => {
  const cues = new FlashCues()
  cues.heard(2300)
  assert.equal(cues.consume(2200), false)
  assert.equal(cues.consume(8000), true)
  assert.equal(cues.consume(8100), false)
  cues.heard(9000)
  assert.equal(cues.consume(15001), false)
  cues.heard(17000)
  cues.reset()
  assert.equal(cues.consume(17100), false)
})
test('old alert settings default to no flash, and backups exclude data and URLs', () => {
  const old = { enabled: true, live: true, volume: 32, rules: [] }
  assert.deepEqual(dropSoundSchema.parse(old).flash, { enabled: false, sound: 'spark' })
  assert.equal(
    dropSoundSchema.safeParse({ ...old, flash: { enabled: true, sound: 'https://example.com/audio' } }).success,
    false,
  )
  assert.deepEqual(
    dropSoundSchema.parse({ ...old, flash: { enabled: true, sound: 'coin', pixels: 'private' } }).flash,
    { enabled: true, sound: 'coin' },
  )
})
