import { test, expect } from '@playwright/test'
import { pages } from '../../src/data/tools'
import { guides, guideLink } from '../../src/data/guides'

const extras = [
  '/',
  '/market/item/16001/0',
  '/settings?tab=preferences',
  '/settings?tab=sharing',
  '/dressing-room/create?class=sorceress',
]
const routes = [...new Set([...extras, ...pages.map((p) => p.path), ...guides.map((g) => guideLink(g.slug))])]
const sizes = [
  [1280, 800],
  [1366, 768],
  [1600, 900],
  [1920, 1080],
]
for (const [width, height] of sizes) {
  test('Desktop navigation and all routes at ' + width + ' × ' + height, async ({ page, baseURL }) => {
    test.setTimeout(240_000)
    const errors: string[] = []
    await page.setViewportSize({ width, height })
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      return url.origin === baseURL || ['data:', 'blob:'].includes(url.protocol) ? route.continue() : route.abort()
    })
    page.on('pageerror', (err) => errors.push(page.url() + ' · ' + err.message))
    for (const path of routes) {
      await test.step(path, async () => {
        const before = page.url()
        const target = new URL(path, baseURL)
        const response = await page.goto(path, { waitUntil: 'domcontentloaded' })
        // Hash changes can stay in the same loaded document without another HTTP request.
        if (response) expect(response.status()).toBe(200)
        else {
          expect(target.hash).not.toBe('')
          expect(before.split('#')[0]).toBe(target.href.split('#')[0])
          await expect(page).toHaveURL(target.href)
        }
        if (target.hash) await expect(page.locator(target.hash)).toBeAttached()
        const main = page.getByRole('main')
        await expect(main.locator('h1,h2,.ui-empty').first()).toBeAttached()
        await expect(main).not.toContainText(/Page not found|This page couldn’t load|No such endpoint/i)
        await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
        await expect(page.getByRole('button', { name: 'PC region, Europe' })).toBeVisible()
        const result = await page.evaluate(async () => {
          await document.fonts.ready
          await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
          const header = document.querySelector('header.site-header')!
          return {
            width: innerWidth,
            overflow: Math.max(
              0,
              document.documentElement.scrollWidth - innerWidth,
              header.scrollWidth - header.clientWidth,
            ),
            offscreen: Array.from(header.querySelectorAll('button,a'))
              .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
              .map((el) => el.textContent),
          }
        })
        expect(result).toEqual({ width, overflow: 0, offscreen: [] })
        expect(errors).toEqual([])
      })
    }
  })
}
