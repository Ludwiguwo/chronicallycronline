import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { button, go, isolate, main } from './steps'

test('previous-site bookmarks resolve without copying a private player record or a removal key into a new account', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await go(page, '/settings?tab=account')
  await expect(main(page).getByText('Previous site', { exact: true })).toHaveCount(0)
  const receipt = randomBytes(32).toString('hex')
  const id = 'cc.removal.v1.eu.' + receipt
  const writes: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') writes.push(req.postData() ?? '')
  })
  await page.evaluate((id) => {
    localStorage.setItem('cc.v1.grind.eu', JSON.stringify({ history: [{ notes: 'old journal entry' }] }))
    localStorage.setItem('cc.v1.region', '"na"')
    localStorage.setItem('cc.v1.other', '"unrelated"')
    localStorage.setItem(id, JSON.stringify({ sample: { spot: 'Velia' } }))
  }, id)
  await go(page, '/#/gear')
  await expect(page).toHaveURL(/\/character\/default$/)
  await go(page, '/#/market?id=16001&sid=0&unknown=private')
  await expect(page).toHaveURL(/\/market\/item\/16001\/0$/)
  await go(page, '/settings?tab=account')
  await expect(button(page, 'PC region, Europe')).toBeVisible()
  const file = page.waitForEvent('download')
  await button(page, 'Download old saves').click()
  const original = JSON.parse(await readFile(await (await file).path(), 'utf8'))
  expect(original).toEqual({
    app: 'ChronicallyCronline',
    version: 1,
    data: { 'grind.eu': { history: [{ notes: 'old journal entry' }] }, region: 'na' },
  })
  const next = page.waitForEvent('download')
  await button(page, 'Export backup').click()
  const backup = await readFile(await (await next).path(), 'utf8')
  expect(backup).not.toContain('old journal entry')
  expect(backup).not.toContain(receipt)
  await button(page, 'Previous samples (1)').click()
  expect(writes.join('')).not.toContain(receipt)
  expect(writes.join('')).not.toContain('old journal entry')
  await page.route('**/api/grind-pool', (route) => route.fulfill({ status: 503, json: { error: 'temporary' } }))
  await button(page, 'Withdraw sample').click()
  await expect(page.getByText('Could not confirm withdrawal.', { exact: false })).toBeVisible()
  expect(await page.evaluate((id) => !!localStorage.getItem(id), id)).toBe(true)
  await page.route('**/api/grind-pool', (route) => {
    expect(route.request().method()).toBe('DELETE')
    expect(route.request().postDataJSON()).toEqual({ key: receipt })
    return route.fulfill({ json: { ok: true } })
  })
  await button(page, 'Withdraw sample').click()
  await expect(page.getByText('Sample withdrawn', { exact: true })).toBeVisible()
  await expect(button(page, 'Previous samples (1)')).toHaveCount(0)
  expect(await page.evaluate((id) => localStorage.getItem(id), id)).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('cc.v1.grind.eu'))).toContain('old journal entry')
})

test('the production comparison link selects both price modes on the same pair of builds', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await go(page, '/character/default/compare/silver')
  await button(page, 'Comparison options').click()
  const toggle = page.getByRole('checkbox', { name: 'Include enhancement estimates', exact: true })
  await expect(toggle).toBeChecked()
  await expect(main(page)).toContainText('Includes estimated exchange, enhancement and reform costs.')
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await expect(main(page)).toContainText('Known purchase values only.')
  await toggle.click()
  await expect(toggle).toBeChecked()
  await expect(main(page)).toContainText('Includes estimated exchange, enhancement and reform costs.')
})
