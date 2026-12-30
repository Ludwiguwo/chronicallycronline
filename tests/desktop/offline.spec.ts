import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test, expect } from '@playwright/test'
import { button, main, go, register, isolate } from './steps'

test('offline download is opt-in, keeps public tools available and never caches account requests or URLs', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return url.origin === baseURL || ['data:', 'blob:'].includes(url.protocol) ? route.continue() : route.abort()
  })
  await go(page, '/app')
  await page.getByLabel('Manual minutes').fill('127')
  await go(page, '/settings')
  const store = () =>
    page.evaluate(async () => {
      const names = (await caches.keys()).filter((name) => name.startsWith('cronline-public-'))
      const paths = []
      for (const name of names) {
        const cache = await caches.open(name)
        for (const entry of await cache.keys()) paths.push(entry.url.substring(location.origin.length))
      }
      return { names, paths }
    })
  expect(await store()).toEqual({ names: [], paths: [] })
  await button(page, 'Download tools').click()
  await expect(button(page, 'Remove download')).toBeEnabled({ timeout: 30000 })
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  const cached = await store()
  expect(cached.names).toHaveLength(1)
  expect(cached.paths.length).toBeGreaterThan(170)
  expect(cached.paths).toContain('/index.html')
  expect(cached.paths.some((path) => /^\/assets\/market-directory-[\w-]+\.json$/.test(path))).toBe(true)
  expect(cached.paths.some((path) => /[?#]|^\/(api|overlay|ocr|settings|guides|app|auth)(\/|$)/.test(path))).toBe(false)
  const player = await register(page)
  await go(page, '/settings?tab=account')
  await expect(main(page)).toContainText(player)
  await go(page, '/app')
  await page.getByLabel('Manual minutes').fill('14')
  await go(page, '/market/item/16001/0')
  await expect(main(page)).toContainText('Black Stone')
  await context.setOffline(true)
  try {
    await go(page, '/market/directory?q=16001')
    await expect(page.getByRole('region', { name: 'Item directory' })).toContainText('Black Stone')
    await go(page, '/imperial-crates?q=9214')
    await expect(page.getByRole('row').filter({ hasText: 'Teff Bread' }).first()).toContainText('Set cost')
    await go(page, '/exchanges?type=lantern&target=26&q=12042')
    await button(page, 'Materials').first().click()
    await expect(page.getByRole('dialog')).toContainText('20 × Magical Lightstone Crystals')
    await go(page, '/character/default')
    await page.getByRole('option', { name: 'Edana - Heavensmite', exact: true }).click()
    for (const selector of ['.gp-emblem', '[data-slot=helmet] img', '[data-slot=main] img']) {
      await expect
        .poll(() =>
          page
            .locator(selector)
            .first()
            .evaluate((node: HTMLImageElement) => node.naturalWidth),
        )
        .toBeGreaterThan(0)
    }
    // Decode the entire opt-in art pack, including class-specific variants
    // and local-only effects. A successful response alone may be an HTML fallback.
    const catalog = ['gear','tracker'].flatMap(area=>readdirSync(new URL('../../public/'+area+'/', import.meta.url), { recursive: true })
      .filter((path) => /\.(?:svg|png|webp)$/i.test(path))
      .map((path) => '/'+area+'/' + path.replaceAll('\\', '/')))
    expect(catalog.filter(path=>path.startsWith('/tracker/')).length).toBeGreaterThan(800)
    expect(catalog.length).toBeGreaterThan(4800)
    const failures = await page.evaluate(async (urls) => {
      const bad: string[] = []
      let current = 0
      async function decodeNext() {
        while (current < urls.length) {
          const src = urls[current++]
          const image = new Image()
          image.src = src
          try {
            await image.decode()
            if (!image.naturalWidth || !image.naturalHeight) bad.push(src)
          } catch {
            bad.push(src)
          }
        }
      }
      await Promise.all(Array.from({ length: 16 }, decodeNext))
      return bad
    }, catalog)
    expect(failures).toEqual([])
    // Visit each split planner bundle for the first time with the network disabled.
    await go(page, '/enhancing-simulator/workshop?item=sovereign-longsword&start=SEP')
    await button(page, 'Add Sovereign Longsword').click()
    await button(page, 'OCT +Fail').click()
    await page.reload()
    await expect(page.getByRole('textbox', { name: 'OCT attempts' })).toHaveValue('1')
    await go(page, '/enhancing-simulator/alchemy-stones/destruction/4082')
    await expect(main(page)).toContainText('Titanium Ingot')
    await go(page, '/character/default/compare/stats')
    await expect(main(page)).toContainText('Include enabled buffs')
    await go(page, '/character/default/upgrade-path')
    await expect(main(page)).toContainText('Enhancement route')
    await go(page, '/character/default/gear-optimizer')
    await expect(main(page)).toContainText('Suggested changes')
    await go(page, '/character/default/screenshot')
    const preview = page.getByRole('figure', { name: 'Screenshot preview' })
    await expect(preview).toHaveAttribute('aria-busy', 'false')
    await expect(preview).toContainText('Edana - Heavensmite')
    await go(page, '/character/default/node-war')
    await expect(page.getByRole('heading', { name: 'Node War caps' })).toBeVisible()
    await expect(page.getByText(/Offline · Using guest data/)).toBeVisible()
    await go(page, '/boss-timer')
    await expect(page.getByRole('complementary', { name: 'Boss alert preferences' })).toBeVisible()
    await go(page, '/app')
    await expect(page.getByLabel('Manual minutes')).toHaveValue('127')
    await page.getByLabel('Manual minutes').fill('129')
    await page.reload()
    await expect(page.getByLabel('Manual minutes')).toHaveValue('129')
    expect(
      await page.evaluate(async () => {
        try {
          return (await fetch('/api/session')).ok
        } catch {
          return false
        }
      }),
    ).toBe(false)
    expect(await store()).toEqual(cached)
  } finally {
    await context.setOffline(false)
  }
  await button(page, 'Reconnect').click()
  await expect(page.getByLabel('Manual minutes')).toHaveValue('14')
  await go(page, '/settings')
  await expect(main(page)).toContainText(player)
  await page.evaluate(async () => {
    await caches.open('other-application')
  })
  await button(page, 'Remove download').click()
  await expect(button(page, 'Download tools')).toBeEnabled()
  expect(await store()).toEqual({ names: [], paths: [] })
  expect(await page.evaluate(() => caches.has('other-application'))).toBe(true)
  expect(errors).toEqual([])
})

test.describe('Offline gear drawer', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } })

  test('touch navigation keeps Prices, Import and Share usable offline in both orientations', async ({
    page,
    context,
    baseURL,
  }) => {
    await isolate(page, baseURL)
    await go(page, '/settings')
    await button(page, 'Download tools').tap()
    await expect(button(page, 'Remove download')).toBeEnabled({ timeout: 30000 })
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    const drawer = page.getByRole('dialog', { name: 'Gear planner navigation' })
    const openDrawer = async () => {
      await button(page, 'Open gear tools').tap()
      const nav = drawer.getByRole('navigation', { name: 'Gear tools' })
      await expect(nav).toBeInViewport({ ratio: 1 })
      await expect.poll(() => nav.evaluate((el) => el.parentElement!.clientWidth - el.clientWidth)).toBeLessThan(2)
      for (const name of ['Material prices', 'Import', 'Share']) {
        await expect(drawer.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
      }
    }
    await context.setOffline(true)
    try {
      await go(page, '/character/default')
      await openDrawer()
      await expect(drawer.getByRole('link', { name: 'Gear Builder' })).toBeInViewport()
      await button(page, 'Material prices').tap()
      await expect(page.getByRole('dialog', { name: 'Material prices' })).toBeVisible()
      await button(page, 'Close material prices').tap()
      await openDrawer()
      await button(page, 'Import').tap()
      const sample = fileURLToPath(new URL('../../docs/examples/Ekleta-and-Dawn.json', import.meta.url))
      await page.getByLabel('Choose JSON file').setInputFiles(sample)
      await button(page, 'Import as new build').tap()
      await expect(page.locator('.gp-build-row')).toHaveCount(2)
      await page.locator('.gp-mobile-tabs button').filter({ hasText: 'Stats' }).tap()
      await expect(page.locator('.gear-rail-stat').filter({ hasText: 'Monster AP' }).first()).toContainText('173')
      await page.setViewportSize({ width: 844, height: 390 })
      await openDrawer()
      await button(page, 'Share').tap()
      await expect(page.getByRole('dialog', { name: 'Share or export' })).toBeVisible()
      const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export JSON').tap()])
      expect(file.suggestedFilename()).toMatch(/\.json$/)
      expect(await file.failure()).toBeNull()
    } finally {
      await context.setOffline(false)
    }
  })
})
