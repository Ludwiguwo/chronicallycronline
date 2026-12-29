import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMarketService, readSnapshot, withEquipment } from '../server/market/service.mjs'
import 'tsx/esm'
const { equipment } = await import('../src/features/enhance/equipment.ts')
const { listingId } = await import('../src/features/enhance/valuation.ts')
const regions = ['EU', 'NA', 'SA', 'RU', 'KR', 'TH', 'SEA']
const needed = new Set(equipment.map(listingId).filter(Boolean))
const request = async () => {
  throw new Error('test outage')
}
test('regional equipment supplements keep their own batch times and preserve exact stages on outages', async () => {
  const service = createMarketService({ request })
  for (const region of regions) {
    const snapshot = await readSnapshot(region, 'detail')
    const ids = new Set(snapshot.variants.map((row) => row.id))
    assert.ok(Object.keys(snapshot.timestamps).length >= 250)
    for (const id of needed) assert.equal(ids.has(id), true, region + ' missing ' + id)
    const keys = new Set(snapshot.variants.map((v) => v.id + '/' + v.sid))
    assert.equal(keys.size, snapshot.variants.length)
    const quotes = await service.variants(region, [715017])
    assert.equal(quotes.asOf, snapshot.timestamps[715017])
    assert.equal(quotes.stale, true)
    for (const sid of [18, 19, 20]) {
      const row = quotes.data.find((v) => v.sid === sid)
      assert.ok(row.basePrice > 0)
      assert.equal(row.minEnhance, sid)
      assert.equal(row.maxEnhance, sid)
      assert.equal(row.name, 'Blackstar Gauntlet')
    }
    const combined = await service.variants(region, [715017, 16001])
    assert.equal(combined.asOf, Math.min(snapshot.timestamps[715017], snapshot.asOf))
  }
})
test('new ladders replace all old tiers atomically with no bleed across regions or change to history dates', () => {
  const detail = {
    region: 'EU',
    asOf: 100,
    variants: [
      { id: 10, sid: 0 },
      { id: 10, sid: 1 },
      { id: 20, sid: 0 },
    ],
    history: { '10:0': [1, 2] },
  }
  const supplement = { region: 'EU', timestamps: { 10: 200 }, variants: [{ id: 10, sid: 2 }] }
  const merged = withEquipment(detail, supplement)
  assert.deepEqual(merged.variants, [
    { id: 20, sid: 0 },
    { id: 10, sid: 2 },
  ])
  assert.equal(merged.history, detail.history)
  assert.equal(merged.asOf, 100)
  for (const invalid of [
    { ...supplement, region: 'NA' },
    { ...supplement, timestamps: { 10: 90 } },
    { ...supplement, variants: [] },
    null,
  ]) {
    assert.equal(withEquipment(detail, invalid), detail)
  }
})
