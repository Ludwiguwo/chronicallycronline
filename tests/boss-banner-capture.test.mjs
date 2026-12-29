import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { BannerCapture, screenshotTime, supportedImage, upperStrip, usableCrop } =
  await import('../src/features/boss/bannerCapture.ts')
const { fullCrop } = await import('../src/companion/ocr.ts')

function install(t, target, key, value) {
  const previous = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, value })
  t.after(() => {
    if (previous) Object.defineProperty(target, key, previous)
    else delete target[key]
  })
}

function windowSource(surface = 'window', video = true) {
  const stream = new EventTarget()
  const track = Object.assign(new EventTarget(), {
    readyState: 'live',
    stops: 0,
    stop() {
      this.readyState = 'ended'
      this.stops++
    },
    getSettings: () => ({ displaySurface: surface }),
  })
  stream.getTracks = () => [track]
  stream.getVideoTracks = () => (video ? [track] : [])
  return { stream, track }
}

test('only bounded raster files and a deliberately selected window crop can be read', () => {
  assert.equal(usableCrop(undefined, true), false)
  assert.equal(usableCrop(fullCrop, true), false)
  assert.equal(usableCrop(fullCrop, false), true)
  assert.equal(usableCrop(upperStrip, true), true)
  assert.equal(usableCrop({ ...fullCrop, height: 50 }, true), true)
  for (const invalid of [{ x: -1 }, { y: 90 }, { width: 0 }, { height: Infinity }, { x: NaN }, { unit: 'px' }]) {
    assert.equal(usableCrop({ ...upperStrip, ...invalid }, false), false)
  }
  for (const type of ['image/png', 'image/webp', 'image/jpeg']) {
    assert.equal(supportedImage({ type, size: 18 * 1024 * 1024 }), true)
    assert.equal(supportedImage({ type, size: 18 * 1024 * 1024 + 1 }), false)
    assert.equal(supportedImage({ type, size: 0 }), false)
  }
  assert.equal(supportedImage({ type: 'image/svg+xml', size: 1024 }), false)
})

test('old and future-dated screenshots fail before OCR and known file times never get refreshed', () => {
  const now = 1_000_000
  assert.equal(screenshotTime({ lastModified: now - 120_000 }, now), null)
  assert.equal(screenshotTime({ lastModified: now + 1 }, now), null)
  assert.equal(screenshotTime({ lastModified: now - 119_999 }, now), now - 119_999)
  assert.equal(screenshotTime({}, now), now)
})

test('window access is explicit and silent, cancelled requests cannot replace a newer capture', async (t) => {
  const first = windowSource()
  const next = windowSource()
  const pending = Promise.withResolvers()
  const requests = []
  install(t, navigator, 'mediaDevices', {
    getDisplayMedia(options) {
      requests.push(options)
      return requests.length === 1 ? pending.promise : Promise.resolve(next.stream)
    },
  })
  const capture = new BannerCapture()
  assert.equal(requests.length, 0)
  const late = capture.choose(() => assert.fail('abandoned stream became active'))
  capture.stop()
  assert.equal(await capture.choose(() => assert.fail('manual stop dispatched ended')), next.stream)
  assert.equal(requests.length, 2)
  for (const request of requests) {
    assert.equal(request.audio, false)
    assert.equal(request.video.displaySurface, 'window')
  }
  pending.resolve(first.stream)
  assert.equal(await late, null)
  assert.equal(first.track.stops, 1)
  assert.equal(next.track.stops, 0)
  capture.stop()
  next.track.dispatchEvent(new Event('ended'))
  capture.stop()
  assert.equal(next.track.stops, 1)
})

test('missing permissions, screens, tabs and unusable streams fail closed without external error details', async (t) => {
  const capture = new BannerCapture()
  const media = {}
  install(t, navigator, 'mediaDevices', media)
  assert.match(await capture.choose(assert.fail), /unavailable/)
  media.getDisplayMedia = async () => {
    throw new Error('private application name')
  }
  const refused = await capture.choose(assert.fail)
  assert.match(refused, /cancelled or blocked/)
  assert.doesNotMatch(refused, /private/)
  for (const source of [windowSource('monitor'), windowSource('browser'), windowSource('window', false)]) {
    media.getDisplayMedia = async () => source.stream
    assert.match(await capture.choose(assert.fail), /single game window/)
    assert.equal(source.track.stops, 1)
  }
})

async function setup(t, recognize) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 })
  const { stream, track } = windowSource()
  install(t, navigator, 'mediaDevices', { getDisplayMedia: async () => stream })
  const sample = { value: 1, drawn: [], received: [], errors: [], closed: 0, ended: 0, reads: 0 }
  const ctx = {
    drawImage: (...args) => sample.drawn.push(args.slice(1)),
    getImageData: () => ({ data: new Uint8ClampedArray([sample.value, 1, 2, 255]) }),
  }
  install(t, globalThis, 'document', { createElement: () => ({ getContext: () => ctx }) })
  const capture = new BannerCapture(() => ({
    recognize(canvas) {
      sample.reads++
      return recognize(canvas)
    },
    close() {
      sample.closed++
    },
  }))
  const element = {
    videoWidth: 1000,
    videoHeight: 500,
    readyState: 4,
    srcObject: await capture.choose(() => sample.ended++),
  }
  const read = (options = {}) =>
    capture.read({
      area: upperStrip,
      element,
      invert: true,
      watch: true,
      receive: (...args) => sample.received.push(args),
      failed: (message) => sample.errors.push(message),
      ...options,
    })
  t.after(() => capture.stop())
  return { sample, element, ctx, capture, track, stream, read }
}

test('a screenshot reads just the requested pixels once and releases its worker', async (t) => {
  const result = { text: 'Red Nose appeared!', confidence: 90 }
  const { read, sample, ctx } = await setup(t, async () => result)
  read({ element: { naturalWidth: 1000, naturalHeight: 500 }, watch: false })
  await Promise.resolve()
  assert.deepEqual(sample.drawn, [[100, 40, 800, 90, 0, 0, 2000, 225]])
  assert.match(ctx.filter, /invert/)
  assert.deepEqual(sample.received, [[result, 1_000_000, false]])
  t.mock.timers.tick(100_000)
  assert.equal(sample.reads, 1)
  assert.equal(sample.closed, 1)
  assert.deepEqual(sample.errors, [])
})

test('watching marks the baseline, skips identical pixels and serializes OCR across changed frames', async (t) => {
  const first = Promise.withResolvers()
  const second = Promise.withResolvers()
  const { read, sample, capture, track } = await setup(t, () => (sample.reads === 1 ? first.promise : second.promise))
  read()
  read()
  t.mock.timers.tick(10_000)
  assert.equal(sample.reads, 1)
  first.resolve({ text: '', confidence: 0 })
  await Promise.resolve()
  assert.deepEqual(sample.received[0], [{ text: '', confidence: 0 }, 1_000_000, true])
  for (let frame = 0; frame < 3; frame++) t.mock.timers.tick(1500)
  assert.equal(sample.drawn.length, 4)
  assert.equal(sample.reads, 1)
  sample.value++
  t.mock.timers.tick(1500)
  assert.equal(sample.reads, 2)
  capture.stop()
  second.resolve({ text: 'Red Nose appeared!', confidence: 90 })
  await Promise.resolve()
  t.mock.timers.tick(70_000)
  assert.equal(sample.received.length, 1)
  assert.equal(sample.reads, 2)
  assert.equal(sample.closed, 1)
  assert.equal(track.stops, 1)
  assert.deepEqual(sample.errors, [])
})

test('the first changed frame after the baseline is eligible and browser stop releases the stream once', async (t) => {
  const { read, sample, stream, track } = await setup(t, async () => ({
    text: 'Blue Whale appeared!',
    confidence: 92,
  }))
  read()
  await Promise.resolve()
  sample.value++
  t.mock.timers.tick(1500)
  await Promise.resolve()
  assert.deepEqual(
    sample.received.map(([, at, baseline]) => [at, baseline]),
    [
      [1_000_000, true],
      [1_001_500, false],
    ],
  )
  track.dispatchEvent(new Event('ended'))
  stream.dispatchEvent(new Event('inactive'))
  sample.value++
  t.mock.timers.tick(90_000)
  assert.equal(sample.reads, 2)
  assert.equal(sample.ended, 1)
  assert.equal(sample.closed, 1)
  assert.equal(track.stops, 1)
})

test('a stalled worker releases all capture resources and cannot report late results', async (t) => {
  const pending = Promise.withResolvers()
  const { read, sample, track } = await setup(t, () => pending.promise)
  read()
  t.mock.timers.tick(60_000)
  pending.resolve({ text: 'Blue Whale appeared!', confidence: 92 })
  await Promise.resolve()
  assert.match(sample.errors[0], /timed out/)
  assert.equal(sample.closed, 1)
  assert.equal(track.stops, 1)
  assert.deepEqual(sample.received, [])
})

test('OCR errors stop sharing and do not echo private worker details', async (t) => {
  const { read, sample, track } = await setup(t, async () => {
    throw new Error('private recognition failure')
  })
  read()
  await Promise.resolve()
  assert.equal(sample.errors.length, 1)
  assert.doesNotMatch(sample.errors[0], /private/)
  assert.equal(sample.closed, 1)
  assert.equal(track.stops, 1)
  assert.deepEqual(sample.received, [])
})

test('resizing a shared window prevents accidental OCR of a different region', async (t) => {
  const { read, element, sample, track } = await setup(t, async () => ({ text: '', confidence: 0 }))
  read()
  await Promise.resolve()
  element.videoWidth = 640
  t.mock.timers.tick(1500)
  assert.equal(sample.reads, 1)
  assert.equal(sample.drawn.length, 1)
  assert.equal(sample.closed, 1)
  assert.equal(track.stops, 1)
  assert.match(sample.errors[0], /changed/)
})

test('a stream that pauses while OCR is running discards even a confident match', async (t) => {
  const pending = Promise.withResolvers()
  const { read, element, sample, track } = await setup(t, () => pending.promise)
  read()
  element.paused = true
  pending.resolve({ text: 'Blue Whale appeared!', confidence: 99 })
  await Promise.resolve()
  assert.equal(sample.closed, 1)
  assert.equal(track.stops, 1)
  assert.match(sample.errors[0], /stopped/)
  assert.deepEqual(sample.received, [])
})
