import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { button, dialog, main, go, isolate, register, selectChoice } from './steps'

test('profile preview is private, orders specific posts, and releases a renamed address independently of guides', async ({
  page,
  browser,
  baseURL,
}) => {
  await isolate(page, baseURL)
  await go(page, '/settings?tab=profile')
  await button(page, 'Log in to get started').click()
  await expect(dialog(page)).toContainText('Log in to ChronicallyCronline')
  await page.keyboard.press('Escape')
  const name = await register(page)
  const handle = 'archer-' + randomUUID().slice(0, 6)
  const pub = '/player/' + handle
  const articles = ['Explore the Mountain of Eternal Winter', 'Trading at the Central Market', 'An unselected post']
  const ids: string[] = []
  for (const title of articles) {
    const saved = await page.request.post('/api/board/guides', {
      data: {
        region: 'EU',
        data: {
          title,
          summary: 'Start your next adventure in Velia.',
          tool: '/market',
          art: 'academy',
          topic: 'Getting Started',
          sources: [487],
          sections: [['Preparation', 'Decide which class to play.']],
        },
      },
    })
    expect(saved.status()).toBe(201)
    ids.push((await saved.json()).id)
  }
  await go(page, '/settings')
  await button(page, 'Your profile').click()
  await page.getByRole('menuitem', { name: 'Public profile' }).click()
  const address = page.getByLabel('Profile address', { exact: true })
  await address.fill('a--b')
  await button(page, 'Review profile').click()
  await expect(main(page).getByRole('alert')).toContainText('single hyphens')
  await address.fill(handle.toUpperCase())
  await selectChoice(page, 'Class portrait', 'Ranger')
  await page.getByLabel('Introduction (optional)').fill('Sailing near Port Epheria and writing about my travels.')
  await page.getByLabel('Creator channel (optional)').fill('https://twitch.tv/CloudSkipper')
  for (const title of articles.slice(0, 2)) await page.getByRole('checkbox', { name: 'Feature ' + title }).click()
  await button(page, 'Move ' + articles[1] + ' up').click()
  const preview = page.getByRole('complementary', { name: 'Profile preview' })
  await expect(preview.locator('.pp-post strong')).toHaveText([articles[1], articles[0]])
  await expect(preview).not.toContainText(articles[2])
  await button(page, 'Review profile').click()
  await expect(dialog(page)).toContainText(name)
  await expect(dialog(page)).toContainText('www.twitch.tv/cloudskipper')
  await expect(dialog(page)).not.toContainText(articles[2])
  const visitor = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  await isolate(visitor, baseURL)
  try {
    await go(visitor, pub)
    await expect(main(visitor)).toContainText('Profile unavailable')
    await button(page, 'Publish profile').click()
    await expect(page.getByRole('link', { name: 'View live' })).toHaveAttribute('href', pub)
    await page.evaluate(() => window.scrollTo(0, 0))
    if (process.env.CRONLINE_TEST_EXPORTS)
      await page.screenshot({ fullPage: true, path: process.env.CRONLINE_TEST_EXPORTS + '/profile-editor.png' })
    await go(visitor, pub)
    await expect(main(visitor).getByRole('heading', { name })).toBeVisible()
    await expect(main(visitor).getByRole('link', { name: 'Twitch channel' })).toHaveAttribute(
      'href',
      'https://www.twitch.tv/cloudskipper',
    )
    await expect(main(visitor).getByRole('link', { name: 'Edit profile' })).toHaveCount(0)
    await expect(main(visitor)).not.toContainText(articles[2])
    if (process.env.CRONLINE_TEST_EXPORTS)
      await visitor.screenshot({ fullPage: true, path: process.env.CRONLINE_TEST_EXPORTS + '/profile-page.png' })
    await visitor.getByRole('link', { name: new RegExp(articles[1]) }).click()
    await expect(visitor).toHaveURL(new RegExp('/guides/post/' + ids[1]))
    await main(visitor).getByRole('link', { name, exact: true }).click()
    await expect(visitor).toHaveURL(pub)
    const second = await register(visitor)
    await go(visitor, '/settings?tab=profile')
    await visitor.getByLabel('Profile address').fill(handle)
    await button(visitor, 'Review profile').click()
    await button(visitor, 'Publish profile').click()
    await expect(main(visitor).getByRole('alert')).toContainText('address is taken')
    await address.fill(handle + '-new')
    await button(page, 'Review changes').click()
    await expect(dialog(page)).toContainText('old address')
    await button(page, 'Publish changes').click()
    await expect(page.getByRole('link', { name: 'View live' })).toHaveAttribute('href', pub + '-new')
    await button(visitor, 'Review profile').click()
    await button(visitor, 'Publish profile').click()
    await visitor.getByRole('link', { name: 'View live' }).click()
    await expect(main(visitor).getByRole('heading', { name: second })).toBeVisible()
    await expect(main(visitor)).not.toContainText(articles[1])
    await button(page, 'Unpublish').click()
    await button(page, 'Unpublish profile').click()
    await expect(page.getByRole('heading', { name: 'Create a public profile' })).toBeVisible()
    await go(visitor, pub + '-new')
    await expect(main(visitor)).toContainText('Profile unavailable')
    await go(visitor, '/guides/post/' + ids[0])
    await expect(main(visitor)).toContainText(articles[0])
    await expect(main(visitor).getByRole('link', { name, exact: true })).toHaveCount(0)
  } finally {
    await visitor.close()
  }
})
test('concurrent profile edits never overwrite a later publication', async ({ page, baseURL }) => {
  await isolate(page, baseURL)
  await register(page)
  const path = '/settings?tab=profile'
  await go(page, path)
  const next = await page.context().newPage()
  await isolate(next, baseURL)
  try {
    await go(next, path)
    const handle = 'night-' + randomUUID().slice(0, 7)
    await next.getByLabel('Profile address').fill(handle + '-old')
    await page.getByLabel('Profile address').fill(handle)
    await button(page, 'Review profile').click()
    await button(page, 'Publish profile').click()
    await expect(page.getByRole('link', { name: 'View live' })).toBeVisible()
    await button(next, 'Review profile').click()
    await button(next, 'Publish profile').click()
    await expect(main(next).getByRole('alert')).toContainText('profile changed elsewhere')
    await expect(next.getByLabel('Profile address')).toHaveValue(handle + '-old')
    await button(next, 'Discard edits and reload').click()
    await expect(next.getByLabel('Profile address')).toHaveValue(handle)
  } finally {
    await next.close()
  }
})
