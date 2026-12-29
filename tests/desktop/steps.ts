import { expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog').last()
const main = (page: Page) => page.getByRole('main')
const go = async (page: Page, path: string) => {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1,main h2,main .ui-empty,[role="dialog"] h2').first()).toBeAttached()
}
const isolate = async (page: Page, baseURL: string | undefined) => {
  page.setDefaultTimeout(7500)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return url.origin === baseURL || ['data:', 'blob:'].includes(url.protocol) ? route.continue() : route.abort()
  })
}
const register = async (page: Page) => {
  const name = 'Guide' + randomUUID().slice(0, 7)
  const result = await page.request.post('/api/register', { data: { name, password: randomUUID() } })
  expect(result.status()).toBe(200)
  return name
}
const selectChoice = async (page: Page, name: string, choice: string) => {
  await page.getByRole('combobox', { name, exact: true }).click()
  await page.getByRole('option', { name: choice, exact: true }).click()
}

export { button, dialog, main, go, isolate, register, selectChoice }
