import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToReadableStream } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import 'tsx/esm'

// Exercise the actual lazy-loaded route entry point and real UI primitives.
// CSS is bundled by Vite in production.
const css = registerHooks({
  load(url, context, next) {
    return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)
  },
})
after(() => css.deregister())
const { default: Looks } = await import('../src/features/looks/index.tsx')
async function render(path) {
  const errors = []
  const stream = await renderToReadableStream(h(MemoryRouter, { initialEntries: [path] }, h(Looks)), {
    onError: (error) => errors.push(error),
  })
  await stream.allReady
  const html = await new Response(stream).text()
  assert.deepEqual(errors, [], path)
  assert.doesNotMatch(html, /NaN|undefined|Infinity/)
  return html
}

test('tier routes render the editor, keyboard controls, all cards and draft states', async () => {
  assert.match(await render('/tier-list'), /Create tier list/)
  const editor = await render('/tier-list/create')
  assert.match(editor, /Tier list editor/)
  assert.match(editor, /Edit tier S/)
  assert.match(editor, /Move tier B down/)
  assert.match(editor, /Shai · Talent/)
  assert.equal(editor.match(/data-slot=/g)?.length, 58)
  assert.match(await render('/tier-list/mine'), /No saved lists yet/)
  assert.match(await render('/tier-list/edit/missing'), /List unavailable/)
  assert.match(await render('/tier-list?share=abc'), /Loading shared list/)
})

test('album renders the full gallery, favorites, swapper, local collection and deep links', async () => {
  const gallery = await render('/beauty-album/most-popular')
  assert.match(gallery, /Class collection/)
  assert.equal(gallery.match(/class="lk-cover"/g)?.length, 32)
  assert.match(await render('/beauty-album/favorites'), /No favorites yet/)
  assert.match(await render('/beauty-album/mine'), /Save your first look/)
  assert.match(await render('/beauty-album/randoms'), /Shuffle/)
  assert.match(await render('/beauty-album/preset-swapper'), /Switch direction/)
  assert.match(await render('/beauty-album/presets?class=Ranger'), /Greenwood/)
  const detail = await render('/beauty-album/preset/class-dark-knight')
  assert.match(detail, /Night watch/)
  assert.match(detail, /3D preview/)
  assert.match(detail, /Class reference/)
  assert.match(detail, /Save a copy/)
  assert.match(detail, /href="\/beauty-album\/preset-swapper"[^>]*>.*Use in swapper/)
  assert.match(await render('/beauty-album/presets?share=abc'), /Loading preset/)
})
test('wardrobe addresses a specific class, six sets, camera controls and save tools', async () => {
  const body = await render('/dressing-room')
  assert.match(body, /Dressing room/)
  assert.match(body, /Ranger · Look name/)
  assert.match(body, /Compare/)
  assert.match(body, /Save look/)
  assert.match(body, /Zoom in/)
  assert.match(body, /Rotate left/)
  assert.match(body, /Import JSON/)
  assert.equal(body.match(/src="[^"]*looks\/set-\d.webp"/g)?.length, 6)
  assert.match(await render('/dressing-room/create?class=dark-knight'), /Dark Knight · Look name/)
  assert.match(await render('/dressing-room/edit/invalid'), /Look not found/)
})
test('patch routes select by class and zone, with working source links and fallback text', async () => {
  assert.match(await render('/patch-notes'), /Latest official notices/)
  const agent = await render('/patch-notes/agent')
  assert.match(agent, /Death’s Shadow/)
  assert.match(agent, /groupContentNo=11022/)
  assert.match(agent, /href="\/patch-notes\/agent"/)
  assert.match(await render('/patch-notes/dark-knight'), /Nocturne/)
  assert.match(await render('/patch-notes/spots/ash-forest-dehkia-ii'), /355/)
  assert.match(await render('/patch-notes/no-such-class'), /No match for this link/)
})

test('saved looks, photos and class rankings survive JSON storage and deep-link rendering', async () => {
  const { setSaved } = await import('../src/lib/state.ts')
  const { template } = await import('../src/features/looks/lookModel.ts')
  const { blankList } = await import('../src/features/looks/tierModel.ts')
  const { readFileSync } = await import('node:fs')
  const timestamp = Date.UTC(2026, 11, 24)
  const data = template('Dosa')
  data.title = 'Monastery jade'
  data.dyes.main = '#AABBCC'
  const list = blankList('classes')
  list.title = 'Saved duel ranking'
  list.rows[1].slots = ['Guardian', 'Dosa']
  const photo = readFileSync(new URL('../public/looks/set-0.webp', import.meta.url)).toString('base64')
  setSaved('looks:closet', [{ id: 'sample1', look: data, updated: timestamp }])
  setSaved('looks:photos:sample1', ['data:image/webp;base64,' + photo])
  setSaved('looks:bookmarks', ['mine-sample1', 'class-agent'])
  setSaved('looks:tiers', [{ id: 'sample2', list, updated: timestamp }])
  const saved = await render('/beauty-album/mine')
  assert.equal(saved.includes(data.title), true)
  assert.equal(saved.includes('data:image/webp;base64,' + photo), true)
  const favorites = await render('/beauty-album/favorites')
  assert.equal(favorites.match(/class="lk-cover"/g)?.length, 2)
  const detail = await render('/beauty-album/preset/mine-sample1')
  assert.equal(detail.includes('href="/dressing-room/edit/sample1"'), true)
  const edit = await render('/dressing-room/edit/sample1')
  assert.equal(edit.includes('Save changes'), true)
  assert.equal(edit.includes(data.title), true)
  const tier = await render('/tier-list/edit/sample2')
  assert.equal(tier.includes('Saved duel ranking'), true)
  assert.equal(tier.match(/data-slot=/g)?.length, 32)
  assert.match(tier, /data-slot="Guardian"/)
})

test('public routes distinguish creator profiles, durable links, and cross-feature patch discovery', async () => {
  for (const path of ['/beauty-album/author/a1', '/tier-list/author/a1']) {
    const html = await render(path)
    assert.match(html, /Creator collections/)
    assert.match(html, /All creators/)
    assert.doesNotMatch(html, /Original presets/)
  }
  assert.match(await render('/tier-list/view/a1?region=NA'), /Loading tier list/)
  assert.match(await render('/beauty-album/preset/post-a1'), /Loading preset/)
  assert.match(await render('/tier-list/favorites'), /No favorite rankings yet/)
  const agent = await render('/beauty-album/preset/class-agent')
  assert.match(agent, /Copy preset link/)
  assert.match(agent, /Enlarge photo/)
  assert.match(agent, /Death’s Shadow/)
  assert.match(agent, /href="\/patch-notes\/agent\?update=2026-12-24"/)
  const patch = await render('/patch-notes/wizard?q=Flame+Knot&values=1&mode=PvP&update=2026-02-12')
  assert.match(patch, /href="\/beauty-album\/presets\?class=wizard"/)
  assert.match(patch, /href="\/tier-list\?class=wizard"/)
  assert.match(patch, /href="\/dressing-room\/create\?class=wizard"/)
  assert.match(patch, /Copy filtered link/)
  assert.match(patch, /97.69%/)
  assert.doesNotMatch(patch, /1,649%/)
})

test('the creator, public discussion, crop and face controls render with usable labels', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { AuthorHeader, AuthorLink, Discussion } = await import('../src/features/looks/Community.tsx')
  const { FacePanel } = await import('../src/features/looks/FacePanel.tsx')
  const { Scene } = await import('../src/features/looks/wardrobe.tsx')
  const { PhotoCrop } = await import('../src/features/looks/PhotoCrop.tsx')
  const { template } = await import('../src/features/looks/lookModel.ts')
  const data = template('Warrior')
  const entry = {
    id: 'a'.repeat(22),
    author: 'Moonrise',
    userId: 'example',
    likes: 23,
    createdAt: Date.now(),
    region: 'EU',
    mine: false,
    liked: false,
    data,
  }
  const kind = 'beauty-album'
  const output = (element) => renderToStaticMarkup(h(MemoryRouter, {}, element))
  const creator = output(h(AuthorHeader, { id: entry.userId, kind, entries: [entry], loading: false }))
  assert.match(creator, /Moonrise/)
  assert.match(creator, /23.*likes/)
  assert.match(creator, /Copy creator link/)
  assert.match(output(h(AuthorLink, { kind, entry })), /href="\/beauty-album\/author\/example"/)
  assert.match(output(h(Discussion, { kind, post: entry })), /Sign in to comment/)
  const face = output(h(FacePanel, { look: data, edit: () => {} }))
  assert.match(face, /Hide headpiece/)
  assert.match(face, /Eyewear/)
  assert.match(face, /Brow angle/)
  assert.match(face, /Expression/)
  assert.match(face, /Reset face/)
  assert.match(face, /Eye openness/)
  assert.match(face, /Mouth opening/)
  assert.match(face, /Side glance/)
  const scene = output(h(Scene, { look: data, edit: () => {} }))
  assert.match(scene, /Head turn/)
  assert.match(scene, /Head tilt/)
  assert.match(scene, /Wave/)
  assert.match(scene, /Oath/)
  assert.match(scene, /Hide helm to see expression/)
  for (const name of ['Neutral', 'Smile', 'Focus', 'Surprise', 'Wink', 'Serene']) {
    assert.ok(face.includes(name))
    assert.ok(scene.includes(name))
  }
  assert.match(output(h(PhotoCrop, { look: data, index: 0, edit: () => {} })), /Crop photo 1/)
})

test('creator links show only on a valid ranking, with unverified labels, and fields explain disallowed links', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { AuthorHeader } = await import('../src/features/looks/Community.tsx')
  const { CreatorFields, CreatorLinks } = await import('../src/features/looks/CreatorLinks.tsx')
  const { blankList } = await import('../src/features/looks/tierModel.ts')
  const valid = { youtube: 'https://youtube.com/@studio', discord: 'https://discord.com/users/123456789012345678' }
  const data = { ...blankList(), creatorLinks: valid }
  const entry = { userId: 'published', author: 'Published', likes: 0, region: 'EU', data }
  const output = (kind, entries) =>
    renderToStaticMarkup(h(MemoryRouter, {}, h(AuthorHeader, { kind, id: entry.userId, entries, loading: false })))
  const html = output('class-tiers', [entry])
  assert.match(html, /href="https:\/\/www.youtube.com\/@studio"/)
  assert.match(html, /href="https:\/\/discord.com\/users\/123456789012345678"/)
  assert.match(html, /Unverified/)
  assert.equal(html.match(/rel="noopener noreferrer nofollow ugc"/g)?.length, 2)
  assert.doesNotMatch(output('beauty-album', [entry]), /youtube.com/)
  assert.doesNotMatch(output('class-tiers', [{ ...entry, data: blankList() }, entry]), /discord.com/)
  assert.equal(renderToStaticMarkup(h(CreatorLinks, { ranking: { creatorLinks: valid } })), '')
  const invalid = { ...data, creatorLinks: { ...valid, discord: 'https://discord.gg/invite' } }
  const some = renderToStaticMarkup(h(CreatorLinks, { ranking: invalid }))
  assert.match(some, /YouTube channel/)
  assert.doesNotMatch(some, /Discord|discord.gg/)
  const fields = renderToStaticMarkup(h(CreatorFields, { draft: invalid.creatorLinks, update: () => {} }))
  assert.equal(fields.match(/aria-invalid="true"/g)?.length, 1)
  assert.match(fields, /Invites are unsupported/)
  assert.match(fields, /YouTube channel/)
  assert.match(fields, /Discord profile/)
})

test('the swapper starts in paired portrait view and previews only validated album navigation data', async () => {
  const { setSaved } = await import('../src/lib/state.ts')
  const { template, facePresets } = await import('../src/features/looks/lookModel.ts')
  setSaved('looks:closet', [])
  const pathname = '/beauty-album/preset-swapper'
  const html = await render(pathname)
  assert.equal(html.match(/class="lk-canvas"/g)?.length, 2)
  assert.match(html, /aria-label="Before · Greenwood/)
  assert.match(html, /aria-label="After · Greenwood · Stargazer/)
  assert.ok(html.indexOf('Before · Greenwood') < html.indexOf('After · Greenwood'))
  assert.match(html, /role="switch" aria-checked="true"/)
  assert.match(html, /Compare with original/)
  assert.equal(html.match(/role="checkbox"/g)?.length, 15)
  assert.equal(html.match(/role="checkbox" aria-checked="true"/g)?.length, 12)
  assert.match(html, /Shape blend/)
  assert.match(html, /Eye shape/)
  assert.match(html, /Gaze &amp; eyelids/)
  assert.match(html, /Jawline/)
  assert.match(html, /Compare details/)
  assert.match(html, /After PNG/)
  assert.match(html, /Save as new look/)
  assert.match(html, /Continue in dressing room/)
  assert.match(html, /Native game files are unsupported/)
  const donor = { ...template('Sorceress'), title: 'Moonlit study', face: facePresets.Resolute }
  const picked = await render({ pathname, state: { donor } })
  assert.match(picked, /aria-label="After · [^"]*Moonlit study/)
  assert.doesNotMatch(picked, /Incompatible preset/)
  const invalid = await render({ pathname, state: { donor: { ...donor, pose: 'Unsafe', title: 'Untrusted' } } })
  assert.match(invalid, /Incompatible preset/)
  assert.doesNotMatch(invalid, /Untrusted/)
  const helmet = template('Warrior')
  setSaved('looks:closet', [{ id: 'my-armored-look', look: helmet, updated: Date.now() }])
  const armored = await render(pathname)
  assert.match(armored, /Hide headpieces in preview/)
  assert.match(armored, /Before · Red standard/)
})

test('two actual studio viewers draw, update, resize and release their CPU canvases without WebGL', async (t) => {
  const { createStudioViewer } = await import('../src/features/looks/Studio.tsx')
  const { template, portraitCamera, cameraDefaults, expressions, basicFace } =
    await import('../src/features/looks/lookModel.ts')
  const { previewSwap, studies } = await import('../src/features/looks/swapModel.ts')
  // Only the browser's frame scheduler, size observer and canvas sink are
  // simulated. Each frame still traverses and rasterizes real Three.js meshes.
  const queue = new Map(),
    observers = new Map()
  let sequence = 0
  function frame() {
    const ready = [...queue.values()]
    queue.clear()
    ready.forEach((fn) => fn(16 * sequence))
  }
  function temporary(key, value) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => (previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]))
  }
  temporary('requestAnimationFrame', (callback) => {
    queue.set(++sequence, callback)
    return sequence
  })
  temporary('cancelAnimationFrame', (id) => queue.delete(id))
  temporary(
    'ResizeObserver',
    class {
      constructor(fn) {
        this.fn = fn
      }
      observe(host) {
        this.host = host
        observers.set(host, this.fn)
      }
      disconnect() {
        observers.delete(this.host)
      }
    },
  )
  temporary('window', { devicePixelRatio: 1 })
  temporary('document', {
    createElement(tag) {
      assert.equal(tag, 'canvas')
      const canvas = {
        width: 0,
        height: 0,
        frames: 0,
        getContext(name) {
          if (name === 'webgl2') return null
          assert.equal(name, '2d')
          return {
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }),
            putImageData: (image) => {
              canvas.data = image.data
              canvas.frames++
            },
          }
        },
        removeEventListener() {},
      }
      return canvas
    },
  })
  const panel = () => ({
    clientWidth: 140,
    clientHeight: 172,
    replaceChildren(canvas) {
      this.canvas = canvas
    },
  })
  const a = panel(),
    b = panel()
  const before = createStudioViewer(a),
    after = createStudioViewer(b)
  const base = template('Ranger')
  const { result } = previewSwap({ id: 'base', data: base }, studies[0], 'Face regions')
  const portrait = portraitCamera(base)
  before.update(base, portrait, result)
  after.update(result, portrait, base)
  assert.equal(queue.size, 2)
  frame()
  const left = a.canvas.data,
    right = b.canvas.data
  assert.ok(left.some((v) => v > 0))
  assert.ok(right.some((v) => v > 0))
  assert.notDeepEqual(left, right)
  const edited = { ...base, face: { ...basicFace, ...expressions.Wink } }
  after.update(edited, portrait, base)
  after.update(base, portrait, base)
  before.update(base, portrait, edited)
  assert.equal(queue.size, 1)
  frame()
  assert.equal(a.canvas.frames, 1)
  assert.equal(b.canvas.frames, 2)
  assert.deepEqual(b.canvas.data, left)
  after.update(edited, portrait, base)
  frame()
  assert.notDeepEqual(b.canvas.data, left)
  const turned = { ...portrait, angle: 88 }
  before.update(base, turned, edited)
  after.update(edited, turned, base)
  frame()
  assert.notDeepEqual(a.canvas.data, left)
  assert.notDeepEqual(b.canvas.data, right)
  before.update(base, cameraDefaults, edited)
  frame()
  const scaled = a.canvas.data
  before.update(base, cameraDefaults, { ...edited, height: 115 })
  frame()
  assert.notDeepEqual(a.canvas.data, scaled)
  b.clientWidth = 180
  observers.get(b)()
  frame()
  assert.equal(b.canvas.data.length, 180 * 172 * 4)
  before.update(base, portrait)
  after.update(edited, portrait)
  assert.equal(queue.size, 2)
  before.dispose()
  after.dispose()
  assert.equal(queue.size, 0)
  assert.equal(observers.size, 0)
  assert.equal(a.canvas, undefined)
  assert.equal(b.canvas, undefined)
})
