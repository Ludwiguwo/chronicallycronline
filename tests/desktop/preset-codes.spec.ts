import { test, expect, type Page } from '@playwright/test'
import { button, dialog, go, isolate } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))
async function manager(page: Page, tab: string) {
  await go(page, '/character/default')
  await page.getByRole('tab', { name: tab, exact: true }).click()
  await page.getByRole('radio', { name: 'Example Preset', exact: true }).click()
  await page.locator('.gl-current').getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.locator('.gl-manager')).toBeVisible()
}
const presetButton = (page: Page, name: string) =>
  page.locator('.gl-manager').getByRole('button', { name, exact: true })
const dismiss = async (page: Page) => dialog(page).getByRole('button', { name: 'Close', exact: true }).click()
async function paste(page: Page, value: object) {
  await presetButton(page, 'Import').click()
  await page.getByLabel('Preset code', { exact: true }).fill(JSON.stringify(value))
  await button(page, 'Review preset').click()
}
async function code(page: Page) {
  await presetButton(page, 'Export').click()
  return JSON.parse(await page.getByLabel('Garmoth preset code', { exact: true }).inputValue())
}
test('pasting a public crystal code checks the full preset and preserves positions on review, save, export and reload', async ({
  page,
}) => {
  await manager(page, 'Crystals')
  const good = { name: 'Upper corners', export: { 1: 15672, 3: 15672, 4: 15677, 7: 15677, 15: 15641, 30: 15281 } }
  await paste(page, { name: 'Invalid album', export: { 1: 15672, 3: 15672, 4: 15672 } })
  await expect(dialog(page).getByRole('alert')).toContainText('compatible')
  await page.getByLabel('Preset code', { exact: true }).fill(JSON.stringify(good))
  await button(page, 'Review preset').click()
  await expect(page.getByLabel('Preset name', { exact: true })).toHaveValue(good.name)
  const board = page.locator('.gl-manager .gl-board')
  await expect(board.locator('.has-crystal')).toHaveCount(6)
  await expect(board.locator('.is-locked.has-crystal')).toHaveCount(2)
  await expect(board.getByRole('button', { name: /^Outfit · Ancient Spirit/ })).toBeVisible()
  expect(await code(page)).toEqual(good)
  const [backup] = await Promise.all([page.waitForEvent('download'), button(page, 'Download JSON').click()])
  const stream = await backup.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(chunk)
  const raw = Buffer.concat(chunks)
  const doc = JSON.parse(raw.toString())
  expect(doc.part).toBe('crystals')
  expect(doc.payload.crystals[17]).toBe(-4)
  await dismiss(page)
  await presetButton(page, 'Save & equip').click()
  await page.reload()
  await button(page, 'Crystal preset').click()
  await expect(page.getByRole('radio', { name: good.name, exact: true })).toHaveAttribute('aria-checked', 'true')
  await page.locator('.gl-current').getByRole('button', { name: 'Edit', exact: true }).click()
  await presetButton(page, 'Import').click()
  await page
    .getByLabel('Choose JSON file')
    .setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer: raw })
  await expect(board.locator('.has-crystal')).toHaveCount(6)
  expect(await code(page)).toEqual(good)
})
test('consumable codes use public IDs for non-market items and refuse a different preset type', async ({ page }) => {
  await manager(page, 'Consumables')
  expect(await code(page)).toEqual({ name: 'Example Preset', export: '99999902,9692,795,761879' })
  await dismiss(page)
  await paste(page, { name: 'Wrong kind', export: { 1: 15672 } })
  await expect(dialog(page).getByRole('alert')).toContainText('consumable preset')
  const data = { name: 'Combat', export: '43706,9692,795' }
  await page.getByLabel('Preset code', { exact: true }).fill(JSON.stringify(data))
  await button(page, 'Review preset').click()
  await expect(button(page, 'Remove [Villa] Body Enhancement (180 min)')).toBeVisible()
  await expect(page.locator('.gl-selected-buffs img')).toHaveCount(3)
  expect(await code(page)).toEqual(data)
  await dismiss(page)
  await presetButton(page, 'Save & equip').click()
  await expect(page.locator('.gl-current')).toContainText('Combat')
})
test('add-on exports retain saved effect tiers and permit reviewing a different class without equipping it', async ({
  page,
}) => {
  await manager(page, 'Addons')
  const warrior = {
    class_id: 5,
    spec: 0,
    name: 'Example Preset',
    addons: { 1: [1733, 14, 20], 2: [1758, 21, 3], 3: [1759, 20, 2], 4: [1748, 20, 29] },
  }
  expect(await code(page)).toEqual(warrior)
  await dismiss(page)
  const ranger = { class_id: 1, spec: 0, name: 'Ranger export', addons: { 1: [6757, 2, 5], 2: [6758, 0, 0] } }
  await paste(page, ranger)
  await expect(page.locator('.gl-manager')).toContainText("Spirit's Haven")
  await expect(page.locator('.gl-manager')).toContainText('Guardian Wind')
  await expect(presetButton(page, 'Save & equip')).toBeDisabled()
  expect(await code(page)).toEqual(ranger)
  await dismiss(page)
  await presetButton(page, 'Save').click()
  await dismiss(page)
  await expect(page.locator('.gp-emblem')).toHaveAttribute('alt', 'Warrior')
})
test('the main gear import also reviews copied preset codes without modifying the current build', async ({ page }) => {
  await go(page, '/character/default')
  await button(page, 'Import').click()
  await page.getByLabel('Or paste JSON').fill(JSON.stringify({ name: 'Crystal copy', export: { 3: 15677, 7: 15677 } }))
  await button(page, 'Review import').click()
  await expect(button(page, 'Import as new build')).toBeEnabled()
  await button(page, 'Import as new build').click()
  await expect(page.locator('.gp-builds .gp-pick-build')).toHaveCount(2)
  await expect(page.locator('.gp-mini .gp-filled')).toHaveCount(2)
  await page.locator('.gp-pick-build').first().click()
  await expect(page.locator('.gp-mini .gp-filled')).toHaveCount(0)
})
