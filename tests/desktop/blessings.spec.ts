import { test, expect } from '@playwright/test'
import { button, go, isolate, register } from './steps'

test('temporary blessings follow their channel and region without changing equipment values', async ({
  page,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await register(page)
  const url = '/api/board/server-buffs'
  const ids: string[] = []
  const report = async (data: Record<string, unknown>) => {
    const response = await page.request.post(url, { data: { region: 'EU', data } })
    expect(response.ok()).toBe(true)
    ids.push((await response.json()).id)
  }
  await go(page, '/character/default')
  const box = page.locator('.gp-builder-left')
  const score = box.locator('.gear-score')
  const before = await score.ariaSnapshot()
  try {
    await report({ buff: 'earth', place: 'Balenos-1', remaining: 130 })
    await report({ buff: 'moon', place: 'Balenos 1', remaining: 40, source: 'Songakshi' })
    await report({ buff: 'moon', place: 'Balenos-1', remaining: 123, source: 'Songakshi' })
    await report({ buff: 'sun', place: 'Velia-1', remaining: 25, source: 'Golden Pig King' })
    await page.reload()
    await box.getByRole('button', { name: 'AP +1 · DP +1 reported in EU' }).click()
    const rows = box.getByRole('listitem')
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText('Velia-1')
    await expect(rows.last()).toContainText('Balenos-1')
    await expect(rows.last()).toContainText('123 min')
    await expect(rows.last()).toContainText('Songakshi')
    expect(await score.ariaSnapshot()).toEqual(before)
    await button(page, 'PC region, Europe').click()
    await page.getByRole('menuitemradio', { name: 'NA North America' }).click()
    await expect(box).toContainText('No active AP or DP reports for NA.')
    await expect(rows).toHaveCount(0)
    expect(await score.ariaSnapshot()).toEqual(before)
    await box.getByRole('link', { name: 'Server buffs' }).click()
    await expect(page).toHaveURL(/\/server-buffs$/)
  } finally {
    for (const id of ids) await page.request.delete(url + '/' + id)
  }
})
