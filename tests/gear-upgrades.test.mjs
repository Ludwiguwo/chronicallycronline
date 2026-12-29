import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, withPiece, templateBuild } = await gear('build')
const { bill, lookupPiece, priceRequests, baseQuote } = await gear('pricing')
const { materialLine, attemptMaterials, upgradeMaterials, relevantMaterials, marketIds } = await gear('materialCosts')
const { materials, MAX_PRICE } = await import('../src/features/enhance/prices.ts')
const fresh = () => blankBuild('Test', 'id')
const book = (manual = {}, prices = {}, variants = {}) => ({ manual, prices, variants })

test('all shared base item IDs respect regional overrides and preserve market and stage separation', () => {
  for (const [key, m] of Object.entries(materials)) {
    if (!m.item) continue
    const quotes = book({ [key]: 0 }, { [m.item]: 9393 })
    assert.deepEqual(baseQuote(m.item, quotes), { price: 0, source: 'Shared price' })
    for (const invalid of [-1, 0.5, NaN, MAX_PRICE + 1])
      assert.deepEqual(baseQuote(m.item, { ...quotes, manual: { [key]: invalid } }), {
        price: 9393,
        source: 'Market',
      })
  }
  for (const [i, slot] of ['necklace', 'ear', 'ring', 'belt'].entries()) {
    const key = 'apeiron' + i
    const id = materials[key].item
    const quotes = book({ [key]: 177 }, { [id]: 300 }, { [id + ':1']: 555 })
    const piece = { key: 'ap-' + slot, level: 0 }
    assert.equal(lookupPiece(piece, 'Shai', quotes).price, 177)
    const high = lookupPiece({ ...piece, level: 1 }, 'Shai', quotes)
    assert.equal(high.price, 555)
    assert.equal(high.source, 'Market')
    const custom = lookupPiece({ ...piece, price: 0 }, 'Shai', quotes)
    assert.equal(custom.source, 'Build override')
    assert.equal(custom.price, 0)
    assert.equal(quotes.manual[key], 177)
  }
  const b = withPiece(fresh(), 'chest', { key: 'dim', level: 5, caphras: 10, price: 555 })
  const rows = bill(b, book({ caphras: 75 }, { 721003: 200 }))
  assert.equal(rows[0].source, 'Build override')
  assert.equal(rows[1].source, 'Shared price')
  assert.equal(rows[1].price, 8260 * 75)
  assert.equal(bill(b, book({ caphras: 0 }))[1].price, 0)
  assert.equal(bill(b, book())[1].price, undefined)
  assert.deepEqual(priceRequests([b]), { basic: '721003', variants: '11017' })
})

test('shared region state round-trips between the gear and enhancement price books', async (t) => {
  const { setSaved } = await import('../src/lib/state.ts')
  const { usePrices: gearPrices } = await gear('usePrices')
  const { usePrices: enhancePrices } = await import('../src/features/enhance/market.tsx')
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem() {} } })
  t.after(() => {
    setSaved('region', 'EU')
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
    else delete globalThis.localStorage
  })
  let result
  function ReadBoth() {
    const prices = gearPrices({ basic: '', variants: '' })
    const enh = enhancePrices(['caphras'])
    result = {
      gear: baseQuote(721003, prices.book).price,
      enh: enh.get('caphras').value,
      edit: enh.setPrice,
      region: prices.region,
    }
    return null
  }
  const render = () => {
    renderToStaticMarkup(h(ReadBoth))
    return result
  }
  setSaved('enhance.prices.EU', { caphras: 75 })
  setSaved('enhance.prices.NA', { caphras: 42 })
  assert.equal(render().gear, 75)
  render().edit('caphras', 0)
  assert.equal(render().gear, 0)
  setSaved('region', 'NA')
  assert.equal(render().region, 'NA')
  assert.equal(render().gear, 42)
  assert.equal(render().enh, 42)
  render().edit('caphras', undefined)
  assert.equal(render().gear, undefined)
  setSaved('region', 'EU')
  assert.equal(render().gear, 0)
})
test('one-attempt material costs use nested recipes without counting partial quotes as free', () => {
  const b = withPiece(fresh(), 'chest', { key: 'fallen', level: 2 })
  const [stage] = upgradeMaterials(b)
  assert.ok(relevantMaterials(b).includes('pure'))
  assert.deepEqual(
    marketIds(stage.keys).sort((a, b) => a - b),
    [4998, 44195, 721003],
  )
  const quotes = book({ caphras: 200, cron: 700 }, { 4998: 120, 44195: 50 })
  const incomplete = attemptMaterials(stage, quotes, true, false)
  assert.equal(incomplete.cost, undefined)
  assert.deepEqual(incomplete.onRoll[0].missing, ['pure'])
  const complete = attemptMaterials(stage, { ...quotes, manual: { ...quotes.manual, pure: 0 } }, true, false)
  assert.equal(complete.cost, 2 * 120 + 10 * 200 + 2100 * 700)
  assert.equal(complete.onFailure.total, 1500)
  assert.equal(complete.onRoll[0].source, 'Crafting')
  const cheap = attemptMaterials(stage, book({ chaotic: 1, memory: 7 }), false, true)
  assert.equal(cheap.cost, 1)
  assert.equal(cheap.onFailure.count, 6)
  assert.equal(cheap.onFailure.total, 42)
  assert.equal(materialLine('cron', 2, {}, {}).total, 6000000)
  assert.equal(materialLine('cron', 2, { cron: 0 }, {}).total, 0)
})
test('slot-specific enhancement ingredients and stage links resolve against the same profile', () => {
  for (const [slot, i] of [
    ['necklace', 0],
    ['ear1', 1],
    ['ring1', 2],
    ['belt', 3],
  ]) {
    const type = slot.replace('1', '')
    for (const [prefix, expected] of [
      ['ek', 'causality'],
      ['ap', 'apeiron'],
    ]) {
      const [row] = upgradeMaterials(withPiece(fresh(), slot, { key: prefix + '-' + type, level: 2 }))
      assert.equal(row.step.material, expected + i)
      assert.ok(row.url.endsWith(i + '&target=3'))
    }
  }
  const end = withPiece(fresh(), 'necklace', { key: 'kh-necklace', level: 9 })
  assert.equal(upgradeMaterials(end)[0].step.material, 'dawnStone')
  assert.equal(upgradeMaterials(templateBuild('empty')).length, 0)
  assert.deepEqual(relevantMaterials(withPiece(fresh(), 'main', { key: 'kzarka', level: 5 })), ['caphras'])
})
test('all supported equipment steps agree with simulator roll and repair costs using the same regional price book', async () => {
  const { equipment, levelChoices, slots, slotType } = await gear('equipment')
  const { simulate } = await import('../src/features/enhance/simulation.ts')
  const manual = Object.fromEntries(Object.keys(materials).map((key, i) => [key, 30000 + 17 * i]))
  let profiles = 0
  for (const item of equipment) {
    const slot = slots.find((k) => slotType[k] === item.type)
    for (const level of levelChoices(item)) {
      const [row] = upgradeMaterials(withPiece(fresh(), slot, { key: item.key, level }))
      if (!row) continue
      profiles++
      const step = row.step
      const levels=levelChoices(item)
      const next=levels[levels.indexOf(level)+1]
      assert.notEqual(next,undefined)
      assert.equal(step.target,next<0?next+1:next)
      assert.ok(row.keys.every((k) => Object.hasOwn(manual, k)))
      for (const protectedRoll of [true, false]) {
        if (protectedRoll && step.manualCron) continue
        for (const artisan of [true, false]) {
          const estimate = attemptMaterials(row, book(manual), protectedRoll, artisan)
          const settings = {
            step,
            artisan,
            stack: 0,
            pity: 0,
            protected: protectedRoll,
            failGain: step.failGain,
            cronPrice: manual.cron,
            copyPrice: manual.tuvalaCopy,
            fragmentPrice: manual.memory,
            materialPrice: manual[step.material],
          }
          for (const roll of [0, 0.999999]) {
            const [event] = simulate(settings, 1, () => roll).events
            const cost = estimate.cost + (event.success ? 0 : (estimate.onFailure?.total ?? 0))
            assert.equal(event.partial, false, row.url)
            assert.equal(cost, event.cost, row.url)
          }
        }
      }
    }
  }
  assert.ok(profiles >= 290)
})
