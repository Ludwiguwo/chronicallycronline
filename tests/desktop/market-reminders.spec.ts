import { test, expect, type Page } from '@playwright/test'
import { button, main, go, isolate, selectChoice } from './steps'

const start = Date.UTC(2026, 11, 29, 13, 30)
const rule = {
  id: 16001,
  name: 'Black Stone',
  uid: 'market-reminder-test',
  sid: 0,
  kind: 'priceBelow',
  target: 100000,
  enabled: true,
}
const sample = {
  id: 16001,
  name: 'Black Stone',
  sid: 0,
  basePrice: 92000,
  totalTrades: 380,
  currentStock: 18,
  lastSoldTime: start - 300000,
}
const key = 'cronline:2:guest:market.alerts.EU'
async function seed(page: Page, locale = 'en-US') {
  await page.clock.setFixedTime(new Date(start))
  await page.addInitScript(
    ({ key, rule, locale }) => {
      if (localStorage.getItem(key)) return
      const store = (key: string, value: unknown) =>
        localStorage.setItem(key, JSON.stringify({ value, version: 0, dirty: false }))
      store(key, [rule])
      store('cronline:2:guest:navigation.locale', locale)
    },
    { key, rule, locale },
  )
}
const advance = async (page: Page, minutes: number) => {
  await page.clock.setFixedTime(new Date(start + minutes * 60_000))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}
const reminder = (page: Page) => page.locator('.mk-reminder time')
const notifications = (page: Page) => page.locator('[data-sonner-toast]')
const stored = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).value[0], key)

test('a saved match repeats in the selected language on another page without using a stale quote as an update', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await seed(page, 'de-DE')
  let stale = false
  await page.route('**/api/market/variants?*', (route) =>
    route.fulfill({
      json: {
        data: [{ ...sample, basePrice: stale ? 66000 : 92000 }],
        source: 'Test',
        asOf: stale ? start + 1000 : start,
        stale,
      },
    }),
  )
  await go(page, '/guides')
  const hit = notifications(page).filter({ hasText: 'EU · Schwarzstein' })
  await expect(hit).toContainText('92.000 Silber')
  await expect(hit).toContainText('Letzter Verkauf')
  await expect
    .poll(() =>
      hit.evaluate((el) => {
        const box = el.querySelector('[data-content]')!.getBoundingClientRect()
        return [...el.querySelectorAll('[data-button]')].every(
          (button) => button.getBoundingClientRect().top >= box.bottom - 1,
        )
      }),
    )
    .toBe(true)
  await hit.getByRole('button', { name: 'Erinnern · 15 min' }).click()
  expect((await stored(page)).reminder.dueAt).toBe(start + 15 * 60_000)
  stale = true
  await go(page, '/market-alerts')
  await expect(main(page)).toContainText('Saved quotes won’t trigger alerts')
  await expect(page.locator('.mk-hit')).toContainText('92.000 Silber')
  await expect(reminder(page)).toHaveAttribute('datetime', new Date(start + 15 * 60000).toISOString())
  await button(page, 'Erinnern · Schwarzstein').click()
  await page.getByRole('menuitem', { name: '5 Minuten', exact: true }).click()
  await expect(reminder(page)).toHaveAttribute('datetime', new Date(start + 5 * 60000).toISOString())
  await page.reload()
  await expect(reminder(page)).toBeVisible()
  await go(page, '/tools')
  await advance(page, 6)
  const repeat = notifications(page).filter({ hasText: 'Erinnerung · EU · Schwarzstein' })
  await expect(repeat).toContainText('92.000 Silber')
  await expect(repeat).not.toContainText('66.000')
  await advance(page, 7)
  expect((await stored(page)).reminder).toBeUndefined()
  await page.reload()
  await expect(main(page).locator('h1')).toBeVisible()
  await expect(notifications(page).filter({ hasText: 'Erinnerung · EU' })).toHaveCount(0)
})

test('stale and wrong-enhancement checks stay silent and cancellation, clearing and pause remove reminders', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await seed(page)
  let mode = 'stale'
  await page.route('**/api/market/variants?*', (route) =>
    route.fulfill({
      json: {
        data: [{ ...sample, sid: mode === 'wrong' ? 2 : 0 }],
        source: 'Test',
        asOf: start,
        stale: mode === 'stale',
      },
    }),
  )
  await go(page, '/market-alerts')
  await expect(main(page)).toContainText('Saved quotes won’t trigger alerts')
  await expect(main(page).locator('.mk-hit')).toHaveCount(0)
  mode = 'wrong'
  const check = button(page, 'Check now')
  await check.click()
  await expect(main(page)).not.toContainText('Saved quotes won’t trigger alerts')
  await expect(main(page).locator('.mk-hit')).toHaveCount(0)
  mode = 'ok'
  await check.click()
  const menu = button(page, 'Remind me · Black Stone')
  await expect(menu).toBeVisible()
  await expect(main(page).locator('.mk-hit')).toContainText('Last sale')
  async function schedule() {
    await menu.click()
    await page.getByRole('menuitem', { name: '1 hour', exact: true }).click()
    await expect(reminder(page)).toBeVisible()
  }
  await schedule()
  if (process.env.CRONLINE_TEST_EXPORTS)
    await page.screenshot({ path: process.env.CRONLINE_TEST_EXPORTS + '/market-reminder.png' })
  await menu.click()
  await page.getByRole('menuitem', { name: 'Cancel reminder' }).click()
  await expect(reminder(page)).toHaveCount(0)
  await schedule()
  await selectChoice(page, 'Alert status', 'Reminders')
  await expect(page.locator('.mk-hit')).toHaveCount(1)
  await page.getByRole('switch', { name: 'Monitor Black Stone' }).click()
  await expect(main(page)).toContainText('No matching alerts')
  expect((await stored(page)).reminder).toBeUndefined()
  await button(page, 'Reset filters').click()
  await page.getByRole('switch', { name: 'Monitor Black Stone' }).click()
  await schedule()
  await button(page, 'Clear matches').click()
  await expect(main(page).locator('.mk-hit')).toHaveCount(0)
  expect((await stored(page)).reminder).toBeUndefined()
  await advance(page, 62)
  await expect(notifications(page).filter({ hasText: 'Reminder · EU' })).toHaveCount(0)
})

test('two tabs deliver a due reminder only once and a different region does not consume it', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await seed(page)
  await page.route('**/api/market/variants?*', (route) =>
    route.fulfill({ json: { data: [sample], asOf: start, source: 'Test', stale: false } }),
  )
  await go(page, '/market-alerts')
  await button(page, 'Remind me · Black Stone').click()
  await page.getByRole('menuitem', { name: '5 minutes', exact: true }).click()
  await expect(reminder(page)).toBeVisible()
  await button(page, 'PC region, Europe').click()
  await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
  await expect(main(page)).toContainText('No alerts in this region')
  await advance(page, 6)
  expect((await stored(page)).reminder.value).toBe(92000)
  const other = await page.context().newPage()
  await isolate(other, baseURL)
  try {
    await go(other, '/guides')
    await button(page, 'PC region, North America').click()
    await page.getByRole('menuitemradio', { name: 'EU Europe' }).click()
    await expect(button(other, 'PC region, Europe')).toBeVisible()
    const counts = () =>
      Promise.all([page, other].map((p) => notifications(p).filter({ hasText: 'Reminder · EU · Black Stone' }).count()))
    await expect.poll(async () => (await counts()).reduce((a, b) => a + b, 0)).toBe(1)
    await advance(page, 7)
    await expect.poll(async () => (await stored(other)).reminder).toBeUndefined()
    expect((await counts()).reduce((a, b) => a + b, 0)).toBe(1)
  } finally {
    await other.close()
  }
})
