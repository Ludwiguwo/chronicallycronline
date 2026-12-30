import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import 'tsx/esm'

const { calculate, templateBuild } = await import('../src/features/gear/build.ts')
const { screenshotData, screenshotDefaults } = await import('../src/features/gear/screenshot.ts')
const { screenshotSources } = await import('../src/features/gear/screenshotCanvas.ts')

let bundle

// A single component in an isolated browser. No dev server, account, outside network or system clipboard.
async function fixture(t) {
  const browser = await chromium.launch({ headless: true }).catch((error) => {
    if (!error.message.includes("Executable doesn't exist")) throw error
    t.skip('Playwright Chromium is not installed')
  })
  if (!browser) return
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  bundle ??= await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `
        import { useState } from 'react'
        import { createRoot } from 'react-dom/client'
        import { Planner } from './src/features/gear/shared'
        import { calculate, templateBuild } from './src/features/gear/build'
        import ScreenshotPage from './src/features/gear/ScreenshotPage'
        import { Toaster } from 'sonner'
        const builds = [templateBuild('blackstar', 'private-id', 'Combat kit'), templateBuild('empty', 'blank', 'Blank kit')]
        builds[0].character = 'Private hero'
        builds[0].notes = 'Private notes'
        builds[0].gear.main.price = 123456789
        builds[0].session.inventory[9692] = 34343
        function App() {
          const [active, pick] = useState(builds[0].id)
          const b = builds.find(b => b.id === active)
          return <Planner.Provider value={{ b, summary: calculate(b), library: { active, builds }, pick }}>
            <ScreenshotPage /><Toaster />
          </Planner.Provider>
        }
        createRoot(document.querySelector('main')).render(<App />)
      `,
    },
    jsx: 'automatic',
    bundle: true,
    write: false,
    minify: true,
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const styles = await Promise.all(
    ['src/styles/base.css', 'src/features/gear/gear.css', 'src/features/gear/screenshot.css'].map((path) =>
      readFile(path, 'utf8'),
    ),
  )
  const css = styles.join('\n').replace(/^@import.*$/gm, '')
  const requests = []
  await page.route('**/*', async (route) => {
    const req = route.request()
    const { origin, pathname } = new URL(req.url())
    requests.push(req.url())
    if (origin === 'https://planner.invalid' && req.method() === 'GET') {
      if (pathname === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><meta charset="utf-8"><style>
          @font-face { font-family: 'Inter Variable'; src: url(/inter.woff2); font-weight: 100 900 }
          @font-face { font-family: 'Manrope Variable'; src: url(/manrope.woff2); font-weight: 100 900 }
          ${css}</style><main class="gear-root gear-content"></main>`,
        })
      if (/^\/(inter|manrope)\.woff2$/.test(pathname)) {
        const font = pathname.slice(1, -6)
        return route.fulfill({
          path: 'node_modules/@fontsource-variable/' + font + '/files/' + font + '-latin-wght-normal.woff2',
        })
      }
      if (/^\/gear\/(slots|items|classes|buffs)\/[\w-]+\.(svg|png|webp)$/.test(pathname)) {
        return route.fulfill({ path: 'public' + pathname })
      }
      if (pathname.startsWith('/api/market/')) return route.fulfill({ status: 503, json: { error: 'Offline' } })
    }
    errors.push(req.method() + ' ' + req.url())
    return route.abort()
  })
  await page.goto('https://planner.invalid/')
  await page.evaluate(() => {
    const proto = CanvasRenderingContext2D.prototype
    const draw = proto.drawImage
    const label = proto.fillText
    window.drawn = []
    window.labels = []
    proto.drawImage = function (img, ...args) {
      window.drawn.push(new URL(img.src).pathname)
      return draw.call(this, img, ...args)
    }
    proto.fillText = function (text, ...args) {
      window.labels.push(text)
      return label.call(this, text, ...args)
    }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        async write([item]) {
          if (window.deny) throw new DOMException('Denied', 'NotAllowedError')
          window.copied = await item.getType('image/png')
        },
      },
    })
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  return { page, errors, requests }
}

test('the preview, clipboard and download use one real PNG, with responsive controls and a denied-copy fallback', async (t) => {
  const app = await fixture(t)
  if (!app) return
  const { page, errors, requests } = app
  const build = templateBuild('blackstar')
  const data = screenshotData(build, calculate(build), screenshotDefaults, 'Known subtotal · 123,456,789')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const option = (name) => page.getByRole('checkbox', { name, exact: true })
  const take = button('Take Screenshot')
  const ready = async () => {
    await page.locator('.gear-shot-take:enabled').waitFor()
    return page
      .locator('figure img')
      .first()
      .evaluate(async (img) => {
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      })
  }
  assert.deepEqual(await ready(), [data.width * 2, data.height * 2])
  assert.deepEqual(errors, [])
  assert.deepEqual(await page.evaluate(() => [...new Set(window.drawn)].sort()), screenshotSources(data).sort())
  const labels = await page.evaluate(() => window.labels)
  for (const [label, value] of data.gear.score) {
    assert.ok(labels.includes(label))
    assert.ok(labels.includes(value))
  }
  assert.match(labels.join(' '), /Private hero/)
  assert.match(labels.join(' '), /Known subtotal · 123,456,789/)
  assert.doesNotMatch(labels.join(' '), /Private notes|private-id|34343|Combat kit/)
  assert.ok(requests.some((url) => url.includes('/api/market/')))
  assert.doesNotMatch(requests.join(' '), /Private|private-id|123456789|34343/)
  assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 7)
  assert.equal(await page.evaluate(() => !!window.copied), false)
  const original = await page.locator('figure img').first().getAttribute('src')
  for (const width of [1400, 980, 800, 640, 360]) {
    await page.setViewportSize({ width, height: 1100 })
    const bounds = await page.evaluate(() => {
      const [left, right] = Array.from(document.querySelectorAll('.gear-shot-column'), (el) =>
        el.getBoundingClientRect(),
      )
      return {
        overflow: document.body.scrollWidth - innerWidth,
        stacked: right.top > left.bottom,
        left: left.width,
        right: right.width,
      }
    })
    assert.equal(bounds.overflow, 0)
    assert.equal(bounds.stacked, width <= 700)
    if (width === 1400) assert.deepEqual([bounds.left, bounds.right], [399, 384])
  }
  await page.setViewportSize({ width: 1400, height: 1100 })
  await take.click()
  const modal = page.getByRole('dialog')
  await modal.waitFor()
  assert.equal(await modal.locator('img').getAttribute('src'), original)
  await page.waitForFunction(() => window.copied?.type === 'image/png')
  const [download] = await Promise.all([page.waitForEvent('download'), button('Download PNG').click()])
  assert.equal(download.suggestedFilename(), 'gear-screenshot.png')
  const bytes = await readFile(await download.path())
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [data.width * 2, data.height * 2])
  const copied = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(window.copied)
      }),
  )
  assert.ok(bytes.equals(Buffer.from(copied, 'base64')))
  await page.keyboard.press('Escape')
  const privateUrl = original
  await option('Name').click()
  await ready()
  assert.doesNotMatch(await page.locator('figcaption').textContent(), /Private hero/)
  assert.match(await page.locator('figcaption').textContent(), /Known subtotal · 123,456,789/)
  await option('Silver').click()
  await ready()
  assert.doesNotMatch(await page.locator('figcaption').textContent(), /Private hero|123,456,789/)
  const before = requests.length
  await button('Next build').click()
  await ready()
  assert.equal(await option('Name').isChecked(), false)
  assert.equal(await option('Silver').isChecked(), false)
  assert.doesNotMatch(await page.locator('figcaption').textContent(), /Blackstar|Private|Combat kit/)
  assert.equal(
    await page.evaluate(
      async (url) =>
        fetch(url).then(
          () => true,
          () => false,
        ),
      privateUrl,
    ),
    false,
  )
  await button('Previous build').click()
  await ready()
  assert.doesNotMatch(await page.locator('figcaption').textContent(), /Private hero|123,456,789/)
  assert.equal(
    requests.slice(before).some((url) => url.includes('/api/market/')),
    false,
  )
  await option('Additional Stats').click()
  await option('Consumables').click()
  await option('Gear Details').click()
  await option('Crystals').click()
  assert.deepEqual(await ready(), [798, 972])
  assert.doesNotMatch(
    await page.locator('figcaption').textContent(),
    /Private|789|silver|All Accuracy|Cron Meal|Crystal/,
  )
  await page.evaluate(() => {
    window.deny = true
  })
  await take.click()
  await page.getByText('Your browser blocked copying.', { exact: false }).waitFor()
  const [fallback] = await Promise.all([page.waitForEvent('download'), button('Download PNG').click()])
  const compact = await readFile(await fallback.path())
  assert.deepEqual([compact.readUInt32BE(16), compact.readUInt32BE(20)], [798, 972])
  await page.keyboard.press('Escape')
  await option('Gear').click()
  await page.getByText('Nothing to capture').waitFor()
  assert.equal(await take.isEnabled(), false)
  await option('Crystals').click()
  const [width] = await ready()
  assert.equal(width, 768)
  await option('Name').click()
  await option('Silver').click()
  await ready()
  assert.doesNotMatch(await page.locator('figcaption').textContent(), /Blackstar|Private|AP /)
  await option('Gear').click()
  await ready()
  assert.match(await page.locator('figcaption').textContent(), /Private hero/)
  assert.match(await page.locator('figcaption').textContent(), /Known subtotal · 123,456,789/)
  assert.deepEqual(errors, [])
})

test('a late image containing a name cannot replace the current private preview', async (t) => {
  const app = await fixture(t)
  if (!app) return
  const { page, errors } = app
  const ready = () => page.locator('.gear-shot-take:enabled').waitFor()
  const name = page.getByRole('checkbox', { name: 'Name', exact: true })
  await ready()
  await name.click()
  await ready()
  await page.evaluate(() => {
    const canvas = HTMLCanvasElement.prototype
    const encode = canvas.toBlob
    canvas.toBlob = function (callback, type) {
      canvas.toBlob = encode
      window.completeNamedImage = () =>
        new Promise((resolve) => {
          encode.call(
            this,
            (blob) => {
              callback(blob)
              requestAnimationFrame(() => requestAnimationFrame(resolve))
            },
            type,
          )
        })
    }
  })
  await name.click()
  await page.waitForFunction(() => window.completeNamedImage !== undefined)
  assert.match(await page.locator('figcaption').textContent(), /Private hero/)
  assert.equal(await page.locator('.gear-shot-take').isEnabled(), false)
  assert.equal(await page.locator('figure img').count(), 0)
  await name.click()
  await ready()
  const current = await page.locator('figure img').first().getAttribute('src')
  await page.evaluate(() => window.completeNamedImage())
  assert.equal(await page.locator('figure img').first().getAttribute('src'), current)
  assert.doesNotMatch(await page.locator('figcaption').textContent(), /Private hero/)
  await page.getByRole('combobox', { name: 'Screenshot build' }).click()
  await page.getByRole('option', { name: 'Blank kit' }).click()
  await ready()
  assert.doesNotMatch(await page.locator('figcaption').textContent(), /Blackstar|Private hero/)
  assert.deepEqual(errors, [])
})

test('a failed asset or PNG encoder can be retried and clipboard support is optional', async (t) => {
  const app = await fixture(t)
  if (!app) return
  const { page, errors } = app
  const take = page.locator('.gear-shot-take')
  await page.locator('.gear-shot-take:enabled').waitFor()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    window.encoder = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(null)
  })
  await page.getByRole('checkbox', { name: 'Additional Stats' }).click()
  await page.getByText('Couldn’t render the image').waitFor()
  assert.equal(await take.isEnabled(), false)
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = window.encoder
  })
  await page.route('**/gear/classes/*.svg', (route) => route.abort())
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByText('Some artwork could not load.').waitFor()
  await page.unroute('**/gear/classes/*.svg')
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await page.locator('.gear-shot-take:enabled').waitFor()
  assert.equal(await page.getByText('Some artwork could not load.').count(), 0)
  await take.click()
  await page.getByRole('dialog').waitFor()
  assert.equal(await page.getByRole('button', { name: 'Copy image' }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Download PNG' }).isEnabled(), true)
  assert.deepEqual(errors, [])
})
