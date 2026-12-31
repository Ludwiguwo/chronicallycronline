import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import { button, dialog, go, isolate, main, register, selectChoice } from './steps'

const root = '/enhancing-simulator/'
const bench = root + 'workshop'
const costs = root + 'costs/sovereign-0?from=SEP&to=NOV&item=sovereign-longsword'
const field = (p: Page, name: string) => p.getByRole('textbox', { name, exact: true })
const click = (p: Page, name: string) => button(p, name).click()
const example = async (p: Page) => {
  await click(p, 'Prices')
  await selectChoice(p, 'Price source', 'EU example · 30 Dec 2026')
  await click(p, 'Done')
}
async function add(p: Page, item = 'Sovereign Longsword', grade = 'SEP') {
  await click(p, 'Add item')
  await p.getByPlaceholder('Search equipment, weapon or class').fill(item)
  await selectChoice(p, 'Starting grade for ' + item, grade)
  await click(p, 'Add ' + item)
}
async function fit(p: Page, widths: number[]) {
  for (const width of widths) {
    await p.setViewportSize({ width, height: 900 })
    await expect.poll(() => p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
  }
}

test.beforeEach(({ page, baseURL }) => isolate(page, baseURL))
test('Workshop logs real taps, shares recommendations and recovers archived results on mobile', async ({ page }) => {
  await go(page, bench)
  await example(page)
  await add(page)
  await field(page, 'OCT actual FS').fill('320')
  await click(page, 'OCT +Fail')
  await click(page, 'OCT +Success')
  await expect(field(page, 'OCT attempts')).toHaveValue('2')
  await expect(main(page)).toContainText('3.55%')
  await expect(main(page)).toContainText('Top 7%')
  await expect(main(page)).toContainText('13.64B')
  await click(page, 'Breakdown')
  await expect(dialog(page)).toContainText('5–48')
  await page.keyboard.press('Escape')
  await fit(page, [1440, 1280, 768, 390, 360])
  await selectChoice(page, 'NOV outcome', 'Pitied')
  await expect(field(page, 'NOV attempts')).toHaveValue('166')
  await expect(field(page, 'NOV attempts')).toBeDisabled()
  await selectChoice(page, 'NOV outcome', 'Repeated')
  await expect(field(page, 'NOV pities')).toHaveValue('1')
  await field(page, 'NOV successes').fill('2')
  await click(page, 'Edit OCT recommendation')
  await field(page, 'OCT total failstack').fill('367')
  await page.keyboard.press('Escape')
  await click(page, 'Archive Sovereign Longsword')
  await page.reload()
  await expect(button(page, 'Past enhancements (1)')).toHaveAttribute('aria-expanded', 'true')
  await click(page, 'Reopen Sovereign Longsword')
  await expect(field(page, 'OCT actual FS')).toHaveValue('320')
  await expect(field(page, 'NOV successes')).toHaveValue('2')
  await go(page, costs)
  await expect(button(page, '367 FS')).toBeVisible()
  await click(page, 'Edit OCT')
  await click(page, 'Reset level')
  await page.keyboard.press('Escape')
  await expect(button(page, '367 FS')).toHaveCount(0)
  await go(page, bench)
  await expect(field(page, 'OCT actual FS')).toHaveValue('320')
  await expect(field(page, 'OCT attempts')).toHaveValue('2')
})

test('Cost range transfers, selected grade and plan review preserve the ladder and equipment', async ({ page }) => {
  await go(page, costs)
  await example(page)
  await click(page, 'Edit OCT')
  await field(page, 'OCT total failstack').fill('310')
  const link = dialog(page).getByRole('link', { name: /Build \+/ })
  await expect(link).toContainText('Build +300')
  await link.click()
  await expect(main(page)).toContainText('20,485,000,000')
  await page.getByRole('link', { name: /Return to costs/ }).click()
  await click(page, 'Add to plan')
  await expect(dialog(page)).toContainText('Sovereign Longsword · SEP → NOV')
  await click(page, 'Add range to plan')
  await expect(page.getByRole('heading', { name: 'Enhancement ranges' })).toBeVisible()
  await expect(main(page)).toContainText('SEP → NOV')
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Include Sovereign Longsword' })).toBeChecked()
  await click(page, 'Remove range')
  await expect(page.getByRole('heading', { name: 'Enhancement ranges' })).toHaveCount(0)
  await go(page, '/market/item/715001/19')
  await main(page)
    .getByRole('link', { name: /Buy vs enhance/ })
    .click()
  await expect(page.getByRole('combobox', { name: 'Equipment', exact: true })).toContainText('Blackstar Longsword')
  await expect(page.getByRole('combobox', { name: 'Goal level' })).toContainText('TET')
  await main(page)
    .getByRole('link', { name: /Return to Market/ })
    .click()
  await expect(page).toHaveURL(/market\/item\/715001\/19/)
})

test('Weekly limits, failstack routes, overrides and taxes change the displayed costs', async ({ page }) => {
  await go(page, root + 'costs/awakening')
  await example(page)
  await field(page, 'Finish in weeks').fill('40')
  await expect(main(page)).toContainText('843,794,943,341')
  await click(page, 'Update FS')
  await expect(main(page)).toContainText('40 weeks')
  await go(page, root + 'failstack-optimizer?fs=520')
  await expect(main(page)).toContainText('1,714,584,618,463')
  await go(page, root + 'failstack-optimizer?fs=40')
  await expect(main(page)).toContainText('29,670,000')
  await click(page, 'Prices')
  await field(page, 'Black Stone custom price').fill('100000')
  await dialog(page).getByRole('checkbox', { name: 'Tax Black Stone', exact: true }).click()
  await click(page, 'Done')
  await expect(main(page)).toContainText('19,435,000')
  await fit(page, [768, 360])
})

test('Alchemy selection, fixed-chance pity and actual outcomes work across pages', async ({ page }) => {
  await go(page, root + 'alchemy-stones/destruction/4055')
  await example(page)
  await expect(main(page)).toContainText('336,862,516')
  await page.getByRole('checkbox', { name: 'Price Sturdy to pity' }).click()
  await expect(main(page)).toContainText('667,762,516')
  await button(page, 'Titanium Ingot').click()
  await expect(main(page)).toContainText('668,446,753')
  await main(page).getByRole('link', { name: 'Track this stone' }).click()
  await click(page, 'Add Alchemy Stone of Destruction')
  await click(page, 'Sturdy +Fail')
  await click(page, 'Sturdy +Fail')
  await expect(button(page, 'Sturdy +Fail')).toBeDisabled()
  await click(page, 'Sturdy +Success')
  await expect(page.getByRole('combobox', { name: 'Sturdy outcome' })).toContainText('Pitied')
  await expect(field(page, 'Sturdy attempts')).toHaveValue('3')
  await click(page, 'Edit Sturdy recommendation')
  await expect(dialog(page)).toContainText('Titanium Ingot')
  await expect(dialog(page).getByRole('checkbox', { name: 'Price Sturdy to pity' })).toBeChecked()
})

test('A listed Workshop updates from its selected item, filters clips and revokes viewing access', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = await register(page)
  await go(page, bench)
  await add(page)
  await field(page, 'OCT actual FS').fill('320')
  await click(page, 'OCT +Fail')
  await click(page, 'Attach OCT clip')
  await dialog(page).getByPlaceholder('https://').fill('https://youtu.be/ABCDefgH123?si=discard')
  await click(page, 'Save clip')
  await add(page, 'Kharazad Ring', 'NOV')
  await click(page, 'Share')
  await dialog(page)
    .getByRole('checkbox', { name: /Sovereign Longsword/ })
    .click()
  await dialog(page)
    .getByRole('checkbox', { name: /List in Community/ })
    .click()
  await click(page, 'Publish page')
  const link = dialog(page).getByRole('link', { name: 'Open' })
  await expect(link).toBeVisible()
  const path = (await link.getAttribute('href'))!
  const guest = await browser.newPage({ baseURL })
  try {
    await isolate(guest, baseURL)
    await go(guest, path)
    await expect(main(guest)).toContainText(name + '’s Workshop')
    await expect(main(guest)).toContainText('Sovereign Longsword')
    await expect(main(guest)).not.toContainText('Kharazad Ring')
    await expect(button(guest, 'OCT +Success')).toHaveCount(0)
    await expect(button(guest, 'Watch OCT clip')).toHaveCount(0)
    await dialog(page)
      .getByRole('checkbox', { name: /Include video clips/ })
      .click()
    await click(page, 'Update page')
    await expect(button(page, 'Update page')).toBeEnabled()
    await page.keyboard.press('Escape')
    await click(page, 'OCT +Success')
    const endpoint = '/api/workshops/' + path.split('/').at(-1)
    await expect
      .poll(async () => JSON.stringify(await (await guest.request.get(endpoint)).json()))
      .toContain('"successes":1')
    const visible = await (await guest.request.get(endpoint)).text()
    expect(visible).not.toContain('discard')
    expect(visible).not.toContain('kh-ring')
    await guest.reload()
    await click(guest, 'Watch OCT clip')
    await expect(dialog(guest).getByRole('link', { name: /Watch on YouTube/ })).toHaveAttribute(
      'href',
      'https://youtu.be/ABCDefgH123',
    )
    await click(page, 'Share')
    await click(page, 'Unpublish')
    await click(page, 'Confirm unpublish')
    await expect(dialog(page).getByRole('link', { name: 'Open' })).toHaveCount(0)
    await guest.reload()
    await expect(main(guest)).toContainText('Workshop unavailable')
    await page.reload()
    await expect(field(page, 'OCT attempts')).toHaveValue('2')
  } finally {
    await guest.close()
  }
})

test('OBS shows only enabled fields, refreshes actual attempts and stops when revoked', async ({
  page,
  browser,
  baseURL,
}) => {
  await register(page)
  await go(page, bench)
  await add(page)
  await field(page, 'OCT actual FS').fill('320')
  await click(page, 'OCT +Fail')
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
  await main(page).getByRole('link', { name: 'Stream overlay' }).click()
  await selectChoice(page, 'Grade', 'OCT')
  await click(page, 'Create OBS link')
  await click(page, 'Copy viewing link')
  const source = await page.evaluate(() => navigator.clipboard.readText())
  expect(source).toContain('/overlay?widget=workshop#')
  const obs = await browser.newPage({ baseURL })
  try {
    await isolate(obs, baseURL)
    await obs.goto(source)
    const overlay = obs.getByRole('region', { name: 'Enhancement overlay' })
    await expect(overlay).toContainText('1 tap')
    await expect(overlay).not.toContainText('+320')
    await expect(page.getByRole('combobox', { name: 'Item', exact: true })).toBeDisabled()
    await page.getByRole('checkbox', { name: 'Recorded failstack' }).click()
    await click(page, 'OCT +Success')
    await expect(overlay).toContainText('2 taps', { timeout: 12500 })
    await expect(overlay).toContainText('+320')
    await click(page, 'Stop sharing')
    await expect(obs.getByRole('status')).toContainText('Broadcast ended', { timeout: 10000 })
    await expect(overlay).toHaveCount(0)
    await expect(button(page, 'Create OBS link')).toBeEnabled()
  } finally {
    await obs.close()
  }
})

test('Planner hands off the equipped grade, slot and class and leaves the original build intact', async ({ page }) => {
  await go(page, '/character/default')
  const slot = page.locator('.gp-wheel [data-slot="main"]')
  await slot.click()
  if (!(await page.locator('.gp-select-content:visible').count()))
    await page.locator('.gp-pick-section .gp-select-trigger').click()
  await page.locator('.gp-select-content input').fill('Sovereign Longsword')
  await page.getByRole('option', { name: 'Sovereign Longsword', exact: true }).click()
  await page.getByRole('radio', { name: 'SEP (VII)', exact: true }).click()
  await main(page).getByRole('link', { name: 'Enhancement costs', exact: true }).first().click()
  await expect(page).toHaveURL(/\/character\/default\/upgrade-path\?/)
  await expect(page.getByRole('combobox', { name: 'Planned equipment' })).toContainText('Sovereign Longsword')
  await expect(page.getByRole('combobox', { name: 'Starting level' })).toContainText('SEP')
  await expect(page.getByRole('combobox', { name: 'Goal level' })).toContainText('OCT')
  await selectChoice(page, 'Goal level', 'NOV')
  expect(new URL(page.url()).searchParams.get('slot')).toBe('main')
  expect(new URL(page.url()).searchParams.get('class')).toBe('Warrior')
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
  await click(page, 'Copy range link')
  const params = new URL(await page.evaluate(() => navigator.clipboard.readText())).searchParams
  expect(Object.fromEntries(params)).toEqual({ from: 'SEP', to: 'NOV', item: 'sovereign-longsword' })
  await click(page, 'Edit NOV')
  await field(page, 'NOV total failstack').fill('375')
  await dialog(page).getByRole('link', { name: 'Preview in simulator' }).click()
  await expect(page).toHaveURL(/target=9&stack=375&protection=cron/)
  await go(page, '/character/default')
  await expect(slot).toHaveAccessibleName(/SEP.*Sovereign Longsword/)
  await slot.click()
  await main(page).getByRole('link', { name: 'Track this item', exact: true }).first().click()
  await expect(dialog(page).getByRole('combobox', { name: 'Starting grade for Sovereign Longsword' })).toContainText(
    'SEP',
  )
  await page.keyboard.press('Escape')
  await expect(button(page, 'OCT +Fail')).toHaveCount(0)
})

test('Keyboard selection, historical pity limits, blank results and scopable statistics', async ({ page }) => {
  await go(page, bench)
  await example(page)
  await click(page, 'Add item')
  await page.getByRole('tab', { name: 'Removed equipment' }).click()
  await expect(dialog(page).getByRole('option')).toHaveCount(78)
  const search = page.getByPlaceholder('Search equipment, weapon or class')
  await search.fill('Godr-Ayed Longsword')
  await search.press('Enter')
  await selectChoice(page, 'PRI pity period', 'Through Dec 2024 · 20')
  await selectChoice(page, 'PRI outcome', 'Pitied')
  await expect(field(page, 'PRI attempts')).toHaveValue('21')
  await selectChoice(page, 'PRI outcome', 'Not recorded')
  await selectChoice(page, 'PRI pity period', 'Through Feb 2025 · 10')
  await selectChoice(page, 'PRI outcome', 'Pitied')
  await expect(field(page, 'PRI attempts')).toHaveValue('11')
  await add(page)
  await click(page, 'OCT +Success')
  await click(page, 'Choose items')
  await dialog(page)
    .getByRole('checkbox', { name: /Godr-Ayed Longsword/ })
    .click()
  await click(page, 'Done')
  await expect(button(page, 'Items 1 / 2')).toBeVisible()
  await expect(field(page, 'OCT attempts')).toBeVisible()
  await click(page, 'Results for Godr-Ayed Longsword')
  await expect(dialog(page)).toContainText('Completed attempts11')
  await page.keyboard.press('Escape')
  await click(page, 'Items 1 / 2')
  await click(page, 'Clear')
  await click(page, 'Done')
  await expect(button(page, 'Choose items')).toBeVisible()
  await page.reload()
  await expect(field(page, 'PRI attempts')).toHaveValue('11')
})

test('Missing quotes, explicit zero, linked selections and reversed ranges retain their distinct meanings', async ({
  page,
}) => {
  await go(page, root + 'costs/deboreka-11653?from=TRI&to=PEN')
  await example(page)
  await expect(main(page)).toContainText('53,418,621,930')
  await expect(main(page)).toContainText('56,000,000,000')
  await click(page, 'Range breakdown')
  await expect(dialog(page)).toContainText('437.27')
  await expect(dialog(page)).toContainText('11,974,831,676')
  await expect(dialog(page)).toContainText('7,555,493,965')
  await page.keyboard.press('Escape')
  await selectChoice(page, 'Starting level', 'PEN')
  await expect(main(page)).toContainText('No upgrades in this range')
  await selectChoice(page, 'Goal level', 'DUO')
  await expect(main(page)).toContainText('No upgrades in this range')
  await go(page, root + 'alchemy-stones/life/5469')
  await expect(main(page)).toContainText('Missing Special Everlasting Herb')
  await click(page, 'Prices')
  await field(page, 'Special Everlasting Herb custom price').fill('0')
  await click(page, 'Done')
  await expect(main(page)).not.toContainText('Missing Special Everlasting Herb')
  await click(page, 'Prices')
  await click(page, 'Reset Special Everlasting Herb')
  await click(page, 'Done')
  await expect(main(page)).toContainText('Missing Special Everlasting Herb')
  await go(page, root + 'failstack-optimizer?fs=0')
  await expect(main(page)).toContainText('Enter a target stack')
  await go(page, root + 'failstack-optimizer?fs=46')
  await expect(main(page)).toContainText('Overshoots by 4')
  await page.getByRole('switch', { name: 'Only use owned items' }).click()
  await expect(main(page)).toContainText('No eligible path')
})

test('Narrow screens keep the active tool, grade cost and material name readable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 })
  await go(page, root + 'alchemy-stones/destruction/4082')
  await example(page)
  for (const width of [360, 390, 540, 768]) {
    await page.setViewportSize({ width, height: 840 })
    const toolbar = page.getByRole('tablist', { name: 'Enhancing tools' })
    const selected = toolbar.getByRole('tab', { selected: true })
    await expect(selected).toHaveText('Alchemy Stones')
    await expect.poll(() => selected.evaluate((el) => el.getBoundingClientRect().right <= window.innerWidth)).toBe(true)
    const row = page.getByRole('region', { name: 'Growth costs' }).getByRole('row', { name: /Resplendent/ })
    await expect
      .poll(() =>
        row.evaluate(
          (el) =>
            el.querySelector('button')!.getBoundingClientRect().right <=
            el.querySelector('td')!.getBoundingClientRect().left,
        ),
      )
      .toBe(true)
    if (width <= 540) {
      await expect(row.locator('.lab-mobile-spend')).toBeVisible()
      const label = button(page, 'Titanium Ingot').locator('span').filter({ hasText: 'Titanium Ingot' }).last()
      await expect.poll(() => label.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(63)
      const list = page.getByRole('region', { name: 'Polishing material costs' })
      await expect.poll(() => list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
    }
  }
})

test('Settings backup restores private results, pricing assumptions, overrides and copies in a fresh browser', async ({
  page,
  browser,
  baseURL,
}) => {
  await go(page, bench)
  await example(page)
  await add(page)
  await field(page, 'OCT actual FS').fill('320')
  await click(page, 'OCT +Fail')
  await click(page, 'OCT +Success')
  await go(page, costs)
  await click(page, 'Edit OCT')
  await field(page, 'OCT total failstack').fill('310')
  await page.keyboard.press('Escape')
  await click(page, 'Add to plan')
  await click(page, 'Add range to plan')
  const copies = (p: Page) => p.getByRole('spinbutton', { name: 'Copies of Sovereign Longsword' })
  await copies(page).fill('2')
  await copies(page).blur()
  await expect(main(page)).toContainText('1,344,218,564,036')
  await go(page, root + 'failstack-optimizer?fs=40')
  await click(page, 'Prices')
  await selectChoice(page, 'Price source', 'cNA · manual')
  await field(page, 'Black Stone custom price').fill('120000')
  await click(page, 'Done')
  await expect(main(page)).toContainText('27,600,000')
  await go(page, '/settings')
  const [backup] = await Promise.all([page.waitForEvent('download'), click(page, 'Export backup')])
  const contents = await readFile(await backup.path())
  const data = JSON.parse(contents.toString()).data
  expect(data['enhance.lab.journal'].entries).toHaveLength(1)
  expect(data['enhance.lab.ranges.EU'][0].copies).toBe(2)
  expect(data['enhance.lab.prices.cNA'].black).toBe(120000)
  expect(data['enhance.lab.mode']).toBe('cNA')
  expect(Object.values(data['enhance.lab.edits'])).toContainEqual({ fs: 310 })
  const restored = await browser.newPage({ baseURL })
  try {
    await isolate(restored, baseURL)
    await go(restored, '/settings')
    await main(restored)
      .locator('input[type=file]')
      .setInputFiles({ name: 'enhancements.json', mimeType: 'application/json', buffer: contents })
    const review = dialog(restored)
    await expect(review).toContainText('enhance.lab.journalRestore')
    await expect(review).toContainText('enhance.lab.ranges.EURestore')
    await review.getByRole('button', { name: /^Restore \d+ records/ }).click()
    await expect(review).toHaveCount(0)
    await go(restored, root + 'failstack-optimizer?fs=40')
    await expect(main(restored)).toContainText('27,600,000')
    await example(restored)
    await expect(main(restored)).toContainText('29,670,000')
    await go(restored, root + 'upgrade-plan')
    await expect(copies(restored)).toHaveValue('2')
    await expect(main(restored)).toContainText('1,344,218,564,036')
    await go(restored, bench)
    await expect(field(restored, 'OCT actual FS')).toHaveValue('320')
    await expect(field(restored, 'OCT attempts')).toHaveValue('2')
    await expect(main(restored)).toContainText('Top 7%')
  } finally {
    await restored.close()
  }
})

test('Late market batches cannot replace the selected region, manual quotes or partial results', async ({ page }) => {
  let unlock!: () => void,
    pending = 0
  const pause = new Promise<void>((resolve) => {
    unlock = resolve
  })
  let fail = false
  await page.route(/\/api\/market\/(?:prices|variants)\?/, async (route) => {
    const u = new URL(route.request().url()),
      region = u.searchParams.get('region')
    const basic = u.pathname.endsWith('prices')
    if (region === 'EU') {
      pending++
      await pause
    }
    if (fail && !basic) {
      await route.abort()
      return
    }
    const prices = basic ? { 16001: region === 'EU' ? 200000 : 100000 } : {}
    await route.fulfill({ json: { prices, data: [], asOf: Date.now(), source: region + ' test batch', region } })
  })
  try {
    await go(page, root + 'failstack-optimizer?fs=40')
    await expect.poll(() => pending).toBeGreaterThan(1)
    await expect(main(page)).toContainText('Loading prices')
    await click(page, 'PC region, Europe')
    await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
    await expect(main(page)).toContainText('23,000,000')
    unlock()
    await expect(main(page)).toContainText('NA test batch')
    await expect(main(page)).not.toContainText('46,000,000')
    fail = true
    await click(page, 'Refresh market prices')
    await expect(main(page)).toContainText('Some quotes are unavailable')
    await expect(main(page)).toContainText('23,000,000')
    await click(page, 'Prices')
    await field(page, 'Black Stone custom price').fill('0')
    await click(page, 'Done')
    await expect(page.getByRole('link', { name: 'Try +40 in simulator' })).toBeVisible()
    await expect(main(page)).toContainText('0 silver')
    await click(page, 'PC region, North America')
    await page.getByRole('menuitemradio', { name: 'EU Europe' }).click()
    await expect(main(page)).toContainText('46,000,000')
  } finally {
    unlock()
  }
})

test('Event Dim Origins show consumed stock and savings without adding it to purchases', async ({ page }) => {
  await go(page, root + 'failstack-optimizer?fs=300')
  await example(page)
  const toggle = page.getByRole('switch', { name: 'Availability of Dim Origin of Dark Hunger' })
  await toggle.click()
  await page.getByRole('spinbutton', { name: 'Event items per stack' }).fill('2')
  await expect(main(page)).toContainText('19,985,000,000')
  await expect(main(page)).toContainText('500,000,000 silver saved')
  await expect(main(page)).toContainText('250,000,000 per Dim Origin')
  await expect(main(page)).toContainText('2 from stock')
  await page.reload()
  await expect(main(page)).toContainText('250,000,000 per Dim Origin')
  await toggle.click()
  await expect(main(page)).toContainText('20,485,000,000')
  await expect(main(page)).not.toContainText('from stock')
})

test('Costume extraction can be explicitly free and stays separate from a custom Cron price', async ({ page }) => {
  await go(page, costs)
  await example(page)
  await page.getByText('Cron source, bonuses and stack pricing', { exact: true }).click()
  await selectChoice(page, 'Cron source', 'Costume extraction')
  await page.getByRole('spinbutton', { name: 'Outfit price' }).fill('0')
  await expect(main(page)).toContainText('One Cron · 0 silver at full yield')
  await page.reload()
  await page.getByText('Cron source, bonuses and stack pricing', { exact: true }).click()
  await expect(main(page)).toContainText('One Cron · 0 silver at full yield')
  await click(page, 'Prices')
  await field(page, 'Cron Stone custom price').fill('2050000')
  await click(page, 'Done')
  await selectChoice(page, 'Cron source', 'Custom Crons')
  await expect(main(page)).toContainText('One Cron · 2,050,000 silver')
})
test('Community starts with five, adds twenty, sorts by name and remembers a collapsed directory', async ({ page }) => {
  const cards = Array.from({ length: 27 }, (_, i) => ({
    id: '10000000-1000-4000-8000-' + String(i + 1).padStart(12, '0'),
    name: 'Artisan ' + String(i + 1).padStart(2, '0'),
    luck: 'Top 7%',
    count: 1,
    items: ['sovereign-longsword'],
    levels: 1,
    attempts: 2,
  }))
  const requests: string[] = []
  await page.route(/\/api\/workshops\?/, async (route) => {
    const params = new URL(route.request().url()).searchParams,
      order = params.get('order')
    const from = Number(params.get('offset')),
      limit = Number(params.get('limit'))
    requests.push(order + ' ' + from + ' ' + limit)
    const sorted = order === 'desc' ? [...cards].reverse() : cards
    await route.fulfill({ json: { count: cards.length, cards: sorted.slice(from, from + limit) } })
  })
  await go(page, bench)
  const links = main(page).getByRole('link', { name: /Artisan / })
  await expect(links).toHaveCount(5)
  await click(page, 'Show 20 more')
  await expect(links).toHaveCount(25)
  await click(page, 'Show 2 more')
  await expect(links).toHaveCount(27)
  await selectChoice(page, 'Community order', 'Name Z–A')
  await expect(links).toHaveCount(5)
  await expect(links.first()).toContainText('Artisan 27')
  await selectChoice(page, 'Community order', 'Name A–Z')
  await expect(links.first()).toContainText('Artisan 01')
  await click(page, 'Community workshops')
  await expect(links).toHaveCount(0)
  await page.reload()
  await expect(button(page, 'Community workshops')).toHaveAttribute('aria-expanded', 'false')
  await expect(button(page, 'Add item')).toBeVisible()
  expect(requests).toEqual(['random 0 5', 'random 5 20', 'random 25 20', 'desc 0 5', 'asc 0 5'])
})
