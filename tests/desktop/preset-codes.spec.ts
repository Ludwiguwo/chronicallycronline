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

test('full crystal comparison separates locked pieces, swaps both columns and keeps the editor draft', async ({
  page,
}) => {
  await manager(page, 'Crystals')
  const good = { name: 'Upper corners', export: { 1: 15672, 3: 15672, 4: 15677, 7: 15677, 15: 15641, 30: 15281 } }
  await paste(page, good)
  const active = page.locator('.gl-stat-table')
  await expect(active).toContainText('Critical Hit Damage10%')
  await button(page, 'Compare Presets').click()
  const view = dialog(page)
  const row = view.getByRole('row').filter({ hasText: 'Critical Hit Damage' })
  await expect(row.getByRole('cell')).toHaveText(['22%', '+22%', '0%'])
  await expect(view.locator('.gl-cmp-icon[data-inactive="true"]')).toHaveCount(2)
  await expect(view.locator('.gl-cmp-exclusive>div').first().getByText('Corrupted Magic Crystal')).toBeVisible()
  await expect(view.locator('.gl-cmp-totals strong').nth(1)).toHaveText('6 stats')
  await button(page, 'Swap').click()
  await expect(row.getByRole('cell')).toHaveText(['0%', '-22%', '22%'])
  await page.keyboard.press('Escape')
  await expect(page.locator('.gl-compare')).toHaveCount(0)
  await expect(active).toContainText('Critical Hit Damage10%')
  expect(await code(page)).toEqual(good)
})

test('consumable comparison changes either preset and can show equal stats on a phone', async ({ page }) => {
  await manager(page, 'Consumables')
  await paste(page, { name: 'Regional items', export: '43706,9692,795,761879' })
  await presetButton(page, 'Save').click()
  await paste(page, { name: 'Seafood', export: '43706,9691,795,761879' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.gl-manager-nav').getByRole('radio', { name: 'Stats' }).click()
  await button(page, 'Compare Presets').click()
  const view = dialog(page)
  await expect(view.locator('.gl-cmp-totals strong').nth(1)).toHaveText('6 stats')
  await expect(view.locator('.gl-cmp-tools')).toContainText('6 equal stats hidden')
  await view.getByRole('combobox', { name: 'Left preset' }).click()
  await page.getByRole('option', { name: 'Regional items', exact: true }).click()
  await expect(view.locator('.gl-cmp-tools')).toContainText('21 equal stats hidden')
  await expect(view.locator('.gl-cmp-common img')).toHaveCount(3)
  await expect(view.locator('.gl-cmp-exclusive')).toContainText('(180 min)')
  await expect(view.locator('.gl-cmp-exclusive')).toContainText('(120 min)')
  await view.getByRole('switch', { name: 'Differences only' }).click()
  await expect(view.locator('.gl-cmp-table tbody tr:not(.gl-cmp-group,.gl-cmp-cost)')).toHaveCount(21)
  await view.getByRole('combobox', { name: 'Right preset' }).click()
  await page.getByRole('option', { name: 'Seafood', exact: true }).click()
  await expect(view.locator('.gl-cmp-totals strong').nth(1)).toHaveText('16 stats')
  expect(
    await view.evaluate((el) => el.clientWidth >= el.scrollWidth && el.getBoundingClientRect().right <= innerWidth),
  ).toBe(true)
  await dismiss(page)
  await expect(page.getByLabel('Preset name', { exact: true })).toHaveValue('Seafood')
})

test('preset rows fit the available width and preserve the complete ordered library on phones', async ({ page }) => {
  const foods = '9201,9204,9279,9434,9458,9460,9470,9484,9496,9602,9608,9609,9634,9638,820148'
  const name = 'Preset #1589894'
  const prices = Object.fromEntries(foods.split(',').map((id) => [id, 17086667]))
  await page.route('**/api/market/prices?*', (r) =>
    r.fulfill({ json: { asOf: 1798502400000, source: 'PC Europe', prices } }),
  )
  await manager(page, 'Consumables')
  await paste(page, { name, export: foods.split(',').reverse().join(',') })
  const selected = page.locator('.gl-selected-buffs img')
  await expect(selected).toHaveCount(15)
  const art = await selected.evaluateAll((els) => els.map((e) => e.getAttribute('src')))
  expect(art[0]).toBe('/gear/items/9201.webp')
  expect(art.at(-1)).toBe('/gear/items/820148.webp')
  expect((await code(page)).export).toEqual(foods)
  await dismiss(page)
  await presetButton(page, 'Save & equip').click()
  const row = page.getByRole('radio', { name, exact: true })
  const current = page.locator('.gl-current .gl-preview-art img')
  await expect(current).toHaveCount(15)
  expect(await current.evaluateAll((els) => els.map((e) => e.getAttribute('src')))).toEqual(art)
  await expect(row.locator('img')).toHaveCount(8)
  await expect(row.locator('.gl-more')).toHaveText('+7')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(row.locator('.gl-more')).toHaveText('+15')
  const mainTab = (label: string) => page.locator('.gp-mobile-tabs').getByRole('radio', { name: label, exact: true })
  await mainTab('Stats').click()
  await mainTab('Edit').click()
  await button(page, 'Manage presets').click()
  const view = dialog(page)
  const panel = (name: string) => view.locator('.gl-manager-nav').getByRole('radio', { name, exact: true })
  await expect(panel('Presets')).toHaveAttribute('aria-checked', 'true')
  const libraryRow = view.locator('.gl-saved-row').filter({ hasText: name })
  await expect(libraryRow.locator('img')).toHaveCount(15)
  await expect(view.locator('.gl-editor-scroll')).toBeHidden()
  expect(await libraryRow.evaluate((e) => e.clientHeight >= e.scrollHeight && e.clientWidth >= e.scrollWidth)).toBe(
    true,
  )
  await libraryRow.getByText(name, { exact: true }).click()
  await expect(panel('Edit')).toHaveAttribute('aria-checked', 'true')
  const input = view.getByLabel('Preset name', { exact: true })
  await input.fill('Daily cooking')
  await panel('Stats').click()
  await expect(view.locator('.gl-price-box')).toContainText('Hourly cost')
  await expect(view.locator('.gl-stat-table')).toBeVisible()
  await expect(input).toBeHidden()
  await panel('Presets').click()
  await libraryRow.getByText(name, { exact: true }).click()
  await expect(input).toHaveValue('Daily cooking')
  await page.setViewportSize({ width: 1024, height: 810 })
  await expect(view.locator('.gl-presets')).toBeVisible()
  await expect(view.locator('.gl-stat-table')).toBeVisible()
  await expect(input).toHaveValue('Daily cooking')
  await expect(view.locator('.gl-manager-nav')).toHaveCount(0)
})

test('applied crystals split inactive copies, keep the full library stack and remember the board animation', async ({
  page,
}) => {
  await manager(page, 'Crystals')
  const data = { name: 'Upper corners', export: { 1: 15672, 3: 15672, 4: 15677, 7: 15677, 15: 15641, 30: 15281 } }
  await paste(page, data)
  const animation = page.getByRole('switch', { name: 'Animation' })
  await expect(animation).toHaveAttribute('aria-checked', 'true')
  await animation.click()
  await expect(page.locator('.gl-manager .gl-orbit')).toHaveCount(0)
  await presetButton(page, 'Save & equip').click()
  const current = page.locator('.gl-current')
  await expect(current.locator('.gl-inline-crystals').first()).toContainText('5 / 17')
  await expect(current.locator('.gl-inline-crystals').last()).toContainText('1 / 6')
  await expect(current.locator('.gl-stack-count')).toHaveText('2')
  await expect(current.locator('img')).toHaveCount(5)
  await expect(current.locator('[data-inactive=true]')).toHaveCount(2)
  await current.locator('[data-inactive=true]').first().hover()
  await expect(page.locator('.gear-tooltip').first()).toContainText('Inactive for this build')
  await page.reload()
  await button(page, 'Crystal preset').click()
  await button(page, 'Manage presets').click()
  await expect(animation).toHaveAttribute('aria-checked', 'false')
  const saved = page.locator('.gl-library .gl-saved-row').filter({ hasText: 'Upper corners' })
  await expect(saved.locator('img')).toHaveCount(4)
  await expect(saved.locator('.gl-stack-count')).toHaveCount(2)
  await animation.click()
  await expect(page.locator('.gl-orbit .gl-orbit-square')).toHaveCount(4)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.gl-orbit')).toBeHidden()
  await expect(page.locator('.gl-manager .gl-socket')).toHaveCount(23)
})

test('add-on previews show the selected skill art, saved duration tiers and two phone panels', async ({ page }) => {
  await go(page, '/character/default')
  await page.getByRole('tab', { name: 'Addons', exact: true }).click()
  await page.getByRole('radio', { name: 'Example Preset', exact: true }).click()
  const icon = page.locator('.gl-current .gl-icon-wrap').first()
  await icon.hover()
  const preview = page.locator('.gear-tooltip > .gl-addon-preview')
  await expect(preview.locator('strong')).toHaveText('Solar Flare I')
  await expect(preview.locator('img')).toHaveAttribute('src', '/gear/skills/phm_skill_1733.webp')
  await expect(preview.locator('.gl-effect-text')).toHaveText([
    'Attack/Casting Speed +10% for 12 sec',
    'All DP -20 for 10 sec to target',
  ])
  await page.setViewportSize({ width: 390, height: 844 })
  await button(page, 'Manage presets').click()
  const nav = page.locator('.gl-manager-nav')
  await expect(nav.getByRole('radio')).toHaveText(['Presets', 'Edit'])
  await nav.getByRole('radio', { name: 'Edit' }).click()
  await expect(page.locator('.gl-rotation-choice')).toHaveCount(6)
  await expect(page.locator('.gl-rotation-choice').first()).toContainText('Solar Flare I')
})
