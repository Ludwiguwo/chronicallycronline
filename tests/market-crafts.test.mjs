import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { readSnapshot } from '../server/market/service.mjs'
import { crystals, crystalCrafts, seals, courserMaterials } from '../src/features/market/exchangeData.ts'
import { standardTax, delivery } from '../src/features/market/math.ts'
const { estimateCraft, crystalPlan } = await import('../src/features/market/crafting.ts')
const { bonusOptions } = await import('../src/features/market/Imperial.tsx')
const { data } = await readSnapshot('EU')
const items = new Map(data.map((v) => [v.id, v]))

test('imperial mastery presets use the published decimals at each bracket and keep the two trades in sync', () => {
  const cooking = bonusOptions('cooking')
  assert.equal(cooking.length, 61)
  assert.deepEqual(cooking, bonusOptions('alchemy'))
  assert.equal(new Set(cooking.map((v) => v.value)).size, cooking.length)
  assert.equal(cooking[0].value, '0')
  assert.equal(cooking[24].value, '92.93')
  assert.equal(cooking[40].value, '144.96')
  assert.equal(cooking[60].value, '181.25')
  assert.match(cooking[40].label, /2,000–2,049/)
  assert.equal(delivery(800000, Number(cooking[40].value), 1, 24, 0, 0).perBox, 1263872)
})

test('the 2022 and 2025 crystal exchange tables resolve to distinct current listings and yields', () => {
  const map = new Map(crystals.map((v) => [v.id, v.yield]))
  assert.equal(map.size, 88)
  for (const [id, yieldEach] of [
    [766104, 6],
    [766107, 6],
    [758001, 10],
    [764020, 10],
    [764003, 100],
    [764004, 100],
    [764007, 100],
    [766101, 500],
    [758021, 100],
    [758221, 100],
    [758207, 500],
  ])
    assert.equal(map.get(id), yieldEach)
  assert.equal(crystalCrafts.length, 33)
  for (const recipe of crystalCrafts) {
    const product = items.get(recipe.id)
    assert.ok(product)
    assert.ok(recipe.inputs.every(([id, n]) => items.has(id) && n > 0))
    if (recipe.group === 'amplified') {
      const [[source], [energy, n], [shard, m]] = recipe.inputs
      assert.equal(product.name, 'Amplified ' + items.get(source).name)
      assert.equal(map.get(recipe.id), map.get(source))
      assert.equal(items.get(energy).name, 'Crystallized Energy of Endtimes')
      assert.equal(items.get(shard).name, 'Magical Shard')
      assert.deepEqual([n, m, recipe.crystals], [30, 50, 100])
    }
  }
  assert.equal(items.get(821469).name, 'Evergreen Shard')
  assert.equal(items.get(821251).name, "Flawless Herald's Crystal")
  assert.equal(items.get(4998).name, 'Sharp Black Crystal Shard')
})

test('lightstone reservations cannot be spent twice or funded by purchasing the result', () => {
  const listings = new Map()
  const stock = (id, price, n) => listings.set(id, { ...items.get(id), basePrice: price, currentStock: n })
  const recipe = crystalCrafts.find((v) => v.id === 758201)
  stock(758201, 2000, 200)
  stock(758001, 5, 10)
  stock(4918, 1, 100)
  stock(821252, 2, 100)
  const blocked = estimateCraft(recipe, 1, 0, listings, standardTax)
  assert.equal(blocked.total, null)
  assert.equal(blocked.stocked, false)
  stock(758001, 5, 11)
  const result = estimateCraft(recipe, 1, 0, listings, standardTax)
  assert.equal(result.materials, 115)
  assert.equal(result.exchange.total, 50)
  assert.deepEqual(result.exchange.buy, [{ id: 758001, count: 10 }])
  assert.equal(result.total, 165)
  assert.equal(result.proceeds, 1690)
  assert.equal(result.profit, 1525)
  assert.equal(result.savings, 1835)
  assert.equal(result.stocked, true)
  const partial = estimateCraft(recipe, 1, 93, listings, standardTax)
  assert.equal(partial.used, 93)
  assert.equal(partial.exchange.produced, 10)
  assert.equal(partial.total, 120)
  const supplied = estimateCraft(recipe, 2, 500, listings, standardTax)
  assert.equal(supplied.total, 230)
  assert.equal(supplied.used, 200)
  assert.equal(supplied.exchange.buy.length, 0)
  stock(4918, 1, 99)
  assert.equal(estimateCraft(recipe, 2, 500, listings, standardTax).stocked, false)
  listings.delete(4918)
  assert.equal(estimateCraft(recipe, 2, 500, listings, standardTax).profit, null)
  for (const n of [0, 1.5, 21, Infinity]) assert.equal(estimateCraft(recipe, n, 0, listings, standardTax), null)
})

test('a reserved imperfect lightstone is unavailable to both purification and scroll exchange baskets', () => {
  const id = 766107
  const listing = new Map([[id, { ...items.get(id), currentStock: 2 }]])
  assert.equal(crystalPlan(listing, 10).produced, 12)
  assert.equal(crystalPlan(listing, 10, new Map([[id, 1]])), null)
})

test('Imperial and event seals use their own conversion ratios and all six courser outcomes are quoted', () => {
  assert.equal(Object.keys(seals).length, 7)
  const lookup = (type, id) => seals[type].find((v) => v.id === id)?.input
  assert.equal(lookup('event', 9768), 500)
  assert.equal(lookup('event', 4999), 150)
  assert.equal(lookup('workers', 766107), 500)
  assert.equal(lookup('training', 757032), 25)
  assert.equal(lookup('subjugation', 24214), 30)
  assert.equal(lookup('cooking', 766107), 150)
  assert.equal(lookup('alchemy', 766107), 35)
  assert.equal(lookup('fishing', 766107), 15)
  assert.equal(new Set(courserMaterials).size, 6)
  assert.ok(courserMaterials.every((id) => items.has(id)))
})

const { lanternPlan } = await import('../src/features/market/lantern.ts')
const { lantern } = await import('../src/features/market/exchangeData.ts')

test('a lantern order can combine grades and buy crystals once for the whole order', () => {
  const quotes = [
    { id: 12042, sid: 1, basePrice: 10, currentStock: 1 },
    { id: 12042, sid: 2, basePrice: 25, currentStock: 1 },
    { id: 12042, sid: 3, basePrice: 100, currentStock: 1 },
  ]
  const offers = new Map([[766104, { id: 766104, currentStock: 4, basePrice: 2 }]])
  const plan = lanternPlan(quotes, 96, offers, false)
  assert.equal(plan.batches, 2)
  assert.equal(plan.minutes, 100)
  assert.equal(plan.materials, 35)
  assert.equal(plan.total, 43)
  assert.equal(plan.exchange.produced, 24)
  assert.deepEqual(
    plan.buy.map((v) => v.item.sid),
    [2, 1],
  )
  offers.get(766104).currentStock = 2
  const restricted = lanternPlan(quotes, 96, offers, false)
  assert.equal(restricted.batches, 1)
  assert.equal(restricted.total, 104)
  assert.equal(lanternPlan(quotes, 96, new Map(), false), null)
  assert.equal(lanternPlan(quotes, 96, new Map(), true).total, 35)
  assert.equal(lanternPlan([...quotes, quotes[1]], 225, new Map(), true).total, 110)
  assert.equal(lanternPlan([quotes[0], quotes[0]], 30, new Map(), true), null)
  assert.equal(lanternPlan([{ id: 444, sid: 1, basePrice: 1, currentStock: 20 }], 5, new Map(), true), null)
  for (const n of [0, 1.5, 10001, Infinity]) assert.equal(lanternPlan(quotes, n, offers, true), null)
})

test('the six-yield lantern planner matches exhaustive accessory and crystal combinations', () => {
  const variants = lantern.filter((r) => r.id === 12042 || r.id === 12237 || (r.id === 11628 && r.sid === 1))
  assert.equal(variants.length, 7)
  const offers = new Map([
    [766104, { id: 766104, currentStock: 3, basePrice: 2 }],
    [758001, { id: 758001, currentStock: 2, basePrice: 7 }],
    [758004, { id: 758004, currentStock: 1, basePrice: 36 }],
  ])
  const costs = Array.from({ length: 15 }, (_, n) => crystalPlan(offers, 10 * n)?.total ?? Infinity)
  for (let seed = 1; seed < 101; seed++) {
    const target = 1 + ((seed * 1597) % 4800)
    const stock = variants.map((row, i) => ({
      ...row,
      currentStock: (seed * i + 2 * i + seed) % 3,
      basePrice: 3 + ((seed * (i + 3)) % 97),
    }))
    const ownCrystals = seed % 2 === 0
    let best = Infinity
    function search(i, minutes, spent, batches) {
      if (minutes >= target) {
        best = Math.min(best, spent + (ownCrystals ? 0 : costs[batches]))
        return
      }
      const item = stock[i]
      if (!item) return
      for (let n = 0; n <= item.currentStock; n++)
        search(i + 1, minutes + n * item.yield, spent + n * item.basePrice, batches + n)
    }
    search(0, 0, 0, 0)
    const result = lanternPlan(stock, target, offers, ownCrystals)
    assert.equal(result?.total ?? Infinity, best, 'target ' + target)
    if (result) {
      assert.ok(result.minutes >= target)
      assert.ok(result.buy.every((entry) => entry.count <= entry.item.currentStock))
      assert.equal(
        result.buy.reduce((s, v) => s + v.count * v.item.basePrice, 0),
        result.materials,
      )
      if (!ownCrystals) assert.ok(result.exchange.produced >= result.batches * 10)
    }
  }
})

test('all seven regional snapshots resolve the expanded Imperial, crystal and seal options', async () => {
  const { recipes } = await import('../src/features/market/recipes.ts')
  const ids = [
    ...recipes.cooking,
    ...recipes.alchemy,
    ...crystals,
    ...crystalCrafts,
    ...Object.values(seals).flat(),
  ].map((row) => row.id)
  assert.equal(recipes.cooking.length, 255)
  assert.equal(recipes.cooking.filter((row) => row.units > 0).length, 43)
  assert.equal(recipes.alchemy.length, 91)
  assert.equal(Object.values(seals).flat().length, 22)
  ids.push(...courserMaterials, ...crystalCrafts.flatMap((recipe) => recipe.inputs.map(([id]) => id)))
  for (const region of ['EU', 'NA', 'TH', 'SEA', 'KR', 'SA', 'RU']) {
    const catalog = await readSnapshot(region)
    const listed = new Set(catalog.data.map((v) => v.id))
    assert.deepEqual(
      ids.filter((id) => !listed.has(id)),
      [],
      region,
    )
  }
})

test('community recipe counts stay separate from publisher figures, personal quantities and spelling conflicts', async () => {
  const { recipes, communityQuantity, cookingQuantity, pairedId } = await import('../src/features/market/recipes.ts')
  const known = recipes.cooking.filter((r) => r.units)
  const community = recipes.cooking.filter((r) => communityQuantity(r.id))
  assert.equal(known.length, 43)
  assert.equal(community.length, 210)
  assert.equal(new Set(recipes.cooking.map((r) => r.id)).size, 255)
  for (const recipe of community) {
    const count = communityQuantity(recipe.id)
    assert.ok(Number.isInteger(count) && count > 0)
    assert.equal(cookingQuantity(recipe, undefined, false), 0)
    assert.equal(cookingQuantity(recipe, undefined, true), count)
    assert.equal(cookingQuantity(recipe, 27, true), 27)
    assert.equal(recipe.units, 0)
    if (recipe.quality) assert.equal(communityQuantity(pairedId(recipe)), 3 * count)
  }
  assert.deepEqual(
    recipes.cooking.filter((r) => !cookingQuantity(r, undefined, true)).map((r) => r.id),
    [9494, 9495],
  )
  assert.equal(communityQuantity(9355), 48)
  assert.equal(communityQuantity(9356), 16)
  for (const r of [...known, ...recipes.alchemy]) {
    assert.equal(communityQuantity(r.id), 0)
    assert.equal(cookingQuantity(r, undefined, true), r.units)
  }
})
