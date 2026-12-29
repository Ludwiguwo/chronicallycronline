import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frameSchema } from '../src/companion/broadcast.mjs'
import 'tsx/esm'
const {
  canvasSize,
  defaultOverlay,
  geometry,
  movePanel,
  resizePanel,
  minPanel,
  nearPanel,
  overlaySchema,
  setPanel,
  setVisibility,
  visibleWidgets,
  widgets,
} = await import('../src/companion/overlay.ts')
const all = { ...defaultOverlay, hidden: [], layout: 'board' }
test('the initial widget grid has no overlaps or out-of-bounds panels', () => {
  for (const item of widgets) {
    const a = geometry(all, item)
    assert.ok(a.x >= 0 && a.x + a.width <= canvasSize.width)
    assert.ok(a.y >= 0 && a.y + a.height <= canvasSize.height)
    for (const second of widgets.filter((k) => k !== item)) {
      const b = geometry(all, second)
      assert.ok(
        a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
        item + ' ' + second,
      )
    }
  }
})
test('links preserve spacing and respect locks, visibility, snapping and all four edges', () => {
  const group = setPanel(setPanel(all, 'loot', { group: 'one' }), 'earnings', { group: 'one' })
  const moved = movePanel(group, 'loot', 27, 0)
  assert.equal(geometry(moved, 'earnings').x, 55)
  assert.equal(geometry(moved, 'loot').x, 55)
  const free = movePanel({ ...group, snap: false }, 'loot', 6.25, 0)
  assert.equal(geometry(free, 'earnings').x, 31)
  const bottom = movePanel(group, 'earnings', 5000, 5000)
  assert.equal(geometry(bottom, 'loot').y + geometry(bottom, 'loot').height, canvasSize.height)
  assert.equal(geometry(bottom, 'loot').x + geometry(bottom, 'loot').width, canvasSize.width)
  const top = movePanel(bottom, 'loot', -5000, -5000)
  assert.equal(geometry(top, 'earnings').y, 0)
  assert.equal(geometry(top, 'earnings').x, 0)
  const locked = setPanel(group, 'earnings', { locked: true })
  assert.deepEqual(movePanel(locked, 'loot', 50, 50), locked)
  assert.deepEqual(resizePanel(locked, 'earnings', 50, 50), locked)
  const hidden = setVisibility(locked, 'earnings', false)
  assert.equal(geometry(movePanel(hidden, 'loot', 50, 50), 'loot').x, 75)
  const last = widgets.reduce((o, k) => setVisibility(o, k, false), all)
  assert.equal(visibleWidgets(last).length, 1)
})
test('resizing and fading use board coordinates and valid dimensions', () => {
  const smaller = geometry(resizePanel(all, 'loot', -8000, -8000), 'loot')
  assert.equal(smaller.height, minPanel.height)
  assert.equal(smaller.width, minPanel.width)
  const large = geometry(resizePanel(all, 'loot', 8000, 8000), 'loot')
  assert.equal(large.width + large.x, canvasSize.width)
  assert.equal(large.height + large.y, canvasSize.height)
  const at = { x: large.x - 8, y: large.y }
  assert.equal(nearPanel(large, at, 20), false)
  assert.equal(nearPanel({ ...large, fade: true }, at, 8), true)
  assert.equal(nearPanel({ ...large, fade: true }, at, 7), false)
  assert.equal(nearPanel({ ...large, fade: true }, null, 8), false)
})
test('validated layouts and broadcast frames allow only supported palette or RGB colors', () => {
  const frame = { elapsed: 90, running: true, fullSilver: false, accent: '#e5Af32' }
  assert.equal(frameSchema.safeParse(frame).success, true)
  assert.equal(frameSchema.safeParse({ ...frame, accent: 'Violet' }).success, true)
  assert.ok(overlaySchema.safeParse(setPanel({ ...all, color: frame.accent }, 'loot', { tint: '#a250a8' })).success)
  for (const color of ['red', 'url(https://example.test/)', '#efg000', 'inset 20px red']) {
    assert.equal(overlaySchema.safeParse({ ...all, color }).success, false)
    assert.equal(frameSchema.safeParse({ ...frame, accent: color }).success, false)
  }
  assert.equal(overlaySchema.safeParse(setPanel(all, 'loot', { x: 1200 })).success, false)
  assert.equal(overlaySchema.safeParse({ ...all, proximity: 1000 }).success, false)
})

const { bossSlots, clockLabel } = await import('../src/companion/widgetSchedule.ts')
test('the game clock formats midnight and noon correctly while the boss ledger groups simultaneous spawns', () => {
  assert.equal(clockLabel('00:08', '12'), '12:08 AM')
  assert.equal(clockLabel('12:31', '12'), '12:31 PM')
  assert.equal(clockLabel('23:09', '12'), '11:09 PM')
  assert.equal(clockLabel('11:08', '12'), '11:08 AM')
  assert.equal(clockLabel('00:00', '24'), '00:00')
  const now = Date.parse('2026-12-29T08:00:00Z')
  const list = bossSlots('EU', now)
  assert.equal(list.length, 3)
  assert.deepEqual(list[0].names, ['Bulgasal', 'Kutum'])
  assert.equal(bossSlots('EU', list[0].at)[0].at, list[1].at)
  const selected = bossSlots('EU', now, ['Vell'])
  assert.equal(selected.length, 3)
  assert.ok(selected.every((r) => r.names.join() === 'Vell' && r.at > now))
  assert.deepEqual(bossSlots('EU', now, []), [])
  assert.deepEqual(bossSlots('EU', now, ['Other']), [])
})
test('old widget layouts get safe clock defaults and OBS rejects unexpected timer inputs', () => {
  const old = overlaySchema.parse({
    accent: 'Amber',
    order: ['earnings', 'boss', 'loot', 'goals', 'buffs'],
    hidden: [],
    panels: { boss: { x: 1, y: 2, width: 330, height: 120, locked: false, fade: false, group: 'none' } },
  })
  assert.equal(old.panels.boss.pinned, false)
  assert.equal(old.bossStyle, 'panel')
  assert.equal(old.clockFormat, '24')
  assert.equal(old.followedBosses, false)
  const frame = {
    elapsed: 100,
    running: true,
    accent: 'Amber',
    fullSilver: false,
    world: { style: 'pill', format: '12' },
    boss: { style: 'art', names: ['Kzarka'], inSeconds: 30 },
  }
  assert.ok(frameSchema.safeParse(frame).success)
  assert.equal(frameSchema.safeParse({ ...frame, world: { ...frame.world, zone: 'Europe/Vienna' } }).success, false)
  assert.equal(frameSchema.safeParse({ ...frame, boss: { ...frame.boss, style: 'unlisted' } }).success, false)
})
