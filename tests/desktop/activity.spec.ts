import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { button, dialog, main, go, isolate, selectChoice } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

async function place(page: Page, heading: string, name: string) {
  await button(page, heading).click()
  await page.getByRole('combobox', { name: heading, exact: true }).fill(name)
  await page
    .getByRole('option', { name: new RegExp('^' + name) })
    .first()
    .click()
}
async function backup(page: Page) {
  await go(page, '/settings')
  const ready = page.waitForEvent('download')
  await button(page, 'Export backup').click()
  const file = await ready
  return JSON.parse(await readFile(await file.path(), 'utf8')).data
}
const activity = (page: Page, name: string) => main(page).getByRole('tab', { name, exact: true })
const minutes = (page: Page) => page.getByLabel('Manual minutes')
test('all five activity drafts remain separate and the life skill journal saves mastery, costs and energy', async ({
  page,
}) => {
  await go(page, '/app')
  await place(page, 'Grind spot', 'Tshira Ruins')
  await minutes(page).fill('37')
  for (const [type, field, spot] of [
    ['Scrolls', 'Summon scroll', 'Cartian Spell'],
    ['Dungeons', 'Dungeon', 'Atoraxxion · Sycrakea'],
    ['Bosses', 'Boss', 'Blue Whale'],
  ]) {
    await activity(page, type).click()
    await place(page, field, spot)
    await minutes(page).fill('10')
  }
  await activity(page, 'Life skills').click()
  await selectChoice(page, 'Life skill', 'Fishing')
  await place(page, 'Route or activity', 'Velia')
  await page.getByLabel('Mastery', { exact: true }).fill('1440')
  await page.getByLabel('Energy spent').fill('320')
  await page.getByLabel('Agris used').fill('700')
  await page.getByLabel('Drop rate (%)').fill('82.75')
  await minutes(page).fill('45')
  await page.locator('.cr-trash').getByLabel('Quantity').fill('130')
  await page.locator('.cr-trash').getByRole('spinbutton').last().fill('50000')
  await selectChoice(page, 'Life skill', 'Cooking')
  await expect(dialog(page)).toContainText('clears the route')
  await button(page, 'Cancel').click()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Life skill', exact: true })).toHaveText('Fishing')
  await expect(page.getByLabel('Mastery', { exact: true })).toHaveValue('1440')
  await activity(page, 'Grinding').click()
  await expect(minutes(page)).toHaveValue('37')
  await expect(button(page, 'Grind spot')).toContainText('Tshira Ruins')
  await activity(page, 'Life skills').click()
  await button(page, 'Save session').click()
  await expect(dialog(page)).toContainText('6,500,000')
  await expect(dialog(page)).toContainText('1,440 / 320')
  await button(page, 'Save to journal').click()
  await expect(page.getByLabel('Energy spent')).toHaveValue('')
  await expect(page.getByLabel('Mastery', { exact: true })).toHaveValue('1440')
  await activity(page, 'Bosses').click()
  await expect(button(page, 'Boss')).toContainText('Blue Whale')
  await button(page, 'Save session').click()
  await expect(dialog(page)).toContainText('Bosses')
  await button(page, 'Save to journal').click()
  const data = await backup(page)
  expect(data['companion.draft.EU'].seconds).toBe(2220)
  expect(data['companion.draft.EU.scrolls'].spot).toBe('Cartian Spell')
  expect(data['companion.draft.EU.dungeon'].spot).toBe('Atoraxxion · Sycrakea')
  expect(data['companion.draft.EU.life'].life.energy).toBe(0)
  const sessions = [1, 2, 3, 4].flatMap((n) => data['grind.sessions.' + n] ?? [])
  expect(sessions).toHaveLength(2)
  expect(sessions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        mode: 'life',
        spot: 'Velia',
        mastery: 1440,
        energy: 320,
        agris: 700,
        dropRate: 82.75,
        skill: 'Fishing',
        seconds: 2700,
        trash: 130,
        price: 50000,
      }),
      expect.objectContaining({ mode: 'bosses', spot: 'Blue Whale', seconds: 600 }),
    ]),
  )
})

test('timer follows life presets and region boundaries between tracker, companion and compact view', async ({
  page,
}) => {
  const preset = {
    id: 'beer-craft',
    region: 'EU',
    name: 'Heidel beer',
    skill: 'Cooking',
    spot: 'Beer',
    character: 'Morning',
    className: 'Witch',
    seconds: 1200,
    mastery: 830,
    price: 1000,
    drops: [],
  }
  const input = { version: 1, exportedAt: new Date().toISOString(), data: { 'grind.lifePresets': [preset] } }
  await go(page, '/settings')
  await page
    .locator('main input[type=file]')
    .setInputFiles({ name: 'life.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(input)) })
  await button(page, 'Restore 1 record').click()
  await go(page, '/app')
  await activity(page, 'Life skills').click()
  await selectChoice(page, 'Apply a life skill preset', 'Heidel beer')
  await button(page, 'Apply preset').click()
  await expect(button(page, 'Route or activity')).toContainText('Beer')
  await expect(minutes(page)).toHaveValue('20')
  await button(page, 'Resume').click()
  await expect(activity(page, 'Grinding')).toBeDisabled()
  await go(page, '/grind-timer')
  await expect(main(page)).toContainText('Beer')
  await button(page, 'Pause').click()
  await button(page, 'PC region, Europe').click()
  await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
  await expect(main(page)).toContainText('This timer belongs to PC EU')
  await go(page, '/app')
  await expect(main(page)).toContainText('timer is on PC EU')
  await expect(button(page, 'Save session')).toBeDisabled()
  await button(page, 'PC region, North America').click()
  await page.getByRole('menuitemradio', { name: 'EU Europe' }).click()
  await go(page, '/app?compact=1')
  await expect(page.getByRole('combobox', { name: 'Session type' })).toContainText('Life skills')
  await expect(page.getByLabel('Mastery', { exact: true })).toHaveValue('830')
  await button(page, 'Save session').click()
  await button(page, 'Save to journal').click()
  const data = await backup(page)
  expect(data['grind.sessions.1'][0]).toMatchObject({
    mode: 'life',
    skill: 'Cooking',
    character: 'Morning',
    spot: 'Beer',
    region: 'EU',
    mastery: 830,
  })
  expect(data['grind.sessions.1'][0].seconds).toBeGreaterThanOrEqual(1200)
})

test('companion takes over an existing dungeon timer with the correct activity', async ({ page }) => {
  await go(page, '/grind-timer?mode=dungeon')
  await button(page, 'Start timer').click()
  await go(page, '/app')
  await expect(activity(page, 'Dungeons')).toHaveAttribute('aria-selected', 'true')
  await place(page, 'Dungeon', 'Atoraxxion · Orzekea')
  await expect(activity(page, 'Scrolls')).toBeDisabled()
  await expect(main(page).getByRole('timer')).not.toHaveText('00:00:00')
  await button(page, 'Pause').click()
  await button(page, 'Save session').click()
  await expect(dialog(page)).toContainText('Atoraxxion · Orzekea')
  await button(page, 'Save to journal').click()
  await expect(activity(page, 'Scrolls')).toBeEnabled()
})

test('timer review imports the active draft, detects a newer edit in another tab, then clears only the saved run', async ({
  page,
  baseURL,
}) => {
  await go(page, '/app')
  await place(page, 'Grind spot', 'Tshira Ruins')
  await minutes(page).fill('37')
  const quantity = page.locator('.cr-trash').getByLabel('Quantity')
  await quantity.fill('1000')
  await button(page, 'Character, costs & tax').click()
  await page.getByLabel('Character', { exact: true }).fill('Evening')
  await page.getByLabel('Session notes').fill('Route one\nSecond lap')
  await page.getByLabel('Expenses').fill('1000')
  await button(page, 'Resume').click()
  await button(page, 'Pause').click()
  const timer = await page.context().newPage()
  await isolate(timer, baseURL)
  await go(timer, '/grind-timer')
  const toggle = timer.getByRole('switch', { name: 'Include Companion draft' })
  await expect(toggle).toBeChecked()
  await expect(main(timer)).toContainText('8,819,000 net silver')
  await button(timer, 'Log session').click()
  const modal = dialog(timer)
  await expect(modal).toContainText('From Companion')
  await expect(modal.getByLabel('Trash quantity')).toHaveValue('1000')
  await expect(modal.getByLabel('Notes', { exact: true })).toHaveValue('Route one\nSecond lap')
  await expect(modal.getByLabel('Minutes', { exact: true })).toHaveValue('37')
  await expect(modal.getByLabel('Extra costs')).toHaveValue('1000')
  await quantity.fill('1350')
  await expect(timer.locator('.gr-clock-import')).toContainText('11,906,000 net silver')
  await button(timer, 'Save session').click()
  await expect(
    timer.getByText('The timer or Companion draft changed. Reopen Log session to review the latest values.'),
  ).toBeAttached()
  await expect(modal).toBeVisible()
  await button(timer, 'Cancel').click()
  await expect(toggle).toBeChecked()
  await toggle.uncheck()
  await button(timer, 'Log session').click()
  await expect(modal.getByLabel('Trash quantity')).toHaveValue('')
  await button(timer, 'Cancel').click()
  await toggle.check()
  await button(timer, 'Log session').click()
  await expect(modal.getByLabel('Trash quantity')).toHaveValue('1350')
  await button(timer, 'Save session').click()
  await expect(timer).toHaveURL(/user\/sessions\?mode=pve/)
  await expect(quantity).toHaveValue('')
  await expect(button(page, 'Start timer')).toBeEnabled()
  await expect(page.getByLabel('Character', { exact: true })).toHaveValue('Evening')
  await timer.close()
  const data = await backup(page)
  const runs = [1, 2, 3, 4].flatMap((n) => data['grind.sessions.' + n] ?? [])
  expect(runs).toHaveLength(1)
  expect(runs[0]).toMatchObject({
    character: 'Evening',
    spot: 'Tshira Ruins',
    trash: 1350,
    costs: 1000,
    notes: 'Route one\nSecond lap',
  })
  expect(data['companion.draft.EU'].runId).toBeUndefined()
})

test('resetting time leaves the old draft unselected and switching spots will not import it', async ({ page }) => {
  await go(page, '/app')
  await place(page, 'Grind spot', 'Tshira Ruins')
  await minutes(page).fill('20')
  await page.locator('.cr-trash').getByLabel('Quantity').fill('500')
  await button(page, 'Resume').click()
  await go(page, '/grind-timer')
  await button(page, 'Reset timer').click()
  await dialog(page).getByRole('button', { name: 'Reset timer' }).click()
  await button(page, 'Start timer').click()
  await expect(page.getByRole('switch', { name: 'Include Companion draft' })).not.toBeChecked()
  await expect(button(page, 'Log session')).toBeEnabled()
  await button(page, 'Reset timer').click()
  await dialog(page).getByRole('button', { name: 'Reset timer' }).click()
  await go(page, '/grind-timer?spot=Aphrodon+Temple')
  await button(page, 'Start timer').click()
  await expect(main(page)).toContainText('Your Companion draft is for another location.')
  await expect(page.getByRole('switch', { name: 'Include Companion draft' })).toHaveCount(0)
  await button(page, 'Log session').click()
  await expect(dialog(page).getByLabel('Trash quantity')).toHaveValue('')
  await button(page, 'Cancel').click()
  await go(page, '/app')
  await expect(page.locator('.cr-trash').getByLabel('Quantity')).toHaveValue('500')
})

test('unfinished runs survive reload, stay out of journal totals and resume without a clock jump', async ({ page }) => {
  await go(page, '/app')
  await place(page, 'Grind spot', 'Tshira Ruins')
  await minutes(page).fill('37')
  const quantity = page.locator('.cr-trash').getByLabel('Quantity')
  await quantity.fill('1000')
  await button(page, 'Resume').click()
  await button(page, 'Unfinished runs').click()
  await button(page, 'Save for later').click()
  await expect(button(page, 'Unfinished runs')).toContainText('1')
  await expect(button(page, 'Start timer')).toBeEnabled()
  await expect(quantity).toHaveValue('')
  await page.reload()
  await quantity.fill('25')
  await button(page, 'Unfinished runs').click()
  await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(dialog(page)).toContainText('Save or clear the current draft')
  await page.keyboard.press('Escape')
  await quantity.fill('0')
  await activity(page, 'Life skills').click()
  await selectChoice(page, 'Life skill', 'Cooking')
  await minutes(page).fill('12')
  await button(page, 'Unfinished runs').click()
  await button(page, 'Save for later').click()
  const held = await backup(page)
  expect(held['companion.unfinished.EU']).toHaveLength(2)
  expect(held['grind.sessions.1']).toBeUndefined()
  await go(page, '/grind-tracker/user/sessions')
  await page.getByRole('link', { name: 'Unfinished runs · 2' }).click()
  await expect(dialog(page)).toContainText('Tshira Ruins')
  const card = dialog(page).locator('.cr-held-run').filter({ hasText: 'Tshira Ruins' })
  await card.getByRole('button', { name: 'Restore', exact: true }).click()
  await button(page, 'Open paused').click()
  await expect(button(page, 'Resume')).toBeVisible()
  await expect(activity(page, 'Grinding')).toHaveAttribute('aria-selected', 'true')
  await expect(quantity).toHaveValue('1000')
  await expect(main(page).getByRole('timer')).toHaveText(/^00:37:0\d$/)
  await button(page, 'Save session').click()
  await expect(dialog(page)).toContainText('8,820,000')
  await button(page, 'Save to journal').click()
  await button(page, 'Unfinished runs').click()
  await button(page, 'Restore').click()
  await button(page, 'Resume timer').click()
  await expect(button(page, 'Pause')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Life skill', exact: true })).toHaveText('Cooking')
  await expect(main(page).getByRole('timer')).toHaveText(/^00:12:0\d$/)
  await button(page, 'Pause').click()
  const result = await backup(page)
  expect(result['companion.unfinished.EU']).toEqual([])
  expect(result['grind.sessions.1']).toHaveLength(1)
  expect(result['grind.sessions.1'][0]).toMatchObject({ trash: 1000, spot: 'Tshira Ruins', mode: 'pve' })
})

test('interrupted local moves roll back the destination before resetting a timer', async ({ page }) => {
  await go(page, '/app')
  await minutes(page).fill('42')
  await button(page, 'Resume').click()
  await button(page, 'Pause').click()
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    let blocked = true
    Storage.prototype.setItem = function (key, value) {
      if (blocked && key.endsWith('grind.timer.v1')) {
        blocked = false
        throw new DOMException('Full', 'QuotaExceededError')
      }
      return write.call(this, key, value)
    }
  })
  await button(page, 'Unfinished runs').click()
  await button(page, 'Save for later').click()
  await expect(page.getByText(/Unable to move this draft/)).toBeAttached()
  await expect(dialog(page)).toContainText('No other unfinished runs.')
  await page.reload()
  await expect(button(page, 'Resume')).toBeEnabled()
  await expect(main(page).getByRole('timer')).toHaveText(/^00:42:0\d$/)
  await button(page, 'Unfinished runs').click()
  await expect(dialog(page)).toContainText('No other unfinished runs.')
  await button(page, 'Save for later').click()
  await button(page, 'Unfinished runs').click()
  await button(page, 'Remove Grinding').click()
  await button(page, 'Cancel').click()
  await expect(button(page, 'Restore')).toBeVisible()
  await button(page, 'Remove Grinding').click()
  await button(page, 'Remove run').click()
  await expect(dialog(page)).toContainText('When you have a draft')
})
