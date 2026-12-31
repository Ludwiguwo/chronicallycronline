import { test, expect } from '@playwright/test'
import { button, dialog, go, isolate, register } from './steps'

test('a clock mismatch never posts or loses a session without consent, and a fresh check restores ranked review', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await page.setViewportSize({ width: 1280, height: 800 })
  await register(page)
  let time: 'behind' | 'missing' | 'correct' = 'behind'
  await page.route('**/api/time', (route) =>
    time === 'missing'
      ? route.abort()
      : route.fulfill({ json: { now: Date.now() + (time === 'behind' ? 300000 : 0) } }),
  )
  await go(page, '/app')
  await button(page, 'Grind spot').click()
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await page.getByLabel('Manual minutes').fill('60')
  await page.getByLabel('Quantity', { exact: true }).fill('1000')
  await button(page, 'Save session').click()
  await button(page, 'Save to journal').click()
  await expect(dialog(page)).toHaveCount(0)
  await go(page, '/grind-tracker/user/sessions')
  await expect(page.getByRole('link', { name: 'Check clock' })).toBeVisible()
  await button(page, 'Actions for Tshira Ruins').click()
  await expect(page.getByRole('menuitem', { name: 'Share with league' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await go(page, '/grind-tracker/league?view=mine')
  await button(page, 'Share a session').click()
  await button(page, 'Preview report').click()
  const modal = dialog(page)
  const publish = button(page, 'Publish report')
  const consent = modal.getByRole('checkbox', { name: /Publish this report/ })
  const unranked = modal.getByRole('checkbox', { name: /Publish this unranked report/ })
  const recheck = button(page, 'Check clock again')
  const entries = async () => (await (await page.request.get('/api/posts')).json()).items
  await expect(modal.getByRole('alert')).toContainText('behind')
  await expect(unranked).not.toBeChecked()
  await expect(button(page, 'Publish unranked report')).toBeDisabled()
  if (process.env.CRONLINE_TEST_EXPORTS)
    await page.screenshot({ path: process.env.CRONLINE_TEST_EXPORTS + '/league-clock.png', animations: 'disabled' })
  time = 'missing'
  await recheck.click()
  await expect(modal.getByRole('alert')).toContainText('unavailable')
  await expect(unranked).not.toBeChecked()
  await unranked.check()
  time = 'correct'
  await recheck.click()
  await expect(modal.getByRole('alert')).toHaveCount(0)
  await expect(consent).not.toBeChecked()
  await expect(publish).toBeDisabled()
  expect(await entries()).toEqual([])
  await consent.check()
  // A system time change while reviewing must be caught by the server, too.
  await page.route(
    '**/api/board/grind',
    (route) =>
      route.continue({
        postData: JSON.stringify({ ...route.request().postDataJSON(), submittedAt: Date.now() - 400000 }),
      }),
    { times: 1 },
  )
  await publish.click()
  await expect(modal.getByRole('alert')).toContainText('couldn’t confirm')
  await expect(unranked).not.toBeChecked()
  expect(await entries()).toEqual([])
  await recheck.click()
  await expect(consent).not.toBeChecked()
  await consent.check()
  await publish.click()
  await expect(modal).toHaveCount(0)
  expect(await entries()).toHaveLength(1)
  await go(page, '/grind-tracker/user/sessions')
  await expect(button(page, 'Actions for Tshira Ruins')).toBeVisible()
})

test('explicit unranked publication appears in Reports and My reports only, with withdrawal and a private copy', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  const player = await register(page)
  await page.route('**/api/time', (route) => route.fulfill({ json: { now: Date.now() - 400000 } }))
  await go(page, '/app')
  await button(page, 'Grind spot').click()
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await page.getByLabel('Manual minutes').fill('48')
  await page.getByLabel('Quantity', { exact: true }).fill('1200')
  await button(page, 'Save session').click()
  await button(page, 'Save to journal').click()
  await expect(dialog(page)).toHaveCount(0)
  await go(page, '/grind-tracker/user/sessions')
  await button(page, 'Actions for Tshira Ruins').click()
  await expect(page.getByRole('menuitem', { name: 'Share with league' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await go(page, '/grind-tracker/league?view=mine')
  await button(page, 'Share a session').click()
  await button(page, 'Preview report').click()
  await expect(dialog(page).getByRole('alert')).toContainText('ahead')
  await dialog(page)
    .getByRole('checkbox', { name: /Publish this unranked report/ })
    .check()
  const published = page.waitForRequest((req) => req.url().endsWith('/api/board/grind') && req.method() === 'POST')
  await button(page, 'Publish unranked report').click()
  const body = (await published).postDataJSON()
  expect(body.unranked).toBe(true)
  expect(body.submittedAt).toBeUndefined()
  await expect(dialog(page)).toHaveCount(0)
  await go(page, '/grind-tracker/league?view=reports')
  const row = page.getByRole('row').filter({ hasText: player })
  await expect(row).toContainText('Unranked')
  await row.getByRole('button', { name: 'Tshira Ruins' }).click()
  await expect(dialog(page)).toContainText('excluded from standings')
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: 'Standings', exact: true }).click()
  await expect(page.getByText('Loading the EU league…')).toHaveCount(0)
  await expect(row).toHaveCount(0)
  await page.getByRole('tab', { name: 'My reports' }).click()
  await expect(row).toContainText('Unranked')
  await row.getByRole('button', { name: 'Tshira Ruins' }).click()
  await button(page, 'Withdraw report').click()
  await dialog(page)
    .getByRole('button', { name: /Withdraw|Remove/ })
    .click()
  await expect(page.getByText('No published reports')).toBeVisible()
  await go(page, '/grind-tracker/user/sessions')
  await expect(button(page, 'Actions for Tshira Ruins')).toBeVisible()
})
