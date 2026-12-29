import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'tsx/esm'
const {
  allRegions,
  faceRegions,
  studies,
  transfers,
  transferRegions,
  previewSwap,
  swapSource,
  swapNotices,
  initialSwap,
} = await import('../src/features/looks/swapModel.ts')
const {
  template,
  readLook,
  basicFace,
  facialFeatures,
  compareLooks,
  expressions,
  facePresets,
  cameraDefaults,
  portraitCamera,
  frameCamera,
  setVisible,
  visibleGear,
  geometryKey,
} = await import('../src/features/looks/lookModel.ts')
const { createMannequin } = await import('../src/features/looks/mannequin.ts')
const { disposeModel } = await import('../src/features/looks/geometry.ts')
const { getCamera, rasterize } = await import('../src/features/looks/renderer.ts')

function fixture() {
  const onto = {
    ...template('Ranger'),
    scene: 'Daylight',
    pose: 'Wave',
    headTurn: -10,
    headTilt: 6,
    description: 'Original caption',
  }
  const from = {
    ...template('Sorceress'),
    face: {
      ...facePresets.Sylvan,
      ...expressions.Wink,
      nose: 128,
      eyeSize: 122,
      spacing: 110,
      lips: '#ed4444',
      glasses: 'Round',
      mouth: 64,
      lids: 87,
    },
    jaw: 80,
    height: 110,
    breadth: 117,
    hidden: ['weapon'],
  }
  return [
    { id: 'A', data: onto },
    { id: 'B', data: from },
  ]
}

test('every selectable region changes its own measurements, dyes and accessories in isolation', () => {
  const [a, b] = fixture()
  assert.equal(allRegions.length, 15)
  const changes = {
    eyes: ['Eye size', 'Eye spacing'],
    iris: ['Eyes dye'],
    gaze: ['Eye openness', 'Side glance', 'Wink'],
    brows: ['Brow angle'],
    nose: ['Nose width'],
    jaw: ['Jaw width'],
    mouth: ['Expression', 'Mouth opening'],
    lips: ['Lip color'],
    ears: ['Ears'],
    earrings: ['Earrings'],
    mark: ['Face detail'],
    glasses: ['Eyewear'],
    hair: ['Hair style'],
    hairDye: ['Hair dye'],
    skin: ['Skin dye'],
  }
  const original = structuredClone([a, b])
  for (const key of allRegions) {
    const { result, issue, changed } = previewSwap(a, b, 'Face regions', [key])
    assert.equal(issue, '', key)
    assert.deepEqual(
      changed.map((change) => change.label),
      changes[key],
      key,
    )
    assert.deepEqual(readLook(result), result)
    assert.deepEqual(result.gear, a.data.gear)
    assert.equal(result.character, a.data.character)
    const reversed = previewSwap({ id: 'C', data: result }, a, 'Face regions', [key])
    assert.deepEqual(compareLooks(reversed.result, a.data), [])
  }
  assert.deepEqual([a, b], original)
})

test('blending interpolates only chosen numeric settings and respects exact endpoints and legal ranges', () => {
  const [a, b] = fixture()
  const combined = transferRegions(a.data, b.data, allRegions, 50)
  assert.equal(combined.jaw, 90)
  assert.equal(combined.face.nose, 114)
  assert.equal(combined.face.eyeSize, 111)
  assert.equal(combined.face.mouth, 32)
  assert.equal(combined.face.brows, -3)
  assert.equal(combined.face.wink, 'Left eye')
  assert.equal(combined.dyes.skin, b.data.dyes.skin)
  assert.equal(combined.face.lips, b.data.face.lips)
  assert.equal(combined.face.ears, 'Pointed')
  assert.equal(combined.face.mark, 'Moonstones')
  assert.equal(combined.hair, b.data.hair)
  for (const amount of [-100, 0, 1, 33, 99, 100, 200, NaN, Infinity]) {
    const next = transferRegions(a.data, b.data, allRegions, amount)
    assert.deepEqual(readLook(next), next)
    if (amount >= 100 && Number.isFinite(amount)) assert.deepEqual(next.face, b.data.face)
    if (amount <= 0 || !Number.isFinite(amount)) assert.equal(next.jaw, a.data.jaw)
  }
  const only = transferRegions(a.data, b.data, faceRegions, 100)
  assert.deepEqual(only.face, b.data.face)
  assert.equal(only.dyes.skin, a.data.dyes.skin)
  assert.equal(only.dyes.hair, a.data.dyes.hair)
  assert.equal(only.hair, a.data.hair)
  assert.equal(only.dyes.eyes, b.data.dyes.eyes)
})

test('all swap modes preserve class, pose, face direction and scene without modifying or sharing either photo gallery', () => {
  const [a, b] = fixture()
  const photo =
    'data:image/webp;base64,' + readFileSync(new URL('../public/looks/set-0.webp', import.meta.url)).toString('base64')
  a.data.photos = [photo]
  b.data.photos = [photo]
  a.data.title = 'A'.repeat(71)
  const original = structuredClone([a, b])
  for (const mode of transfers) {
    const { result, issue } = previewSwap(a, b, mode)
    assert.equal(issue, '')
    for (const key of ['character', 'scene', 'pose', 'headTilt', 'headTurn', 'description'])
      assert.equal(result[key], a.data[key])
    assert.deepEqual(result.photos, [])
    assert.ok(result.title.length <= 72)
    assert.deepEqual(readLook(result), result)
    assert.equal(visibleGear(result).weapon, ['Outfit', 'Everything'].includes(mode) ? 'None' : 'Bow')
    assert.equal(result.breadth, ['Appearance', 'Everything'].includes(mode) ? b.data.breadth : a.data.breadth)
    assert.equal(facialFeatures(result).mouth, ['Outfit', 'Dyes'].includes(mode) ? 0 : b.data.face.mouth)
  }
  assert.deepEqual([a, b], original)
  const picked = swapSource(b.data, 'picked')
  assert.deepEqual(picked.data, { ...b.data, photos: [] })
  for (const input of [
    { format: 'native-game-file' },
    { ...a.data, face: {} },
    null,
    'x',
    { ...b.data, photos: ['https://example.test/1.jpg'] },
  ]) {
    assert.equal(swapSource(input, 'ignored'), undefined)
  }
})

test('invalid combinations give specific guidance and headpiece reveal stays out of the saved result', () => {
  const [a, b] = fixture()
  assert.match(previewSwap(a, a, 'Appearance').issue, /same preset/)
  assert.match(previewSwap(a, b, 'Face regions', []).issue, /at least one/)
  assert.match(previewSwap(a, { ...a, id: 'clone' }, 'Face regions').issue, /No change/)
  assert.match(previewSwap(a, { ...a, id: 'clone' }, 'Outfit').issue, /already match/)
  for (const [name, pattern] of [
    ['Warrior', /great helm/i],
    ['Tamer', /hood/i],
  ]) {
    const origin = { id: 'covered', data: template(name) }
    const preview = previewSwap(origin, b, 'Face regions')
    assert.equal(preview.covered, true)
    assert.match(swapNotices(preview, false)[0], pattern)
    assert.match(swapNotices(preview, true)[0], /Saved looks keep their equipment/)
    assert.equal(visibleGear(setVisible(preview.result, 'head', false)).head, 'None')
    assert.deepEqual(preview.result.gear, origin.data.gear)
    assert.equal(preview.result.hidden, undefined)
    const hidden = { ...origin, data: setVisible(origin.data, 'head', false) }
    assert.equal(previewSwap(hidden, b, 'Face regions').covered, false)
  }
  const closed = { ...a, data: { ...a.data, face: { ...basicFace, ...expressions.Serene } } }
  assert.match(swapNotices(previewSwap(closed, b, 'Face regions', ['iris']), false)[0], /Closed eyes/)
  assert.equal(swapNotices(previewSwap(closed, b, 'Face regions', ['gaze']), false).length, 0)
})

test('the comparison uses one world scale in both directions and visibly changes 3D geometry at multiple angles', () => {
  const [a, b] = fixture()
  const { result } = previewSwap(a, b, 'Everything')
  const before = a.data
  for (const view of ['Face', 'Upper', 'Full'])
    for (const aspect of [0.41, 1.66]) {
      const camera = { ...cameraDefaults, view }
      const left = frameCamera(before, camera, aspect, result)
      const right = frameCamera(result, camera, aspect, before)
      assert.equal(left.height, right.height)
      assert.equal(left.width, right.width)
      if (view === 'Full') assert.equal(left.center, right.center)
      else assert.ok(left.center < right.center)
    }
  assert.equal(studies.length, 4)
  assert.equal(new Set(studies.map((item) => geometryKey(item.data))).size, 4)
  const original = { id: 'class-ranger', data: template('Ranger') }
  const after = previewSwap(original, studies[0], 'Face regions').result
  const portrait = (look, angle) => {
    const model = createMannequin(look)
    try {
      const camera = getCamera(look, { ...portraitCamera(look), angle }, 1)
      return rasterize(model, camera, 224, 224)
    } finally {
      disposeModel(model)
    }
  }
  for (const angle of [0, 45, 90, -70]) {
    const oldImage = portrait(original.data, angle)
    const image = portrait(after, angle)
    let change = 0
    for (let i = 0; i < oldImage.length; i += 4) if (oldImage[i] !== image[i]) change++
    assert.ok(change > 160, angle + ' degrees changed ' + change + ' pixels')
  }
})

test('the initial preview chooses distinct designs even if the latest saved look matches a face study', async () => {
  const { starters } = await import('../src/features/looks/albumModel.ts')
  const candidates = [...studies, ...starters]
  for (const card of candidates) {
    const saved = { id: 'my-copy', data: card.data, record: { id: 'copy', updated: 1, look: card.data } }
    for (const incoming of [undefined, card.data]) {
      const first = initialSwap([saved, ...starters], incoming)
      const choices = [saved, ...candidates, first.picked].filter(Boolean)
      const source = choices.find((c) => c.id === first.donor)
      const origin = choices.find((c) => c.id === first.base)
      assert.ok(source)
      assert.ok(origin)
      assert.equal(previewSwap(origin, source, 'Face regions').issue, '')
      if (incoming) assert.deepEqual(source.data, incoming)
      else assert.equal(origin.id, saved.id)
    }
  }
})
