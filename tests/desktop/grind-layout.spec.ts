import { expect, test, type Page } from '@playwright/test'
import { button, dialog, go, isolate } from './steps'
import { newSession, exportCSV } from '../../src/features/grind/session'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))
const summary = '/grind-tracker/user/summary'
const tools = (page: Page) => page.getByRole('navigation', { name: 'Grind tools' })

async function layout(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  return page.evaluate(() => {
    const header = document.querySelector('.site-header')!
    const main = document.querySelector('main')!
    const title = getComputedStyle(main.querySelector('h1')!)
    return {
      links: Array.from(header.querySelectorAll('.cc-main-nav a'), (link) => [
        link.textContent,
        link.getAttribute('href'),
      ]),
      height: header.clientHeight,
      font: getComputedStyle(header).fontFamily,
      heading: [title.fontFamily, title.fontSize, title.fontWeight],
      gutter: main.getBoundingClientRect().left,
      width: main.clientWidth,
      padding: getComputedStyle(main).paddingTop,
      background: getComputedStyle(document.documentElement).backgroundColor,
    }
  })
}

test('the tracker and timer keep the site navigation, spacing, typography, footer and chosen accent', async ({
  page,
}) => {
  await go(page, '/settings?tab=preferences')
  await button(page, 'Choose site accent').click()
  await dialog(page).getByRole('radio', { name: 'Jade' }).click()
  await button(page, 'Apply accent').click()
  await expect(dialog(page)).toHaveCount(0)
  const expected = await layout(page)
  const mainNav = page.getByRole('navigation', { name: 'Main navigation' })
  const grind = mainNav.getByRole('link', { name: 'Grind Tracker' })
  await grind.click()
  await expect(page.getByRole('heading', { name: 'Grind Tracker', exact: true })).toBeVisible()
  expect(await layout(page)).toEqual(expected)
  await expect(grind).toHaveClass(/active/)
  await expect(button(page, 'Add')).toHaveCSS('background-color', 'rgb(114, 226, 185)')
  await expect(tools(page).getByRole('link', { name: 'Summary' })).toHaveCSS('color', 'rgb(114, 226, 185)')
  await expect(page.locator('.gt-scroll')).toHaveCSS('overflow-y', 'visible')
  await expect(page.locator('.cc-footer')).toBeVisible()
  await expect(tools(page).getByRole('link', { name: 'Grind timer' })).toHaveCount(0)
  await go(page, '/tools')
  await page.getByRole('link', { name: 'Archived tools', exact: true }).click()
  await page.getByRole('link', { name: /Grind Timer/ }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  expect(await layout(page)).toEqual(expected)
  await expect(grind).toHaveClass(/active/)
  await expect(page.locator('.cc-footer')).toBeVisible()
  await mainNav.getByRole('link', { name: 'Central Market' }).click()
  await expect(page).toHaveURL(/\/market$/)
  await expect(grind).not.toHaveClass(/active/)
})

test('the spot drawer and first-run favorites open the session editor and lead back to a real summary', async ({
  page,
}) => {
  await go(page, summary)
  await expect(page.locator('.gr-quick-log > a')).toHaveCount(3)
  await button(page, 'Browse spots').click()
  const search = dialog(page).getByLabel('Search for spot')
  await search.fill('zephyros castle')
  await search.press('Enter')
  await expect(dialog(page)).toHaveCount(0)
  await button(page, 'Add to favorites').click()
  await tools(page).getByRole('link', { name: 'Summary' }).click()
  await expect(page.locator('.gr-quick-log')).toContainText('Favorite spots')
  await page
    .locator('.gr-quick-log')
    .getByRole('link', { name: /Zephyros Castle/ })
    .click()
  await expect(dialog(page)).toHaveAccessibleName('Add Session · Zephyros Castle')
  await dialog(page).getByRole('textbox', { name: 'Quantity of Hardened Lava Chunk' }).fill('1000')
  await button(page, 'SAVE').click()
  await expect(dialog(page)).toHaveCount(0)
  await tools(page).getByRole('link', { name: 'Summary' }).click()
  await expect(page.locator('.gt-hero .gt-metric strong').nth(2)).toHaveText('1')
  await page.reload()
  await expect(page.locator('.gr-first-run')).toHaveCount(0)
  await expect(page.locator('.gt-hero .gt-metric strong').nth(2)).toHaveText('1')
})

test('narrow screens keep the tool menu, activity choices and analytics within the page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await go(page, summary)
  const row = {
    ...newSession('EU', 'pve', Date.now() - 34 * 86400000),
    spot: 'Zephyros Castle',
    seconds: 3600,
    silver: 1_300_000_000,
    className: 'Woosa',
    tracker: { spotId: '194' },
  }
  await button(page, 'Import CSV').click()
  await page
    .getByLabel('Import CSV (up to 6 MB)')
    .setInputFiles({ name: 'log.csv', mimeType: 'text/csv', buffer: Buffer.from(exportCSV([row])) })
  await button(page, 'Import 1 valid session').click()
  await expect(page.locator('.gt-hero')).toBeVisible()
  await button(page, 'Past 7 Days').click()
  await expect(page.getByText('No matching sessions')).toBeVisible()
  await button(page, 'Clear filters').click()
  await expect(page.locator('.gt-hero')).toBeVisible()
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 })
    await expect
      .poll(() =>
        page.evaluate(() => {
          const elements = [
            document.documentElement,
            ...document.querySelectorAll('.gr-nav,.gr-nav-row,.gt-mode-switch,.gt-tabs,.gt-hero'),
          ]
          return Math.max(...elements.map((e) => e.scrollWidth - e.clientWidth))
        }),
      )
      .toBeLessThan(2)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await tools(page).getByRole('button', { name: 'More' }).click()
  await expect(page.getByRole('menuitem', { name: 'Custom prices' })).toHaveCount(0)
  await page.getByRole('menuitem', { name: 'Insights' }).click()
  await expect(page.getByRole('heading', { name: 'Grind insights', exact: true })).toBeVisible()
  await tools(page).getByRole('button', { name: 'More' }).click()
  await expect(page.getByRole('menuitem', { name: 'Insights' })).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 768, height: 900 })
  await tools(page).getByRole('link', { name: 'Sessions' }).click()
  await expect(page.locator('.gr-history')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(768)
})

test('the timer, session history and spot drawer follow the selected tracker activity', async ({ page }) => {
  await go(page, summary)
  await page.getByRole('navigation', { name: 'Summary activities' }).getByRole('link', { name: 'Lifeskill' }).click()
  await tools(page).getByRole('link', { name: 'Sessions' }).click()
  await expect(page).toHaveURL(/user\/sessions\?mode=life$/)
  await go(page, '/grind-timer?mode=life')
  await expect(page).toHaveURL(/grind-timer\?mode=life$/)
  await tools(page).getByRole('link', { name: 'Sessions' }).click()
  await expect(page).toHaveURL(/user\/sessions\?mode=life$/)
  await button(page, 'Browse spots').click()
  await expect(dialog(page).getByRole('link', { name: 'Lifeskill', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await button(page, 'Close tracker navigation').click()
  await tools(page).getByRole('link', { name: 'Summary' }).click()
  await expect(page).toHaveURL(/user\/life\/summary$/)
})
