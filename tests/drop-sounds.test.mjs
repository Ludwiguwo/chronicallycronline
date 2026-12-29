import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { makeRule, quietDrops, sameItem, matchesDrop, cueFor, dropSoundSchema, ruleSchema } =
  await import('../src/companion/dropRules.ts')
const black = { item: 'Black Stone', id: 16001, quantity: 42, price: 129000, channel: 'market' }
const wood = { item: 'Log', id: 4605, quantity: 1, price: 5000, channel: 'market' }
test('threshold checks use gross unit or stack, respect exclusions and ignore costs', () => {
  const rule = { ...makeRule(), minimum: 1000000 }
  assert.equal(matchesDrop(rule, black), false)
  assert.ok(matchesDrop({ ...rule, stack: true }, black))
  assert.ok(matchesDrop({ ...rule, minimum: 129000 }, black))
  assert.equal(matchesDrop({ ...rule, kind: 'any' }, { ...black, channel: 'cost' }), false)
  assert.equal(matchesDrop({ ...rule, kind: 'any', exclude: [black] }, black), false)
  assert.equal(matchesDrop({ ...rule, kind: 'any', enabled: false }, black), false)
  assert.equal(matchesDrop({ ...rule, kind: 'items', include: [wood] }, black), false)
})
test('selected drops match stable IDs, including localized labels, and custom items can use their names', () => {
  assert.ok(sameItem({ item: 'Schwarzstein', id: 16001 }, black))
  assert.equal(sameItem({ item: 'Black Stone', id: 25 }, black), false)
  assert.ok(sameItem({ item: 'BLACK STONE', id: 0 }, black))
  assert.ok(matchesDrop({ ...makeRule(), kind: 'items', include: [black] }, black))
})
test('only the highest priority matching rule in a batch can trigger', () => {
  const first = { ...makeRule(), kind: 'items', include: [black] }
  const second = { ...makeRule(), kind: 'any' }
  const enabled = dropSoundSchema.parse({ ...quietDrops, enabled: true, rules: [first, second] })
  assert.equal(cueFor(quietDrops, [black]), undefined)
  assert.equal(cueFor(enabled, [wood, black]).item, black)
  assert.equal(cueFor(enabled, [wood, black]).rule.id, first.id)
  assert.equal(cueFor(enabled, [wood]).rule.id, second.id)
  assert.equal(cueFor({ ...enabled, enabled: false }, [black]), undefined)
})
test('backups reject unknown sound identifiers, duplicate rules, impossible thresholds, URLs and large lists', () => {
  const rule = makeRule()
  for (const fields of [
    { minimum: 0 },
    { minimum: 1e15 },
    { sound: 'https://example.org/song.mp3' },
    { sound: 'data:audio/wav;base64,AABB' },
    { sound: 'clip-xx' },
    { kind: 'items' },
    { kind: 'items', include: [black], exclude: [black] },
    { exclude: [wood, wood] },
  ]) {
    assert.equal(ruleSchema.safeParse({ ...rule, ...fields }).success, false)
  }
  assert.equal(dropSoundSchema.safeParse({ ...quietDrops, rules: [rule, rule] }).success, false)
  assert.equal(
    dropSoundSchema.safeParse({ ...quietDrops, rules: Array.from({ length: 13 }, () => makeRule()) }).success,
    false,
  )
  const parsed = ruleSchema.parse({
    ...rule,
    sound: 'clip-' + crypto.randomUUID(),
    include: [black],
    file: 'private.wav',
  })
  assert.deepEqual(Object.keys(parsed.include[0]), ['id', 'item'])
  assert.ok(!('file' in parsed))
})
