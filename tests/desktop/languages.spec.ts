import { test, expect } from '@playwright/test'
import { button, main, go, isolate } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))
test('menu language persists, supports localized tool search and stays separate from publisher feeds and market', async ({
  page,
}) => {
  await go(page, '/')
  await button(page, 'Navigation language, English').click()
  const choices = page.getByRole('menuitemradio')
  await expect(choices).toHaveCount(13)
  await page.getByRole('menuitemradio', { name: 'Deutsch' }).click()
  await expect(main(page).getByRole('heading', { name: 'Weltbosse' })).toBeVisible()
  await expect(page.getByRole('navigation').first()).toContainText('Zentralmarkt')
  await page.reload()
  await expect(button(page, 'Menüsprache, Deutsch')).toBeVisible()
  await expect(button(page, 'PC region, Europe')).toBeVisible()
  await page.keyboard.press('Control+k')
  const field = page.getByPlaceholder('Tools, Gegenstände und Guides suchen…')
  await field.fill('Ausrustungsplaner')
  await field.press('Enter')
  await expect(page).toHaveURL(/\/character\/default$/)
  await go(page, '/tools')
  const tools = page.getByPlaceholder('Tool, Gegenstand oder Aktivität suchen')
  await tools.fill('Zentralmarkt')
  await expect(main(page).locator('.tool-directory a')).toHaveCount(1)
  await tools.fill('Dressing Room')
  await expect(main(page).getByRole('link', { name: /Ankleidezimmer/ })).toBeVisible()
  await go(page, '/settings?tab=preferences')
  await expect(page.getByRole('combobox', { name: 'Sprache der Neuigkeiten' })).toHaveText('English')
  await page.getByRole('combobox', { name: 'Menüsprache' }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await expect(button(page, 'Navigation language, English')).toBeVisible()
})

test('all navigation languages fit the desktop header with every optional timer visible', async ({ page }) => {
  test.setTimeout(100000)
  await go(page, '/settings?tab=preferences')
  await page.getByRole('checkbox', { name: 'Edana’s Blessing' }).check()
  await page.getByRole('checkbox', { name: 'Golden Pig Cave' }).check()
  await go(page, '/')
  const switcher = page.locator('.cc-lang-trigger')
  await switcher.click()
  const choices = await page.getByRole('menuitemradio').allTextContents()
  await page.keyboard.press('Escape')
  expect(choices).toHaveLength(13)
  const problems: string[] = []
  for (const name of choices) {
    await switcher.click()
    await page.getByRole('menuitemradio', { name, exact: true }).click()
    await expect(page.locator('.cc-world-reports')).toBeVisible()
    for (const width of [1051, 1152, 1280, 1366, 1440, 1600]) {
      await page.setViewportSize({ width, height: 900 })
      const cuts = await page.evaluate(async () => {
        await document.fonts.ready
        const root = document.querySelector('header.site-header')!
        const nodes = Array.from(root.querySelectorAll('button,a')).filter((el) => el.getBoundingClientRect().width > 0)
        const offScreen = nodes.filter(
          (el) => el.getBoundingClientRect().right > innerWidth || el.getBoundingClientRect().left < 0,
        )
        const overlap = nodes.filter((el, i) => {
          const r = el.getBoundingClientRect()
          return nodes.slice(i + 1).some((next) => {
            const a = next.getBoundingClientRect()
            return a.left < r.right - 1 && a.right > r.left + 1 && a.top < r.bottom - 1 && a.bottom > r.top + 1
          })
        })
        return [...offScreen, ...overlap].map(
          (el) => el.getAttribute('aria-label') || el.textContent || el.className.toString(),
        )
      })
      if (cuts.length) problems.push(name + ' · ' + width + ' · ' + cuts.join(', '))
    }
  }
  expect(problems).toEqual([])
})

test('localized items survive global search, market favorites, alerts and mixed loot imports without changing region', async ({
  page,
}) => {
  await go(page, '/market')
  const change = async (name: string) => {
    await page.locator('.cc-lang-trigger').click()
    await page.getByRole('menuitemradio', { name, exact: true }).click()
  }
  const stone = page.locator('a.mk-item[href="/market/item/16001/0"]')
  await change('Deutsch')
  await go(page, '/market?q=Schwarzstein')
  await expect(stone).toContainText('Schwarzstein')
  await expect(stone).toHaveAttribute('title', 'Black Stone')
  await stone.click()
  await expect(main(page).getByRole('heading', { name: 'Schwarzstein', exact: true })).toBeVisible()
  await expect(main(page)).toContainText('Black Stone')
  await button(page, 'Add favorite').click()
  await go(page, '/market/favorites')
  await expect(stone).toContainText('Schwarzstein')
  await button(page, 'Create alert for Schwarzstein').click()
  await expect(page.getByRole('dialog')).toContainText('Schwarzstein')
  await page.keyboard.press('Escape')
  await change('English')
  await expect(stone).toContainText('Black Stone')
  await change('日本語')
  await page.keyboard.press('Control+k')
  const field = page.getByRole('dialog').getByRole('combobox')
  await field.fill('ブラックストーン')
  await page
    .getByRole('option', { name: /ブラックストーン [0-9]/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/market\/item\/16001\/0$/)
  await expect(button(page, 'Remove favorite')).toBeVisible()
  await change('Deutsch')
  await go(page, '/app')
  await button(page, 'Add item').click()
  await page.getByPlaceholder('Item name or ID').fill('Schwarzstein')
  await page
    .getByRole('option', { name: /Schwarzstein [0-9]/ })
    .first()
    .click()
  await button(page, 'Read log').click()
  await page.getByLabel('Loot text', { exact: true }).fill('Schwarzstein x2\nBlack Stone x4')
  await expect(page.getByRole('dialog').getByLabel('Quantity of Black Stone')).toHaveValue('6')
  await button(page, 'Add to loot').click()
  await expect(page.getByLabel('Quantity of Schwarzstein', { exact: true })).toHaveValue('7')
  await change('English')
  await expect(page.getByLabel('Quantity of Black Stone', { exact: true })).toHaveValue('7')
  await expect(button(page, 'PC region, Europe')).toBeVisible()
})
