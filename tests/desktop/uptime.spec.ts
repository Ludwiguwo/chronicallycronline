import { test, expect } from '@playwright/test'
import { button, dialog, go, isolate, selectChoice } from './steps'

test('buff and gauge uptime stay local until reviewed and a matched buff can be charged only once', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await page.addInitScript(() => {
    const source = window as Window & { shade?: string; track?: MediaStreamTrack }
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options: DisplayMediaStreamOptions) => {
        if (options.audio !== false) throw Error('Unexpected request for audio')
        const canvas = document.createElement('canvas')
        canvas.width = 500
        canvas.height = 240
        const ctx = canvas.getContext('2d')!
        const stream = canvas.captureStream(6)
        const track = (source.track = stream.getVideoTracks()[0])
        const paint = () => {
          if (track.readyState === 'ended') return
          ctx.fillStyle = source.shade ?? '#eeaa33'
          ctx.fillRect(0, 0, 500, 240)
          requestAnimationFrame(paint)
        }
        paint()
        return stream
      },
    })
  })
  const paint = (shade: string) =>
    page.evaluate((shade) => {
      ;(window as Window & { shade?: string }).shade = shade
    }, shade)
  const writes: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') writes.push(req.url())
  })
  await go(page, '/app#session-alerts')
  await button(page, 'Grind spot').click()
  await page.getByRole('combobox', { name: 'Grind spot', exact: true }).fill('Tshira Ruins')
  await page
    .getByRole('option', { name: /^Tshira Ruins/ })
    .first()
    .click()
  await button(page, 'Start timer').click()
  await button(page, 'Screen alerts').click()
  await selectChoice(page, 'What to watch', 'Active buff')
  await page.getByLabel('Alert name').fill('Meal icon')
  await button(page, 'Choose window').click()
  await button(page, 'Watch area').click()
  await button(page, 'Add area').click()
  await selectChoice(page, 'What to watch', 'Loot gauge')
  await button(page, 'Watch area').click()
  const signals = page.locator('.cr-signals-list')
  await expect(signals).toContainText('Level 1')
  await expect(signals).toContainText('100%')
  await expect(page.locator('.cr-observed')).toHaveCount(0)
  await button(page, 'Review uptime for Meal icon').click()
  await expect(button(page, 'Save reading')).toBeEnabled()
  await button(page, 'Save reading').click()
  await expect(page.locator('.cr-observed')).toHaveCount(1)
  await button(page, 'Track cost').click()
  await expect(dialog(page)).toContainText('Simple Cron Meal')
  await dialog(page).getByLabel('Silver per dose').fill('12500')
  await button(page, 'Add to session').click()
  await expect(button(page, 'Track cost')).toHaveCount(0)
  await expect(page.locator('.cr-use').filter({ hasText: 'Simple Cron Meal' })).toContainText('12,500')
  await button(page, 'Review uptime for Meal icon').click()
  await button(page, 'Save reading').click()
  await expect(page.locator('.cr-observed')).toHaveCount(1)
  await button(page, 'Review uptime for Loot gauge').click()
  await button(page, 'Sample Level 2').click()
  await expect(page.getByText(/This looks too similar/)).toBeAttached()
  await paint('#349ef1')
  await expect(dialog(page).getByText('Unmatched', { exact: true })).toBeVisible()
  await button(page, 'Sample Level 2').click()
  await expect(dialog(page).getByText('Level 2', { exact: true })).toBeVisible()
  await expect(dialog(page).locator('.cr-uptime-result')).toContainText(/Lv\. 2 00:0[1-9]/)
  await paint('#111111')
  await expect(dialog(page).getByText('Unmatched', { exact: true })).toBeVisible()
  await button(page, 'Sample Off').click()
  await expect(dialog(page).getByText('Off', { exact: true })).toBeVisible()
  await button(page, 'Save reading').click()
  await expect(page.locator('.cr-observed')).toHaveCount(2)
  await button(page, 'Pause').click()
  const current = await signals.innerText()
  await page.waitForTimeout(1400)
  expect((await signals.innerText()).match(/\d\d:\d\d of \d\d:\d\d/g)).toEqual(current.match(/\d\d:\d\d of \d\d:\d\d/g))
  await button(page, 'Stop alerts').click()
  expect(await page.evaluate(() => (window as Window & { track?: MediaStreamTrack }).track?.readyState)).toBe('ended')
  await button(page, 'Save session').click()
  await button(page, 'Save to journal').click()
  await expect(dialog(page)).toHaveCount(0)
  const journal = await page.evaluate(
    () => JSON.parse(localStorage.getItem('cronline:2:guest:grind.sessions.1')!).value,
  )
  expect(journal).toHaveLength(1)
  expect(journal[0].notes).toContain('Estimated icon uptime')
  expect(journal[0].notes).toContain('Meal icon')
  expect(journal[0].notes).toContain('Lv. 2')
  expect(journal[0].loot).toEqual([expect.objectContaining({ id: 9692, quantity: 1, price: 12500, channel: 'cost' })])
  expect(JSON.stringify(journal)).not.toMatch(/blob:|data:image|pixels/)
  expect(writes).toEqual([])
})
