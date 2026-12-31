import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { button, dialog, go, isolate, main, selectChoice } from './steps'

const root = '/character/default/'
const path = root + 'upgrade-path?bracket=aal'
const optimizer = root + 'gear-optimizer'
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })
const library = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('cronline:2:guest:gear.builds.v1')!).value)
const fit = async (page: Page, widths: number[]) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 840 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
}
// The site model imports JSON through the Vite loader. Use the same TS loader
// as the model suite so the fixture follows the real Sovereign template.
const fixture = () =>
  JSON.parse(
    execFileSync(
      process.execPath,
      [
        '--import',
        'tsx',
        '--input-type=module',
        '-e',
        "import {templateBuild} from './src/features/gear/build.ts';process.stdout.write(JSON.stringify(templateBuild('sovereign','first')))",
      ],
      { cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8' },
    ),
  )
async function equipped(page: Page) {
  await page.addInitScript((build) => {
    const seed = (name: string, value: unknown) => {
      const key = 'cronline:2:guest:' + name
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ value, version: 1, dirty: false }))
    }
    seed('gear.builds.v1', { active: build.id, builds: [build] })
    seed('enhance.lab.mode', 'example')
  }, fixture())
}
test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

test('Tracker activity switch and active navigation hide archived routes, all ten remain reachable', async ({
  page,
}) => {
  const paths = [
    '/grind-timer',
    ...[
      'combat-exp',
      'league',
      'class-popularity',
      'leaderboard',
      'custom-prices',
      'monster-ap-caps',
      'user/scrolls/summary',
      'user/dungeon/summary',
      'user/bosses/summary',
    ].map((p) => '/grind-tracker/' + p),
  ]
  await go(page, '/grind-tracker/user/summary')
  const activities = page.getByRole('navigation', { name: 'Summary activities' })
  await expect(activities.getByRole('link')).toHaveText(['Grinding', 'Lifeskill'])
  const nav = page.getByRole('navigation', { name: 'Grind tools' })
  await expect(nav.getByRole('link')).toHaveText([
    'Summary',
    'Sessions',
    'Insights',
    'Best grind spots',
    'Discover',
    'Grind tiers',
  ])
  for (const path of paths) await expect(main(page).locator('a[href="' + path + '"]')).toHaveCount(0)
  await go(page, '/tools')
  await expect(main(page).locator('a[href="/character/default/upgrade-path"]')).toHaveCount(1)
  await expect(main(page).locator('a[href="/enhancing-simulator/costs"]')).toHaveCount(0)
  for (const path of paths) await expect(main(page).locator('a[href="' + path + '"]')).toHaveCount(0)
  await main(page).getByRole('link', { name: 'Archived tools' }).click()
  await expect(page).toHaveURL(/tools\?view=archive/)
  for (const path of paths) await expect(main(page).locator('a[href="' + path + '"]')).toHaveCount(1)
  await main(page).locator('a[href="/grind-tracker/user/scrolls/summary"]').click()
  await expect(activities.getByRole('link', { name: 'Scrolls' })).toBeVisible()
  await main(page).getByRole('link', { name: 'Archived tools' }).click()
  await main(page).locator('a[href="/grind-tracker/custom-prices"]').click()
  await expect(main(page)).toContainText(/Custom prices/i)
  await fit(page, [1024, 390, 320])
})

test('Upgrade Path edits the real calculator, reprices the route and returns from failstacks with the build intact', async ({
  page,
}) => {
  await equipped(page)
  await go(page, path)
  const rows = page.locator('.ga-upgrades .ga-cost-row')
  const chosen = rows.filter({ hasText: '220 FS' }).first()
  await expect(chosen).toContainText('10.7870%')
  const original = await library(page)
  const total = page.locator('.ga-path-price')
  await expect(total).toHaveAttribute('title', /silver/)
  const before = await total.getAttribute('title')
  await chosen.click()
  await expect(page).toHaveURL(/upgrade-path\?.*slot=awake/)
  await expect(page.getByRole('combobox', { name: 'Planned equipment' })).toContainText('Sovereign Greatsword')
  await expect(page.getByRole('combobox', { name: 'Goal level' })).toContainText('PEN')
  await button(page, 'Edit PEN').click()
  await field(page, 'PEN total failstack').fill('375')
  await expect(dialog(page).getByRole('link', { name: /Build \+/ })).toContainText('Build +365')
  await page.keyboard.press('Escape')
  await expect(rows.filter({ hasText: '375 FS' }).first()).toContainText('18.0565%')
  await expect(total).not.toHaveAttribute('title', before!)
  const changed = await total.getAttribute('title')
  await button(page, 'Edit PEN').click()
  await dialog(page)
    .getByRole('link', { name: /Build \+/ })
    .click()
  await page.getByRole('link', { name: /Return to Upgrade Path/ }).click()
  await expect(page).toHaveURL(/upgrade-path\?.*item=sovereign-greatsword/)
  await expect(total).toHaveAttribute('title', changed!)
  await button(page, 'Back to upgrade steps').click()
  await expect(page.locator('#path-estimate')).toHaveCount(0)
  await page.reload()
  await expect(rows.filter({ hasText: '375 FS' }).first()).toBeVisible()
  await expect(total).toHaveAttribute('title', changed!)
  expect(await library(page)).toEqual(original)
})

test('The path supports ranges, per-level methods, materials and narrow screens without changing the route grades', async ({
  page,
}) => {
  await equipped(page)
  await go(page, path)
  await page.locator('.ga-upgrades .ga-cost-row').first().click()
  await selectChoice(page, 'Goal level', 'HEX')
  await expect(page).toHaveURL(/to=HEX/)
  await button(page, 'Edit HEX').click()
  await selectChoice(page, 'Method', 'Raw')
  await page.getByRole('checkbox', { name: 'Price to pity' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('#path-estimate')).toContainText('Raw')
  await fit(page, [1280, 1024, 390, 320])
  await button(page, 'Prices').click()
  await expect(page.getByRole('combobox', { name: 'Price source' })).toContainText('EU example')
  await button(page, 'Done').click()
  await button(page, 'Back to upgrade steps').click()
  await expect(page.locator('.ga-upgrades .ga-cost-row').first()).toHaveAccessibleName(/TET → PEN/)
  await expect(page.locator('.ga-upgrades .ga-cost-row').first()).toContainText('220 FS')
  expect((await library(page)).builds[0].gear.awake.level).toBe(4)
})

test('Gear Optimizer ranks permanent changes, switches AP metric, separates missing prices and saves a reviewed copy', async ({
  page,
}) => {
  await equipped(page)
  await go(page, optimizer)
  const list = page.getByRole('list', { name: 'Ranked upgrades' })
  const rows = list.locator('.go-option')
  await expect(tab(page, 'Silver per AP')).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: /AP against monsters/ })).toHaveAttribute('aria-selected', 'true')
  await expect(rows.first()).toHaveAttribute('data-best', 'true')
  await expect(rows.first().locator('.go-gain')).toContainText('+')
  await page.getByRole('tab', { name: /Total AP/ }).click()
  await selectChoice(page, 'Upgrade type', 'Reforge stone')
  await expect(rows.first()).toHaveAttribute('data-kind', 'Reforge')
  await button(page, 'Upgrade filters').click()
  await page.getByPlaceholder('Find an upgrade').fill('all ap')
  await expect(rows.first()).toContainText(/All AP/i)
  await button(page, 'Reset').click()
  await page.getByRole('button', { name: /View \d+ unpriced/ }).click()
  await expect(page.getByRole('list', { name: 'Unpriced upgrades' }).locator('.go-option').first()).toHaveAttribute(
    'data-best',
    'false',
  )
  await button(page, 'Back to priced upgrades').click()
  const original = await library(page)
  await rows.first().click()
  await expect(dialog(page)).toContainText('Silver / AP')
  await button(page, 'Save as copy').click()
  await expect.poll(async () => (await library(page)).builds.length).toBe(2)
  const saved = await library(page)
  expect(saved.active).not.toBe(original.active)
  expect(saved.builds.find((b: { id: string }) => b.id === original.active)).toEqual(original.builds[0])
  await page.reload()
  await expect(page.locator('.go-option').first()).toBeVisible()
  expect((await library(page)).active).toBe(saved.active)
})

test('Enhancement recommendations open the quoted slot and grades directly in Upgrade Path', async ({ page }) => {
  await equipped(page)
  await go(page, optimizer)
  await selectChoice(page, 'Upgrade type', 'Enhancement')
  const row = page.locator('.go-option[data-kind="Enhancement"]').first()
  await row.click()
  const amount = await dialog(page).locator('.go-review-stats b').first().innerText()
  const link = dialog(page).getByRole('link', { name: 'Review in Upgrade Path' })
  const query = new URL((await link.getAttribute('href'))!, 'http://localhost').searchParams
  await link.click()
  await expect(page.locator('#path-estimate')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Goal level' })).toContainText(query.get('to')!)
  await expect(page.locator('#path-estimate')).toContainText(amount)
})

test('Caps open a high-end spot with priced upgrades and a complete preset. Low zones stay out of both optimizer modes', async ({
  page,
}) => {
  await equipped(page)
  await go(page, root + 'pve/caps')
  const first = page.locator('.ga-zone-table tbody tr[data-readiness]').first()
  await expect(first).toContainText('Event Horizon')
  await first.locator('.ga-zone-line button[title]').click()
  await page.getByRole('link', { name: 'Optimize for this spot' }).click()
  await expect(tab(page, 'Grind spots')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.go-spot')).toHaveCount(50)
  await expect(page.locator('.go-spot-summary')).toContainText('Event Horizon')
  await expect(page.locator('.go-spot-summary')).toContainText('2,600')
  await expect(page.locator('.go-option').first()).toContainText('raw')
  // Saving the current target should not prevent a return link from opening its details.
  await page.locator('.go-spot-summary').getByRole('link', { name: 'AP caps' }).click()
  await expect(page.getByPlaceholder('Search for spot')).toHaveValue('Event Horizon')
  await expect(page.getByRole('combobox', { name: 'Monster zone' })).toContainText('Event Horizon')
  await page.getByRole('link', { name: 'Optimize for this spot' }).click()
  await page.getByPlaceholder('Find a grind spot').fill('Protty')
  await expect(page.locator('.go-spot')).toHaveCount(0)
  await page.getByPlaceholder('Find a grind spot').fill('Zephyros Castle')
  await page.locator('.go-spot').first().click()
  await expect(page.locator('.go-spot-summary')).toContainText('Zephyros Castle')
  await tab(page, 'Silver per AP').click()
  await tab(page, 'Grind spots').click()
  await expect(page.locator('.go-spot-summary')).toContainText('Zephyros Castle')
  await tab(page, 'Optimize loadout').click()
  await button(page, 'Optimize preset').click()
  await expect(button(page, 'Save as copy')).toBeVisible({ timeout: 24000 })
  await tab(page, 'Advanced').click()
  await page.getByRole('combobox', { name: 'Monster zone' }).click()
  await expect(page.getByRole('option', { name: 'Event Horizon' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Protty Cave' })).toHaveCount(0)
})

test('Mobile spot choice closes the list and keeps both review actions accessible', async ({ page }) => {
  await equipped(page)
  await go(page, optimizer + '?zone=Event+Horizon')
  await expect(page.locator('.go-option').first()).toBeVisible()
  await fit(page, [1440, 1024, 940, 390, 320])
  await button(page, 'Compare all grind spots').click()
  await page.getByPlaceholder('Find a grind spot').fill('Zephyros Castle')
  await page.locator('.go-spot').first().click()
  await expect(page.locator('.go-spot')).toHaveCount(0)
  await expect(page.locator('.go-spot-summary')).toContainText('Zephyros Castle')
  await page.locator('.go-option').first().click()
  await expect(button(page, 'Save as copy')).toBeInViewport()
  await expect(button(page, 'Apply change')).toBeInViewport()
  await button(page, 'Apply change').click()
  await expect(dialog(page)).toHaveCount(0)
  await expect.poll(async () => (await library(page)).builds.length).toBe(1)
})

test('The bottom menu owns the four comparison views and Brackets while AP Caps stays in the rail', async ({
  page,
}) => {
  await go(page, root + 'gear-optimizer')
  const views = ['Compare stats', 'Compare silver', 'PvE Damage Calculator', 'PvP Damage Calculator', 'Brackets']
  for (const name of views) await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Monster Zone AP Caps', exact: true })).toBeVisible()
  await button(page, 'More gear tools').click()
  for (const name of views) await expect(page.getByRole('menuitem', { name, exact: true })).toBeVisible()
  await page.getByRole('menuitem', { name: 'Brackets', exact: true }).click()
  await expect(page).toHaveURL(/\/character\/default\/brackets$/)
})

test('A direct link scrolls the spot list to the selected high-end area and shows the cheapest threshold separately', async ({
  page,
}) => {
  await equipped(page)
  await go(page, optimizer + '?zone=Honglim+Base')
  const selected = page.locator('.go-spot[aria-pressed=true]')
  await expect(selected).toBeInViewport()
  await expect(selected).toContainText('Honglim Base')
  await expect(page.locator('.go-spot-summary')).toContainText('above softcap')
  await expect(page.locator('.go-threshold')).toHaveCount(0)
  await expect(page.locator('.go-option').first()).toBeVisible()
  await page.getByRole('combobox', { name: 'Grind spot' }).click()
  await page.getByRole('option', { name: /^City of the Dead/ }).click()
  await expect(page.locator('.go-spot-summary')).toContainText('City of the Dead')
  const reach = page.locator('.go-threshold')
  await expect(reach).toContainText('Cheapest to reach softcap')
  await reach.click()
  await expect(dialog(page)).toContainText('1,295 softcap')
  await expect(dialog(page)).toContainText('AP against City of the Dead')
})
