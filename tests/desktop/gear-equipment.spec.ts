import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { button, go, isolate } from './steps'

test.beforeEach(async ({ page, baseURL }) => isolate(page, baseURL))
const option = (page: Page, name: string) => page.getByRole('option', { name, exact: true })
const slot = (page: Page, name: string) => page.locator('.gp-wheel [data-slot="' + name + '"]')
const select = (page: Page, label: string) => page.getByRole('radio', { name: label, exact: true })
const pick = async (page: Page, key: string, name: string) => {
  await slot(page, key).click()
  if (!(await page.locator('.gp-select-content:visible').count()))
    await page.locator('.gp-pick-section .gp-select-trigger').click()
  await page.locator('.gp-select-content input').fill(name)
  await option(page, name).click()
  await expect(page.locator('.gp-select-content')).toHaveCount(0)
}

test('arrow keys preview the highlighted item and Enter and Escape return to the same selector', async ({ page }) => {
  await go(page, '/character/default')
  const search = page.getByRole('combobox', { name: 'Helmet', exact: true })
  const trigger = page.locator('.gp-pick-section .gp-select-trigger')
  const tip = page.getByRole('tooltip')
  await expect(search).toBeFocused()
  await search.press('ArrowDown')
  await expect(tip).toContainText("PEN Labreska's Helmet")
  await expect(search).toBeFocused()
  await search.press('ArrowDown')
  await expect(tip).toContainText('PEN Blackstar Helmet')
  await expect(slot(page, 'helmet')).toHaveAccessibleName(/Empty/)
  await search.press('Escape')
  await expect(tip).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await trigger.press('ArrowDown')
  await expect(search).toBeFocused()
  await search.fill('blackstar')
  await search.press('Home')
  await expect(tip).toContainText('PEN Blackstar Helmet')
  await search.press('Enter')
  await expect(slot(page, 'helmet')).toHaveAccessibleName(/Blackstar Helmet/)
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Remove helmet')).toBeFocused()
})

test('the wheel distinguishes a gap, a reached bracket and the last DP bracket without wrapping', async ({ page }) => {
  await go(page, '/character/default')
  await option(page, 'Edana - Heavensmite').click()
  await select(page, 'DEC (X)').click()
  await pick(page, 'chest', 'Edana - Abyssveil')
  await select(page, 'DEC (X)').click()
  await pick(page, 'gloves', 'Edana - Oathgrip')
  await select(page, 'DEC (X)').click()
  await button(page, 'Soft Moon · DP +1').click()
  await pick(page, 'shoes', 'Blackstar Shoes')
  const score = page.locator('.gp-score')
  const defense = score.locator('> div').nth(2)
  await select(page, '+15').click()
  await expect(defense.getByRole('img', { name: 'Bracket reached', exact: true })).toBeVisible()
  await select(page, 'PRI (I)').click()
  await expect(defense.locator('sup')).toHaveText('+1')
  await expect(defense).toHaveAttribute('title', 'Next bracket at 401')
  await pick(page, 'ring1', 'Ekleta Ring')
  const maximum = defense.getByRole('img', { name: 'Highest bracket reached' })
  await expect(maximum).toBeVisible()
  await pick(page, 'ring2', 'Ekleta Ring')
  await pick(page, 'main', 'Sovereign Longsword')
  await expect(maximum).toBeVisible()
  const gap = score.locator('> div').first().locator('sup')
  await expect(gap).toHaveText('+21')
  for (const width of [1440, 1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(gap).toBeVisible()
    await expect
      .poll(() =>
        gap.evaluate((e) => {
          const { right, height } = e.getBoundingClientRect()
          return right <= e.closest('.gp-score > div')!.getBoundingClientRect().right && height < 18
        }),
      )
      .toBe(true)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await button(page, 'Stat Display Settings').click()
  await select(page, 'No Species Damage').click()
  await expect(score.locator('sup')).toHaveCount(0)
})

test('all twenty builds stay reachable in the navigation menu with a long name and a short viewport', async ({
  page,
}) => {
  const sample = JSON.parse(readFileSync(new URL('../../docs/examples/Ekleta-and-Dawn.json', import.meta.url), 'utf8'))
  const builds = Array.from({ length: 20 }, (_, i) => ({
    ...sample.payload,
    id: 'guest-' + i,
    name: 'Ring ' + (i + 1) + (i === 19 ? ' ' + 'X'.repeat(63) : ''),
  }))
  const data = { 'gear.builds.v1': { active: builds[0].id, builds } }
  await go(page, '/settings')
  await page.locator('main input[type=file]').setInputFiles({
    name: 'builds.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data })),
  })
  await page.getByRole('button', { name: /^Restore 1 record/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await go(page, '/character/default')
  await expect(page.locator('.gp-build-row')).toHaveCount(20)
  const menu = page.locator('.gear-menu')
  const fits = async () => {
    await expect(menu).toBeInViewport({ ratio: 1 })
    await expect.poll(() => menu.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    await expect.poll(() => menu.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0)
  }
  for (const [width, height, index] of [
    [1440, 900, 19],
    [320, 640, 0],
    [844, 390, 19],
  ]) {
    await page.setViewportSize({ width, height })
    if (width < 1280) await button(page, 'Open gear tools').click()
    if (height === 390) {
      await button(page, 'More gear tools').click()
      await fits()
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
    }
    await button(page, 'Active build').click()
    await fits()
    const choice = menu.getByRole('menuitem', { name: builds[index].name, exact: true })
    await choice.scrollIntoViewIfNeeded()
    await expect(choice).toBeInViewport({ ratio: 1 })
    await choice.click()
    await expect(menu).toHaveCount(0)
    await expect(page.locator('.gp-drawer')).toHaveCount(0)
    await expect(page.locator('.gp-build-row[data-active=true]')).toContainText(builds[index].name)
  }
})

test('the Trina axe reserves both hands with a single grade and replacement is reversible', async ({ page }) => {
  await go(page, '/character/default')
  await option(page, 'Blackstar Helmet').click()
  await pick(page, 'awake', 'Fiery Dandelion Greatsword')
  await select(page, 'PEN (V)').click()
  await select(page, 'Caphras 7').click()
  await pick(page, 'sub', 'Kutum Shield')
  await select(page, 'PEN (V)').click()
  await pick(page, 'main', '[Combat] Trina Demolition Axe')
  await select(page, 'TET (IV)').click()
  const axe = async () => {
    await expect(slot(page, 'main')).toHaveAccessibleName(/TET: \[Combat\] Trina Demolition Axe/)
    await expect(slot(page, 'sub')).toHaveAccessibleName(/Occupied by Trina Demolition Axe/)
    await expect(slot(page, 'sub').locator('img.gp-empty-art')).toHaveAttribute('src', '/gear/items/16433.webp')
    await expect(slot(page, 'sub').locator('b')).toHaveCount(0)
    await expect(slot(page, 'awake')).toHaveAccessibleName(/PEN: Fiery Dandelion Greatsword C7/)
  }
  await axe()
  await button(page, 'Undo last edit').click()
  await button(page, 'Undo last edit').click()
  await expect(slot(page, 'sub')).toHaveAccessibleName(/PEN: Kutum Shield/)
  await button(page, 'Redo edit').click()
  await button(page, 'Redo edit').click()
  await page.reload()
  await axe()
  await pick(page, 'sub', 'Sovereign Shield')
  await expect(slot(page, 'main')).toHaveAccessibleName(/Empty/)
  await expect(slot(page, 'sub')).toHaveAccessibleName(/Sovereign Shield/)
  await button(page, 'Undo last edit').click()
  await axe()
})

test('switching a shared character preserves grade, infusion, model-specific art and the right unmatched slots', async ({
  page,
}) => {
  await go(page, '/character/default')
  await option(page, 'Blackstar Helmet').click()
  await pick(page, 'awake', "Ultimate Mercenary's Steel Greatsword")
  await select(page, 'PEN (V)').click()
  await select(page, 'Caphras 7').click()
  await pick(page, 'sub', 'Vangertz Shield')
  await select(page, 'PEN (V)').click()
  await select(page, 'Caphras 7').click()
  await button(page, 'Create New Build').click()
  await page.getByRole('button', { name: /Combat Weapons/ }).click()
  await option(page, 'Blackstar Helmet').click()
  await pick(page, 'sub', 'Kite Shield')
  await select(page, 'PEN (V)').click()
  await go(page, '/character/default/character-info')
  await button(page, 'Class').click()
  await option(page, 'Ranger').click()
  const warning = page.getByRole('dialog', { name: 'Change class to Ranger?' })
  await expect(warning).toContainText('all 2 builds')
  await expect(warning).toContainText('Kite Shield will be unequipped')
  await expect(warning).not.toContainText('Vangertz')
  await button(page, 'Cancel').click()
  await expect(button(page, 'Class')).toContainText('Warrior')
  await button(page, 'Class').click()
  await option(page, 'Ranger').click()
  await button(page, 'Change class').click()
  await go(page, '/character/default')
  await expect(slot(page, 'sub')).toHaveAccessibleName(/Empty/)
  await page.locator('.gp-pick-build').first().click()
  await page.reload()
  await expect(slot(page, 'awake')).toHaveAccessibleName(/PEN: Ultimate Heiress's Kamasylven Sword C7/)
  await expect(slot(page, 'sub')).toHaveAccessibleName(/PEN: Bronze Dagger C7/)
  await expect(slot(page, 'awake').locator('img')).toHaveAttribute('src', '/gear/items/14731.webp')
  await expect(slot(page, 'sub').locator('img')).toHaveAttribute('src', '/gear/items/10303.webp')
})

test('the Shai switch displays an ungraded Sol and restores the original DEC grade and sparse reforges after a reload', async ({
  page,
}) => {
  await go(page, '/character/default')
  await option(page, 'Blackstar Helmet').click()
  await pick(page, 'awake', 'Sovereign Greatsword')
  await select(page, 'DEC (X)').click()
  await button(page, 'Crystal Slot 2').click()
  await option(page, 'HAN Reforge Stone - Critical Hit Extra Damage').click()
  await button(page, 'Crystal Slot 5').click()
  await option(page, 'HAN Reforge Stone - Critical Hit Rate').click()
  const switchTo = async (cls: string) => {
    await go(page, '/character/default/character-info')
    await button(page, 'Class').click()
    await option(page, cls).click()
    await button(page, 'Change class').click()
    await go(page, '/character/default')
    await page.reload()
    await expect(slot(page, 'awake').locator('[data-socket="2"]')).toHaveCount(1)
    await expect(slot(page, 'awake').locator('[data-socket="5"]')).toHaveCount(1)
  }
  await switchTo('Shai')
  await expect(slot(page, 'awake')).toHaveAccessibleName('Awakening · Primordial Artina Sol')
  await expect(slot(page, 'awake').locator('b')).toHaveCount(0)
  await expect(slot(page, 'awake').locator('img')).toHaveAttribute('src', '/gear/items/748001.webp')
  await slot(page, 'awake').click()
  await expect(page.getByText(/^DEC is saved for a class/)).toBeVisible()
  await switchTo('Witch')
  await expect(slot(page, 'awake')).toHaveAccessibleName(/DEC: Sovereign Aad Sphera/)
  await expect(slot(page, 'awake').locator('img')).toHaveAttribute('src', '/gear/items/747411.webp')
})

test('item hovers preview candidate levels, actual enhancements, sets and Caphras without mutating gear', async ({
  page,
}) => {
  await go(page, '/character/default')
  const tip = page.getByRole('tooltip')
  await option(page, 'Edana - Heavensmite').hover()
  await expect(tip).toContainText('DEC Edana - Heavensmite')
  await expect(tip).toContainText('DP 115')
  await expect(tip).toContainText('Dmg. Reduc. 68 (+50)')
  await expect(tip).toContainText("Dead God's Armor · 2-Set Effect")
  await expect(tip).toContainText('1 / 2')
  await expect(slot(page, 'helmet')).toHaveAccessibleName(/Empty/)
  await option(page, 'Blackstar Helmet').click()
  await select(page, 'DUO (II)').click()
  await slot(page, 'helmet').hover()
  await expect(tip).toContainText('DUO Blackstar Helmet')
  await expect(tip).toContainText('DP 71')
  await expect(tip).toContainText('Evasion 25 (+54)')
  await page.locator('.gp-current-art').first().hover()
  await expect(tip).toContainText('DUO Blackstar Helmet')
  await pick(page, 'chest', 'Blackstar Armor')
  await slot(page, 'helmet').hover()
  await expect(tip).toContainText('Blackstar · 2-Set Effect')
  await expect(tip).toContainText('2 / 3')
  await expect(tip).not.toContainText('1 / 2')
  await pick(page, 'sub', 'Kutum Shield')
  await select(page, 'PEN (V)').click()
  await select(page, 'Caphras 20').click()
  const cap = page.locator('.gp-section').filter({ has: page.getByRole('heading', { name: 'Caphras', exact: true }) })
  await expect(cap).toContainText('AP 2')
  await expect(cap).toContainText('DP 6')
  await expect(cap).toContainText('Evasion 3 (+9)')
  await expect(cap).toContainText('+60')
  await slot(page, 'sub').hover()
  await expect(tip).toContainText('AP 33 ~ 35')
  await expect(tip).toContainText('Dmg. Reduc. 11 (+3)')
  await expect(tip).toContainText('Evasion 14 (+42)')
  await expect(slot(page, 'sub')).toHaveAccessibleName(/PEN: Kutum Shield C20/)
})

test('socket previews count just the hovered replacement, and show actual socket sources on the wheel', async ({
  page,
}) => {
  await go(page, '/character/default')
  const tip = page.getByRole('tooltip')
  const hoom = '[AoS] HAN Combined Magic Crystal - Hoom'
  await pick(page, 'helmet', '[AoS] Resolute Helmet - Damage Reduction')
  await button(page, 'Crystal Slot 1').click()
  await option(page, hoom).hover()
  await expect(tip).toContainText('1 / 2')
  await option(page, hoom).click()
  await page.locator('.gp-sockets .gp-current-art').first().hover()
  await expect(tip).toContainText('1 / 2')
  await button(page, 'Crystal Slot 2').click()
  await option(page, hoom).hover()
  await expect(tip).toContainText('2 / 4')
  await expect(tip).not.toContainText('1 / 2')
  await option(page, hoom).click()
  await slot(page, 'helmet').hover()
  await expect(tip.locator('.gp-preview-sockets strong')).toHaveText([hoom, hoom])
  await expect(slot(page, 'helmet').locator('[data-socket]')).toHaveCount(2)
  await pick(page, 'main', 'Sovereign Longsword')
  await select(page, 'TRI (III)').click()
  await button(page, 'Crystal Slot 4').click()
  const rage = "HAN Reforge Stone - Black Spirit's Rage Recovery"
  await option(page, rage).hover()
  await expect(tip).toContainText('0.6%')
  await option(page, rage).click()
  await slot(page, 'main').hover()
  await expect(tip).toContainText('TRI Sovereign Longsword')
  await expect(tip).toContainText('Black Spirit Recovery +0.6%')
  await expect(slot(page, 'main').locator('[data-socket="4"]')).toHaveCount(1)
})

test('switching Resolute defense preserves sparse crystals and Sovereign defense shows as hidden', async ({ page }) => {
  await go(page, '/character/default')
  const macalod = '[AoS] HAN Combined Magic Crystal - Macalod'
  await pick(page, 'helmet', '[AoS] Resolute Helmet - Damage Reduction')
  await button(page, 'Crystal Slot 2').click()
  await option(page, macalod).click()
  await pick(page, 'helmet', '[AoS] Resolute Helmet - Evasion')
  const helmet = slot(page, 'helmet')
  const checkHelmet = async () => {
    await expect(helmet).toHaveAccessibleName(/Resolute Helmet - Evasion/)
    await expect(helmet.locator('[data-socket]')).toHaveCount(1)
    await expect(helmet.locator('[data-socket="2"]')).toHaveCount(1)
    await helmet.hover()
    await expect(page.getByRole('tooltip').locator('.gp-preview-sockets strong')).toHaveText([macalod])
  }
  await checkHelmet()
  await page.reload()
  await checkHelmet()
  await pick(page, 'helmet', 'Blackstar Helmet')
  await expect(helmet.locator('[data-socket]')).toHaveCount(0)
  await pick(page, 'main', 'Sovereign Longsword')
  const stat = (name: string) =>
    page
      .locator('.gear-rail-stat')
      .filter({ has: page.getByText(name, { exact: true }) })
      .locator('b')
  const hidden = stat('Hidden Damage Reduction')
  const visible = stat('Damage Reduction')
  const before = Number((await hidden.allTextContents())[0] ?? 0)
  const ordinary = await visible.innerText()
  await button(page, 'Crystal Slot 5').click()
  await option(page, 'HAN Reforge Stone - All Damage Reduction').click()
  await expect(page.locator('.gp-socket-effect')).toContainText('Hidden Damage Reduction+7')
  await expect(hidden).toHaveText(String(before + 7))
  await expect(visible).toHaveText(ordinary)
  await button(page, 'Crystal Slot 1').click()
  await expect(option(page, 'Reforge Stone - All Damage Reduction')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await pick(page, 'main', 'Fiery Sovereign Longsword')
  await expect(slot(page, 'main').locator('[data-socket="5"]')).toHaveCount(1)
  await pick(page, 'main', '[AoS] Resolute Longsword')
  await expect(slot(page, 'main').locator('[data-socket]')).toHaveCount(0)
})

test('item cloning supports selective targets, independent undo, shared character progress and detaching one build', async ({
  page,
}) => {
  await go(page, '/character/default')
  const rows = page.locator('.gp-build-row')
  const create = async () => {
    await button(page, 'Create New Build').click()
    await page.getByRole('button', { name: /Combat Weapons/ }).click()
  }
  await create()
  await create()
  await option(page, 'Edana - Heavensmite').click()
  await select(page, 'DEC (X)').click()
  await button(page, 'Clone').click()
  const dialog = page.getByRole('dialog', { name: 'Clone Helmet' })
  await expect(dialog.getByRole('checkbox')).toHaveCount(2)
  await dialog.getByRole('checkbox', { name: 'Build #2' }).click()
  await button(page, 'Clone (1)').click()
  await expect(rows.first()).toContainText('2 DP')
  await expect(rows.nth(1)).toContainText('117 DP')
  await expect(rows.nth(2)).toContainText('117 DP')
  await button(page, 'Undo last edit').click()
  await expect(rows.nth(1)).not.toContainText('117 DP')
  await expect(rows.nth(2)).toContainText('117 DP')
  await button(page, 'Clone').click()
  await button(page, 'Select all').click()
  await button(page, 'Clone (2)').click()
  await expect(rows.filter({ hasText: '117 DP' })).toHaveCount(3)
  await button(page, 'Warm Sun · AP +1').click()
  await expect(rows.filter({ hasText: '3 AP' })).toHaveCount(3)
  await button(page, 'Undo last edit').click()
  await expect(rows.filter({ hasText: '3 AP' })).toHaveCount(0)
  await button(page, 'Undo last edit').click()
  await expect(rows.filter({ hasText: '117 DP' })).toHaveCount(1)
  await button(page, 'Redo edit').click()
  await page.reload()
  await expect(rows.filter({ hasText: '117 DP' })).toHaveCount(3)
  await go(page, '/character/default/character-info')
  await expect(page.getByText('Character progress shared by 3 builds')).toBeVisible()
  await button(page, 'Class').click()
  await option(page, 'Ranger').click()
  await button(page, 'Separate this build').click()
  await expect(button(page, 'Separate this build')).toHaveCount(0)
  await button(page, 'Class').click()
  await option(page, 'Warrior').click()
  await go(page, '/character/default')
  await expect(page.locator('.gp-emblem')).toHaveAttribute('alt', 'Warrior')
  await page.locator('.gp-pick-build').first().click()
  await expect(page.locator('.gp-emblem')).toHaveAttribute('alt', 'Ranger')
  await expect(slot(page, 'helmet')).toHaveAccessibleName(/DEC: Edana/)
})

test('artifact preview shows hidden stats and the regional price and stock, and cloning copies its two lightstones', async ({
  page,
}) => {
  await page.route('**/api/market/variants?*', async (route) => {
    const ids = new URL(route.request().url()).searchParams.get('ids')?.split(',') ?? []
    await route.fulfill({
      json: {
        source: 'Sample EU',
        asOf: Date.now(),
        data: ids.map((id) => ({
          id: Number(id),
          basePrice: 5200000,
          currentStock: 8,
          sid: 0,
          minEnhance: 0,
          maxEnhance: 0,
        })),
      },
    })
  })
  await go(page, '/character/default')
  await button(page, 'Create New Build').click()
  await page.getByRole('button', { name: /Combat Weapons/ }).click()
  await pick(page, 'artifact1', "Dehkia's Heralding Artifact - All Damage Reduction")
  await slot(page, 'artifact1').hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toContainText('Dmg. Reduc. 0 (+12)')
  await button(page, 'Lightstone 1').click()
  await option(page, 'Iridescent Lightstone').click()
  await button(page, 'Lightstone 2').click()
  const stone = option(page, 'Lightstone of Flora: Haggler')
  await stone.hover()
  await expect(tip).toContainText('5,200,000')
  await expect(tip).toContainText('Stock8')
  await stone.click()
  await button(page, 'Clone').click()
  await button(page, 'Select all').click()
  await button(page, 'Clone (1)').click()
  await page.locator('.gp-pick-build').first().click()
  await expect(slot(page, 'artifact1')).toHaveAccessibleName(/Dehkia/)
  await expect(button(page, 'Lightstone 1 · Iridescent Lightstone')).toBeVisible()
  await expect(button(page, 'Lightstone 2 · Lightstone of Flora: Haggler')).toBeVisible()
})

test('switching builds preserves tabs and selected slots, closes stale searches and drops combat-only tabs on life gear', async ({
  page,
}) => {
  await go(page, '/character/default')
  const rows = page.locator('.gp-pick-build')
  const tab = (name: string) => page.getByRole('tab', { name, exact: true })
  const create = async (life = false) => {
    await button(page, 'Create New Build').click()
    await page.getByRole('button', { name: life ? /Lifeskill A separate/ : /Combat Weapons/ }).click()
  }
  await create()
  await tab('Silver').click()
  await slot(page, 'ring1').click()
  await page.locator('.gp-select-content input').fill('Kharazad')
  await rows.first().click()
  await expect(slot(page, 'ring1')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.gp-select-content')).toHaveCount(0)
  await expect(tab('Silver')).toHaveAttribute('aria-selected', 'true')
  await slot(page, 'ring1').click()
  await expect(page.locator('.gp-select-content input')).toHaveValue('')
  await option(page, 'Kharazad Ring').click()
  await rows.last().click()
  await expect(slot(page, 'ring1')).toHaveAccessibleName(/Empty/)
  await expect(slot(page, 'ring1')).toHaveAttribute('aria-pressed', 'true')
  await tab('Crystals').click()
  await rows.first().click()
  await expect(tab('Crystals')).toHaveAttribute('aria-selected', 'true')
  await create(true)
  await expect(tab('Crystals')).toHaveAttribute('aria-selected', 'true')
  await expect(tab('Silver')).toHaveAttribute('aria-selected', 'true')
  await rows.first().click()
  await tab('Caps').click()
  await tab('Journals').click()
  await rows.last().click()
  await expect(tab('Caps')).toHaveCount(0)
  await expect(tab('Journals')).toHaveCount(0)
  await expect(tab('Stats')).toHaveAttribute('aria-selected', 'true')
  await expect(tab('Equipment')).toHaveAttribute('aria-selected', 'true')
})

test('the switch for a separate character keeps edits outside the original character', async ({ page }) => {
  await go(page, '/character/default')
  await button(page, 'Warm Sun · AP +1').click()
  await button(page, 'Create New Build').click()
  await page.getByRole('switch', { name: 'Use a separate character' }).click()
  await page.getByRole('button', { name: /Combat Weapons/ }).click()
  await expect(page.locator('.gp-pick-build').first()).toContainText('3 AP')
  await expect(page.locator('.gp-pick-build').last()).toContainText('2 AP')
  await go(page, '/character/default/character-info')
  await expect(button(page, 'Separate this build')).toHaveCount(0)
})

test('a single outfit fills the three decorative slots without multiplying its stats', async ({ page }) => {
  await go(page, '/character/default')
  const label = (name: string) =>
    page
      .locator('.gear-rail-stat')
      .filter({ has: page.getByText(name, { exact: true }) })
      .locator('b')
  const stamina = label('Stamina')
  const number = async () => Number((await stamina.innerText()).replaceAll(',', ''))
  const before = await number()
  const images = page.locator('.gp-wheel [data-slot^="outfit_"] img')
  await pick(page, 'outfit_armor', 'Premium Outfit Box')
  await expect(images).toHaveCount(4)
  for (const key of ['outfit_armor', 'outfit_helmet', 'outfit_gloves', 'outfit_shoes']) {
    const tile = slot(page, key)
    await expect(tile).toBeEnabled({ enabled: key === 'outfit_armor' })
    await expect(tile.locator('img')).toHaveAttribute('src', '/gear/items/21011.webp')
    if (key !== 'outfit_armor') await expect(tile).toHaveCSS('pointer-events', 'none')
  }
  expect(await number()).toBe(before + 100)
  await expect(label('Combat EXP')).toHaveText(/10\s*%/)
  await slot(page, 'outfit_armor').click({ button: 'right' })
  await expect(page.locator('.gp-wheel [data-slot^="outfit_"] img.gp-empty-art')).toHaveCount(4)
  expect(await number()).toBe(before)
})

test('grade and Caphras buttons compare changes from the selected level on hover and focus', async ({ page }) => {
  await go(page, '/character/default')
  await option(page, 'Blackstar Helmet').click()
  await pick(page, 'chest', "Dim Tree Spirit's Armor")
  await select(page, 'PEN (V)').click()
  const cap = select(page, 'Caphras 20')
  const tip = page.getByRole('tooltip')
  await cap.hover()
  await expect(tip).toContainText('21,744')
  await expect(tip).toContainText('Hidden Damage Reduction')
  await expect(tip.locator('b')).toHaveText(['+16', '+8', '+8', '+8', '+8', '+160', '21,744'])
  await expect(select(page, 'Caphras 0')).toBeChecked()
  await cap.click()
  await expect(cap).toBeChecked()
  const chest = slot(page, 'chest')
  await expect(chest.locator('.gp-art > b')).toHaveText('V')
  await expect(chest.locator('.gp-art > b')).toHaveCSS('-webkit-text-stroke-color', 'rgb(245, 101, 101)')
  await expect(chest.locator('.gp-art > small')).toHaveText('20')
  await expect(chest.locator('.gp-art > small')).toHaveCSS('left', '1px')
  await expect(chest.locator('.gp-art > small')).toHaveCSS('bottom', '1px')
  await expect(cap).toHaveCSS('background-color', 'rgba(245, 101, 101, 0.9)')
  await expect(cap).toHaveCSS('border-color', 'rgb(245, 101, 101)')
  await expect(tip).toHaveCount(0)
  await expect(page.locator('.gp-caphras-guide')).toContainText('24,460')
  await expect(page.locator('.gp-caphras-guide')).toContainText('21,744')
  await select(page, 'Caphras 9').press('ArrowRight')
  await expect(select(page, 'Caphras 10')).toBeFocused()
  await expect(tip).toContainText('-14,520')
  await expect(tip.locator('b')).toHaveText(['-6', '-3', '-2', '-3', '-3', '-50', '-14,520'])
  await select(page, 'TRI (III)').hover()
  await expect(tip.locator('b')).toHaveText(['-10', '-6', '-4', '-10', '-12'])
  await expect(cap).toBeChecked()
  await expect(select(page, 'PEN (V)')).toBeChecked()
  await page.locator('.gp-center').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await select(page, 'Caphras 5').click()
  // Changing the size of Main Stats must not scroll the level buttons
  // back and forth below a stationary pointer.
  await select(page, 'Caphras 15').hover()
  await expect(tip).toContainText('12,274')
  await expect(select(page, 'Caphras 5')).toBeChecked()
  await cap.click()
  await page.reload()
  await slot(page, 'chest').click()
  await expect(select(page, 'Caphras 20')).toBeChecked()
  await pick(page, 'awake', 'Sovereign Greatsword')
  await select(page, 'OCT (VIII)').hover()
  await expect(tip).toContainText('Max AP')
  await expect(tip.locator('b')).toHaveText(['+12', '+10', '+8', '+13', '+13'])
})
