import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
const navigate = async (page: Page, path: string) => {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1,main h2,main .ui-empty,[role="dialog"] h2').first()).toBeAttached()
}
test.beforeEach(async ({ page, baseURL }) => {
  page.setDefaultTimeout(7500)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return url.origin === baseURL || ['data:', 'blob:'].includes(url.protocol) ? route.continue() : route.abort()
  })
})

test('home remembers a boss alert and the order of quick tools', async ({ page }) => {
  await navigate(page, '/')
  const boss = page.getByRole('button', { name: /^Enable alerts for / }).first()
  const name = (await boss.getAttribute('aria-label'))!.replace('Enable', 'Disable')
  await boss.click()
  await click(page, 'Customize')
  await click(page, 'Move Central Market down')
  await click(page, 'Save changes')
  await page.reload()
  await expect(page.getByRole('button', { name, exact: true }).first()).toHaveAttribute('aria-pressed', 'true')
  await click(page, 'Customize')
  await expect(page.getByRole('button', { name: 'Move Grind Tracker up' })).toBeDisabled()
  await page.keyboard.press('Escape')
})
test('keyboard search keeps market and global shortcuts separate, and guide links open the right planner', async ({
  page,
}) => {
  await navigate(page, '/market')
  const finder = page.getByPlaceholder('Search by name or item ID')
  await expect(finder).toBeVisible()
  await page.keyboard.press('/')
  await expect(finder).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await finder.fill('Black Stone')
  await expect(page.getByRole('main').getByText('Black Stone', { exact: true }).first()).toBeVisible()
  await page.keyboard.press('Control+k')
  const query = page.getByPlaceholder('Search tools, items and guides…')
  await query.fill('Treasure tracker')
  await query.press('Enter')
  await expect(page).toHaveURL(/\/character\/default\/treasures$/)
  await expect(page.getByRole('heading', { name: 'Treasure Tracker', level: 1 })).toBeVisible()
  for (const [slug, view] of [
    ['infinite-potions', 'treasures'],
    ['adventure-logs', 'journals'],
  ]) {
    const href = '/character/default/' + view
    await navigate(page, '/guides/post/' + slug)
    await page
      .locator('main a[href="' + href + '"]')
      .first()
      .click()
    await expect(page).toHaveURL(new RegExp(href + '$'))
  }
})
test('market item favorites persist through a reload and the item remains reachable', async ({ page }) => {
  await navigate(page, '/market/item/16001/0')
  await click(page, 'Add favorite')
  await navigate(page, '/market/favorites')
  await page
    .getByRole('main')
    .getByRole('link', { name: /Black Stone/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/market\/item\/16001\/0/)
  await click(page, 'Remove favorite')
  await expect(page.getByRole('button', { name: 'Add favorite' })).toBeVisible()
})
test('a guest creates a shareable gear build, another visitor imports it and the guest revokes access', async ({
  page,
  browser,
  baseURL,
}) => {
  await navigate(page, '/character/default')
  await click(page, 'Create New Build')
  await click(page, 'Start from a template')
  await page.getByLabel('Build name').fill('Desktop gear')
  await click(page, 'Create build')
  await click(page, 'Share')
  await click(page, 'Create public link')
  const field = page.getByRole('textbox', { name: 'Share link' })
  await expect(field).toBeVisible()
  const url = await field.inputValue()
  expect(url).toContain(baseURL + '/character/default?share=')
  const copy = await browser.newPage()
  try {
    await navigate(copy, url)
    await expect(copy.getByRole('dialog')).toContainText('Desktop gear')
    await click(copy, 'Import as new build')
    await expect(copy.getByLabel('Active build')).toContainText('Desktop gear')
    await navigate(page, '/settings?tab=sharing')
    await click(page, 'Revoke')
    await click(page, 'Revoke link')
    await expect(page.getByText('Link revoked', { exact: true })).toBeVisible()
    await navigate(copy, url)
    await expect(copy.getByRole('dialog')).toContainText(/unavailable/i)
  } finally {
    await copy.close()
  }
})
test('companion and timer share elapsed time, support corrected loot and save to one private journal', async ({
  page,
}) => {
  await navigate(page, '/app')
  await click(page, 'Grind spot')
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await page.getByLabel('Manual minutes').fill('60')
  await click(page, 'Resume')
  const opening = page.waitForEvent('popup')
  await click(page, 'Open compact window')
  const popup = await opening
  await expect(popup).toHaveURL(/\/app\?compact=1/)
  await expect(popup.getByRole('button', { name: 'Pause' })).toBeVisible()
  await click(popup, 'Pause')
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  await popup.close()
  await navigate(page, '/grind-timer')
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText('Tshira Ruins')
  await navigate(page, '/app')
  await click(page, 'Read log')
  await page.getByLabel('Loot text').fill('Swamp Leaves x1,001\nUnlisted rock x1')
  await page.getByLabel('Quantity of Swamp Leaves').fill('1000')
  await expect(page.getByLabel('Include Unlisted rock')).not.toBeChecked()
  await click(page, 'Add to loot')
  await click(page, 'Save session')
  await expect(page.getByRole('dialog')).toContainText('8,820,000')
  await click(page, 'Save to journal')
  await navigate(page, '/grind-tracker/user/sessions')
  await expect(page.getByRole('main')).toContainText('Tshira Ruins')
  await navigate(page, '/app')
  await expect(page.getByRole('button', { name: 'Start timer' })).toBeVisible()
})
test('event deadlines download as an iCalendar with at least one dated event', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T15:00:00Z'))
  await navigate(page, '/events')
  const waiting = page.waitForEvent('download')
  await click(page, 'Export calendar')
  const file = await waiting
  expect(file.suggestedFilename()).toBe('cronline-events.ics')
  const calendar = await readFile(await file.path(), 'utf8')
  expect(calendar).toContain('BEGIN:VCALENDAR\r\n')
  expect(calendar).toContain('BEGIN:VEVENT\r\n')
  expect(calendar).toContain('END:VCALENDAR\r\n')
})
test('settings preserve a separate guest region and restore only after confirmation', async ({ page }) => {
  await navigate(page, '/settings')
  const second = await page.context().newPage()
  await navigate(second, '/settings')
  const changeRegion = async (from: string, to: string) => {
    await click(page, 'PC region, ' + from)
    await page.getByRole('menuitemradio', { name: to }).click()
  }
  const name = 'Test-' + randomUUID().slice(0, 8)
  const password = randomUUID()
  await click(page, 'Log in or register')
  await click(page, 'Create a free account')
  await page.getByLabel('Family name').fill(name)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await click(page, 'Create account')
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(second.getByRole('heading', { name })).toBeVisible()
  await changeRegion('Europe', 'NA North America')
  const download = page.waitForEvent('download')
  await click(page, 'Export backup')
  const file = await download
  const text = await readFile(await file.path(), 'utf8')
  expect(JSON.parse(text).data.region).toBe('NA')
  expect(text).not.toContain(password)
  await changeRegion('North America', 'EU Europe')
  await page
    .locator('main input[type=file]')
    .setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await expect(page.getByRole('dialog')).toContainText('Keep current')
  await page.getByRole('checkbox', { name: /Replace matching saves/ }).click()
  await click(page, 'Restore 1 record')
  await expect(page.getByRole('button', { name: 'PC region, North America' })).toBeVisible()
  await click(page, 'Log out')
  await expect(page.getByRole('button', { name: 'PC region, Europe' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Guest adventurer' })).toBeVisible()
  await expect(second.getByRole('heading', { name: 'Guest adventurer' })).toBeVisible()
  await expect(second.getByRole('button', { name: 'PC region, Europe' })).toBeVisible()
  await second.close()
})
test('publisher preferences update feeds without changing the selected PC market', async ({ page }) => {
  await navigate(page, '/news')
  const language = page.getByRole('combobox', { name: 'Publisher language' })
  await language.click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.locator('.fd-story a').first()).toHaveAttribute('href', /countryType=de-DE/)
  await navigate(page, '/events')
  await expect(language).toHaveText('Deutsch')
  await expect(page.getByRole('link', { name: 'Official events' })).toHaveAttribute('href', /de-DE/)
  await navigate(page, '/videos')
  await expect(language).toHaveText('Deutsch')
  await expect(page.locator('.fd-video').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'PC region, Europe' })).toBeVisible()
})

test('guest walkthrough becomes a public, editable guide only after author confirmation', async ({ page, browser }) => {
  await navigate(page, '/guides')
  await page.getByRole('link', { name: 'Write a guide' }).click()
  await page.getByLabel('Guide title').fill('Learning my first rotation')
  await page.getByLabel('Summary').fill('How I compare two rotations at a grind spot.')
  await page.getByLabel('Heading 1').fill('Start at a landmark')
  await page.getByLabel('Section 1 text').fill('Pick a good landmark.\nWalk a full loop and time your return.')
  await click(page, 'Use grind cover')
  await click(page, 'Add section')
  await page.getByLabel('Heading 2').fill('Prepare your gear')
  await page.getByLabel('Section 2 text').fill('Make sure you meet the zone requirements.')
  await click(page, 'Move section 2 up')
  await page.getByLabel('Search official references').fill('gear')
  await page.locator('.gl-wiki-results button').first().click()
  await page.getByRole('combobox', { name: 'Related tool' }).click()
  await page.getByRole('option', { name: 'Grind Tracker', exact: true }).click()
  await page.reload()
  await expect(page.getByLabel('Heading 1')).toHaveValue('Prepare your gear')
  await click(page, 'Preview')
  await expect(page.getByRole('heading', { name: 'Learning my first rotation' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Open Grind Tracker/ })).toBeVisible()
  await expect(page.locator('.gl-references a')).toHaveCount(1)
  await click(page, 'Log in to publish')
  await click(page, 'Create a free account')
  const name = 'Guide-' + randomUUID().slice(0, 8)
  await page.getByLabel('Family name').fill(name)
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await click(page, 'Create account')
  await click(page, 'Publish guide')
  await expect(page.getByRole('dialog')).toContainText(name)
  await page.getByRole('dialog').getByRole('button', { name: 'Publish guide' }).click()
  await expect(page).toHaveURL(/\/guides\/post\/player-/)
  const link = page.url()
  const reader = await browser.newPage()
  try {
    await reader.goto(link)
    await expect(reader.getByRole('heading', { name: 'Learning my first rotation' })).toBeVisible()
    await expect(reader.getByRole('link', { name: 'Edit guide' })).toHaveCount(0)
    await click(reader, 'Save Learning my first rotation')
    await navigate(reader, '/guides?saved=1')
    await expect(reader.getByRole('heading', { name: 'Learning my first rotation' })).toBeVisible()
    await page.getByRole('link', { name: 'Edit guide' }).click()
    await page.getByLabel('Guide title').fill('Revisiting my first rotation')
    await click(page, 'Publish changes')
    await page.getByRole('dialog').getByRole('button', { name: 'Publish changes' }).click()
    await expect(page).toHaveURL(link)
    await navigate(reader, '/guides?source=community')
    await expect(reader.getByRole('heading', { name: 'Revisiting my first rotation' })).toBeVisible()
    await navigate(page, '/settings?tab=sharing')
    await click(page, 'Delete')
    await click(page, 'Remove post')
    await expect(page.getByText('No public posts')).toBeVisible()
    await reader.goto(link)
    await expect(reader.getByText('This guide is no longer available.')).toBeVisible()
  } finally {
    await reader.close()
  }
})

for (const fallback of [false, true])
  test(
    'desktop overlay shares start, pause and saved widgets' + (fallback ? ' without document Picture-in-Picture' : ''),
    async ({ page }) => {
      if (fallback)
        await page.addInitScript(() => Object.defineProperty(window, 'documentPictureInPicture', { value: undefined }))
      await navigate(page, '/app')
      const trigger = page.getByRole('button', { name: /^(Pin|Open) overlay$/ })
      if (fallback) await expect(trigger).toHaveText('Open overlay')
      await page.getByLabel('Manual minutes').fill('10')
      await page.getByLabel('Quantity', { exact: true }).fill('1000')
      const popup = page.context().waitForEvent('page', { timeout: 8500 })
      await trigger.click()
      const overlay = await popup
      overlay.setDefaultTimeout(7500)
      await overlay.setViewportSize({ width: 346, height: 410 })
      await expect(overlay.getByRole('timer')).toHaveText('00:10:00')
      await expect(overlay.getByRole('region', { name: 'Loot' })).toContainText('1,000')
      await click(overlay, 'Resume')
      await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
      await expect(overlay.getByRole('timer')).not.toHaveText('00:10:00')
      await click(page, 'Pause')
      await expect(overlay.getByRole('button', { name: 'Resume' })).toBeVisible()
      await click(overlay, 'Arrange widgets')
      await click(overlay, 'Move Next boss up')
      await overlay.getByRole('switch', { name: 'Show Loot' }).click()
      await overlay.getByLabel('Jade', { exact: true }).click()
      await click(overlay, 'Done editing')
      await expect(overlay.getByRole('region').first()).toHaveAttribute('aria-label', 'Next boss')
      await expect(overlay.getByRole('region', { name: 'Loot' })).toHaveCount(0)
      await expect(overlay.getByRole('timer')).toHaveCSS('color', 'rgb(114, 226, 185)')
      expect(await overlay.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(346)
      await click(overlay, 'Close overlay')
      await expect(trigger).toBeVisible()
      const again = page.context().waitForEvent('page', { timeout: 8500 })
      await trigger.click()
      const reopened = await again
      await expect(reopened.getByRole('region').first()).toHaveAttribute('aria-label', 'Next boss')
      await expect(reopened.getByRole('region', { name: 'Loot' })).toHaveCount(0)
      await click(page, 'Close overlay')
      await expect(trigger).toBeVisible()
    },
  )
test('world bar follows the active region and its preference survives reload', async ({ page }) => {
  await navigate(page, '/boss-timer')
  const status = page.getByRole('group', { name: 'World status' })
  await expect(status).toContainText('in game')
  await expect(status.locator('.cc-world-boss')).toHaveAttribute('title', /PC EU/)
  await click(page, 'PC region, Europe')
  await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
  await expect(status.locator('.cc-world-boss')).toHaveAttribute('title', /PC NA/)
  await status.getByRole('link', { name: 'Game preferences' }).click()
  await page.getByRole('switch', { name: 'Show desktop timer bar' }).click()
  await page.reload()
  await expect(page.getByRole('switch', { name: 'Show desktop timer bar' })).not.toBeChecked()
  await expect(status).toHaveCount(0)
})

test('a browser that denies pinning offers a working overlay popup on the next click', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'documentPictureInPicture', {
      value: {
        requestWindow: async () => {
          throw new DOMException('Unavailable', 'NotSupportedError')
        },
      },
    }),
  )
  await navigate(page, '/app')
  await click(page, 'Pin overlay')
  await expect(page.getByText('Pinning is unavailable here.', { exact: false })).toBeVisible()
  const popup = page.context().waitForEvent('page', { timeout: 7500 })
  await click(page, 'Open overlay')
  const overlay = await popup
  await expect(overlay.getByRole('timer')).toBeVisible()
  await overlay.close()
  await expect(page.getByRole('button', { name: 'Open overlay', exact: true })).toBeVisible()
})

test('a saved custom spot, English screenshot and planned doses reach a single journal review', async ({ page }) => {
  const model = {
    v: 1,
    mode: 'pve',
    id: 'route-one',
    updatedAt: Date.UTC(2026, 11, 28),
    region: 'EU',
    name: 'Custom canyon',
    territory: 'Serendia',
    ap: 0,
    dp: 0,
    vendor: 'Canyon Stone',
    price: 10000,
    drops: ['Black Stone'],
    description: '',
  }
  const input = { version: 1, exportedAt: new Date().toISOString(), data: { 'grind.customSpots': [model] } }
  await navigate(page, '/settings')
  await page
    .locator('main input[type=file]')
    .setInputFiles({ name: 'route.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(input)) })
  await click(page, 'Restore 1 record')
  await navigate(page, '/app')
  await click(page, 'Grind spot')
  await page.getByPlaceholder('Search or type a custom zone').fill('custom canyon')
  await page.getByRole('option', { name: /Custom canyon/ }).click()
  await expect(page.getByLabel('Unit price')).toHaveValue('10000')
  await page.getByLabel('Manual minutes').fill('180')
  await page.getByLabel('Quantity', { exact: true }).fill('1000')
  await click(page, 'Track buff')
  await expect(page.getByLabel('Doses', { exact: true })).toHaveValue('2')
  await page.getByLabel('Silver per dose').fill('400000')
  await click(page, 'Add to session')
  await expect(page.locator('.cr-use')).toContainText('800,000')
  await expect(page.locator('.cr-use')).toContainText('03:00:00 used')
  await page.reload()
  await expect(page.locator('.cr-use')).toContainText('Simple Cron Meal')
  await click(page, 'Read log')
  // A self-contained, text-only screenshot fixture, never a user's screen.
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 760
    canvas.height = 170
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 760, 170)
    ctx.fillStyle = 'black'
    ctx.font = '34px Arial'
    ctx.fillText('Black Stone x45', 24, 48)
    ctx.fillText('Caphras Stone x5', 24, 98)
    ctx.fillText('Memory Fragment x2', 24, 147)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page
    .locator('.cr-reader input[type=file]')
    .setInputFiles({ name: 'itemlog.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await click(page, 'Read once')
  await expect(page.getByLabel('Quantity of Black Stone')).toHaveValue('45', { timeout: 30000 })
  await expect(page.getByLabel('Quantity of Caphras Stone')).toHaveValue('5')
  await expect(page.getByLabel('Quantity of Memory Fragment')).toHaveValue('2')
  await page.keyboard.press('Escape')
  await click(page, 'Save session')
  await expect(page.getByRole('dialog')).toContainText('9,200,000')
  await expect(page.getByRole('dialog')).toContainText('800,000')
  await click(page, 'Save to journal')
  await expect(page.locator('.cr-use')).toHaveCount(0)
  await navigate(page, '/grind-tracker/user/sessions')
  await expect(page.getByRole('main')).toContainText('Custom canyon')
})
test('optional world reports, regional settings and a clock warning adapt to the desktop', async ({ page }) => {
  await page.route('**/api/time', (route) => route.fulfill({ json: { now: Date.now() - 5 * 60000 } }))
  await navigate(page, '/settings?tab=preferences')
  await expect(page.getByRole('link', { name: 'Check clock' })).toBeVisible()
  await expect(page.getByText(/This device is 5 minutes ahead/).first()).toBeVisible()
  const status = page.getByRole('group', { name: 'World status' })
  await page.getByRole('checkbox', { name: 'Edana’s Blessing' }).check()
  await page.getByRole('checkbox', { name: 'Golden Pig Cave' }).check()
  await expect(status).toContainText('No reports')
  await expect(status).toContainText('Unknown')
  for (const width of [1051, 1152, 1280, 1366, 1440, 1600, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    expect(
      await status.evaluate((el) => {
        const items = Array.from(el.children).map((c) => c.getBoundingClientRect())
        return items.every((r, i) => r.right <= innerWidth && (i === 0 || items[i - 1].right <= r.left + 1))
      }),
    ).toBeTruthy()
  }
  await page.unroute('**/api/time')
  await click(page, 'Check now')
  await expect(page.getByRole('link', { name: 'Check clock' })).toHaveCount(0)
})

test('an optional OBS link carries selected numbers only, updates across browsers and clears on stop', async ({
  page,
  browser,
}) => {
  await navigate(page, '/app')
  await page.getByLabel('Manual minutes').fill('30')
  await page.getByLabel('Quantity', { exact: true }).fill('1000')
  await page.getByLabel('Unit price').fill('10000')
  await click(page, 'Character, costs & tax')
  await page.getByLabel('Session notes').fill('My private grind route')
  await click(page, 'OBS source')
  await click(page, 'Create private link')
  const url = await page.getByLabel('Private OBS URL').inputValue()
  expect(url).toMatch(/\/overlay#[\w-]{32}$/)
  await click(page, 'Done')
  const guest = await browser.newPage({ viewport: { width: 360, height: 510 } })
  const paths: string[] = []
  guest.on('request', (req) => {
    const path = new URL(req.url()).pathname
    if (path.startsWith('/api/')) paths.push(path)
  })
  try {
    await guest.goto(url)
    await expect(guest.getByRole('timer')).toHaveText('00:30:00')
    await expect(guest.getByRole('main')).toContainText('10M')
    await expect(guest.getByRole('main')).not.toContainText('private grind route')
    await page.getByLabel('Quantity', { exact: true }).fill('2000')
    await expect(guest.getByRole('main')).toContainText('20M', { timeout: 13000 })
    await click(page, 'OBS live')
    await click(page, 'Stop sharing')
    await expect(guest.getByRole('main')).toHaveCount(0, { timeout: 8500 })
    await expect(guest.getByRole('status')).toHaveText('Broadcast ended')
    expect(new Set(paths)).toEqual(new Set(['/api/broadcast']))
  } finally {
    await guest.close()
  }
})
