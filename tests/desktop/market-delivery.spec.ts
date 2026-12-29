import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { button, dialog, go, isolate, register, selectChoice } from './steps'

test('Discord delivery requires a region opt-in, keeps the PC market unchanged and makes reminders explicit', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await register(page)
  const { profile } = await (await page.request.get('/api/session')).json()
  const eventId = randomUUID(),
    now = Date.now()
  const event = {
    eventId,
    rule: { id: 16001, sid: 0, name: 'Black Stone', kind: 'priceBelow', target: 100000 },
    match: { at: now, value: 92000, lastSoldTime: now - 5 * 60000 },
    sentAt: now,
    remindAt: null as number | null,
  }
  let enabled = false,
    available = true
  const actions: string[] = []
  await page.route('**/api/market-delivery/**', async (route) => {
    const req = route.request()
    const { pathname } = new URL(req.url())
    if (req.method() !== 'GET') {
      const body = req.postDataJSON()
      expect(body.userId).toBe(profile.id)
      if (pathname.endsWith('/NA')) {
        enabled = body.confirm === 'enable'
        actions.push(body.confirm)
      } else {
        expect(pathname).toBe('/api/market-delivery/NA/reminders/' + eventId)
        event.remindAt = body.minutes ? now + body.minutes * 60000 : null
        actions.push('remind ' + body.minutes)
      }
    }
    await route.fulfill({
      json: {
        userId: profile.id,
        linked: true,
        available,
        regions: enabled ? [{ region: 'NA', checkedAt: now, lastSent: now, problem: null }] : [],
        matches: enabled && pathname.includes('/NA') ? [event] : [],
      },
    })
  })
  await go(page, '/market-alerts')
  await button(page, 'Discord alerts').click()
  await selectChoice(page, 'Discord delivery region', 'PC NA · North America')
  await expect(button(page, 'Enable Discord delivery')).toBeDisabled()
  await dialog(page).getByRole('checkbox', { name: 'Send me Discord alerts for PC NA' }).check()
  expect(actions).toEqual([])
  await button(page, 'Enable Discord delivery').click()
  await expect(dialog(page)).toContainText('Delivery on · PC NA')
  await expect(dialog(page)).toContainText('Last sale')
  await expect(dialog(page).getByRole('link', { name: 'Black Stone' })).toHaveCount(0)
  expect(actions).toEqual(['enable'])
  const link = '/market-alerts?delivery=NA&remind=' + eventId
  await go(page, link)
  await expect(dialog(page).locator('[data-selected=true]')).toContainText('Black Stone')
  expect(actions).toEqual(['enable'])
  await button(page, 'Remind me · Black Stone').click()
  await page.getByRole('menuitem', { name: '15 minutes', exact: true }).click()
  await expect(dialog(page)).toContainText('Discord reminder ·')
  if (process.env.CRONLINE_TEST_EXPORTS)
    await page.screenshot({ path: process.env.CRONLINE_TEST_EXPORTS + '/discord-reminder.png' })
  await button(page, 'Remind me · Black Stone').click()
  await page.getByRole('menuitem', { name: 'Cancel reminder' }).click()
  await expect(dialog(page)).not.toContainText('Discord reminder ·')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(button(page, 'PC region, Europe')).toBeVisible()
  await go(page, '/market-alerts?delivery=NA&remind=' + randomUUID())
  await expect(dialog(page)).toContainText('This message has expired')
  available = false
  await button(page, 'Refresh').click()
  await expect(dialog(page)).toContainText('Discord delivery is off on this server')
  await button(page, 'Turn off Discord alerts for NA').click()
  await expect(button(page, 'Turn off Discord alerts for NA')).toHaveCount(0)
  expect(actions).toEqual(['enable', 'remind 15', 'remind 0', 'disable'])
})

test('an unconfigured site has working browser alerts and no inactive Discord settings', async ({ page, baseURL }) => {
  await isolate(page, baseURL)
  await go(page, '/market-alerts?delivery=EU')
  await expect(dialog(page)).toContainText('Discord delivery is off on this server')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(button(page, 'Discord alerts')).toHaveCount(0)
  await button(page, 'New alert').click()
  await expect(dialog(page)).toContainText('New market alert')
})
