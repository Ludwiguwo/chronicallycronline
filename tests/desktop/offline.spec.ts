import { readdirSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { button, main, go, register } from './steps'

test('offline download is opt-in, keeps public tools available and never caches account requests or URLs', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return url.origin === baseURL || ['data:', 'blob:'].includes(url.protocol) ? route.continue() : route.abort()
  })
  await go(page, '/app')
  await page.getByLabel('Manual minutes').fill('127')
  await go(page, '/settings')
  const store = () =>
    page.evaluate(async () => {
      const names = (await caches.keys()).filter((name) => name.startsWith('cronline-public-'))
      const paths = []
      for (const name of names) {
        const cache = await caches.open(name)
        for (const entry of await cache.keys()) paths.push(entry.url.substring(location.origin.length))
      }
      return { names, paths }
    })
  expect(await store()).toEqual({ names: [], paths: [] })
  await button(page, 'Download tools').click()
  await expect(button(page, 'Remove download')).toBeEnabled({ timeout: 30000 })
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  const cached = await store()
  expect(cached.names).toHaveLength(1)
  expect(cached.paths.length).toBeGreaterThan(170)
  expect(cached.paths).toContain('/index.html')
  expect(cached.paths.some((path) => /^\/assets\/market-directory-[\w-]+\.json$/.test(path))).toBe(true)
  expect(cached.paths.some((path) => /[?#]|^\/(api|overlay|ocr|settings|guides|app|auth)(\/|$)/.test(path))).toBe(false)
  const player = await register(page)
  await go(page, '/settings?tab=account')
  await expect(main(page)).toContainText(player)
  await go(page, '/app')
  await page.getByLabel('Manual minutes').fill('14')
  await go(page, '/market/item/16001/0')
  await expect(main(page)).toContainText('Black Stone')
  await context.setOffline(true)
  try {
    await go(page, '/market/directory?q=16001')
    await expect(page.getByRole('region', { name: 'Item directory' })).toContainText('Black Stone')
    await go(page, '/imperial-crates?q=9214')
    await expect(page.getByRole('row').filter({ hasText: 'Teff Bread' }).first()).toContainText('Set cost')
    await go(page, '/exchanges?type=lantern&target=26&q=12042')
    await button(page, 'Materials').first().click()
    await expect(page.getByRole('dialog')).toContainText('20 × Magical Lightstone Crystals')
    await go(page,"/character/default")
    await page.getByRole("option",{name:"Edana - Heavensmite",exact:true}).click()
    for (const selector of [".gp-emblem","[data-slot=helmet] img","[data-slot=main] img"]){
      await expect.poll(()=>page.locator(selector).first().evaluate((node:HTMLImageElement)=>node.naturalWidth)).toBeGreaterThan(0)
    }
    // Decode the entire opt-in art pack, including class-specific variants
    // and local-only effects. A successful response alone may be an HTML fallback.
    const catalog=readdirSync(new URL('../../public/gear/',import.meta.url),{recursive:true})
      .filter(path=>/\.(?:svg|png|webp)$/i.test(path)).map(path=>'/gear/'+path.replaceAll('\\','/'))
    expect(catalog.length).toBeGreaterThan(4800)
    const failures=await page.evaluate(async urls=>{
      const bad:string[]=[]
      let current=0
      async function decodeNext(){
        while(current<urls.length){
          const src=urls[current++]
          const image=new Image()
          image.src=src
          try{
            await image.decode()
            if(!image.naturalWidth||!image.naturalHeight)bad.push(src)
          }catch{bad.push(src)}
        }
      }
      await Promise.all(Array.from({length:16},decodeNext))
      return bad
    },catalog)
    expect(failures).toEqual([])
    await go(page, '/character/default/node-war')
    await expect(page.getByRole('heading', { name: 'Node War caps' })).toBeVisible()
    await expect(page.getByText(/Offline · Using guest data/)).toBeVisible()
    await go(page, '/boss-timer')
    await expect(page.getByRole('complementary', { name: 'Boss alert preferences' })).toBeVisible()
    await go(page, '/app')
    await expect(page.getByLabel('Manual minutes')).toHaveValue('127')
    await page.getByLabel('Manual minutes').fill('129')
    await page.reload()
    await expect(page.getByLabel('Manual minutes')).toHaveValue('129')
    expect(
      await page.evaluate(async () => {
        try {
          return (await fetch('/api/session')).ok
        } catch {
          return false
        }
      }),
    ).toBe(false)
    expect(await store()).toEqual(cached)
  } finally {
    await context.setOffline(false)
  }
  await button(page, 'Reconnect').click()
  await expect(page.getByLabel('Manual minutes')).toHaveValue('14')
  await go(page, '/settings')
  await expect(main(page)).toContainText(player)
  await page.evaluate(async () => {
    await caches.open('other-application')
  })
  await button(page, 'Remove download').click()
  await expect(button(page, 'Download tools')).toBeEnabled()
  expect(await store()).toEqual({ names: [], paths: [] })
  expect(await page.evaluate(() => caches.has('other-application'))).toBe(true)
  expect(errors).toEqual([])
})
