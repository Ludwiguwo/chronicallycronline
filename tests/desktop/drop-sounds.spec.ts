import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { button, dialog, go, isolate, selectChoice } from './steps'

function sample() {
  // Silent, 0.1 s, mono PCM. Test decoding and playback without musical content.
  const data = Buffer.alloc(1644)
  data.write('RIFF', 0)
  data.writeUInt32LE(1636, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(8000, 24)
  data.writeUInt32LE(16000, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(1600, 40)
  return data
}
test.beforeEach(async ({ page, baseURL }) => {
  await isolate(page, baseURL)
  await page.addInitScript(() => {
    type Fixture = Window & { plays?: string[] }
    const plays: string[] = []
    ;(window as Fixture).plays = plays
    const play = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      plays.push('clip')
      return play.apply(this, args)
    }
    const tone = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      plays.push('tone')
      return tone.apply(this, args)
    }
  })
})
test('local alert library decodes a WAV, excludes clips from export and applies a fallback after removal', async ({
  page,
}) => {
  const outbound: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') outbound.push(new URL(req.url()).pathname)
  })
  const plays = () => page.evaluate(() => (window as Window & { plays: string[] }).plays)
  await go(page, '/settings?tab=preferences')
  await button(page, 'Drop sounds').click()
  const library = dialog(page).getByRole('tab', { name: 'Sound library' })
  await library.click()
  const input = dialog(page).locator('input[type=file]')
  await input.setInputFiles({ name: 'bad.wav', mimeType: 'audio/wav', buffer: Buffer.from('invalid') })
  await expect(dialog(page).getByRole('alert')).toContainText('could not read')
  await input.setInputFiles({ name: 'Private sample.wav', mimeType: 'audio/wav', buffer: sample() })
  await button(page, 'Preview Private sample').click()
  await expect.poll(plays).toEqual(['clip'])
  await dialog(page).getByRole('tab', { name: 'Drop rules' }).click()
  await button(page, 'Add rule').click()
  await selectChoice(page, 'Sound', 'Private sample')
  await dialog(page).getByLabel('Minimum value in silver').fill('300000')
  await dialog(page).getByRole('checkbox', { name: 'Use total stack value' }).check()
  await button(page, 'Save rule').click()
  await expect(dialog(page).getByRole('switch', { name: 'Enable drop alerts' })).toBeChecked()
  await page.keyboard.press('Escape')
  await go(page, '/app')
  await button(page, 'Read log').click()
  await dialog(page).getByLabel('Loot text', { exact: true }).fill('Black Stone x3')
  await expect(dialog(page)).toContainText('129,000 each')
  await button(page, 'Add to loot').click()
  await expect.poll(plays).toEqual(['clip'])
  await page.getByLabel('Unit price of Black Stone').fill('750000')
  await page.getByLabel('Quantity of Black Stone').fill('10')
  await expect.poll(plays).toEqual(['clip'])
  await go(page, '/settings')
  const ready = page.waitForEvent('download')
  await button(page, 'Export backup').click()
  const file = await ready
  const raw = await readFile(await file.path(), 'utf8')
  expect(raw).not.toContain('Private sample')
  expect(JSON.parse(raw).data['companion.dropSounds'].rules[0].sound).toMatch(/^clip-/)
  await go(page, '/settings?tab=preferences')
  await button(page, 'Drop sounds').click()
  await library.click()
  await button(page, 'Remove Private sample').click()
  await button(page, 'Delete clip').click()
  await expect(dialog(page)).not.toContainText('Private sample')
  await dialog(page).getByRole('tab', { name: 'Drop rules' }).click()
  await expect(dialog(page)).toContainText('Coin')
  await button(page, 'Preview rule 1').click()
  await expect.poll(plays).toEqual(['tone'])
  expect(outbound).toEqual([])
})

test('prioritized item rules use exact IDs and fall through exclusions', async ({ page }) => {
  await go(page, '/app')
  await button(page, 'Drop sounds').click()
  await button(page, 'Add rule').click()
  await selectChoice(page, 'Trigger', 'Selected items')
  await expect(button(page, 'Save rule')).toBeDisabled()
  await dialog(page).getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByPlaceholder('Market item, ID or custom name…').fill('16001')
  await page
    .getByRole('option', { name: /Black Stone/ })
    .first()
    .click()
  await selectChoice(page, 'Sound', 'Spark')
  await button(page, 'Save rule').click()
  await button(page, 'Add rule').click()
  await selectChoice(page, 'Trigger', 'Any item')
  await button(page, 'Exclude item').click()
  await page.getByPlaceholder('Market item, ID or custom name…').fill('16001')
  await page
    .getByRole('option', { name: /Black Stone/ })
    .first()
    .click()
  await button(page, 'Save rule').click()
  await button(page, 'Move rule 2 up').click()
  await expect(dialog(page).locator('.cr-sound-rule').first()).toContainText('1 excluded')
  await page.keyboard.press('Escape')
  await button(page, 'Add item').click()
  await page.getByPlaceholder('Item name or ID').fill('16001')
  await page
    .getByRole('option', { name: /Black Stone/ })
    .first()
    .click()
  await expect(page.getByText('Loot added', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as Window & { plays: string[] }).plays)).toEqual(['tone'])
  await page.reload()
  await button(page, 'Drop sounds').click()
  await expect(dialog(page).locator('.cr-sound-rule')).toHaveCount(2)
  await button(page, 'Remove rule 1').click()
  await expect(dialog(page).locator('.cr-sound-rule')).toHaveCount(1)
})

test('rare flash plays before text recognition, skips a repeat and clears both crops on stop', async ({ page }) => {
  await page.addInitScript(() => {
    const owner = window as Window & { rare?: boolean; track?: MediaStreamTrack }
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options: DisplayMediaStreamOptions) => {
        if (options.audio !== false) throw Error('Unexpected request for audio')
        const canvas = document.createElement('canvas')
        canvas.width = 760
        canvas.height = 340
        const context = canvas.getContext('2d')!
        const stream = canvas.captureStream(6)
        const track = (owner.track = stream.getVideoTracks()[0])
        const paint = () => {
          if (track.readyState === 'ended') return
          context.fillStyle = 'white'
          context.fillRect(0, 0, 760, 340)
          context.fillStyle = 'black'
          context.font = '34px Arial'
          context.fillText('Black Stone x3', 30, 56)
          if (owner.rare) {
            context.fillText('Black Stone x2', 30, 124)
            context.fillStyle = '#ffba36'
            context.fillRect(120, 250, 460, 30)
          }
          requestAnimationFrame(paint)
        }
        paint()
        return stream
      },
    })
  })
  const writes: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET') writes.push(req.url())
  })
  const plays = () => page.evaluate(() => (window as Window & { plays: string[] }).plays)
  await go(page, '/app')
  await button(page, 'Drop sounds').click()
  const modal = dialog(page)
  const flash = modal.getByRole('tab', { name: 'Rare flash' })
  await flash.click()
  const enabled = modal.getByRole('switch', { name: 'Rare drop flash' })
  await expect(enabled).not.toBeChecked()
  await enabled.check()
  await selectChoice(page, 'Flash sound', 'Signal')
  await modal.getByRole('tab', { name: 'Drop rules' }).click()
  await button(page, 'Add rule').click()
  await selectChoice(page, 'Trigger', 'Any item')
  await button(page, 'Save rule').click()
  await page.keyboard.press('Escape')
  await button(page, 'Read log').click()
  await button(page, 'Choose a window').click()
  await expect(button(page, 'Watch log')).toBeEnabled()
  const changeCrop = async (side: string, ratio: number) => {
    const preview = modal.locator('video')
    await preview.scrollIntoViewIfNeeded()
    const frame = (await preview.boundingBox())!
    const point = (await modal.locator('.ReactCrop__drag-handle.ord-' + side).boundingBox())!
    await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2)
    await page.mouse.down()
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height * ratio, { steps: 10 })
    await page.mouse.up()
  }
  await changeCrop('s', 0.51)
  await button(page, 'Set rare log crop').click()
  await expect(button(page, 'Watch log')).toBeDisabled()
  await button(page, 'Reset crop').click()
  await changeCrop('n', 0.55)
  await button(page, 'Back to item log').click()
  await expect(modal).toContainText('Rare flash · Separate crop')
  await button(page, 'Watch log').click()
  const quantity = modal.getByLabel('Quantity of Black Stone')
  await expect(quantity).toHaveValue('3', { timeout: 21000 })
  await expect(modal).toContainText('No change in the crop.', { timeout: 10000 })
  expect(await plays()).toEqual(['tone'])
  await page.evaluate(() => {
    ;(window as Window & { rare?: boolean }).rare = true
  })
  await expect(page.getByText('Possible rare drop', { exact: true })).toBeAttached({ timeout: 2600 })
  await expect.poll(plays).toEqual(['tone', 'tone'])
  await expect(quantity).toHaveValue('3')
  await expect(quantity).toHaveValue('5', { timeout: 13000 })
  await button(page, 'Stop & review').click()
  expect(await page.evaluate(() => (window as Window & { track?: MediaStreamTrack }).track?.readyState)).toBe('ended')
  await button(page, 'Add to loot').click()
  expect(await plays()).toEqual(['tone', 'tone'])
  await button(page, 'Read log').click()
  await button(page, 'Choose a window').click()
  await expect(modal).toContainText('Rare flash · Uses the item log crop')
  await button(page, 'Stop sharing').click()
  expect(writes).toEqual([])
})
