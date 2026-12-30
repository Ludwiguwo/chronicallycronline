import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { characterMaterials } from '../src/features/gear/characterItems.ts'

// Only the mounted character tool runs. Intercept every request before it
// leaves Chromium and use the same local images and CSS as the gear shell.
async function mount(t) {
  const browser = await chromium.launch({ headless: true }).catch((error) => {
    if (!error.message.includes("Executable doesn't exist")) throw error
    t.skip('Playwright Chromium is not installed')
  })
  if (!browser) return
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1304, height: 1100 } })
  const errors = []
  page.setDefaultTimeout(7500)
  page.on('pageerror', (err) => errors.push(err.message))
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `
        import { useState } from 'react'
        import { createRoot } from 'react-dom/client'
        import { MemoryRouter } from 'react-router-dom'
        import { Tooltip } from 'radix-ui'
        import { Planner } from './src/features/gear/shared'
        import { blankBuild, calculate } from './src/features/gear/build'
        import { readDocument, documentFor } from './src/features/gear/validation'
        import CharacterPage, { JournalPanel } from './src/features/gear/CharacterPage'
        function App() {
          const [view,setView]=useState('character-info')
          const [b,write]=useState(()=>blankBuild('Character test','local'))
          const summary=calculate(b)
          const change=patch=>{
            const updated=readDocument(documentFor({...b,...patch},'build'))
            if(!updated)throw new Error('Rejected build edit '+JSON.stringify(patch))
            write(updated.build)
            return true
          }
          window.panel=setView
          window.current={b,summary}
          return <MemoryRouter><Tooltip.Provider delayDuration={100}>
            <Planner.Provider value={{ b,summary,change,library:{active:b.id,builds:[b]},part:'build' }}>
              {view==='inline'?<JournalPanel/>:<CharacterPage view={view}/>}
            </Planner.Provider>
          </Tooltip.Provider></MemoryRouter>
        }
        createRoot(document.querySelector('main')).render(<App/>)
      `,
    },
    jsx: 'automatic',
    bundle: true,
    write: false,
    loader: { '.css': 'empty' },
  })
  const styles = await Promise.all(
    ['styles/base', 'features/gear/character', 'features/gear/gear', 'features/gear/planner'].map((name) =>
      readFile('src/' + name + '.css', 'utf8'),
    ),
  )
  const css = styles.join('\n').replace(/^@import.*$/gm, '')
  const market = JSON.parse(gunzipSync(await readFile('server/market/snapshots/EU.json.gz')))
  const price = new Map(market.items.map((item) => [item.id, item.basePrice]))
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    if (url.origin === 'https://character.invalid') {
      if (path === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html>
        <meta charset="utf-8"><style>
          @font-face { font-family: 'Inter Variable'; src:url(/inter.woff2); font-weight:100 900 }
          ${css}
          .gp-shell { display:block }
          .gp-shell > .gear-content { padding:0 }
        </style>
        <section class="gear-root gp-shell"><main class="gear-content"></main></section>`,
        })
      if (path === '/inter.woff2')
        return route.fulfill({ path: 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2' })
      if (/^\/gear\/(classes|mastery|items|abilities)\/[\w-]+\.(svg|png|webp)$/.test(path))
        return route.fulfill({ path: 'public' + path })
      if (path === '/api/market/prices') {
        const ids = url.searchParams.get('ids').split(',').map(Number)
        const prices = Object.fromEntries(ids.map((id) => [id, price.get(id)]))
        return route.fulfill({ json: { prices, source: 'EU snapshot', asOf: market.asOf } })
      }
    }
    errors.push(url.href)
    return route.abort()
  })
  await page.goto('https://character.invalid/')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.locator('.char-info').waitFor()
  await page.evaluate(() => document.fonts.ready)
  return { page, errors, price }
}

test('character edits, arrow navigation, modal checklists and the inline tab share one valid build', async (t) => {
  const app = await mount(t)
  if (!app) return
  const { page, errors, price } = app
  const current = () => page.evaluate(() => window.current)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const tab = (name) => page.getByRole('tab', { name, exact: true })
  const show = async (view, selector) => {
    await page.evaluate((v) => window.panel(v), view)
    await page.locator(selector).first().waitFor()
  }
  const checkWidths = async (widths) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 1100 })
      const overflow = await page.evaluate(() => {
        const selector =
          '.char-panel, .char-passive, .char-guild-skill, .char-journal-row, .char-tracker, .char-treasure, .char-mastery-field'
        const rows = [...document.querySelectorAll(selector)].filter((el) => el.scrollWidth > el.clientWidth + 1)
        return rows.map((el) => [el.className, el.clientWidth, el.scrollWidth])
      })
      assert.deepEqual(overflow, [], String(width) + ' px')
    }
  }
  await checkWidths([960, 1460, 320, 380, 1304])
  await page.getByLabel('Breath', { exact: true }).fill('30')
  assert.equal((await current()).summary.sources.Fitness.stamina, 500)
  await page.getByRole('combobox', { name: 'Gathering rank' }).click()
  await page.getByRole('option', { name: 'Guru' }).click()
  await page.getByLabel('Gathering level').fill('100')
  assert.equal((await current()).b.lifeRanks[0], 180)
  assert.equal((await current()).b.life[0], 800)

  const p1 = page.locator('.char-journal-page').first()
  const emptyColor = await p1.evaluate((el) => getComputedStyle(el).backgroundColor)
  await p1.click()
  assert.equal(await p1.getAttribute('aria-pressed'), 'true')
  assert.notEqual(await p1.evaluate((el) => getComputedStyle(el).backgroundColor), emptyColor)
  await page.keyboard.press('ArrowRight')
  await page.locator('.char-journal-page:nth-child(2):focus').waitFor()
  await page.keyboard.press('Space')
  assert.equal((await current()).b.journal.length, 2)
  await page.getByRole('checkbox', { name: 'Chapter 1', exact: true }).click()
  assert.equal((await current()).b.journal.length, 3)
  await show('inline', '.char-journal')
  await checkWidths([320, 380, 610])
  assert.equal(await page.locator('.char-journal-page[aria-pressed="true"]').count(), 3)
  await button('Enable All').click()
  assert.equal((await current()).b.journal.length, 81)
  assert.equal((await current()).summary.sources['Family rewards'].hp, 1000)
  await button('Clear all journals and quests').click()
  assert.deepEqual((await current()).b.journal, [])

  await show('skill-passives', '.char-passives')
  await checkWidths([960, 1460, 320, 380, 1304])
  await button('Enable all Guild Passives').click()
  await tab('Succession').click()
  await button('Enable all Class Passives').click()
  assert.equal((await current()).summary.sources['Passive skills'].dr, 40)
  await button('Decrease Prime: Fitness Training').click()
  assert.equal((await current()).summary.sources['Passive skills'].dr, 35)
  await tab('Awakening').click()
  assert.equal((await current()).summary.sources['Passive skills'].dr, 25)
  await tab('Succession').click()
  assert.equal((await current()).summary.sources['Passive skills'].dr, 25)
  assert.equal((await current()).b.passives.phm_skill_4071, undefined)
  await button('Enable all Class Passives').click()
  await show('character-info', '.char-info')
  await page.getByLabel('Character level', { exact: true }).fill('15')
  await show('skill-passives', '.char-passives')
  assert.equal((await current()).b.level, 15)
  assert.equal((await current()).summary.sources['Passive skills'].hp, 1100)
  assert.equal(await button('Increase Infinite Mastery').isDisabled(), true)
  await button('Decrease Infinite Mastery').click()
  assert.equal((await current()).summary.sources['Passive skills'].hp, 900)
  await button('Enable all Class Passives').click()
  assert.equal((await current()).summary.sources['Passive skills'].hp, 675)
  assert.equal((await current()).b.passives.phm_skill_4071, 5)
  assert.equal(await button('Enable all Class Passives').isDisabled(), true)
  await page.locator('.char-fame-row').last().click()
  assert.equal((await current()).b.fame, 900000)
  const fame = page.locator('.char-fame-row')
  for (const [index, count] of [[9, 0], [7, 8], [5, 6], [0, 1], [0, 0], [6, 7], [6, 0], [8, 9], [8, 0]]) {
    await fame.nth(index).click()
    assert.equal(await page.locator('.char-fame-row[aria-pressed="true"]').count(), count)
  }
  await fame.last().click()
  assert.equal((await current()).b.fame, 900000)
  await show('character-info', '.char-info')
  await button('Class').click()
  await page.getByPlaceholder('Search classes').fill('Witch')
  await page.keyboard.press('Enter')
  await page.getByRole('dialog', { name: 'Change class to Witch?' }).waitFor()
  await button('Change class').click()
  assert.equal((await current()).b.cls, 'Witch')
  assert.equal(Object.keys((await current()).b.passives).length, 5)

  await show('treasures', '.char-tracker')
  await checkWidths([960, 1460, 320, 380, 1304])
  await page
    .locator('.char-tracker > footer')
    .getByText(/EU snapshot/)
    .waitFor()
  for (const id of [40770, 40771]) {
    const link = page.locator('a[href="/market/item/' + id + '/0"]')
    assert.equal(await link.innerText(), (price.get(id) / 1e9).toFixed(2) + 'B')
  }
  const modal = page.getByRole('dialog')
  const seenMaterials = new Set()
  for (const [index, title] of [
    [0, 'Ornette’s Spirit Essence'],
    [1, 'Odore’s Spirit Essence'],
    [2, 'Lafi Bedmountain’s Upgraded Compass'],
    [5, 'Lafi Bedmountain’s Upgraded Telescope'],
    [3, 'Archaeologist’s Map'],
  ]) {
    await button('Details for ' + title).click()
    await modal.waitFor()
    const altByUrl = await modal.locator('.char-detail-check img').evaluateAll(async (icons) => {
      await Promise.all(icons.map((icon) => icon.decode()))
      return Object.fromEntries(icons.map((icon) => [icon.getAttribute('src'), icon.alt]))
    })
    for (const { id, name, keys } of characterMaterials) {
      if (!keys.some((key) => key.startsWith(index + '-'))) continue
      assert.equal(altByUrl['/gear/items/' + id + '.webp'], name, title)
      seenMaterials.add(id)
    }
    await page.keyboard.press('Escape')
    await modal.waitFor({ state: 'hidden' })
  }
  assert.equal(seenMaterials.size, 11)
  await button('Details for Archaeologist’s Map').click()
  assert.equal(await modal.locator('img').count(), 9)
  await modal.getByRole('checkbox', { name: /Blood Ruby/ }).click()
  await modal.getByRole('button', { name: 'Mark complete' }).click()
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  assert.equal((await current()).b.treasures.length, 5)
  await tab('Life').click()
  assert.equal(await page.locator('.char-treasure').count(), 6)
  await button('Details for Atanis’s Shining Bowl').click()
  await modal.getByText('Jar of Plenty · Simple Cooking').waitFor()
  assert.equal(await modal.locator('img').count(), 10)
  const overhead = 100 * price.get(5406) + 100 * price.get(5205) + 50 * price.get(6656) + 30 * price.get(9057)
  const minimum = overhead + Math.min(5000 * price.get(54018), 8000 * price.get(54017))
  assert.equal(await modal.locator('.gear-positive').first().innerText(), minimum.toLocaleString('en-US') + ' silver')
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  await tab('PvP').click()
  await page.getByRole('switch', { name: 'Hide collected' }).click()
  await button('Dream Voltarion · I own the finished treasure').click()
  await button('Show collected').click()
  await tab('Other').click()
  await page.getByText('TET', { exact: true }).click()
  await page.getByText('PEN', { exact: true }).click()
  const saved = (await current()).b.treasures
  assert.ok(saved.includes('13-1') && !saved.includes('13-0') && saved.includes('3-4'))
  assert.match(await page.locator('.char-overall').innerText(), /2 \/ 13/)
  assert.deepEqual(errors, [])
})
