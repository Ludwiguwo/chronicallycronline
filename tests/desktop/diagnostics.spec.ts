import { test, expect } from '@playwright/test'
import { button, go, isolate, main, register } from './steps'

test('desktop diagnostics run a local OCR sample with no capture prompt, outbound writes or personal data in the report', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  const name = await register(page)
  const { profile } = await (await page.request.get('/api/session')).json()
  const writes: string[] = []
  const engine: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') writes.push(req.url())
    if (req.url().includes('/ocr/v7/')) engine.push(req.url())
  })
  await page.addInitScript(() => {
    type Fixture = Window & { copied?: string; capture?: boolean }
    const owner = window as Fixture
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          owner.copied = text
        },
      },
    })
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async () => {
        owner.capture = true
        throw Error('No capture expected')
      },
    })
  })
  await go(page, '/settings?tab=diagnostics#private-fragment')
  await expect(main(page).getByRole('tab', { name: 'Diagnostics' })).toHaveAttribute('aria-selected', 'true')
  await expect(main(page)).toContainText('PC · EU · 1440 × 960')
  expect(engine).toHaveLength(0)
  await button(page, 'Test reader').click()
  await expect(main(page).getByRole('status')).toHaveText('Passed', { timeout: 25000 })
  expect(engine.some((url) => url.includes('worker.min.js'))).toBe(true)
  await page.setViewportSize({ width: 1366, height: 768 })
  await button(page, 'Check again').click()
  await button(page, 'View report').click()
  await button(page, 'Copy system info').click()
  const { capture, copied } = await page.evaluate(() => {
    const { capture, copied } = window as Window & { capture?: boolean; copied?: string }
    return { capture, copied }
  })
  expect(capture).toBeUndefined()
  expect(copied).toBe(await main(page).getByLabel('System info', { exact: true }).textContent())
  expect(copied).not.toContain(name)
  expect(copied).not.toContain(profile.id)
  expect(copied).not.toContain('private-fragment')
  const data = JSON.parse(copied!)
  expect(Object.keys(data)).toEqual([
    'application',
    'platform',
    'region',
    'display',
    'capabilities',
    'englishTextSample',
  ])
  expect(data).toMatchObject({
    platform: 'PC',
    region: 'EU',
    display: { width: 1366, height: 768 },
    englishTextSample: 'Passed',
  })
  expect(writes).toEqual([])
})
