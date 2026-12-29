import { test, expect, type Page } from '@playwright/test'
import { button, dialog, go, isolate, register, selectChoice, main } from './steps'

async function player(page: Page, net: number) {
  const author = await register(page)
  const {
    profile: { id: userId },
  } = await (await page.request.get('/api/session')).json()
  const data = {
    v: 1,
    key: 'session-key',
    spot: 'Tshira Ruins',
    mode: 'pve',
    seconds: 3600,
    className: 'Warrior',
    spec: '',
    level: 62,
    exp: 0,
    expBonus: 0,
    trash: 10,
    kills: 42,
    net,
  }
  const report = await page.request.post('/api/board/grind', {
    data: { region: 'KR', userId, submittedAt: Date.now(), data },
  })
  expect(report.ok()).toBe(true)
  return { userId, author, region: 'KR' }
}

test('live chase uses followed players and separates unpublished projections from public ranks and OBS', async ({
  page,
  browser,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await page.addInitScript(() => Object.defineProperty(window, 'documentPictureInPicture', { value: undefined }))
  const other = await browser.newPage({ baseURL })
  const guest = await browser.newPage({ baseURL })
  try {
    const rival = await player(other, 2000)
    const me = await player(page, 1000)
    for (const [key, value] of [
      ['region', 'KR'],
      ['grind.rivals', [rival]],
    ]) {
      const result = await page.request.put('/api/records', { data: { userId: me.userId, key, value, version: 0 } })
      expect(result.ok()).toBe(true)
    }
    await go(page, '/app')
    await button(page, 'Character, costs & tax').click()
    const draft = page.getByLabel('Additional silver')
    await draft.fill('600')
    const opening = page.waitForEvent('popup')
    await button(page, 'Open overlay').click()
    const overlay = await opening
    await overlay.setViewportSize({ width: 346, height: 510 })
    await button(overlay, 'Arrange widgets').click()
    for (const label of ['League rank', 'League chase']) {
      await overlay.getByRole('switch', { name: 'Show ' + label, exact: true }).click()
    }
    for (const name of ['Week', 'Crest', 'Rivals']) await overlay.getByRole('radio', { name, exact: true }).click()
    await button(overlay, 'Done editing').click()
    const score = overlay.getByRole('region', { name: 'League rank' })
    const chase = overlay.getByRole('region', { name: 'League chase' })
    await expect(score).toContainText('#2')
    await expect(score).toContainText('Week')
    await expect(chase).toContainText(rival.author)
    await expect(chase).toContainText('401')
    await draft.fill('1001')
    await expect(chase).toContainText('Leading this board')
    await expect(chase).toContainText('#2 → #1')
    await expect(score).toContainText('#2')
    expect(await overlay.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(346)
    await button(page, 'OBS source').click()
    const source = dialog(page)
    await source.getByRole('checkbox', { name: 'Net silver, silver per hour and junk count' }).uncheck()
    await source.getByRole('checkbox', { name: 'League chase projection and silver to pass' }).check()
    await button(page, 'Create private link').click()
    await selectChoice(page, 'Source layout', 'League chase')
    const url = await page.getByLabel('Private OBS URL').inputValue()
    expect(url).toContain('widget=chase')
    await guest.goto(url)
    await expect(main(guest)).toContainText('Leading this board', { timeout: 11000 })
    const feed = await page.request.get('/api/broadcast', { headers: { 'x-overlay-source': url.split('#')[1] } })
    const frame = (await feed.json()).frame
    expect(frame.chase).toEqual({ projected: 1, rank: 2, players: 2, period: 'weekly', board: 'rivals' })
    expect(JSON.stringify(frame)).not.toContain(rival.author)
    expect(JSON.stringify(frame)).not.toContain(me.author)
    expect(frame.amounts).toBeUndefined()
    await button(page, 'Stop sharing').click()
    await button(overlay, 'Close overlay').click()
  } finally {
    await other.request.delete('/api/account')
    await page.request.delete('/api/account')
    await guest.close()
    await other.close()
  }
})
