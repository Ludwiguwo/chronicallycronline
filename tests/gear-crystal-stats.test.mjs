import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { templateBuild, calculate } = await gear('build')
const { activeCrystals, crystalEffects, crystalOrder, duplicateCrystalSlot, crystalError, crystalIconId } =
  await gear('crystals')
const { crystalList, crystalLines } = await gear('crystalPicker')
const { crystalReferenceLabel, regionalCrystalPrices } = await gear('crystalPrices')
const { formatStat, presetStatGroups, railStats } = await gear('railModel')
const { railSilver } = await gear('railSilver')
const { bill, priceRequests, presetPurchases } = await gear('pricing')
const { comparePresets } = await gear('presetDifferences')
const { screenshotSilver } = await gear('screenshot')
const { equipmentFor } = await gear('equipment')
const reference = JSON.parse(readFileSync(new URL('../docs/sources/gear-crystal-checks.json', import.meta.url)))
const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
const flat = (ids) =>
  presetStatGroups(crystalEffects(ids)).flatMap((g) => [
    g.name.toUpperCase(),
    ...g.rows.flatMap((r) => [r.name, formatStat(r.value, r.unit)]),
  ])
const positive = Object.fromEntries(Object.entries(reference.prices).filter(([id]) => Number(id) > 0))
const book = { region: 'EU', prices: positive, variants: {} }
const fullyOpen = () => {
  const b = templateBuild('empty')
  const fiery = equipmentFor('awake', b.cls).find((item) => item.name.startsWith('Fiery Sovereign'))
  b.gear.awake = { key: fiery.key, level: 0 }
  return b
}

test('the 185 individual crystal presets match the order, sections, values and units in the public picker', () => {
  const results = crystalList.map(({ id, name }, i) => [i, id, name, flat([id])])
  assert.equal(results.length, reference.choices)
  assert.equal(crystalList.flatMap((c) => crystalLines(c.id)).length, 429)
  assert.equal(hash(results), reference.singleStats)
})

test('25 mixed crystal presets agree at each step, including set bonuses and unlit Heart sockets', () => {
  const results = []
  for (const sequence of reference.mix) {
    const b = templateBuild('empty')
    const slots = [...crystalOrder.slice(2, 14), 12, 13, 14, 15]
    for (const [index, id] of sequence.entries()) {
      const slot = slots[index]
      assert.equal(crystalError(b.crystals, slot, id), '')
      b.crystals[slot] = id
      const active = activeCrystals(b.crystals, b.gear, b.unlocks)
      results.push([slots.map((i) => active[i]).filter(Boolean), flat(active).join('\n')])
    }
  }
  assert.equal(reference.mix.length, 25)
  assert.equal(results.length, reference.steps)
  assert.equal(hash(results), reference.mixStats)
})

test('counter and speed damage, energy, recovery and movement stay distinct on equipped Stats', () => {
  const b = templateBuild('empty')
  b.crystals.splice(0, 6, -18, -19, 15128, 15213, 15214, 15146)
  const outfit = equipmentFor('outfit_armor', b.cls)[0]
  b.extras = { outfit_armor: { key: outfit.key, level: 0 } }
  const stats = () =>
    Object.fromEntries(
      railStats(b, calculate(b)).flatMap((g) => g.rows.map((r) => [r.name, formatStat(r.value, r.unit)])),
    )
  const plain = stats()
  assert.equal(plain['Additional Counter Attack Damage'], '10%')
  assert.equal(plain['Additional Speed Attack Damage'], '10%')
  assert.equal(plain['MP/WP/SP Recovery'], '3')
  assert.equal(plain['MP/WP/SP per hit'], undefined)
  assert.equal(plain['Energy'], '10')
  assert.equal(plain['Jump Height'], '35.5m')
  assert.equal(plain['Fall Damage'], '15%')
  b.extra = { special: 3, mpRecovery: 20 }
  assert.equal(stats()['Additional Counter Attack Damage'], '13%')
  assert.equal(stats()['Additional Speed Attack Damage'], '13%')
  assert.equal(stats()['MP/WP/SP Recovery'], '3')
  assert.equal(stats()['MP/WP/SP per hit'], '20')
})

test('crystal quotes reproduce 165 guest prices including 25 dated EU items without market requests for local keys', () => {
  const eu = regionalCrystalPrices(positive, 'EU')
  const results = crystalList.map(({ id }) => [id, eu[id] ?? null])
  assert.equal(Object.keys(positive).length, 140)
  assert.equal(Object.keys(eu).length, 165)
  assert.equal(hash(results), reference.priceHash)
  for (const { id } of crystalList) {
    const b = templateBuild('empty')
    b.crystals[0] = id
    const [row] = bill(b, book)
    assert.equal(row.price, eu[id], String(id))
    if (id > 0) continue
    assert.equal(priceRequests([b]).basic, '')
    assert.equal(row.marketUrl, undefined)
    assert.equal(row.id, undefined)
    if (eu[id] !== undefined) assert.equal(row.source, crystalReferenceLabel)
    for (const region of ['NA', 'KR', undefined]) {
      assert.equal(regionalCrystalPrices(positive, region)[id], undefined)
      assert.equal(bill(b, { ...book, region })[0].price, undefined)
    }
  }
})

test('older EU crystal prices agree across saved builds, new purchases, Silver, preset comparison and screenshot', () => {
  const b = templateBuild('empty')
  b.crystals[0] = -25
  b.crystals[1] = -25
  b.crystals[17] = -44
  const prior = templateBuild('empty')
  prior.crystals[4] = -25
  const regional = regionalCrystalPrices(positive, book.region)
  const result = comparePresets('crystals', b, prior, b, regional)
  assert.equal(result.a.cost, 7_916_000_000)
  assert.equal(result.b.cost, 458_000_000)
  assert.equal(result.a.missing, 0)
  assert.equal(presetPurchases(prior, b, book).value, 7_458_000_000)
  const rail = railSilver(b, book)
  assert.equal(rail.total, result.a.cost)
  assert.equal(rail.missing, 0)
  assert.ok(rail.preset.items.every((i) => i.badge === 'REF'))
  assert.deepEqual(
    rail.preset.items.map((i) => i.icon),
    [-25, -25, -44].map(crystalIconId),
  )
  assert.equal(screenshotSilver(b, book), 'EU estimate · 7,916,000,000')
  const na = { ...book, region: 'NA' }
  assert.equal(screenshotSilver(b, na), 'Unpriced')
  assert.equal(railSilver(b, na).missing, 3)
})

test('repeat selection finds the first unlocked socket by public number and never displaces a crystal', () => {
  const b = fullyOpen()
  const slotFor = (n) => crystalOrder[n - 1]
  const order = [10]
  b.crystals[slotFor(10)] = 15226
  for (;;) {
    const next = duplicateCrystalSlot(b.crystals, slotFor(order.at(-1)), b.gear, b.unlocks)
    if (next === undefined) break
    assert.equal(b.crystals[next], 0)
    order.push(crystalOrder.indexOf(next) + 1)
    b.crystals[next] = 15226
  }
  assert.deepEqual(order, [10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17])
  b.crystals.fill(0)
  delete b.gear.awake
  b.crystals[slotFor(10)] = 15672
  assert.equal(duplicateCrystalSlot(b.crystals, slotFor(10), b.gear, b.unlocks), 0)
  b.crystals[0] = 15741
  assert.equal(duplicateCrystalSlot(b.crystals, slotFor(10), b.gear, b.unlocks), undefined)
  b.crystals[17] = 15261
  b.gear.ring2 = { key: 'ek-ring', level: 0 }
  assert.equal(duplicateCrystalSlot(b.crystals, 17, b.gear, b.unlocks), undefined)
  b.gear.ring1 = { key: 'kh-ring', level: 0 }
  assert.equal(duplicateCrystalSlot(b.crystals, 17, b.gear, b.unlocks), 18)
})

test('all 159 repeat limits and the hidden choices after filling each family match the public board', () => {
  let placed = 0
  const standard = crystalList.slice(0, 159)
  const data = standard.map(({ id }, index) => {
    const b = fullyOpen()
    let slot = 0
    const order = [3]
    b.crystals[slot] = id
    for (let n = 0; n < 16; n++) {
      const empty = duplicateCrystalSlot(b.crystals, slot, b.gear, b.unlocks)
      if (empty === undefined) break
      assert.equal(b.crystals[empty], 0)
      b.crystals[empty] = id
      order.push(crystalOrder.indexOf(empty) + 1)
      slot = empty
    }
    const blocked = standard.flatMap((c, k) => (crystalError(b.crystals, crystalOrder[13], c.id) ? [k] : []))
    placed += order.length
    return [index, order, blocked]
  })
  assert.equal(placed, reference.limits.placed)
  assert.equal(hash(data), reference.limits.digest)
})
