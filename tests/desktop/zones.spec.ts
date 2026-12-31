import { test, expect } from '@playwright/test'
import { button, dialog, go, isolate, main, selectChoice } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

test('zone search, prices and Agris use dated enemy data, retain a manual estimate and leave the journal alone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await go(page, '/grind-tracker/best-grind-spots?view=zones')
  await expect(main(page)).toContainText('104 zones')
  await selectChoice(page, 'Spot type', 'Agris costs')
  await expect(main(page)).toContainText('37 zones')
  await page.getByLabel('Search spots, items or treasures').fill('Okjinsini Winter Keeper')
  await expect(main(page)).toContainText('1 zone')
  await button(page, 'Jade Starlight Forest').click()
  const modal = dialog(page)
  await expect(modal).toContainText('Lv. 68+')
  await expect(modal).toContainText('Shining Starlit Jade Powder')
  await expect(modal).toContainText('131,278 each')
  await modal.getByRole('tab', { name: 'Agris Fever' }).click()
  await expect(modal).toContainText('84 points per kill')
  await modal.getByLabel('Planned kills').fill('1000')
  await modal.getByLabel('Base junk per kill').fill('4')
  await expect(modal).toContainText('775,065,312')
  if (process.env.CRONLINE_TEST_EXPORTS)
    await page.screenshot({ path: process.env.CRONLINE_TEST_EXPORTS + '/agris.png' })
  await selectChoice(page, 'Item Collection Gauge', 'Level 1 · +50%')
  await expect(modal).toContainText('7,904')
  await button(page, 'Use in-game cost').click()
  await expect(modal.getByLabel('Agris points per kill')).toHaveValue('84')
  await modal.getByLabel('Agris points per kill').fill('40')
  await expect(modal).toContainText('10,000')
  await modal.getByRole('tab', { name: 'Loot & prices' }).click()
  for (const [name, id] of [
    ['Flame of Frost', 44497],
    ['Embers of Frost', 44498],
  ] as const) {
    const item = modal.getByRole('link', { name, exact: true })
    await expect(item).toHaveAttribute('href', '/market/item/' + id + '/0')
    const image = item.locator('img')
    await expect(image).toHaveAttribute('src', '/gear/items/' + id + '.webp')
    await image.scrollIntoViewIfNeeded()
    await image.evaluate((img: HTMLImageElement) => img.decode())
  }
  await expect(modal).toContainText('EU cached prices')
  await modal.getByRole('tab', { name: 'Agris Fever' }).click()
  await expect(modal.getByLabel('Planned kills')).toHaveValue('1000')
  await expect(modal.getByLabel('Agris points per kill')).toHaveValue('40')
  await page.keyboard.press('Escape')
  await expect(modal).toHaveCount(0)
  await button(page, 'Reset').click()
  await page.getByRole('tab', { name: 'Top 10%' }).click()
  await expect(main(page)).toContainText('At least 10 runs per zone')
  await button(page, 'Jade Starlight Forest').click()
  await expect(modal).toContainText('Your runs0')
})

test('links preview the exact monster target and do not replace saved planner settings until selected', async ({
  page,
}) => {
  const from = '/grind-tracker/best-grind-spots?spot=Event%20Horizon'
  await go(page, from)
  const modal = dialog(page)
  await expect(modal).toContainText('2,570 AP / 870 DP')
  await modal.getByRole('link', { name: 'Check my gear' }).click()
  const choice = page.getByRole('combobox', { name: 'Monster zone', exact: true })
  await expect(choice).toHaveText('Event Horizon')
  await expect(main(page)).toContainText('Short by')
  await expect(main(page)).toContainText('No verified AP limit')
  await main(page).getByRole('link', { name: 'Compare with this target' }).click()
  await expect(page).toHaveURL(/compare\/pve-damage\?zone=Event(?:%20|\+)Horizon/)
  await expect(page.getByRole('heading', { name: 'Compare PvE Damage', exact: true })).toBeVisible()
  await expect(choice).toHaveText('Event Horizon')
  await button(page, 'Exit preview').click()
  await expect(page).toHaveURL(/compare\/pve-damage$/)
  await expect(choice).toHaveText('Honglim Base')
  await go(page, from)
  await modal.getByRole('link', { name: 'Check my gear' }).click()
  await button(page, 'Save target').click()
  await expect(button(page, 'Save target')).toHaveCount(0)
  await page.reload()
  await button(page, 'Zone filters and target details').click()
  await expect(choice).toHaveText('Event Horizon')
})

test('a drop without a market listing supports a reviewed custom price and never borrows a regional quote', async ({
  page,
}) => {
  await go(page, '/grind-tracker/best-grind-spots?spot=Event%20Horizon&view=loot')
  await expect(dialog(page)).not.toContainText('Custom price')
  const from = '/grind-tracker/monster-ap-caps?spot=Event%20Horizon&view=loot'
  await go(page, from)
  const modal = dialog(page)
  await expect(modal).toContainText('EU cached prices')
  const price = modal.getByRole('link', { name: 'Journal price for HAN Origin Shard' })
  await expect(price).toHaveText('Set price')
  await price.click()
  await expect(modal.getByLabel('Drop name', { exact: true })).toHaveValue('HAN Origin Shard')
  await modal.getByLabel('Silver per unit').fill('124000')
  await button(page, 'Save price').click()
  await expect(modal).toHaveCount(0)
  await go(page, from)
  await expect(price).toHaveText('124,000')
  await expect(price.locator('xpath=ancestor::tr').locator('td').nth(1)).toHaveText('—')
  await go(page, '/grind-tracker/custom-prices?drop=Unlisted%20drop')
  await expect(main(page)).toContainText('Custom prices')
  await expect(modal).toHaveCount(0)
})
