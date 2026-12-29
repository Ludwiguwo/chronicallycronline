import { test, expect } from '@playwright/test'
import { button, dialog, go, isolate, register, selectChoice } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

test('a pasted sighting needs the correct location, channel and explicit confirmation before posting', async ({
  page,
}) => {
  await register(page)
  const posts: unknown[] = []
  page.on('request', (req) => {
    if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/board/field-reports')
      posts.push(req.postDataJSON())
  })
  await go(page, '/boss-timer#field-reports')
  await button(page, 'Banner reader').click()
  await page.getByLabel('Banner text').fill('A Blue Whale has appeared in the Balenos Sea!')
  await button(page, 'Check banner').click()
  await button(page, 'Review Blue Whale').click()
  const modal = dialog(page)
  const post = button(page, 'Post sighting')
  await expect(modal.getByRole('combobox', { name: 'Target' })).toBeDisabled()
  await expect(post).toBeDisabled()
  await modal.getByLabel('Server channel').fill('Velia-1')
  await expect(post).toBeDisabled()
  await selectChoice(page, 'Hunting route', 'Calpheon Sea')
  await expect(modal.getByRole('alert')).toContainText('This banner mentions Balenos Sea')
  await expect(post).toBeDisabled()
  await selectChoice(page, 'Hunting route', 'Balenos Sea')
  const verify = modal.getByRole('checkbox', { name: /I verified this current appearance/ })
  await expect(post).toBeDisabled()
  await verify.check()
  await expect(post).toBeEnabled()
  await modal.getByLabel('Server channel').fill('Velia-2')
  await expect(verify).not.toBeChecked()
  await expect(post).toBeDisabled()
  await verify.check()
  expect(posts).toEqual([])
  await post.click()
  await expect(modal).not.toBeVisible()
  expect(posts).toEqual([
    {
      region: 'EU',
      data: { target: 'Blue Whale', channel: 'Velia-2', area: 'Balenos Sea', status: 'alive', hp: null },
    },
  ])
  await expect(page.getByRole('region', { name: 'Banner review queue' })).toContainText('0 pending')
  await expect(page.locator('#field-reports')).toContainText('Velia-2')
})

test('watching banners skips the first frame and stops capture on closing the reader', async ({ page }) => {
  await page.addInitScript(() => {
    const owner = window as Window & { track?: MediaStreamTrack; second?: boolean }
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options: DisplayMediaStreamOptions) => {
        if (options.audio !== false) throw Error('Unexpected request for audio')
        const canvas = document.createElement('canvas')
        canvas.width = 1360
        canvas.height = 300
        const context = canvas.getContext('2d')!
        const stream = canvas.captureStream(6)
        const track = (owner.track = stream.getVideoTracks()[0])
        const paint = () => {
          if (track.readyState === 'ended') return
          context.fillStyle = 'black'
          context.fillRect(0, 0, 1360, 300)
          context.fillStyle = 'white'
          context.font = '40px Arial'
          context.fillText(
            owner.second ? 'A Blue Whale has appeared in the Balenos Sea!' : 'Red Nose has appeared near Agris Steppe.',
            45,
            160,
          )
          requestAnimationFrame(paint)
        }
        paint()
        return stream
      },
    })
  })
  const writes: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') writes.push(req.url())
  })
  await go(page, '/boss-timer#field-reports')
  await button(page, 'Banner reader').click()
  const reader = page.getByRole('region', { name: 'Notification banner reader' })
  await reader.getByRole('tab', { name: 'Window', exact: true }).click()
  await button(page, 'Choose a window').click()
  await button(page, 'Select middle strip').click()
  await button(page, 'Watch banners').click()
  await expect(reader).toContainText('Skipped the banner already on screen', { timeout: 21000 })
  await expect(reader).toContainText('0 pending')
  await page.evaluate(() => {
    ;(window as Window & { second?: boolean }).second = true
  })
  await expect(button(page, 'Review Blue Whale')).toBeVisible({ timeout: 13500 })
  await expect(reader).toContainText('1 pending')
  await expect(reader).toContainText('Balenos Sea')
  await button(page, 'Close reader').click()
  expect(await page.evaluate(() => (window as Window & { track?: MediaStreamTrack }).track?.readyState)).toBe('ended')
  await button(page, 'Banner reader').click()
  await expect(reader).toContainText('0 pending')
  expect(writes).toEqual([])
})
