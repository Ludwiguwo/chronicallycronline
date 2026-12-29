import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3 } from 'three'
import 'tsx/esm'
const { createMannequin } = await import('../src/features/looks/mannequin.ts')
const { getCamera, rasterize } = await import('../src/features/looks/renderer.ts')
const { disposeModel } = await import('../src/features/looks/geometry.ts')
const { starters, filterAlbum, shuffled } = await import('../src/features/looks/albumModel.ts')
const {
  attachPhoto,
  template,
  cameraDefaults,
  wrapAngle,
  moveCamera,
  frameCamera,
  matchingSet,
  sets,
  setNames,
  readLook,
  photoSchema,
  swapAppearance,
  gearKeys,
  poses,
  views,
} = await import('../src/features/looks/lookModel.ts')

function webp(name) {
  return readFileSync(new URL('../public/looks/' + name + '.webp', import.meta.url))
}
const dataURI = (bytes) => 'data:image/webp;base64,' + bytes.toString('base64')

test('each class starts from an original design, a usable local thumbnail, and a valid set', () => {
  assert.equal(starters.length, 32)
  assert.equal(new Set(starters.map((c) => c.id)).size, 32)
  assert.equal(new Set(starters.map((c) => c.data.title)).size, 32)
  for (const { data, id } of starters) {
    assert.deepEqual(readLook(JSON.parse(JSON.stringify(data))), data)
    assert.ok(setNames.includes(matchingSet(data.gear)))
    const image = webp(id.slice('class-'.length))
    assert.ok(photoSchema.safeParse(dataURI(image)).success)
  }
  for (const i of setNames.keys()) assert.ok(webp('set-' + i).length > 1000)
})

test('photo import rejects remote URLs, broken WebP, wrong dimensions and excess gallery sizes', () => {
  const image = webp('set-1')
  const good = dataURI(image)
  const base = template('Ranger')
  assert.deepEqual(readLook({ ...base, photos: [good] }).photos, [good])
  const badDimension = Buffer.from(image)
  badDimension.writeUInt16LE(1200, 26)
  for (const photo of [
    'https://example.com/image.jpg',
    'data:image/svg+xml;base64,YQ==',
    dataURI(image.subarray(0, 200)),
    dataURI(badDimension),
  ]) {
    assert.equal(readLook({ ...base, photos: [photo] }), null)
  }
  assert.equal(readLook({ ...base, photos: [good, good, good, good] }), null)
  assert.equal(readLook({ ...base, photos: Array(3).fill(dataURI(webp('ranger'))) }), null)
})

test('adding a gallery photo preserves edits, rejects a fourth photo and respects the import budget', () => {
  const updated = template('Valkyrie')
  updated.dyes.main = '#123456'
  updated.description = 'Dyes changed while the upload was processing'
  const photo = dataURI(webp('set-0'))
  const first = attachPhoto(updated, photo)
  assert.deepEqual(first, { ...updated, photos: [photo] })
  assert.deepEqual(updated.photos, [])
  const third = attachPhoto(attachPhoto(first, photo), photo)
  assert.equal(third.photos.length, 3)
  assert.equal(attachPhoto(third, photo), null)
  const large = dataURI(webp('ranger'))
  const imported = attachPhoto(updated, large)
  assert.ok(imported)
  assert.equal(attachPhoto(imported, large), null)
  assert.ok(attachPhoto(imported, photo))
  assert.equal(attachPhoto(updated, 'https://example.com/image.jpg'), null)
})

test('invalid equipment, names, dyes and body settings cannot reach the renderer', () => {
  const base = template('Wizard')
  for (const changes of [
    { title: ' ' },
    { character: '__proto__' },
    { scene: 'Dark' },
    { gear: { ...base.gear, chest: 'unknown' } },
    { dyes: { ...base.dyes, hair: 'url(foo)' } },
    { height: Infinity },
    { jaw: 150 },
    { breadth: 0 },
    { hair: 'ToString' },
    { format: 'BDO' },
  ]) {
    assert.equal(readLook({ ...base, ...changes }), null)
  }
  const normalized = readLook({ ...base, ignored: true })
  assert.equal('ignored' in normalized, false)
})

test('preset swap copies only the requested attributes and preserves the recipient class', () => {
  const a = template('Mystic')
  const b = template('Guardian')
  const outfit = swapAppearance(a, b, 'Outfit')
  assert.deepEqual(outfit.gear, b.gear)
  assert.deepEqual(outfit.dyes, a.dyes)
  const body = swapAppearance(a, b, 'Appearance')
  assert.equal(body.breadth, b.breadth)
  assert.equal(body.dyes.skin, b.dyes.skin)
  assert.equal(body.dyes.main, a.dyes.main)
  const dyes = swapAppearance(a, b, 'Dyes')
  assert.deepEqual(dyes.dyes, b.dyes)
  assert.deepEqual(dyes.gear, a.gear)
  const all = swapAppearance(a, b, 'Everything')
  assert.equal(all.character, 'Mystic')
  assert.equal(all.title, a.title)
  assert.deepEqual(all.gear, b.gear)
  assert.deepEqual(all.dyes, b.dyes)
  all.dyes.main = '#123456'
  assert.deepEqual(b, template('Guardian'))
  assert.deepEqual(a, template('Mystic'))
})

test('album search, class, weapon, time and repeatable shuffle behave independently', () => {
  const filters = { character: '', days: 0, piece: '', query: '' }
  const cards = filterAlbum(starters, { ...filters, piece: 'Bow', query: 'ranger greenwood' })
  assert.equal(cards.length, 1)
  assert.equal(cards[0].data.character, 'Ranger')
  const player = { ...cards[0], entry: { author: 'Sunrise', createdAt: 1000 } }
  assert.equal(filterAlbum([player], { ...filters, query: 'sunrise' }).length, 1)
  assert.deepEqual(filterAlbum([player], { ...filters, days: 1 }, 86401001), [])
  const next = shuffled(starters, 43)
  assert.deepEqual(next, shuffled(starters, 43))
  assert.notDeepEqual(next, shuffled(starters, 44))
  assert.deepEqual(new Set(next), new Set(starters))
})

test('camera wraps both directions, restricts tilt, and maintains aspect across crops', () => {
  assert.equal(wrapAngle(-181), 179)
  assert.equal(wrapAngle(180), -180)
  assert.equal(wrapAngle(720), 0)
  assert.equal(moveCamera(cameraDefaults, 0, 500).tilt, 26)
  assert.equal(moveCamera(cameraDefaults, 0, -500).tilt, -20)
  const look = template('Maehwa')
  for (const aspect of [0.4, 1, 1.8])
    for (const view of views) {
      const small = frameCamera(look, { ...cameraDefaults, view }, aspect)
      const large = frameCamera(look, { ...cameraDefaults, view, zoom: 180 }, aspect)
      assert.ok(large.height < small.height)
      assert.ok(Math.abs(small.width / small.height - aspect) < 1e-8)
    }
})

test('all outfit sets have non-degenerate geometry, grounded feet and distinct front/back renders', () => {
  const w = 132,
    h = 172
  const sceneShapes = []
  for (const [i, set] of setNames.entries()) {
    const look = { ...template('Ranger'), gear: { ...sets[set] }, pose: poses[i % poses.length] }
    const model = createMannequin(look)
    const box = new Box3().setFromObject(model)
    assert.ok(box.min.y > -0.02 && box.min.y < 0.03)
    assert.ok(box.max.y > 1.8 && box.max.y < 2.35)
    assert.ok(box.max.z - box.min.z > 0.34)
    let meshes = 0
    model.traverse((o) => {
      if (!o.isMesh) return
      meshes++
      for (const field of ['position', 'normal']) assert.ok(o.geometry.attributes[field].array.every(Number.isFinite))
    })
    assert.ok(meshes >= 130)
    const frames = [0, 95, 180].map((angle) => {
      const camera = getCamera(look, { ...cameraDefaults, angle }, w / h)
      const image = rasterize(model, camera, w, h)
      assert.equal(image.length, 4 * w * h)
      const solid = image.filter((v, j) => j % 4 === 3 && v > 0).length
      assert.ok(solid > w * h * 0.08 && solid < w * h * 0.75)
      return image
    })
    assert.notDeepEqual(frames[0], frames[2])
    sceneShapes.push(meshes)
    disposeModel(model)
  }
  assert.ok(new Set(sceneShapes).size >= 4)
  assert.ok(gearKeys.length >= 7)
})

test('changing dyes affects rendered pixels without moving the silhouette', () => {
  function frame(main) {
    const look = template('Warrior')
    look.dyes.main = main
    const model = createMannequin(look)
    const image = rasterize(model, getCamera(look, cameraDefaults, 1), 144, 144)
    disposeModel(model)
    return image
  }
  const red = frame('#ff3322'),
    green = frame('#11dd22')
  let changed = 0
  for (let i = 0; i < red.length; i += 4) {
    assert.equal(red[i + 3], green[i + 3])
    if (red[i] !== green[i]) changed++
  }
  assert.ok(changed > 600)
})

test('the comparison panel lists actual changes only, ignoring photo and case changes', async () => {
  const { compareLooks } = await import('../src/features/looks/lookModel.ts')
  const saved = template('Ranger')
  const current = structuredClone(saved)
  current.dyes.accent = current.dyes.accent.toUpperCase()
  current.title = 'Edited local version'
  current.photos = [dataURI(webp('set-1'))]
  assert.deepEqual(compareLooks(current, saved), [])
  current.gear.weapon = 'Hammer'
  current.dyes.main = '#aabbcc'
  current.height = 105
  const diff = compareLooks(current, saved)
  assert.deepEqual(
    diff.map((d) => d.label),
    ['Weapon', 'Primary dye', 'Height'],
  )
  assert.equal(diff[0].reference, 'Bow')
  assert.equal(diff[1].dye, true)
  assert.equal(diff[2].current, '105%')
})
