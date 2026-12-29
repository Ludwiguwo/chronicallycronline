import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { createMannequin } = await import('../src/features/looks/mannequin.ts')
const { getCamera, rasterize } = await import('../src/features/looks/renderer.ts')
const { disposeModel } = await import('../src/features/looks/geometry.ts')
const { filterAlbum } = await import('../src/features/looks/albumModel.ts')
const {
  basicFace,
  facialFeatures,
  facePresets,
  faceKeys,
  faceRanges,
  template,
  lookRecord,
  readLook,
  portraitCamera,
  cameraDefaults,
  geometryKey,
  compareLooks,
  swapAppearance,
  visibleGear,
  setVisible,
  removable,
  gearLabel,
  spectacles,
  earrings,
  markings,
  hairStyles,
} = await import('../src/features/looks/lookModel.ts')

function portrait(look, override = {}) {
  const camera = getCamera(look, { ...portraitCamera(look), ...override }, 1)
  const model = createMannequin(look)
  try {
    model.traverse((o) => {
      if (!o.isMesh) return
      for (const field of ['position', 'normal']) assert.ok(o.geometry.getAttribute(field).array.every(Number.isFinite))
    })
    return rasterize(model, camera, 192, 192)
  } finally {
    disposeModel(model)
  }
}
function changed(a, b) {
  let pixels = 0
  for (let i = 0; i < a.length; i += 4)
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) pixels++
  return pixels
}

test('existing preset files keep their appearance, and all extended face and visibility fields are validated', () => {
  const base = template('Ranger')
  assert.equal(base.face, undefined)
  assert.deepEqual(facialFeatures(base), basicFace)
  assert.deepEqual(readLook(JSON.parse(JSON.stringify(base))), base)
  assert.equal(geometryKey(base), geometryKey({ ...base, face: basicFace, hidden: [] }))
  assert.deepEqual(compareLooks(base, { ...base, face: basicFace, hidden: [] }), [])
  for (const face of Object.values(facePresets)) {
    const look = { ...base, face, hidden: ['head', 'cape'] }
    const saved = JSON.parse(JSON.stringify(look))
    assert.deepEqual(readLook(saved), look)
    assert.equal(lookRecord.safeParse({ id: 'save-id', look, updated: Date.now() }).success, true)
  }
  for (const key of faceKeys) {
    const { min, max } = faceRanges[key]
    for (const n of [min - 1, max + 1, NaN, min + 0.5])
      assert.equal(readLook({ ...base, face: { ...basicFace, [key]: n } }), null)
    for (const n of [min, max]) assert.ok(readLook({ ...base, face: { ...basicFace, [key]: n } }))
  }
  for (const face of [
    { ...basicFace, eyes: 'x', ears: 'unknown' },
    { ...basicFace, lips: 'url(invalid)' },
    { ...basicFace, glasses: 'invalid' },
    {},
    false,
  ]) {
    assert.equal(readLook({ ...base, face }), null)
  }
  for (const hidden of [['chest'], ['waist'], ['head', 'head'], ['cape', 'boots'], ['__proto__']])
    assert.equal(readLook({ ...base, hidden }), null)
})

test('each facial control changes the actual portrait and reports only its own comparison field', () => {
  const look = { ...template('Ranger'), hair: 'Crop', face: { ...basicFace } }
  look.gear.head = 'None'
  const original = portrait(look)
  for (const [field, value] of [
    ...faceKeys.map((k) => [k, faceRanges[k].max]),
    ['ears', 'Pointed'],
    ['lips', '#ff0088'],
    ...spectacles.slice(1).map((g) => ['glasses', g]),
    ...markings.slice(1).map((v) => ['mark', v]),
    ...earrings.slice(1).map((e) => ['earrings', e]),
  ]) {
    const next = { ...look, face: { ...look.face, [field]: value } }
    const diff = compareLooks(look, next)
    assert.equal(diff.length, 1, field)
    assert.notEqual(geometryKey(look), geometryKey(next))
    assert.ok(changed(original, portrait(next)) > 10, field + ' ' + value)
  }
  const rotated = portrait(look, { angle: 128 })
  for (const hair of hairStyles.slice(1)) {
    assert.ok(changed(rotated, portrait({ ...look, hair }, { angle: 128 })) > 100, hair)
  }
})

test('equipment visibility hides the rendered piece without discarding it or mutating the source', () => {
  const starting = template('Warrior')
  const complete = portrait(starting, cameraDefaults)
  for (const key of removable) {
    const hidden = setVisible(starting, key, false)
    assert.equal(hidden.gear[key], starting.gear[key])
    assert.equal(visibleGear(hidden)[key], 'None')
    assert.ok(gearLabel(hidden, key).endsWith(' (hidden)'))
    assert.equal(compareLooks(starting, hidden).length, 1)
    assert.equal(geometryKey(setVisible(hidden, key, true)), geometryKey(starting))
    const angle = key === 'cape' ? 180 : 0
    const frame = { ...cameraDefaults, angle }
    assert.ok(changed(portrait(starting, frame), portrait(hidden, frame)) > 50, key)
  }
  assert.equal(starting.hidden, undefined)
  assert.equal(changed(complete, portrait(starting, cameraDefaults)), 0)
})

test('face transfers with appearance, visibility with outfit, and the gallery recognizes new details', () => {
  const onto = template('Ranger')
  const from = {
    ...template('Warrior'),
    face: { ...facePresets.Stargazer },
    hidden: ['head', 'weapon'],
    hair: 'Twin buns',
  }
  const body = swapAppearance(onto, from, 'Appearance')
  assert.deepEqual(body.face, from.face)
  assert.equal(body.hair, from.hair)
  assert.equal(body.hidden, undefined)
  const outfit = swapAppearance(onto, from, 'Outfit')
  assert.equal(outfit.face, undefined)
  assert.deepEqual(outfit.hidden, from.hidden)
  body.face.smile = 100
  outfit.hidden.push('cape')
  assert.equal(from.face.smile, 54)
  assert.deepEqual(from.hidden, ['head', 'weapon'])
  const all = swapAppearance(onto, from, 'Everything')
  assert.equal(all.character, 'Ranger')
  assert.deepEqual(all.face, from.face)
  const found = filterAlbum([{ data: all }], {
    piece: 'None',
    query: 'twin buns freckles round',
    character: '',
    days: 0,
  })
  assert.equal(found.length, 1)
})

test('gallery crop coordinates keep portrait, landscape and free crops within the decoded picture', async () => {
  const { initialCrop, cropPixels } = await import('../src/features/looks/photoModel.ts')
  assert.deepEqual(cropPixels(800, 600, initialCrop(800, 600, 5 / 6)), { x: 150, y: 0, width: 500, height: 600 })
  assert.deepEqual(cropPixels(450, 900, initialCrop(450, 900, 1)), { x: 0, y: 225, width: 450, height: 450 })
  assert.deepEqual(cropPixels(720, 520, initialCrop(720, 520, undefined)), { x: 0, y: 0, width: 720, height: 520 })
  assert.deepEqual(cropPixels(800, 400, { x: 10, y: 15, width: 32, height: 60 }), {
    x: 80,
    y: 60,
    width: 256,
    height: 240,
  })
  assert.deepEqual(cropPixels(400, 200, { x: -1, y: 5, width: 200, height: 109 }), {
    x: 0,
    y: 10,
    width: 400,
    height: 190,
  })
  for (const area of [
    { x: NaN, y: 0, width: 10, height: 20 },
    { x: 0, y: 0, width: 0, height: 100 },
    { x: 150, y: 0, width: 90, height: 10 },
  ]) {
    assert.equal(cropPixels(640, 960, area), null)
  }
  for (const w of [120, 255, 930]) {
    for (const h of [220, 480, 720]) {
      for (const ratio of [1, 5 / 6]) {
        const crop = cropPixels(w, h, initialCrop(w, h, ratio))
        assert.ok(crop.x >= 0 && crop.y >= 0)
        assert.ok(crop.x + crop.width <= w && crop.y + crop.height <= h)
        assert.ok(Math.abs(crop.width - crop.height * ratio) <= 1)
      }
    }
  }
})

test('shared backup validation preserves legacy looks, new face and visibility fields and both kinds of favorites', async () => {
  const { planRestore } = await import('../src/lib/backup.ts')
  const { blankList } = await import('../src/features/looks/tierModel.ts')
  const now = Date.now()
  const data = {
    'looks:closet': [
      { id: 'sample1', updated: now, look: template('Dosa') },
      {
        id: 'sample2',
        updated: now,
        look: {
          ...template('Ranger'),
          face: { ...facePresets.Resolute, lids: 88, gaze: -21, wink: 'Right eye', mouth: 45 },
          pose: 'Wave',
          headTurn: -25,
          headTilt: 6,
          hidden: ['head', 'cape'],
        },
      },
    ],
    'looks:photos:sample2': [],
    'looks:bookmarks': ['class-ranger', 'post-id', 'tier-id', 'mine-sample2'],
    'looks:tiers': [{ id: 'test2', updated: now, list: blankList() }],
    'looks:tier-compact': true,
  }
  const input = { data, exportedAt: new Date(now).toISOString(), version: 1 }
  const restored = planRestore(input, {}, false, 'guest')
  assert.deepEqual(restored.skipped, [])
  assert.deepEqual(Object.fromEntries(restored.ready), data)
  const unsafe = structuredClone(input)
  unsafe.data['looks:closet'][1].look.face.eyeSize = 4000
  assert.deepEqual(planRestore(unsafe, {}, false, 'guest').skipped, ['looks:closet'])
})

test('legacy face objects keep their original portrait and do not acquire fields on import', () => {
  const { lids, wink, gaze, mouth, ...legacy } = basicFace
  const look = { ...template('Sorceress'), face: legacy }
  const normalized = readLook(JSON.parse(JSON.stringify(look)))
  assert.deepEqual(normalized, look)
  assert.deepEqual(facialFeatures(normalized), basicFace)
  assert.equal(geometryKey(normalized), geometryKey({ ...look, face: basicFace, headTilt: 0, headTurn: 0 }))
  assert.equal(changed(portrait(normalized), portrait(template('Sorceress'))), 0)
  assert.equal(readLook({ ...look, face: { ...legacy, wink: 'Both' } }), null)
})

test('eye closure, gestures, mouth opening and expressions produce distinct portraits and searchable presets', async () => {
  const { expressionNames, expressionName, expressions } = await import('../src/features/looks/lookModel.ts')
  const base = { ...template('Ranger'), face: { ...basicFace, ears: 'Pointed', earrings: 'Rings' } }
  const rendered = []
  for (const name of expressionNames) {
    const look = { ...base, face: { ...base.face, ...expressions[name] }, pose: 'Oath' }
    assert.deepEqual(readLook(look), look)
    assert.equal(expressionName(look.face), name)
    const image = portrait(look)
    for (const previous of rendered) assert.ok(changed(previous, image) > 40, name)
    rendered.push(image)
    assert.equal(filterAlbum([{ data: look }], { query: name + ' Oath', days: 0, piece: '', character: '' }).length, 1)
  }
  assert.equal(expressionName({ ...basicFace, gaze: 1 }), undefined)
  const left = { ...base, face: { ...base.face, wink: 'Left eye' } }
  const right = { ...base, face: { ...base.face, wink: 'Right eye' } }
  assert.equal(compareLooks(left, right)[0].label, 'Wink')
  assert.ok(changed(portrait(left), portrait(right)) > 60)
  const closed = { ...base, face: { ...base.face, lids: 0 } }
  assert.equal(changed(portrait(closed), portrait({ ...closed, face: { ...closed.face, gaze: 88 } })), 0)
})

test('new poses keep the raised hand in frame, preserve the weapon grip and honor validated head angles', async () => {
  const { armPoints } = await import('../src/features/looks/mannequin.ts')
  const { headRanges, headAngles, frameCamera, poses } = await import('../src/features/looks/lookModel.ts')
  const base = template('Ranger')
  const full = portrait(base, cameraDefaults)
  const distance = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]))
  for (const pose of poses) {
    const look = { ...base, pose }
    for (const s of [-1, 1]) {
      const { start, elbow, hand } = armPoints(s, pose)
      // Original poses measure 0.285–0.298 from shoulder to elbow and
      // 0.296–0.358 from elbow to the glove center (including its grip).
      assert.ok(distance(start, elbow) > 0.28 && distance(start, elbow) < 0.3)
      assert.ok(distance(elbow, hand) > 0.29 && distance(elbow, hand) < 0.36)
    }
    const turned = { ...look, headTurn: 32, headTilt: -10 }
    assert.deepEqual(readLook(turned), turned)
    assert.deepEqual(
      compareLooks(turned, look).map((c) => c.label),
      ['Head turn', 'Head tilt'],
    )
    assert.ok(changed(portrait(look), portrait(turned, portraitCamera(look))) > 900)
    assert.ok(Math.abs(portraitCamera(turned).angle - (headAngles(turned).yaw * 180) / Math.PI) <= 0.5)
    if (pose !== 'Wave' && pose !== 'Oath') continue
    assert.deepEqual(armPoints(-1, pose), armPoints(-1, 'Rest'))
    assert.ok(changed(full, portrait(look, cameraDefaults)) > 150)
  }
  for (const [key, { min, max }] of Object.entries(headRanges)) {
    for (const value of [min - 1, max + 1, 0.5, '5']) assert.equal(readLook({ ...base, [key]: value }), null)
    for (const value of [min, max]) assert.ok(readLook({ ...base, [key]: value }))
  }
  for (const breadth of [80, 100, 125]) {
    const look = { ...base, breadth, pose: 'Wave' }
    const view = { ...cameraDefaults, view: 'Upper' }
    const frame = frameCamera(look, view, 0.46)
    assert.ok(frame.width / 2 > ((armPoints(1, 'Wave').hand[0] + 0.107) * breadth) / 100)
  }
})
