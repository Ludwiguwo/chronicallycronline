import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { advancePiece, attainedStage, editInventory, inventorySchema, INVENTORY_LIMIT, loadPiece, newCopyId, nextStep } =
  await import('../src/features/enhance/inventory.ts')
const { equipment, getEquipment, itemStages } = await import('../src/features/enhance/equipment.ts')
const { rankName } = await import('../src/features/enhance/gear.ts')
const { enhanceEntries } = await import('../src/features/enhance/backup.ts')
const { planRestore } = await import('../src/lib/backup.ts')
const { documentFor, snapshot, trialFor, applyUpgrade } = await import('../src/features/enhance/planning.ts')
const { initialSession, simulate } = await import('../src/features/enhance/simulation.ts')
const gauntlet = { id: 'one', label: 'Elric', stage: 3, gear: 'blackstar-1', cls: 'Striker' }
const other = { id: 'two', label: 'Mystic spare', stage: 4, gear: 'blackstar-1', cls: 'Mystic' }
const gardbrace = { id: 'three', label: 'Awakening', stage: 4, gear: 'blackstar-item-731114', cls: 'Striker' }
const settings = {
  ...initialSession.settings,
  stack: 250,
  limit: 9,
  artisan: true,
  durability: 8,
  failGain: 5,
  cronCount: 20,
}

test('copies are independent, editable and guarded against stale edits or duplicate IDs', () => {
  const one = editInventory([], undefined, gauntlet)
  const two = editInventory(one, undefined, other)
  assert.deepEqual(one, [gauntlet])
  assert.deepEqual(two, [other, gauntlet])
  const changed = editInventory(two, gauntlet, { ...gauntlet, label: '  New label  ', stage: 4 })
  assert.deepEqual(changed, [other, { ...gauntlet, label: 'New label', stage: 4 }])
  assert.equal(editInventory(changed, gauntlet), undefined)
  assert.equal(editInventory(changed, gauntlet, { ...gauntlet, stage: 2 }), undefined)
  assert.equal(editInventory(changed, undefined, other), undefined)
  assert.equal(editInventory(changed, other, { ...other, id: 'new-id' }), undefined)
  assert.equal(editInventory(changed, other, { ...other, gear: gardbrace.gear }), undefined)
  assert.equal(editInventory(changed, other, { ...other, cls: 'Warrior' }), undefined)
  assert.deepEqual(editInventory(changed, other), [changed[1]])
  assert.deepEqual(two, [other, gauntlet])
  assert.equal(editInventory(two), undefined)
  assert.equal(new Set(Array.from({ length: 100 }, newCopyId)).size, 100)
})

test('inventory validation accepts only attainable stages, compatible classes, bounded labels and unique copies', () => {
  const full = Array.from({ length: INVENTORY_LIMIT }, (_, i) => ({
    ...gauntlet,
    id: 'i' + i,
    label: 'A'.repeat(64),
  }))
  assert.ok(inventorySchema.safeParse(full).success)
  assert.equal(editInventory(full, undefined, gardbrace), undefined)
  assert.ok(editInventory(full, full[2], { ...full[2], label: 'Editing when full' }))
  assert.ok(Buffer.byteLength(JSON.stringify(full)) < 450 * 1024)
  for (const rows of [
    [...full, other],
    [gauntlet, gauntlet],
    [{ ...gauntlet, id: 'bad id' }],
    [{ ...gauntlet, stage: -15 }],
    [{ ...gauntlet, stage: 1 }],
    [{ ...gauntlet, stage: 6 }],
    [{ ...gauntlet, stage: 4.5 }],
    [{ ...gauntlet, cls: 'Ninja' }],
    [{ ...gauntlet, cls: '__proto__' }],
    [{ ...gauntlet, gear: 'boss-0' }],
    [{ ...gauntlet, gear: 'unknown' }],
    [{ ...gauntlet, label: ' ' }],
    [{ ...gauntlet, label: 'A'.repeat(65) }],
    [{ ...gauntlet, label: 'a\u0000b' }],
    [{ ...gauntlet, price: 100 }],
    [{ ...gauntlet, stack: 1 }],
    {},
    null,
  ])
    assert.equal(inventorySchema.safeParse(rows).success, false)
  assert.deepEqual(itemStages(getEquipment(gauntlet.gear)), [2, 3, 4, 5])
  const numeric = getEquipment('tuvala-armor-0')
  assert.equal(rankName(numeric, itemStages(numeric)[0]), 'Base')
  assert.equal(rankName(numeric, itemStages(numeric).at(-1)), 'DEC')
})

test('loading a saved model uses the actual next tier and preserves the simulator stack and shared settings', () => {
  const next = loadPiece(gauntlet, settings)
  assert.deepEqual(next, { gear: 'blackstar-1', rank: 4, cron: true, stack: 250, limit: 9, artisan: true })
  const custom = { ...next, failGain: 3, cronCount: 5, durability: 12 }
  assert.deepEqual(loadPiece(gauntlet, custom), custom)
  assert.equal(loadPiece(other, custom).rank, 5)
  assert.equal(loadPiece(gardbrace, custom).gear, gardbrace.gear)
  assert.equal(loadPiece({ ...other, stage: 5 }, settings), undefined)
  assert.equal(loadPiece({ ...other, stage: 2 }, settings), undefined)
  assert.equal(loadPiece({ ...other, gear: 'missing' }, settings), undefined)
  assert.equal(loadPiece({ id: 'tuvala', gear: 'tuvala-weapon-2', stage: -15, label: 'Season' }, settings).rank, -14)
  const session = { ...initialSession, pity: { 'blackstar-4': 6, 'blackstar-5': 9 }, settings: next }
  const link = documentFor([snapshot(next, 6)], 'upgrade')
  assert.deepEqual(applyUpgrade(session, link.upgrades[0], false), session)
  assert.equal(JSON.stringify(link).includes('Elric'), false)
  assert.equal(JSON.stringify(link).includes('Striker'), false)
})

test('a roll updates only the tracked copy and Undo restores that copy, including after a downgrade', () => {
  const items = [gauntlet, other, gardbrace]
  const setup = { ...loadPiece(gauntlet, settings), cronCount: 5, durability: 1, failGain: 3 }
  const quote = () => ({ source: 'Manual', value: 1, missing: [] })
  const run = (saved, settings, pity, random) => {
    const trial = trialFor(snapshot(settings, pity), quote)
    const result = simulate(trial, 1, () => random)
    const roll = result.events[0]
    const change = advancePiece(saved, settings, roll)
    assert.equal(change.after.stage, attainedStage(settings.rank, roll))
    const after = editInventory(items, change.before, change.after)
    assert.deepEqual(
      after.filter((x) => x.id !== saved.id),
      items.filter((x) => x.id !== saved.id),
    )
    assert.deepEqual(editInventory(after, change.after, change.before), items)
    return change
  }
  const success = run(gauntlet, setup, 0, 0)
  assert.equal(success.after.stage, 4)
  assert.equal(success.next.rank, 5)
  assert.equal(success.next.stack, 0)
  assert.equal(success.next.cronCount, undefined)
  assert.equal(success.next.durability, undefined)
  assert.equal(success.next.failGain, undefined)
  const anvil = run(gauntlet, setup, 9, 0.9)
  assert.equal(anvil.after.stage, 4)
  assert.equal(anvil.next.stack, 250)
  const protectedFail = run(gauntlet, setup, 1, 0.99)
  assert.equal(protectedFail.after.stage, 3)
  assert.deepEqual(protectedFail.next, { ...setup, stack: 253 })
  const down = run(other, { ...loadPiece(other, settings), cron: false }, 0, 0.99)
  assert.equal(down.after.stage, 3)
  assert.equal(down.next.rank, 4)
  assert.equal(down.next.stack, 256)
  const low = run(gauntlet, { ...setup, cron: false }, 0, 0.99)
  assert.equal(low.after.stage, 2)
  assert.equal(low.next, undefined)
  const pen = run(gardbrace, loadPiece(gardbrace, settings), 0, 0)
  assert.equal(pen.after.stage, 5)
  assert.equal(pen.next, undefined)
  assert.equal(advancePiece(other, setup, { success: true, drop: false, stackAfter: 0 }), undefined)
  assert.equal(advancePiece(gardbrace, { ...setup, rank: 5 }, { success: true, drop: false, stackAfter: 0 }), undefined)
})

test('every selectable stage is valid in inventory after every supported transition', () => {
  for (const piece of equipment) {
    const stages = itemStages(piece)
    assert.ok(
      stages.every((stage) => !!rankName(piece, stage)),
      piece.id,
    )
    for (const step of piece.steps) {
      const current = { id: 'copy', gear: piece.id, stage: step.target - 1, label: 'Copy 1' }
      assert.equal(nextStep(current).target, step.target)
      const setup = loadPiece(current, settings)
      for (const result of [
        { success: true, drop: false },
        ...(step.base < 100
          ? [
              { success: false, drop: step.drop },
              { success: false, drop: false },
            ]
          : []),
      ]) {
        const transition = advancePiece(current, setup, { ...result, stackAfter: 83 })
        const { after, next } = transition
        assert.ok(inventorySchema.safeParse([after]).success, piece.id + ' ' + step.target)
        assert.ok(stages.includes(after.stage))
        assert.equal(next?.rank, piece.steps.find((s) => s.target === after.stage + 1)?.target)
        if (next) {
          assert.equal(next.gear, piece.id)
          assert.equal(next.stack, 83)
        }
      }
    }
  }
})

test('regional inventory is registered with the shared backup loader and isolated from existing sessions and plans', () => {
  const inventory = [gauntlet, other, gardbrace]
  const data = {
    'enhance.inventory.EU': inventory,
    'enhance.inventory.NA': [other],
    'enhance.session.EU': initialSession,
  }
  const backup = { version: 1, exportedAt: '2026-12-29T04:05:06.000Z', data }
  const restore = planRestore(backup, {}, false, 'guest')
  assert.deepEqual(Object.fromEntries(restore.ready), data)
  assert.deepEqual(restore.skipped, [])
  const keep = planRestore(backup, { 'enhance.inventory.EU': [gauntlet] }, false, 'guest')
  assert.deepEqual(keep.existing, ['enhance.inventory.EU'])
  const bad = planRestore(
    { ...backup, data: { ...data, 'enhance.inventory.EU': [gauntlet, gauntlet] } },
    {},
    false,
    'guest',
  )
  assert.deepEqual(bad.skipped, ['enhance.inventory.EU'])
  assert.deepEqual(Object.fromEntries(bad.ready)['enhance.inventory.NA'], [other])
  for (const region of ['EU', 'NA', 'SA', 'SEA', 'JP', 'KR', 'MENA', 'TH', 'TW', 'RU'])
    assert.deepEqual(enhanceEntries['enhance.inventory.' + region].parse(inventory), inventory)
})
