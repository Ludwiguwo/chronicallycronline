import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { button, dialog, main, go, isolate, register, selectChoice } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

test('gear prices are regional and feed enhancement, while shared plans open for review without leaking costs', async ({
  page,
  browser,
  baseURL,
}) => {
  await go(page, '/character/default')
  await button(page, 'Material prices').click()
  const cron = page.getByLabel('Cron Stone price in silver', { exact: true })
  await cron.fill('1234567')
  await button(page, 'Close material prices').click()
  await go(page, '/enhancing-simulator')
  await button(page, 'Prices').click()
  await expect(cron).toHaveValue('1,234,567')
  await button(page, 'Done').click()
  await button(page, 'PC region, Europe').click()
  await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
  await button(page, 'Prices').click()
  await expect(cron).toHaveValue('')
  await button(page, 'Done').click()
  await button(page, 'PC region, North America').click()
  await page.getByRole('menuitemradio', { name: 'EU Europe' }).click()
  await button(page, 'Add to plan').click()
  await button(page, '+10').click()
  await button(page, 'Add to plan').click()
  await page.getByRole('tab', { name: 'Upgrade plan' }).click()
  await button(page, 'Share plan').click()
  const link = await page.getByLabel('Share link', { exact: true }).inputValue()
  expect(link).toContain('/enhancing-simulator?share=')
  const id = new URL(link).searchParams.get('share')
  const snapshot = await (await page.request.get('/api/share/' + id)).json()
  expect(snapshot.kind).toBe('enhance-plan')
  expect(snapshot.data.upgrades).toHaveLength(2)
  expect(JSON.stringify(snapshot)).not.toContain('1234567')
  const guest = await browser.newPage()
  await isolate(guest, baseURL)
  try {
    await go(guest, link)
    await expect(dialog(guest)).toContainText('Review enhancement plan')
    await dialog(guest).getByRole('button', { name: 'Cancel' }).click()
    await go(guest, '/enhancing-simulator?tool=upgrade-plan')
    await expect(button(guest, 'Share plan')).toBeDisabled()
    await go(guest, link)
    await button(guest, 'Add 2 upgrades').click()
    await expect(dialog(guest)).toHaveCount(0)
    await go(guest, '/enhancing-simulator?tool=upgrade-plan')
    await expect(button(guest, 'Share plan')).toBeEnabled()
    await button(guest, 'Prices').click()
    await expect(guest.getByLabel('Cron Stone price in silver', { exact: true })).toHaveValue('')
    await go(page, '/settings?tab=sharing')
    await expect(main(page).getByRole('link', { name: 'Open' })).toHaveAttribute(
      'href',
      '/enhancing-simulator?share=' + id,
    )
    await button(page, 'Revoke').click()
    await button(page, 'Revoke link').click()
    await expect(page.getByText('Link revoked', { exact: true })).toBeVisible()
    expect((await guest.request.get('/api/share/' + id)).status()).toBe(404)
  } finally {
    await guest.close()
  }
})

test('calendar respects selected bosses, duration and alarm choices and Edana links resolve from Settings', async ({
  page,
}) => {
  await register(page)
  await go(page, '/boss-timer#boss-health')
  await expect(page.getByRole('region', { name: 'Boss health reports' })).toBeInViewport()
  await button(page, 'Export calendar').click()
  const editor = dialog(page)
  await editor.getByRole('combobox', { name: 'Date range' }).click()
  await page.getByRole('option', { name: 'Next 4 weeks' }).click()
  await editor.getByRole('button', { name: 'Clear all' }).click()
  await expect(button(page, 'Download .ics')).toBeDisabled()
  await editor.getByRole('checkbox', { name: 'Garmoth' }).click()
  await editor.getByRole('button', { name: '10 min', exact: true }).click()
  const download = page.waitForEvent('download')
  await button(page, 'Download .ics').click()
  const calendar = await readFile(await (await download).path(), 'utf8')
  expect(calendar).toContain('Garmoth')
  expect(calendar).not.toContain('Kzarka')
  const count = calendar.match(/BEGIN:VEVENT/g)?.length || 0
  expect(count).toBeGreaterThanOrEqual(4)
  expect(calendar.match(/BEGIN:VALARM/g)).toHaveLength(count)
  expect(calendar).toContain('TRIGGER:-PT10M')
  await go(page, '/server-buffs#edana-rulers')
  const reports = page.getByRole('region', { name: 'Edana ruler reports' })
  await expect(reports).toBeInViewport()
  await button(page, 'Report ruler').click()
  await editor.getByRole('combobox', { name: 'Domain and castle' }).click()
  await page.getByRole('option').first().click()
  const family = 'House' + randomUUID().slice(0, 6)
  await editor.getByLabel('Ruler’s family name').fill(family)
  await button(page, 'Post report').click()
  await expect(reports).toContainText(family)
  await go(page, '/settings?tab=sharing')
  const open = main(page).getByRole('link', { name: 'Open' })
  await expect(open).toHaveAttribute('href', '/server-buffs#edana-rulers')
  await open.click()
  await expect(reports).toBeInViewport()
  await expect(reports).toContainText(family)
})

test('a player shares a private spot, another imports it and withdrawal preserves private copies', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = 'Glade ' + randomUUID().slice(0, 8)
  await register(page)
  await go(page, '/grind-tracker/discover')
  await button(page, 'Create spot').click()
  await dialog(page).getByLabel('Spot name').fill(name)
  await dialog(page).getByLabel('Item name', { exact: true }).fill('Morning bloom')
  await dialog(page).getByLabel('Silver per unit').fill('8325')
  await button(page, 'Save private spot').click()
  await expect(main(page)).toContainText(name)
  await button(page, 'More actions for ' + name).click()
  await page.getByRole('menuitem', { name: 'Publish spot' }).click()
  await dialog(page)
    .getByRole('checkbox', { name: /Publish this custom spot/ })
    .click()
  await button(page, 'Publish spot').click()
  await expect(dialog(page)).toHaveCount(0)
  await go(page, '/settings?tab=sharing')
  const posted = main(page).getByRole('link', { name: 'Open' })
  await expect(posted).toHaveAttribute('href', /\/grind-tracker\/discover\?spot=/)
  const path = await posted.getAttribute('href')
  const guest = await browser.newPage()
  await isolate(guest, baseURL)
  try {
    await go(guest, baseURL + path!)
    await expect(dialog(guest)).toContainText(name)
    await dialog(guest).getByRole('button', { name: 'Import', exact: true }).click()
    await button(guest, 'Import private copy').click()
    await expect(button(guest, 'Edit ' + name)).toBeVisible()
    await expect(guest.getByRole('link', { name: 'Timer', exact: true })).toHaveCount(0)
    await button(page, 'Delete').click()
    await button(page, 'Remove post').click()
    await expect(main(page)).toContainText('No public posts')
    await go(guest, baseURL + '/grind-tracker/discover?view=library')
    await button(guest, 'Edit ' + name).click()
    await expect(dialog(guest).getByLabel('Spot name')).toHaveValue(name)
    await expect(dialog(guest).getByLabel('Item name', { exact: true })).toHaveValue('Morning bloom')
    await go(guest, baseURL + path!)
    await expect(dialog(guest)).toContainText(/unavailable|no longer|withdrawn|not found/i)
  } finally {
    await guest.close()
  }
})

for (const kind of ['tier', 'look'] as const) {
  test(
    'a ' + kind + ' creator publishes, a second player saves and discusses it, and removal clears the thread',
    async ({ page, browser, baseURL }) => {
      const creator = await register(page)
      const tier = kind === 'tier'
      const title = 'Midnight hunt ' + randomUUID().slice(0, 6)
      if (tier) {
        await go(page, '/tier-list/create')
        await page.getByLabel('List title').fill(title)
        await button(page, 'Agent · Awakening').click()
        await dialog(page).getByRole('combobox', { name: 'Tier', exact: true }).click()
        await page.getByRole('option', { name: 'S', exact: true }).click()
        await dialog(page).getByLabel('Class note').fill('Comfortable at range')
        await button(page, 'Apply').click()
        await expect(page.getByRole('group', { name: 'S', exact: true })).toContainText('Agent')
      } else {
        await go(page, '/dressing-room/create?class=sorceress')
        await page.getByLabel(/Look name/).fill(title)
        await page.getByRole('tab', { name: /Face and hair/ }).click()
        const hair = page.getByRole('combobox', { name: 'Hair style' })
        const old = await hair.textContent()
        await hair.click()
        const options = page.getByRole('option')
        const hairIndex = (await options.allTextContents()).findIndex((name) => name !== old)
        await options.nth(hairIndex).click()
        await expect(hair).not.toHaveText(old!)
        await button(page, 'Undo').click()
        await expect(hair).toHaveText(old!)
        await button(page, 'Redo').click()
        await expect(hair).not.toHaveText(old!)
        await button(page, 'Rotate right').click()
        await expect(page.locator('main canvas').first()).toBeVisible()
      }
      await button(page, 'Publish').click()
      await dialog(page).getByRole('button', { name: 'Publish', exact: true }).click()
      await expect(page).toHaveURL(tier ? /\/tier-list\/view\// : /\/beauty-album\/preset\/post-/)
      const post = page.url()
      const reader = await browser.newPage()
      await isolate(reader, baseURL)
      try {
        await register(reader)
        await go(reader, post)
        await expect(main(reader)).toContainText(title)
        await button(reader, 'Add favorite · ' + title).click()
        await button(reader, 'Like · 0 likes').first().click()
        await expect(button(reader, 'Unlike · 1 likes')).toBeVisible()
        await reader.getByLabel('Public comment').fill('Would you use this at night?')
        await button(reader, 'Post comment').click()
        await expect(reader.getByRole('article').filter({ hasText: 'Would you use this at night?' })).toBeVisible()
        await go(reader, baseURL + '/settings?tab=sharing')
        await main(reader).getByRole('link', { name: 'Open' }).click()
        await expect(reader).toHaveURL(post + '#discussion')
        await expect(reader.getByRole('region', { name: 'Discussion' })).toBeInViewport()
        await main(reader).getByRole('link', { name: creator, exact: true }).first().click()
        await expect(reader).toHaveURL(/\/author\//)
        await expect(main(reader)).toContainText(title)
        await go(reader, baseURL + (tier ? '/tier-list/favorites' : '/beauty-album/favorites'))
        await expect(main(reader)).toContainText(title)
        await go(page, '/settings?tab=sharing')
        await button(page, 'Delete').click()
        await button(page, 'Remove post').click()
        await expect(main(page)).toContainText('No public posts')
        await go(reader, baseURL + '/settings?tab=sharing')
        await expect(main(reader)).toContainText('No public posts')
      } finally {
        await reader.close()
      }
    },
  )
}

test('saved regional drop prices reach market selections, personal items and OCR text without resetting a manual correction', async ({
  page,
}) => {
  const price = (name: string, id: number, amount: number) => ({
    kind: 'manual',
    key: 'rule' + id,
    item: name,
    id,
    enabled: true,
    updatedAt: Date.UTC(2026, 11, 28),
    price: amount,
  })
  const input = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: { 'grind.dropPrices.EU': [price('Black Stone', 16001, 999), price('Quiet Ember', 0, 600)] },
  }
  await go(page, '/settings')
  await page
    .locator('main input[type=file]')
    .setInputFiles({ name: 'prices.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(input)) })
  await button(page, 'Restore 1 record').click()
  await go(page, '/app')
  await button(page, 'Add item').click()
  await page.getByPlaceholder('Item name or ID').fill('16001')
  await page
    .getByRole('option', { name: /Black Stone/ })
    .first()
    .click()
  const value = page.getByLabel('Unit price of Black Stone', { exact: true })
  await expect(value).toHaveValue('999')
  await value.fill('432')
  await page.reload()
  await expect(value).toHaveValue('432')
  await button(page, 'Update prices').click()
  await expect(value).toHaveValue('999')
  await button(page, 'Read log').click()
  await page.getByLabel('Loot text', { exact: true }).fill('Black Stone x9\nQuiet Ember x2')
  await expect(dialog(page)).toContainText('Custom price · 600 each')
  await button(page, 'Add to loot').click()
  await expect(page.getByLabel('Quantity of Black Stone')).toHaveValue('10')
  await expect(page.getByLabel('Unit price of Quiet Ember')).toHaveValue('600')
  await button(page, 'PC region, Europe').click()
  await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
  await expect(value).toHaveCount(0)
  await button(page, 'Read log').click()
  await page.getByLabel('Loot text', { exact: true }).fill('Quiet Ember x2')
  await expect(dialog(page)).toContainText('Unmatched · manual price')
  await expect(button(page, 'Add to loot')).toBeDisabled()
})

test('community packing estimates are optional and reviewed screenshot counts take precedence', async ({ page }) => {
  await go(page, '/imperial-crates?q=9214')
  const row = page.locator('tbody tr').filter({ hasText: 'Teff Bread' }).first()
  const flag = page.getByRole('checkbox', { name: 'Include community counts' })
  await expect(row).toContainText('Community')
  await expect(row.getByRole('cell').nth(1)).toHaveText('390')
  await flag.click()
  await expect(row).toContainText('Set amount')
  await button(page, 'Add quantities').click()
  const image = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 730
    c.height = 136
    const ctx = c.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.fillStyle = 'black'
    ctx.font = '34px Arial'
    ctx.fillText('Teff Bread x390', 24, 48)
    ctx.fillText('Beer x60', 24, 98)
    return c.toDataURL('image/png').split(',')[1]
  })
  const d = dialog(page)
  await d
    .locator('input[type=file]')
    .setInputFiles({ name: 'boxes.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') })
  await button(page, 'Read crop').click()
  await expect(d.getByRole('checkbox', { name: 'Include Teff Bread', exact: true })).toBeChecked({ timeout: 25_000 })
  await expect(d).toContainText(/Beer already has a quantity/)
  await button(page, 'Save 1 recipe').click()
  await expect(row).toContainText('Edited')
  await page.reload()
  await expect(flag).not.toBeChecked()
  await expect(row.getByRole('cell').nth(1)).toHaveText('390')
  await flag.click()
  await expect(row).not.toContainText('Community')
})

test('local window mirror crops a synthetic guide and releases the video on dismissal, popup close and navigation', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type Fixture = Window & { sampleStream?: MediaStream; chosen?: number }
    const owner = window as Fixture
    Object.defineProperty(window, 'documentPictureInPicture', { value: undefined })
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options: DisplayMediaStreamOptions) => {
        if (options.audio !== false) throw Error('The mirror should never ask for audio')
        owner.chosen = (owner.chosen || 0) + 1
        const scene = document.createElement('canvas')
        scene.width = 640
        scene.height = 360
        const context = scene.getContext('2d')!
        const stream = scene.captureStream(12)
        const video = stream.getVideoTracks()[0]
        const paint = () => {
          if (video.readyState === 'ended') return
          context.fillStyle = 'darkslateblue'
          context.fillRect(0, 0, 640, 360)
          context.fillStyle = 'gold'
          context.fillRect(280, 70, 100, 125)
          requestAnimationFrame(paint)
        }
        paint()
        owner.sampleStream = stream
        return stream
      },
    })
  })
  const outbound: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') outbound.push(new URL(req.url()).pathname)
  })
  const status = () =>
    page.evaluate(
      () => (window as Window & { sampleStream?: MediaStream }).sampleStream?.getVideoTracks()[0].readyState,
    )
  await go(page, '/app#window-mirror')
  await button(page, 'Window mirror').click()
  await expect(dialog(page)).toContainText('Audio and OBS sharing are off')
  expect(await status()).toBeUndefined()
  await button(page, 'Choose window').click()
  await expect(button(page, 'Open mirror')).toBeEnabled()
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect.poll(status).toEqual('ended')
  const launch = async () => {
    await button(page, 'Window mirror').click()
    await button(page, 'Choose window').click()
    await expect(button(page, 'Open mirror')).toBeEnabled()
    const popup = page.context().waitForEvent('page')
    await button(page, 'Open mirror').click()
    const mirror = await popup
    await mirror.setViewportSize({ width: 440, height: 270 })
    await expect(mirror.locator('video')).toBeVisible()
    await expect.poll(() => mirror.locator('video').evaluate((video: HTMLVideoElement) => video.videoWidth)).toBe(640)
    await expect.poll(status).toEqual('live')
    return mirror
  }
  const mirror = await launch()
  await button(page, 'Edit mirror').click()
  await expect(button(page, 'Apply crop')).toBeEnabled()
  await expect
    .poll(() => page.locator('.cr-mirror-crop video').evaluate((video: HTMLVideoElement) => video.videoWidth))
    .toBe(640)
  await dialog(page).getByRole('checkbox', { name: 'Show border' }).click()
  const handle = page.locator('.cr-mirror-crop .ReactCrop__drag-handle.ord-se')
  const bounds = (await handle.boundingBox())!
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(bounds.x - 150, bounds.y - 110, { steps: 10 })
  await page.mouse.up()
  await button(page, 'Apply crop').click()
  await expect(mirror.locator('.cr-mirror-view')).not.toHaveClass(/framed/)
  await expect
    .poll(() =>
      mirror.locator('.cr-mirror-frame').evaluate((el) => el.querySelector('video')!.clientWidth / el.clientWidth),
    )
    .toBeGreaterThan(1.1)
  await mirror.close()
  await expect.poll(status).toEqual('ended')
  const final = await launch()
  await page.getByRole('link', { name: 'My journal', exact: true }).click()
  await expect(page).toHaveURL(/\/grind-tracker\/user\/summary/)
  await expect.poll(status).toEqual('ended')
  await expect.poll(() => final.isClosed()).toBe(true)
  expect(outbound).toEqual([])
})

test('declining a mirror grant keeps the companion working and does not open a window', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async () => {
        throw new DOMException('Denied', 'NotAllowedError')
      },
    }),
  )
  await go(page, '/app')
  await button(page, 'Window mirror').click()
  await button(page, 'Choose window').click()
  await expect(dialog(page).getByRole('alert')).toContainText('cancelled or blocked')
  expect(page.context().pages().length).toBe(1)
  await page.keyboard.press('Escape')
  await expect(button(page, 'Start timer')).toBeEnabled()
})

test('screen alerts monitor two crops after one explicit grant and stop the stream when the last watch closes', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type SignalFixture = Window & { sampleStream?: MediaStream; activeIcon?: boolean; chosen?: number }
    const owner = window as SignalFixture
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options: DisplayMediaStreamOptions) => {
        if (options.audio !== false) throw Error('Unexpected request for audio')
        owner.chosen = (owner.chosen || 0) + 1
        const scene = document.createElement('canvas')
        scene.width = 480
        scene.height = 260
        const context = scene.getContext('2d')!
        const stream = scene.captureStream(8)
        const video = stream.getVideoTracks()[0]
        const paint = () => {
          if (video.readyState === 'ended') return
          context.fillStyle = owner.activeIcon ? '#f1bd42' : '#201527'
          context.fillRect(0, 0, 480, 260)
          requestAnimationFrame(paint)
        }
        paint()
        owner.sampleStream = stream
        return stream
      },
    })
  })
  const outbound: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') outbound.push(new URL(req.url()).pathname)
  })
  const status = () =>
    page.evaluate(() => {
      const fixture = window as Window & { sampleStream?: MediaStream; chosen?: number }
      return [fixture.chosen || 0, fixture.sampleStream?.getVideoTracks()[0].readyState || 'absent']
    })
  await go(page, '/app#session-alerts')
  await button(page, 'Screen alerts').click()
  expect(await status()).toEqual([0, 'absent'])
  await button(page, 'Choose window').click()
  await selectChoice(page, 'Alert delay', '3 seconds')
  await button(page, 'Watch area').click()
  const rows = page.locator('.cr-signals-list')
  await expect(rows).toContainText('Waiting for activity')
  await button(page, 'Add area').click()
  await selectChoice(page, 'What to watch', 'Active buff')
  await selectChoice(page, 'Alert delay', '3 seconds')
  await page.getByLabel('Alert name').fill('Sample buff')
  await button(page, 'Watch area').click()
  expect(await status()).toEqual([1, 'live'])
  await expect(rows).toContainText('Watching')
  await page.evaluate(() => {
    ;(window as Window & { activeIcon?: boolean }).activeIcon = true
  })
  await expect(rows.getByText('Alert sent')).toHaveCount(2, { timeout: 10_000 })
  await expect(page.getByText('Sample buff changed. Check the indicator in game.')).toBeVisible()
  await expect(page.getByText('Crafting activity appears to have stopped.')).toBeVisible()
  await button(page, 'Stop watching Sample buff').click()
  expect(await status()).toEqual([1, 'live'])
  await button(page, 'Stop watching Crafting activity').click()
  await expect.poll(status).toEqual([1, 'ended'])
  await button(page, 'Screen alerts').click()
  await button(page, 'Choose window').click()
  await expect(button(page, 'Watch area')).toBeEnabled()
  await button(page, 'Cancel').click()
  expect(await status()).toEqual([2, 'ended'])
  await button(page, 'Screen alerts').click()
  await button(page, 'Choose window').click()
  await button(page, 'Watch area').click()
  await main(page).getByRole('link', { name: 'My journal' }).click()
  await expect.poll(status).toEqual([3, 'ended'])
  expect(outbound).toEqual([])
})

test('declining screen alerts or device notifications leaves the timer and in-page alerts usable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async () => {
        throw new DOMException('Denied', 'NotAllowedError')
      },
    })
    Object.defineProperty(window, 'Notification', {
      value: class {
        static permission = 'denied'
      },
    })
  })
  await go(page, '/app#session-alerts')
  await button(page, 'Screen alerts').click()
  await button(page, 'Choose window').click()
  await expect(dialog(page).getByRole('alert')).toContainText('cancelled or blocked')
  await button(page, 'Cancel').click()
  await button(page, 'Session alert settings').click()
  await expect(dialog(page).getByRole('switch', { name: 'Desktop notifications' })).toBeDisabled()
  await button(page, 'Test alert').click()
  await button(page, 'Done').click()
  await expect(page.getByText('Your session alert is ready.')).toBeVisible()
  await button(page, 'Start timer').click()
  await expect(button(page, 'Pause')).toBeVisible()
})

test('repeating grind goals can move, reset independently and track recorded combat metrics', async ({ page }) => {
  await go(page, '/app#grind-goals')
  await button(page, 'Grind spot').click()
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await page.getByLabel('Manual minutes').fill('30')
  await button(page, 'Set goals').click()
  await page.getByLabel('Target 1', { exact: true }).fill('1000000')
  await button(page, 'Add goal').click()
  await page.getByLabel('Item name 2').fill('Swamp Leaves')
  await page.getByLabel('Target 2', { exact: true }).fill('50')
  await button(page, 'Add goal').click()
  await selectChoice(page, 'Goal type 3', 'Kills')
  await page.getByLabel('Target 3', { exact: true }).fill('200')
  await button(page, 'Move goal 3 up').click()
  await selectChoice(page, 'Repeat when complete', 'Repeat each goal')
  await button(page, 'Save goals').click()
  const goals = page.locator('#grind-goals')
  await expect(goals.getByRole('progressbar').nth(1)).toHaveAttribute('aria-label', 'Kills goal')
  await page.getByLabel('Quantity', { exact: true }).fill('260')
  await expect(goals).toContainText('Completed 5 times')
  await button(page, 'Combat, EXP & drop rate').click()
  await page.getByLabel('Monsters killed').fill('421')
  await page.getByLabel('Starting EXP (%)').fill('50')
  await page.getByLabel('EXP gained (%)').fill('10')
  await expect(page.locator('.cr-combat-grid')).toContainText('02:00:00')
  await expect(page.locator('.cr-combat-stats')).toContainText('842')
  await expect(goals).toContainText('21 / 200')
  await expect(page.getByText('Kills reached. Completed 2 times.')).toBeVisible()
  await button(page, 'Reset Kills goal').click()
  await expect(goals).toContainText('0 / 200')
  await page.reload()
  await expect(goals).toContainText('0 / 200')
  await expect(goals).toContainText('Completed 5 times')
  await button(page, 'Save session').click()
  await expect(dialog(page)).toContainText('421')
  await expect(dialog(page)).toContainText('10%')
  await button(page, 'Save to journal').click()
  await expect(goals).toContainText('0 / 50')
  await expect(goals.getByText('Completed 0 times')).toHaveCount(3)
  await main(page).getByRole('link', { name: 'My journal' }).click()
  await expect(main(page)).toContainText('Tshira Ruins')
})

test('floating combat, clock and earnings summaries match individually selectable OBS layouts', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'documentPictureInPicture', { value: undefined }))
  await go(page, '/app')
  await button(page, 'Grind spot').click()
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await page.getByLabel('Manual minutes').fill('30')
  await page.getByLabel('Quantity', { exact: true }).fill('1000')
  await button(page, 'Combat, EXP & drop rate').click()
  await page.getByLabel('Monsters killed').fill('420')
  await page.getByLabel('Starting EXP (%)').fill('55')
  await page.getByLabel('EXP gained (%)').fill('15')
  const popup = page.waitForEvent('popup')
  await button(page, 'Open overlay').click()
  const overlay = await popup
  await overlay.setViewportSize({ width: 346, height: 450 })
  await button(overlay, 'Arrange widgets').click()
  for (const name of ['Combat & EXP', 'Game time', 'Recent summary']) {
    await overlay.getByRole('switch', { name: 'Show ' + name, exact: true }).click()
  }
  await overlay.getByRole('radio', { name: '3d', exact: true }).click()
  await overlay.getByRole('switch', { name: 'Full silver amounts' }).click()
  await button(overlay, 'Done editing').click()
  await expect(overlay.getByRole('region', { name: 'Combat & EXP' })).toContainText('840 / h')
  await expect(overlay.getByRole('region', { name: 'Game time' })).toContainText(/Day|Night/)
  await expect(overlay.getByRole('region', { name: 'Recent summary' })).toContainText('8,820,000')
  await expect(overlay.getByRole('region', { name: 'Recent summary' })).toContainText('Last 3 days')
  expect(await overlay.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(346)
  await button(overlay, 'Close overlay').click()
  await button(page, 'OBS source').click()
  const share = dialog(page)
  await share.getByRole('checkbox', { name: 'Net silver, silver per hour and junk count' }).uncheck()
  await share.getByRole('checkbox', { name: 'Level, EXP and kills' }).check()
  await share.getByRole('checkbox', { name: 'Recent earnings, top drops and tracked item counts' }).check()
  await expect(share).toContainText('Last 3 days')
  await button(page, 'Create private link').click()
  await selectChoice(page, 'Source layout', 'Combat & EXP')
  await share.getByRole('checkbox', { name: 'Transparent background' }).check()
  const link = () => page.getByLabel('Private OBS URL').inputValue()
  const url = await link()
  expect(url).toMatch(/\/overlay\?widget=combat&background=clear#[\w-]{32}$/)
  const guest = await browser.newPage({ viewport: { width: 360, height: 420 } })
  try {
    await guest.goto(url)
    await expect(main(guest)).toHaveClass(/clear/)
    await expect(main(guest)).toContainText('840 / h')
    await expect(main(guest)).toContainText('01:00:00')
    await expect(main(guest)).not.toContainText('Swamp Leaves')
    await expect(guest.getByRole('timer')).toHaveCount(0)
    await selectChoice(page, 'Source layout', 'Recent summary')
    await guest.goto(await link())
    await expect(main(guest)).toContainText('Swamp Leaves')
    await expect(main(guest)).toContainText('8,820,000')
    await expect(main(guest)).not.toContainText('Level 62')
    const response = await guest.request.get('/api/broadcast', {
      headers: { 'x-overlay-source': new URL(url).hash.slice(1) },
    })
    const { frame } = await response.json()
    expect(Object.keys(frame).sort()).toEqual(['accent', 'combat', 'elapsed', 'fullSilver', 'running', 'summary'])
    await button(page, 'Stop sharing').click()
    await expect(guest.getByRole('status')).toHaveText('Broadcast ended', { timeout: 8500 })
  } finally {
    await guest.close()
  }
})

test('rolling OCR skips identical frames, counts new lines and previews corrected proceeds before adding them', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type Fixture = Window & { sampleStream?: MediaStream; extra?: boolean; tones?: number }
    const owner = window as Fixture
    owner.tones = 0
    const tone = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      owner.tones = (owner.tones ?? 0) + 1
      return tone.apply(this, args)
    }
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options: DisplayMediaStreamOptions) => {
        if (options.audio !== false) throw Error('Unexpected request for audio')
        const scene = document.createElement('canvas')
        scene.width = 760
        scene.height = 170
        const context = scene.getContext('2d')!
        const stream = scene.captureStream(6)
        const video = stream.getVideoTracks()[0]
        const paint = () => {
          if (video.readyState === 'ended') return
          context.fillStyle = 'white'
          context.fillRect(0, 0, 760, 170)
          context.fillStyle = 'black'
          context.font = '34px Arial'
          context.fillText('Swamp Leaves x1000', 30, 54)
          if (owner.extra) context.fillText('Swamp Leaves x350', 30, 114)
          requestAnimationFrame(paint)
        }
        paint()
        owner.sampleStream = stream
        return stream
      },
    })
  })
  const outbound: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') outbound.push(new URL(req.url()).pathname)
  })
  await go(page, '/app')
  await button(page, 'Grind spot').click()
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await page.getByLabel('Quantity', { exact: true }).fill('30')
  const tones = () => page.evaluate(() => (window as Window & { tones: number }).tones)
  await button(page, 'Drop sounds').click()
  await button(page, 'Add rule').click()
  await dialog(page).getByLabel('Minimum value in silver').fill('8800')
  await button(page, 'Save rule').click()
  await page.keyboard.press('Escape')
  await button(page, 'Read log').click()
  await button(page, 'Choose a window').click()
  await expect(page.getByRole('checkbox', { name: 'Skip unchanged frames' })).toBeChecked()
  await button(page, 'Watch log').click()
  const editor = dialog(page)
  await expect(editor.getByRole('group', { name: 'Estimated loot value' })).toContainText('8,820,000', {
    timeout: 24000,
  })
  await expect(editor).toContainText('No change in the crop.', { timeout: 10500 })
  await expect(editor.getByLabel('Quantity of Swamp Leaves')).toHaveValue('1000')
  expect(await tones()).toBe(1)
  await page.evaluate(() => {
    ;(window as Window & { extra?: boolean }).extra = true
  })
  await expect(editor.getByLabel('Quantity of Swamp Leaves')).toHaveValue('1350', { timeout: 12500 })
  expect(await tones()).toBe(2)
  await expect(button(page, 'Add to loot')).toBeDisabled()
  await button(page, 'Stop & review').click()
  expect(
    await page.evaluate(
      () => (window as Window & { sampleStream?: MediaStream }).sampleStream?.getVideoTracks()[0].readyState,
    ),
  ).toBe('ended')
  await editor.getByLabel('Quantity of Swamp Leaves').fill('1200')
  await expect(editor).toContainText('10,848,600')
  await button(page, 'Add to loot').click()
  await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('1230')
  expect(await tones()).toBe(2)
  expect(outbound).toEqual([])
})
