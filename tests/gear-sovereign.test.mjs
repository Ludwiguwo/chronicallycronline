import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import 'tsx/esm'

const gear = (name) => import('../src/features/gear/' + name + '.ts')
const { blankBuild, withClass } = await gear('build')
const { classNames } = await import('../src/lib/classes.ts')
const { equipmentFor, equipmentName, levelChoices, marketId, pieceByKey } = await gear('equipment')
const { includeVariants, lookupPiece } = await gear('pricing')
const { compactSilver, railRequests, railSilver } = await gear('railSilver')
const { priceRoute, progressionRequests } = await gear('progressionCosts')
const { valuationRows } = await gear('valuation')
const { screenshotSilver } = await gear('screenshot')
const { exchangeQuote } = await gear('railEnhancement')
const data = JSON.parse(readFileSync(new URL('../docs/sources/gear-sovereign-checks.json', import.meta.url)))
const slots = ['main', 'awake', 'sub']
const model = (cls, slot, name) => equipmentFor(slot, cls).find((g) => equipmentName(g, cls) === name)
const blank = () => blankBuild('Build #1', 'id')
const weapon = (b, book, index) => railSilver(b, book).groups[0].items[index]

for (const [region, samples] of Object.entries(data.regions)) {
  test(region + ' Silver reproduces all 95 class and hand exchanges with the same regional PEN quotes', () => {
    assert.deepEqual(new Set(samples.map(([cls]) => cls)), new Set(classNames))
    const book = { region, prices: {}, variants: {} }
    const lists = slots.map(() => new Set())
    const seen = new Set()
    let count = 0
    for (const [cls, ...hands] of samples)
      for (const [i, pair] of hands.entries()) {
        if (!pair) {
          assert.equal(cls, 'Shai')
          assert.equal(i, 1)
          continue
        }
        const [name, price] = pair
        const slot = slots[i]
        const g = model(cls, slot, name)
        assert.equal(g.family, 'Blackstar')
        const id = marketId(g, cls)
        assert.ok(id)
        lists[i].add(id)
        if (!price) {
          assert.ok(['Wukong', 'Seraph'].includes(cls) && slot === 'main')
          continue
        }
        const key = id + ':20'
        if (seen.has(key)) assert.equal(book.variants[key], price * 1e9)
        book.variants[key] = price * 1e9
        seen.add(key)
      }
    assert.equal(seen.size, 77)
    for (const [cls, ...hands] of samples) {
      const b = withClass(blank(), cls)
      const wanted = new Set()
      for (const [i, pair] of hands.entries())
        if (pair) {
          const [, , name] = pair,
            slot = slots[i],
            g = model(cls, slot, name)
          assert.equal(g.family, 'Sovereign')
          b.gear[slot] = { key: g.key, level: 0 }
          for (const candidate of Object.values(pieceByKey.get('bs-' + slot).models)) wanted.add(candidate[2])
        }
      const { variants } = railRequests(b)
      assert.deepEqual(new Set(variants.split(',').map(Number)), wanted)
      assert.ok(!wanted.has(0))
      const report = railSilver(b, book)
      let total = 0
      for (const [i, pair] of hands.entries())
        if (pair) {
          const [name, price, sov, value] = pair
          const priced = report.groups[0].items[i]
          assert.equal(priced.name, sov)
          assert.equal(priced.badge, 'ENH')
          assert.equal(priced.missing, 0)
          assert.equal(priced.total, value * 1e9, cls + ' ' + sov)
          assert.match(priced.lines[0].detail, /2 × PEN Blackstar .+ · Lowest regional quote/)
          const direct = { key: model(cls, slots[i], name).key, level: 5 }
          assert.equal(lookupPiece(direct, cls, book).price, price === null ? undefined : price * 1e9)
          count++
          total += value * 1e9
        }
      assert.equal(report.total, total)
      assert.equal(screenshotSilver(b, book), total.toLocaleString('en-US'))
      assert.equal(
        valuationRows(b, book, true).reduce((sum, r) => sum + (r.price ?? 0), 0),
        total,
      )
    }
    assert.equal(count, 95)
    assert.deepEqual(
      lists.map((ids) => ids.size),
      [25, 31, 23],
    )
  })
}

test('the cheapest quote identifies the right market detail, hand, variant and grade throughout upgrades', () => {
  const b = blank()
  const to = { key: 'sov-main', level: 0 }
  const book = { prices: {}, variants: {} }
  const other = marketId(pieceByKey.get('bs-main'), 'Archer')
  includeVariants(book, [
    { id: other, sid: 19, minEnhance: 19, maxEnhance: 19, basePrice: 110 },
    { id: other, sid: 20, minEnhance: 20, maxEnhance: 20, basePrice: 500 },
    { id: 715001, sid: 20, minEnhance: 20, maxEnhance: 20, basePrice: 600 },
    { id: 731101, sid: 20, minEnhance: 20, maxEnhance: 20, basePrice: 50 },
  ])
  const step = { to, build: b, slot: 'main', delta: { ap: 1, dp: 0, aap: 0 } }
  const { variants } = progressionRequests([step])
  assert.equal(variants.length, 25)
  assert.ok(variants.includes(other) && variants.includes(715001) && !variants.includes(731101))
  const price = priceRoute('Succession', book, 'expected')(step)
  assert.equal(price.cost, 1000)
  assert.equal(price.url, '/market/item/' + other + '/20')
  assert.deepEqual(price.ingredients, [other])
  assert.match(price.source, /Blackstar Crossbow/)
  b.gear.main = to
  assert.equal(weapon(b, book, 0).total, 1000)
  const base = { key: 'bs-main', level: 5 }
  assert.equal(exchangeQuote(base, b.cls, book).id, other)
  book.variants['715001:20'] = 500
  assert.equal(exchangeQuote(base, b.cls, book).id, 715001)
  b.gear.main = { ...to, price: 0 }
  assert.equal(weapon(b, book, 0).total, 0)
  assert.equal(railRequests(b).variants, '')
  b.gear.main = base
  assert.equal(railRequests(b).variants, '715001')
  assert.equal(lookupPiece(base, b.cls, book).price, 500)
})

test('all seven regional supplements include exact active Agent awakening weapon stage and listing IDs', () => {
  for (const region of ['EU', 'KR', 'NA', 'RU', 'SA', 'SEA', 'TH']) {
    const file = new URL('../server/market/snapshots/' + region + '-equipment.json.gz', import.meta.url)
    const snapshot = JSON.parse(gunzipSync(readFileSync(file)))
    const book = { region, prices: {}, variants: {} }
    includeVariants(book, snapshot.variants)
    for (const [key, id] of [
      ['bs-awake', 731131],
      ['dandelion', 933202],
    ]) {
      const g = pieceByKey.get(key)
      assert.equal(marketId(g, 'Agent'), id)
      const rows = snapshot.variants.filter((r) => r.id === id)
      assert.ok(snapshot.timestamps[id] > 0)
      assert.deepEqual(
        rows.map((r) => r.sid),
        [0, 8, 11, 13, 14, 15, 16, 17, 18, 19, 20],
      )
      assert.ok(rows.every((r) => r.name === equipmentName(g, 'Agent') && r.basePrice > 0 && r.priceMax > 0))
      book.prices[id] = rows[0].basePrice
      for (const level of levelChoices(g, 'Agent')) {
        const quote = lookupPiece({ key, level }, 'Agent', book)
        const stage = rows.find((r) => r.minEnhance <= quote.level && r.maxEnhance >= quote.level)
        assert.equal(quote.marketUrl, '/market/item/' + id + '/' + stage.sid)
        assert.equal(quote.price, stage.basePrice)
      }
    }
  }
})

test('the Blackstar Wraith Scythe matches 42 EU and NA stages plus 24 independent +12 price edits', () => {
  const b = withClass(blank(), 'Agent')
  const key = 'bs-awake'
  const levels = levelChoices(pieceByKey.get(key), b.cls)
  assert.equal(levels.length, 21)
  for (const region of ['EU', 'NA']) {
    const { prices, listed, readings } = data.scythe[region]
    const book = { prices, variants: {}, region }
    includeVariants(
      book,
      listed.map(([sid, minEnhance, maxEnhance, basePrice]) => ({
        id: 731131,
        sid,
        minEnhance,
        maxEnhance,
        basePrice,
      })),
    )
    assert.equal(readings.length, 21)
    for (const [i, level] of levels.entries()) {
      b.gear = { awake: { key, level } }
      const item = weapon(b, book, 1)
      assert.deepEqual([item.badge, compactSilver(item.total)], readings[i].slice(1), region + ' ' + readings[i][0])
    }
    if (region === 'NA') {
      b.gear.awake = { key, level: -4 }
      assert.equal(data.scythe.variation.length, 24)
      for (const [field, input, value] of data.scythe.variation) {
        const material = field === 'memoryFragment' ? 'memory' : 'primordial'
        const manual = input === '' ? {} : { [material]: input }
        const item = weapon(b, { ...book, manual }, 1)
        assert.equal(compactSilver(item.total), value, material + ' ' + input)
      }
    }
  }
})
