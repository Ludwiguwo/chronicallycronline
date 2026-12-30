import { test, expect } from '@playwright/test'
import { button, dialog, go, isolate, main, selectChoice } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))
test('simulator prices its exact EU weapon stages and keeps labeled pieces in their own inventory', async ({
  page,
}) => {
  await go(page, '/enhancing-simulator?gear=blackstar-1&target=4')
  const value = main(page).locator('.enh-value').first()
  await expect(value).toContainText('Blackstar Gauntlet')
  await expect(value).toContainText('PC EU · #715017')
  const response = await page.request.get('/api/market/variants?region=EU&ids=715017')
  expect(response.ok()).toBe(true)
  const quotes = await response.json()
  expect(quotes.stale).toBe(true)
  for (const sid of [18, 19]) {
    const base = quotes.data.find((v: { sid: number }) => v.sid === sid).basePrice
    const link = value.locator('a[href="/market/item/715017/' + sid + '"]')
    await expect(link).toHaveAccessibleName(new RegExp(base.toLocaleString('en-US') + ' silver'))
  }
  await button(page, 'Keep piece').click()
  const editor = dialog(page)
  await editor.getByLabel('Character or item label').fill('Training gauntlet')
  await selectChoice(page, 'Character class', 'Mystic')
  await button(page, 'Keep and load').click()
  const saved = page.getByRole('list', { name: 'Saved inventory pieces' })
  await expect(saved).toContainText('Training gauntlet')
  await expect(saved).toContainText('Mystic')
  await expect(saved).toContainText('Tracking')
  await page.reload()
  await expect(saved).toContainText('Training gauntlet')
  await button(page, 'PC region, Europe').click()
  await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
  await expect(main(page)).not.toContainText('Training gauntlet')
  await button(page, 'PC region, North America').click()
  await page.getByRole('menuitemradio', { name: 'EU Europe' }).click()
  await expect(saved).toContainText('Training gauntlet')
  await saved.getByRole('button', { name: /Edit Training gauntlet/ }).click()
  await button(page, 'Delete').last().click()
  await button(page, 'Delete piece').click()
  await expect(main(page)).not.toContainText('Training gauntlet')
})

test('180-day item chart exposes gaps, raw dates and short ranges without extrapolation', async ({ page }) => {
  await go(page, '/market/item/16001/0?range=180&metric=price')
  const history = page.locator('.mk-history-period')
  await expect(history).toContainText(/Partial · \d+ of 180 days/)
  await button(page, 'View data').click()
  await expect(dialog(page).getByRole('table')).toBeVisible()
  await expect(dialog(page)).toContainText('UTC')
  await expect(dialog(page)).toContainText('Stock')
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: '7D', exact: true }).click()
  await expect(history).toContainText('of 7 days')
  await page.reload()
  await expect(history).toContainText('of 7 days')
})

test('journal results become a private, zone-filterable tier draft without submitting a report', async ({ page }) => {
  const outbound: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') outbound.push(new URL(req.url()).pathname)
  })
  await go(page, '/app')
  await button(page, 'Grind spot').click()
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await button(page, 'Character, costs & tax').click()
  for (const [cls, quantity] of [
    ['Warrior', '3100'],
    ['Witch', '6000'],
  ]) {
    await page.getByLabel('Manual minutes').fill('60')
    await page.getByLabel('Quantity', { exact: true }).fill(quantity)
    await selectChoice(page, 'Class', cls)
    await page.getByLabel('Session notes').fill('Private test note')
    await button(page, 'Save session').click()
    await button(page, 'Save to journal').click()
    await expect(dialog(page)).toHaveCount(0)
  }
  await go(page, '/grind-tracker/tier-list')
  await page.getByRole('link',{ name:'Player lists & session performance' }).click()
  await page.getByRole('tab', { name: 'My sessions', exact: true }).click()
  await selectChoice(page, 'Filter classes by spot', 'Tshira Ruins')
  await button(page, 'Create from results').click()
  await expect(dialog(page)).toContainText('Warrior')
  await expect(dialog(page)).toContainText('Witch')
  await dialog(page).getByLabel('Draft title').fill('Tshira favorites')
  await dialog(page)
    .getByRole('checkbox', { name: /Add zone tag/ })
    .check()
  await button(page, 'Save & edit draft').click()
  await expect(page).toHaveURL(/\/tier-list\/edit\//)
  await go(page, '/grind-tracker/tier-list')
  await page.getByRole('link',{ name:'Player lists & session performance' }).click()
  await page.getByRole('tab', { name: /My drafts/ }).click()
  await selectChoice(page, 'Filter rankings by zone', 'Tshira Ruins')
  await expect(main(page)).toContainText('Tshira favorites')
  await expect(main(page)).not.toContainText('Private test note')
  expect(outbound).toEqual([])
})
