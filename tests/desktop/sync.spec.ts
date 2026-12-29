import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { button, dialog, go, isolate, main, register } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

async function account(page: Page) {
  const result = await page.request.get('/api/session')
  expect(result.ok()).toBe(true)
  const data = await result.json()
  return {
    id: data.profile.id,
    records: new Map<string, { key: string; version: number; value: any }>(
      data.records.map((r: { key: string }) => [r.key, r]),
    ),
  }
}
async function remote(page: Page, key: string, value: unknown) {
  const { id, records } = await account(page)
  const response = await page.request.put('/api/records', {
    data: { userId: id, key, value, version: records.get(key)?.version ?? 0 },
  })
  expect(response.status()).toBe(200)
}
test('device review survives a reload, offers a private comparison and checks the chosen version again', async ({
  page,
}) => {
  await register(page)
  await go(page, '/settings')
  await remote(page, 'region', 'KR')
  await button(page, 'PC region, Europe').click()
  await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
  await expect(button(page, 'Review changes')).toBeVisible()
  await page.reload()
  await button(page, 'Review changes').click()
  await expect(dialog(page).getByLabel('This device', { exact: true })).toHaveText('"NA"')
  await expect(dialog(page).getByLabel('Account copy')).toHaveText('"KR"')
  const download = page.waitForEvent('download')
  await button(page, 'Download both copies').click()
  const comparison = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(Object.keys(comparison)).toEqual(['exportedAt', 'device', 'account'])
  expect(comparison.account[0].value).toBe('KR')
  expect(comparison.device[0].value).toBe('NA')
  await button(page, 'Keep this device').click()
  await remote(page, 'region', 'TH')
  await button(page, 'Replace account entries').click()
  await expect(button(page, 'Review changes')).toBeVisible()
  if (!(await dialog(page).isVisible())) await button(page, 'Review changes').click()
  await expect(dialog(page).getByLabel('Account copy')).toHaveText('"TH"')
  expect((await account(page)).records.get('region')?.value).toBe('TH')
  if (!(await button(page, 'Keep this device').isVisible())) await button(page, 'Back').click()
  await button(page, 'Keep this device').click()
  await button(page, 'Replace account entries').click()
  await expect(main(page)).toContainText('All changes are synced')
  expect((await account(page)).records.get('region')?.value).toBe('NA')
  await page.reload()
  await expect(button(page, 'PC region, North America')).toBeVisible()
})

test('a stale draft stops the entire unfinished move, including the timer reset', async ({ page }) => {
  await register(page)
  await go(page, '/app')
  await page.getByLabel('Manual minutes').fill('24')
  await button(page, 'Resume').click()
  await button(page, 'Pause').click()
  await expect
    .poll(async () => (await account(page)).records.get('grind.timer.v1')?.value.elapsed)
    .toBeGreaterThanOrEqual(1440000)
  const key = 'companion.draft.EU'
  const before = await account(page)
  await remote(page, key, { ...before.records.get(key)?.value, trash: 499 })
  await button(page, 'Unfinished runs').click()
  await button(page, 'Save for later').click()
  await page.getByRole('link', { name: 'Compare in Settings' }).click()
  const after = await account(page)
  expect(after.records.get('grind.timer.v1')).toEqual(before.records.get('grind.timer.v1'))
  expect(after.records.get('companion.unfinished.EU')).toBeUndefined()
  await button(page, 'Review changes').click()
  await expect(dialog(page)).toContainText('Unfinished runs')
  await expect(dialog(page)).toContainText('Session timer')
  await button(page, 'Keep account copy').click()
  await button(page, 'Replace local entries').click()
  await expect(main(page)).toContainText('All changes are synced')
  await go(page, '/app')
  await expect(main(page).getByRole('timer')).toHaveText(/^00:24:0\d$/)
  await expect(page.locator('.cr-trash').getByLabel('Quantity')).toHaveValue('499')
  await button(page, 'Unfinished runs').click()
  await expect(dialog(page)).toContainText('No other unfinished runs.')
  await button(page, 'Save for later').click()
  await expect.poll(async () => (await account(page)).records.get('companion.unfinished.EU')?.value.length).toBe(1)
  const fixed = await account(page)
  expect(fixed.records.get('grind.timer.v1')?.value.elapsed).toBe(0)
  expect(fixed.records.get(key)?.value.trash).toBe(0)
  expect(fixed.records.get('companion.unfinished.EU')?.value[0].draft.trash).toBe(499)
})

test('a full device cannot leave a journal entry saved with its source draft still active', async ({ page }) => {
  await go(page, '/app')
  await button(page, 'Grind spot').click()
  await page.getByRole('combobox', { name: 'Grind spot', exact: true }).fill('Tshira Ruins')
  await page
    .getByRole('option', { name: /^Tshira Ruins/ })
    .first()
    .click()
  await page.getByLabel('Manual minutes').fill('41')
  await page.locator('.cr-trash').getByLabel('Quantity').fill('800')
  await button(page, 'Save session').click()
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    let fail = true
    Storage.prototype.setItem = function (key, value) {
      if (fail && key.endsWith('grind.timer.v1')) {
        fail = false
        throw new DOMException('Full', 'QuotaExceededError')
      }
      return write.call(this, key, value)
    }
  })
  await button(page, 'Save to journal').click()
  await expect(page.getByText(/Unable to save the journal/)).toBeAttached()
  await expect(dialog(page)).toBeVisible()
  const state = () =>
    page.evaluate(() => {
      const value = (key: string) => JSON.parse(localStorage.getItem('cronline:2:guest:' + key) ?? 'null')?.value
      return { saved: value('grind.sessions.1')?.length ?? 0, draft: value('companion.draft.EU')?.trash }
    })
  expect(await state()).toEqual({ saved: 0, draft: 800 })
  await button(page, 'Save to journal').click()
  await expect(dialog(page)).toHaveCount(0)
  expect(await state()).toEqual({ saved: 1, draft: 0 })
})

test('backup review checks for new matches and later edits from another tab before replacing data', async ({
  page,
  baseURL,
}) => {
  const other = await page.context().newPage()
  try {
    await isolate(other, baseURL)
    await go(page, '/settings')
    await go(other, '/settings')
    const data = { version: 1, exportedAt: new Date().toISOString(), data: { region: 'KR' } }
    await page
      .locator('main input[type=file]')
      .setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
    const review = dialog(page)
    await expect(button(page, 'Restore 1 record')).toBeEnabled()
    await button(other, 'PC region, Europe').click()
    await other.getByRole('menuitemradio', { name: 'NA North America' }).click()
    await expect(page.locator('.region-trigger').first()).toHaveText('NA')
    await button(page, 'Restore 1 record').click()
    await expect(review).toContainText('Your saves changed during review')
    await expect(review).toContainText('Keep current')
    await expect(button(page, 'Restore 0 records')).toBeDisabled()
    await review.getByRole('checkbox', { name: /Replace matching saves/ }).click()
    await expect(button(page, 'Restore 1 record')).toBeEnabled()
    await expect(review).not.toContainText('Your saves changed')
    await button(other, 'PC region, North America').click()
    await other.getByRole('menuitemradio', { name: 'JP Japan' }).click()
    await expect(page.locator('.region-trigger').first()).toHaveText('JP')
    await button(page, 'Restore 1 record').click()
    await expect(review).toContainText('Your saves changed during review')
    await expect(button(other, 'PC region, Japan')).toBeVisible()
    const file = page.waitForEvent('download')
    await button(page, 'Restore 1 record').click()
    expect(JSON.parse(await readFile(await (await file).path(), 'utf8')).data.region).toBe('JP')
    await expect(button(other, 'PC region, Korea')).toBeVisible()
  } finally {
    await other.close()
  }
})
