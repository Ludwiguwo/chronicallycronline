import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { button, dialog, main, go, isolate, register, selectChoice } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))

test('Tier 1 overrides survive reload, apply to filters and restore published caps', async ({ page }) => {
  await go(page, '/character/default/node-war')
  const total = page.getByLabel('AP total', { exact: true })
  const cap = page.getByLabel('AP cap', { exact: true })
  const original = await cap.getAttribute('placeholder')
  expect(Number(original)).toBeGreaterThan(0)
  await total.fill('522')
  await cap.fill('450')
  await cap.blur()
  await expect(main(page)).toContainText('Custom limits')
  await page.getByRole('tab', { name: 'Over cap' }).click()
  await expect(total).toBeVisible()
  await page.getByRole('tab', { name: 'Below cap' }).click()
  await expect(total).toHaveCount(0)
  await page.reload()
  await expect(total).toHaveValue('522')
  await expect(cap).toHaveValue('450')
  await button(page, 'Restore published caps').click()
  await expect(cap).toHaveValue('')
  await expect(cap).toHaveAttribute('placeholder', original!)
  await expect(total).toHaveValue('522')
})

test('orb and knots, separately equipped mounts and a horse-only snapshot survive reload and import', async ({
  page,
  browser,
  baseURL,
}) => {
  await go(page, '/character/default/life-gear')
  await button(page, 'Equip +15 orb').click()
  await expect(page.getByRole('combobox', { name: 'Equipped orb' })).toContainText('+15')
  const claw = page.getByRole('switch', { name: /Pearl outfit socketed/ })
  await claw.click()
  await page.locator('.gear-knot-list').getByRole('checkbox').first().check()
  await go(page, '/character/default/ship-gear')
  await button(page, 'Equip all four parts').click()
  await expect(main(page)).toContainText('4 / 4 equipped')
  await go(page, '/character/default/horse-gear')
  await selectChoice(page, 'Equipment set', 'Krogdalo · Wind')
  await button(page, 'Equip all five parts').click()
  await expect(main(page)).toContainText('5 / 5 equipped')
  await page.reload()
  await expect(main(page)).toContainText('5 / 5 equipped')
  await button(page, 'Share').click()
  await expect(dialog(page).getByRole('combobox', { name: 'Export scope' })).toContainText(/horse/i)
  await button(page, 'Create public link').click()
  const link = await page.getByLabel('Share link', { exact: true }).inputValue()
  const id = new URL(link).searchParams.get('share')
  const snapshot = await (await page.request.get('/api/share/' + id)).json()
  expect(snapshot.data.part).toBe('horse')
  expect(Object.keys(snapshot.data.payload)).toEqual(['horse'])
  expect(Object.keys(snapshot.data.payload.horse.parts)).toHaveLength(5)
  await go(page, '/character/default/ship-gear')
  await expect(main(page)).toContainText('4 / 4 equipped')
  await go(page, '/character/default/life-gear')
  await expect(claw).toBeChecked()
  await expect(page.locator('.gear-knot-list').getByRole('checkbox').first()).toBeChecked()
  const guest = await browser.newPage()
  await isolate(guest, baseURL)
  try {
    await go(guest, link)
    await expect(dialog(guest)).toContainText(/horse/i)
    await button(guest, 'Import as new build').click()
    await expect(main(guest)).toContainText('5 / 5 equipped')
    await go(guest, baseURL + '/character/default/ship-gear')
    await expect(main(guest)).toContainText('0 / 4 equipped')
  } finally {
    await guest.close()
  }
})

test('optimizer compares a loadout, creates a separate copy and keeps budget filters usable', async ({ page }) => {
  await go(page, '/character/default/gear-optimizer')
  await button(page, 'Optimize preset').click()
  await expect(button(page, 'Save as copy')).toBeVisible({ timeout: 20000 })
  await expect(main(page)).toContainText('options tested')
  await button(page, 'Save as copy').click()
  await expect(page.getByRole('button', { name: 'Active build' })).toContainText('optimized')
  await go(page, '/character/default/silver-efficiency')
  const budget = page.getByLabel('Budget in silver · 0 for no limit')
  await budget.fill('1')
  await page.getByRole('tab', { name: 'DP', exact: true }).click()
  await expect(main(page)).toContainText(/No priced DP improvements|No DP improvements|No upgrades/)
  await budget.fill('0')
  await page.getByRole('switch', { name: 'Keep all sheet stats' }).click()
  await expect(page.getByRole('switch', { name: 'Keep all sheet stats' })).not.toBeChecked()
})

test('face transfers synchronize two 3D views, blend selected regions and preserve the original', async ({ page }) => {
  await go(page, '/beauty-album/preset-swapper')
  const preview = page.locator('.lk-canvas')
  const selection = page.getByRole('group', { name: 'Regions to transfer' })
  await expect(selection.getByRole('checkbox')).toHaveCount(15)
  await expect(preview).toHaveCount(2)
  await button(page, 'Clear').click()
  await expect(button(page, 'Save as new look')).toBeDisabled()
  await button(page, 'Face only').click()
  const slider = page.getByRole('slider', { name: 'Shape blend' })
  await slider.press('ArrowLeft')
  await expect(slider).toHaveAttribute('aria-valuenow', '99')
  await selection.getByRole('checkbox', { name: 'Hair color' }).check()
  const origin = page.getByRole('combobox', { name: 'Start with' })
  const original = await origin.textContent()
  await button(page, 'Switch direction').click()
  await expect(origin).not.toHaveText(original!)
  await page.getByRole('switch', { name: 'Compare with original' }).click()
  await expect(preview).toHaveCount(1)
  await selectChoice(page, 'Transfer', 'Outfit')
  await expect(selection).toHaveCount(0)
  await selectChoice(page, 'Transfer', 'Face regions')
  await expect(selection.getByRole('checkbox', { name: 'Hair color' })).toBeChecked()
  await page.getByRole('switch', { name: 'Compare with original' }).click()
  await expect(preview).toHaveCount(2)
  await page.getByRole('link', { name: 'Continue in dressing room' }).click()
  await expect(page).toHaveURL(/\/dressing-room\/create/)
  await expect(page.getByLabel(/Look name/)).toBeVisible()
})

test('field sightings can be reported, updated and withdrawn independently from boss alarms', async ({ page }) => {
  await register(page)
  await go(page, '/boss-timer#field-reports')
  const reports = page.getByRole('region', { name: 'Field boss and hunting reports' })
  await expect(reports).toBeInViewport()
  await button(page, 'Report sighting').click()
  await expect(dialog(page).getByRole('combobox', { name: 'Target' })).toContainText('Blue Whale')
  await dialog(page).getByLabel('Server channel').fill('Balenos-3')
  await dialog(page).getByLabel('HP remaining (%)').fill('72')
  await dialog(page).getByRole('combobox', { name: 'Hunting route' }).click()
  await page.getByRole('option').first().click()
  await dialog(page).getByLabel('Nearby landmark or direction').fill('North of the pier')
  await button(page, 'Post sighting').click()
  await expect(reports).toContainText('North of the pier')
  await button(page, 'Update Blue Whale on Balenos-3').click()
  await dialog(page).getByRole('tab', { name: 'Gone' }).click()
  await button(page, 'Post sighting').click()
  await expect(dialog(page)).toHaveCount(0)
  await go(page, '/settings?tab=sharing')
  await expect(main(page).getByRole('link', { name: 'Open' }).first()).toHaveAttribute(
    'href',
    '/boss-timer#field-reports',
  )
  await button(page, 'Delete').first().click()
  await button(page, 'Remove post').click()
  await expect(button(page, 'Delete')).toHaveCount(1)
})

async function downloadCard(page: Page) {
  const file = page.waitForEvent('download')
  await button(page, 'Download PNG').click()
  const downloaded = await file
  const data = await readFile(await downloaded.path())
  if (process.env.CRONLINE_TEST_EXPORTS)
    await downloaded.saveAs(process.env.CRONLINE_TEST_EXPORTS + '/' + downloaded.suggestedFilename())
  expect(downloaded.suggestedFilename()).toMatch(/\.png$/)
  expect(data.subarray(1, 4).toString('ascii')).toBe('PNG')
  expect(data.readUInt32BE(16)).toBe(1200)
  expect(data.readUInt32BE(20)).toBeGreaterThan(380)
  expect(data.length).toBeGreaterThan(10000)
  return data
}

test('custom prices, private receipt, compact filters, insights and a shared league card agree', async ({
  page,
}, info) => {
  const player = await register(page)
  await go(page, '/grind-tracker/custom-prices')
  await page.getByRole('link',{ name: 'Advanced prices & recipes' }).click()
  await button(page, 'Add price').click()
  await dialog(page).getByLabel('Drop name', { exact: true }).fill('Misty Quartz')
  await dialog(page).getByLabel('Silver per unit').fill('2400000')
  await button(page, 'Save price').click()
  await expect(main(page)).toContainText('Misty Quartz')
  await go(page, '/app')
  await button(page, 'Grind spot').click()
  await page.getByPlaceholder('Search or type a custom zone').fill('Tshira')
  await page.getByRole('option', { name: /Tshira Ruins/ }).click()
  await page.getByLabel('Manual minutes').fill('60')
  await page.getByLabel('Quantity', { exact: true }).fill('1000')
  await button(page, 'Character, costs & tax').click()
  await page.getByLabel('Character', { exact: true }).fill('Private name')
  await selectChoice(page, 'Class', 'Warrior')
  await page.getByLabel('Session notes').fill('Secret rotation')
  await button(page, 'Read log').click()
  await page.getByLabel('Loot text', { exact: true }).fill('Misty Quartz x5')
  await expect(dialog(page)).toContainText('20,820,000')
  await button(page, 'Add to loot').click()
  await button(page, 'Save session').click()
  await button(page, 'Save to journal').click()
  await expect(dialog(page)).toHaveCount(0)
  await go(page, '/grind-tracker/user/sessions')
  const menu = button(page, 'Actions for Tshira Ruins')
  await menu.click()
  await page.getByRole('menuitem', { name: 'PNG receipt' }).click()
  const preview = dialog(page).getByRole('region', { name: 'PNG preview' })
  await expect(preview).toBeVisible()
  await expect(dialog(page).getByRole('checkbox', { name: 'Character name' })).not.toBeChecked()
  await expect(preview.getByRole('img')).not.toHaveAccessibleName(/Private name|Secret rotation/)
  await dialog(page).getByRole('checkbox', { name: 'Item names, quantities and prices' }).check()
  await button(page, 'Actual size').click()
  await expect(button(page, 'Fit preview')).toBeVisible()
  await info.attach('receipt', { body: await downloadCard(page), contentType: 'image/png' })
  if (await dialog(page).isVisible()) await button(page, 'Cancel').click()
  await button(page, 'Filters').click()
  await button(page, 'Silver, duration & loot').click()
  await page.getByLabel('Min net silver').fill('21M')
  await page.keyboard.press('Escape')
  await expect(main(page)).toContainText('No matching sessions')
  await button(page, 'Clear filters').click()
  await expect(menu).toBeVisible()
  await go(page, '/grind-tracker/insights')
  await expect(main(page)).toContainText('Tshira Ruins')
  await page.getByRole('tab', { name: 'Classes' }).click()
  await expect(main(page)).toContainText('Warrior')
  await page.getByRole('tab', { name: 'Sessions', exact: true }).click()
  await expect(main(page)).toContainText('Tshira Ruins')
  await go(page, '/grind-tracker/user/sessions')
  await menu.click()
  await page.getByRole('menuitem', { name: 'Share with league' }).click()
  await expect(dialog(page)).not.toContainText('Private name')
  await expect(dialog(page)).not.toContainText('Secret rotation')
  await dialog(page)
    .getByRole('checkbox', { name: /Publish this report/ })
    .check()
  await button(page, 'Publish report').click()
  await expect(dialog(page)).toHaveCount(0)
  await go(page, '/grind-tracker/league?view=season')
  await expect(main(page)).toContainText(player)
  await button(page, 'League card').first().click()
  await expect(dialog(page).getByRole('checkbox', { name: 'Public family name' })).not.toBeChecked()
  await info.attach('league-card', { body: await downloadCard(page), contentType: 'image/png' })
})

test('voice preferences use only a local English voice and carry from the boss timer into companion alerts', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type Event = { voice: string; rate: number; text: string }
    const owner = window as Window & { spoken: Event[] }
    owner.spoken = []
    class Utterance {
      constructor(public text: string) {}
    }
    const english = { lang: 'en-US', name: 'Test English', default: true, voiceURI: 'local-en', localService: true }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [
          english,
          { ...english, name: 'Network voice', localService: false, voiceURI: 'remote-en' },
          { ...english, lang: 'fr-FR', name: 'Test French', voiceURI: 'local-fr' },
        ],
        speak: (speech: SpeechSynthesisUtterance) =>
          owner.spoken.push({ text: speech.text, voice: speech.voice?.voiceURI || '', rate: speech.rate }),
      },
    })
  })
  const events = () => page.evaluate(() => (window as Window & { spoken: unknown[] }).spoken)
  await go(page, '/boss-timer')
  await page
    .getByRole('complementary', { name: 'Boss alert preferences' })
    .getByRole('button', { name: 'Settings', exact: true })
    .click()
  await dialog(page).getByRole('switch', { name: 'Voice announcements' }).click()
  await page.getByRole('combobox', { name: 'English voice' }).click()
  await expect(page.getByRole('option')).toHaveCount(2)
  await page.getByRole('option', { name: 'Test English · en-US', exact: true }).click()
  await page.getByRole('slider', { name: 'Speech speed' }).press('ArrowRight')
  await button(page, 'Test voice').click()
  const sample = await events()
  expect(sample).toHaveLength(1)
  expect(sample[0]).toMatchObject({ voice: 'local-en', rate: 1.1 })
  await page.keyboard.press('Escape')
  await go(page, '/app#session-alerts')
  await button(page, 'Session alert settings').click()
  await dialog(page).getByRole('switch', { name: 'Read alerts aloud' }).check()
  await button(page, 'Test alert').click()
  expect(await events()).toEqual([{ voice: 'local-en', rate: 1.1, text: 'Your session alert is ready.' }])
})
