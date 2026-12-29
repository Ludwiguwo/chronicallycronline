import { test, expect } from '@playwright/test'
import { button, dialog, go, isolate } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

test('site palette previews and validates a custom color, survives a reload and restores the original token', async ({
  page,
}) => {
  await go(page, '/settings?tab=preferences')
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--gold').trim())
  expect(await accent()).toBe('#f2bb64')
  await button(page, 'Choose site accent').click()
  const editor = dialog(page)
  await editor.getByRole('radio', { name: 'Jade' }).click()
  await button(page, 'Apply accent').click()
  await expect.poll(accent).toBe('#72e2b9')
  await page.reload()
  await expect.poll(accent).toBe('#72e2b9')
  await button(page, 'Choose site accent').click()
  const code = editor.getByLabel('Hex color')
  await code.fill('invalid')
  await expect(button(page, 'Apply accent')).toBeDisabled()
  await code.fill('#090d21')
  await expect(editor).toContainText('Lightened for readability')
  await button(page, 'Cancel').click()
  expect(await accent()).toBe('#72e2b9')
  await button(page, 'Choose site accent').click()
  await button(page, 'Default').click()
  await button(page, 'Apply accent').click()
  await expect.poll(accent).toBe('#f2bb64')
})

type Device = Window & { events: string[]; allowLock: () => void }
test('screen wake lock is opt-in and releases even when a pending request resolves after pause', async ({ page }) => {
  await page.addInitScript(() => {
    const win = window as Device
    win.events = []
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async (kind: string) => {
          win.events.push('request ' + kind)
          await new Promise<void>((resolve) => {
            win.allowLock = resolve
          })
          return Object.assign(new EventTarget(), {
            released: false,
            async release() {
              this.released = true
              win.events.push('released')
              this.dispatchEvent(new Event('release'))
            },
          })
        },
      },
    })
  })
  const observe = () => page.evaluate(() => (window as Device).events)
  const resolve = () => page.evaluate(() => (window as Device).allowLock())
  await go(page, '/app#window-mirror')
  await button(page, 'Start timer').click()
  expect(await observe()).toEqual([])
  const toggle = page.getByRole('switch', { name: 'Keep screen awake' })
  await toggle.click()
  await expect.poll(observe).toEqual(['request screen'])
  await button(page, 'Pause').click()
  await resolve()
  await expect.poll(observe).toEqual(['request screen', 'released'])
  await button(page, 'Resume').click()
  await expect.poll(observe).toHaveLength(3)
  await resolve()
  await expect(page.locator('.cc-awake-control')).toContainText('Screen is staying on')
  await toggle.click()
  await expect.poll(observe).toEqual(['request screen', 'released', 'request screen', 'released'])
})
test('a denied wake lock leaves the elapsed timer running', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          throw new DOMException('Denied', 'NotAllowedError')
        },
      },
    }),
  )
  await go(page, '/app')
  await page.getByRole('switch', { name: 'Keep screen awake' }).click()
  await button(page, 'Start timer').click()
  await expect(page.locator('.cc-awake-control')).toContainText('Screen lock unavailable')
  await expect(button(page, 'Pause')).toBeVisible()
})
