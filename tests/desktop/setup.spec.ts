import { test, expect, type Page } from '@playwright/test'
import { button, dialog, go, isolate, selectChoice } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

async function standalone(page: Page) {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window)
    window.matchMedia = (query: string) => {
      const match = original(query)
      if (query === '(display-mode: standalone)') Object.defineProperty(match, 'matches', { value: true })
      return match
    }
  })
}

test('the installed app opens Companion or a chosen local tool, leaving direct links and browser tabs intact', async ({
  page,
  baseURL,
}) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest.id).toBe('/')
  expect(manifest.display).toBe('standalone')
  expect(manifest.shortcuts).toContainEqual({ name: 'Companion', url: '/app' })
  const launch = manifest.start_url
  expect(launch).toBe('/?launch=desktop')
  await go(page, launch)
  await expect(page).toHaveURL(baseURL + launch)
  await standalone(page)
  await go(page, launch)
  await expect(page).toHaveURL(baseURL + '/app')
  await button(page, 'Desktop app').click()
  await expect(dialog(page)).toContainText('already using the desktop app')
  await expect(button(page, 'Install app')).toHaveCount(0)
  await selectChoice(page, 'Start page', 'Boss Timer')
  await button(page, 'Done').click()
  await go(page, launch)
  await expect(page).toHaveURL(baseURL + '/boss-timer')
  await go(page, '/settings?tab=account')
  await button(page, 'Desktop app').click()
  await expect(dialog(page).getByRole('combobox', { name: 'Start page' })).toContainText('Boss Timer')
  await button(page, 'Done').click()
  for (const path of ['/', '/app?compact=1', launch + '&code=example', launch + '#share']) {
    await go(page, path)
    await expect(page).toHaveURL(baseURL + path)
  }
  await page.evaluate(() => localStorage.setItem('cronline.launch-page', '//elsewhere.invalid/'))
  await go(page, launch)
  await expect(page).toHaveURL(baseURL + '/app')
})

test('setup consumes each install offer only on request and keeps the offline download opt-in', async ({ page }) => {
  await go(page, '/settings')
  const offer = (outcome: 'accepted' | 'dismissed' | 'failed') =>
    page.evaluate((outcome) => {
      const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: async () => {
          sessionStorage.setItem('prompts', String(Number(sessionStorage.getItem('prompts')) + 1))
          if (outcome === 'failed') throw Error('Unavailable')
        },
        userChoice: Promise.resolve({ outcome }),
      })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }, outcome)
  const count = () => page.evaluate(() => Number(sessionStorage.getItem('prompts')))
  expect(await offer('dismissed')).toBe(true)
  await button(page, 'Desktop app').click()
  await expect(button(page, 'Install app')).toBeVisible()
  expect(await count()).toBe(0)
  await button(page, 'Install app').click()
  await expect(dialog(page)).toContainText('Installation canceled')
  await expect(button(page, 'Install app')).toHaveCount(0)
  await expect(dialog(page)).toContainText('Chrome or Edge')
  await expect(dialog(page)).toContainText('Add to Dock')
  expect(await count()).toBe(1)
  await offer('failed')
  await button(page, 'Install app').click()
  await expect(dialog(page)).toContainText('couldn’t open')
  await offer('accepted')
  await button(page, 'Install app').click()
  await expect(dialog(page)).toContainText('Finish installing')
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(dialog(page)).toContainText('Installed.')
  await expect(button(page, 'Install app')).toHaveCount(0)
  expect(await count()).toBe(3)
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
  expect(await page.evaluate(() => caches.keys())).toEqual([])
})

test('device launch preference handles denied storage and changes from another tab', async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await go(page, '/app')
  await button(page, 'Desktop app').click()
  const picker = dialog(page).getByRole('combobox', { name: 'Start page' })
  await expect(picker).toContainText('Companion')
  if (process.env.CRONLINE_TEST_EXPORTS)
    await page.screenshot({ path: process.env.CRONLINE_TEST_EXPORTS + '/desktop-setup.png', animations: 'disabled' })
  const other = await context.newPage()
  await isolate(other, baseURL)
  await go(other, '/settings')
  await button(other, 'Desktop app').click()
  await selectChoice(other, 'Start page', 'Gear Planner')
  await expect(picker).toContainText('Gear Planner')
  await other.close()
  await page.evaluate(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cronline.launch-page') throw Error('Storage disabled')
      set.call(this, key, value)
    }
  })
  await selectChoice(page, 'Start page', 'Home')
  await expect(dialog(page).getByRole('alert')).toContainText('Allow site storage')
  await expect(picker).toContainText('Gear Planner')
})
