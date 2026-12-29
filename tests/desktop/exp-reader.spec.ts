import { test, expect, type Page } from '@playwright/test'
import { button, go, isolate } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

async function open(page: Page) {
  await go(page, '/app')
  await button(page, 'Combat, EXP & drop rate').click()
  await button(page, 'EXP reader').click()
  return page.getByRole('region', { name: 'EXP reader' })
}

test('EXP reader confirms pasted and screenshot readings, preserves manual corrections and rejects unexpected levels', async ({
  page,
}) => {
  const reader = await open(page)
  const text = reader.getByLabel('Reading', { exact: true })
  await text.fill('Lv. 62 24.3876%')
  await button(page, 'Use as start').click()
  await expect(page.getByLabel('Starting EXP (%)')).toHaveValue('24.3876')
  await text.fill('Lv. 62 43% 4%')
  await expect(button(page, 'Use current EXP')).toBeDisabled()
  await text.fill('Lv. 63 20.10%')
  await button(page, 'Use current EXP').click()
  await expect(reader).toContainText('Level changed')
  const img = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 500
    canvas.height = 90
    const context = canvas.getContext('2d')!
    context.fillStyle = 'white'
    context.fillRect(0, 0, 500, 90)
    context.fillStyle = 'black'
    context.font = '38px Arial'
    context.fillText('Lv. 62 26.5000%', 25, 60)
    return canvas.toDataURL().split(',')[1]
  })
  await reader
    .getByLabel('EXP screenshot')
    .setInputFiles({ name: 'exp.png', mimeType: 'image/png', buffer: Buffer.from(img, 'base64') })
  await button(page, 'Read EXP').click()
  await expect(reader).toContainText('OCR confidence', { timeout: 20000 })
  await expect(reader).toContainText('26.5%')
  await expect(page.getByLabel('Starting EXP (%)')).toHaveValue('24.3876')
  await button(page, 'Use current EXP').click()
  await expect(page.getByLabel('EXP gained (%)')).toHaveValue('2.1124')
  await text.fill('27%')
  await button(page, 'Exclude this gain').click()
  await expect(page.locator('.cr-combat-stats')).toContainText('27%')
  await expect(page.getByLabel('EXP gained (%)')).toHaveValue('2.1124')
  await page.getByLabel('EXP gained (%)').fill('2')
  await expect(page.locator('.cr-combat-stats')).toContainText('26.3876%')
  await page.reload()
  await button(page, 'Combat, EXP & drop rate').click()
  await expect(page.getByLabel('EXP gained (%)')).toHaveValue('2')
  await expect(page.getByRole('region', { name: 'EXP reader' })).toHaveCount(0)
})

type Fixture = Window & { sampleStream?: MediaStream; progress?: string }
test('live EXP readings handle pauses, skip the break, and stop on collapse without uploading images', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const win = window as Fixture
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options: DisplayMediaStreamOptions) => {
        if (options.audio !== false) throw Error('audio requested')
        const canvas = document.createElement('canvas')
        canvas.width = 440
        canvas.height = 96
        const context = canvas.getContext('2d')!
        const stream = canvas.captureStream(5)
        const paint = () => {
          if (stream.getVideoTracks()[0].readyState === 'ended') return
          context.fillStyle = 'white'
          context.fillRect(0, 0, 440, 96)
          context.fillStyle = 'black'
          context.font = '40px Arial'
          context.fillText('Lv. 62 ' + (win.progress || '20.50') + '%', 25, 62)
          if (win.progress) {
            context.fillStyle = '#dddddd'
            context.fillRect(0, 0, 6, 6)
          }
          requestAnimationFrame(paint)
        }
        paint()
        win.sampleStream = stream
        return stream
      },
    })
  })
  const outbound: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') outbound.push(new URL(req.url()).pathname)
  })
  const reader = await open(page)
  const gain = page.getByLabel('EXP gained (%)')
  await button(page, 'Start timer').click()
  await reader.getByRole('button', { name: 'Choose a window' }).click()
  await reader.getByLabel('Reading', { exact: true }).fill('20%')
  await button(page, 'Use as start').click()
  await button(page, 'Watch EXP').click()
  await expect(gain).toHaveValue('0.5', { timeout: 21000 })
  await button(page, 'Pause').click()
  await expect(reader).toContainText('Timer paused')
  await page.evaluate(() => {
    ;(window as Fixture).progress = '21.50'
  })
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(document.querySelector('video')!, 0, 0)
        return ctx.getImageData(2, 2, 1, 1).data[1]
      }),
    )
    .toBeLessThan(240)
  await button(page, 'Resume').click()
  await expect(reader).toContainText('Gain during the break was excluded', { timeout: 10000 })
  await expect(gain).toHaveValue('0.5')
  await expect(page.locator('.cr-combat-stats')).toContainText('21.5%')
  await button(page, 'EXP reader').click()
  await expect
    .poll(() => page.evaluate(() => (window as Fixture).sampleStream?.getVideoTracks()[0].readyState))
    .toBe('ended')
  expect(outbound).toEqual([])
})
