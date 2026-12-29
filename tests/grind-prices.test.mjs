import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'tsx/esm/api'

const stop = register()
const {
  dropPriceKey,
  dropPricesSchema,
  lifePreset,
  lifePresetsSchema,
  normalizedItem,
  defaultPins,
  pinnedBuffsSchema,
  priceRuleSchema,
  priceTools,
  recipeEstimate,
  ruleValue,
} = await import('../src/features/grind/dropModel.ts')
const {
  indexCatalog,
  addToLoot,
  pendingPrices,
  asCost,
  componentTemplate,
  lightstoneGuides,
  recipeGuides,
  validQuote,
  catalogItem,
} = await import('../src/features/grind/dropCatalog.ts')
const { createDraft, spotDefaults, lifeDefaults } = await import('../src/features/grind/journalDraft.ts')
const { newSession, exportCSV, importCSV, reportSnapshot, sessionSchema, totals } =
  await import('../src/features/grind/session.ts')
const { planSpot, newDefinition } = await import('../src/features/grind/community.ts')
stop()

const at = Date.UTC(2026, 11, 29, 8)
const quote = { asOf: at, source: 'Test market' }
const market = indexCatalog({
  ...quote,
  data: [
    { name: 'Black Stone', id: 16001, basePrice: 1150 },
    { name: 'Caphras Stone', id: 721003, basePrice: 2000000 },
    { name: 'Flame of Despair', id: 44462, basePrice: 100000041 },
    { name: 'Deboreka Ring', id: 12094, basePrice: 400000100 },
  ],
})
const line = (changes = {}) => ({
  id: 16001,
  item: 'Black Stone',
  channel: 'market',
  quantity: 1,
  price: 1150,
  quote: { ...quote, region: 'EU' },
  ...changes,
})
const manual = (changes = {}) => ({
  key: 'my-price',
  enabled: true,
  updatedAt: at + 10,
  item: 'Black Stone',
  id: 16001,
  kind: 'manual',
  price: 30000,
  ...changes,
})
const priceOf = (item, units, price, id = 0) => ({ item, units, price, id })
const formula = (changes = {}) => ({
  method: 'component',
  quantity: 5,
  fees: 1,
  terms: [priceOf('Caphras Stone', 1, 2000000), priceOf('Black Stone', 1, 1150)],
  ...changes,
})
const recipe = (changes = {}) => ({
  key: 'recipe',
  enabled: true,
  updatedAt: at,
  item: 'Dust sample',
  id: 0,
  kind: 'recipe',
  formula: formula(),
  ...changes,
})
const run = (fields = {}) => ({ ...newSession('EU', 'pve', at), spot: 'Centaurus Herd', ...fields })

test('custom price library rejects duplicate IDs, normalized names and oversize imports', () => {
  assert.equal(dropPriceKey('EU'), 'grind.dropPrices.EU')
  assert.equal(normalizedItem('  MARNI’S    Ｓｔｏｎｅ '), "marni's stone")
  const alternate = manual({ key: 'other', item: 'Different name' })
  for (const rows of [
    [manual(), alternate],
    [manual(), manual({ id: 0, key: 'other', item: '  BlAcK   Stone  ' })],
    [manual(), recipe({ key: 'my-price' })],
    [manual({ item: 'Masked\u202e name' })],
    [manual({ price: 0 })],
    [manual({ updatedAt: -4 })],
    [manual({ price: 1e13 + 1 })],
    [manual({ id: -3 })],
    Array.from({ length: 501 }, (_, i) => manual({ item: 'Offline price ' + i, key: 'n' + i, id: 0 })),
    Array.from({ length: 430 }, (_, i) =>
      recipe({
        key: 'r' + i,
        item: 'Material ' + i,
        formula: formula({
          terms: Array.from({ length: 8 }, (_, j) => priceOf('x'.repeat(88) + j, 1, j === 0 ? 100 : 1)),
        }),
      }),
    ),
  ])
    assert.equal(dropPricesSchema.safeParse(rows).success, false)
  assert.deepEqual(dropPricesSchema.parse([{ ...manual(), notes: 'never saved' }, recipe()]), [manual(), recipe()])
})

test('component and batch valuations retain exact integers, fees and rounding remainders', () => {
  assert.deepEqual(recipeEstimate(formula()), { total: 1998849n, price: 399769, remainder: 4n })
  assert.deepEqual(recipeEstimate(formula({ method: 'batch' })), { total: 2001151n, price: 400230, remainder: 1n })
  const huge = recipeEstimate(
    formula({ quantity: 1_000_000, terms: [priceOf('output', 1_000_000, 10_000_000_000_000), priceOf('other', 1, 1)] }),
  )
  assert.equal(huge.total, 9_999_999_999_999_999_998n)
  assert.equal(huge.price, 9_999_999_999_999)
  assert.equal(huge.remainder, 999998n)
  assert.equal(ruleValue(recipe()), 399769)
  assert.equal(ruleValue(manual()), 30000)
  assert.doesNotThrow(() => JSON.stringify(priceRuleSchema.parse(recipe())))
})

test('incomplete, circular, repeated, negative or excessive recipe values cannot be saved', () => {
  for (const invalid of [
    { terms: [] },
    { quantity: 0 },
    { fees: -1 },
    { fees: 2e6 },
    { quantity: 0.1 },
    { terms: [priceOf('product', 1, 2)] },
    { terms: [priceOf('A', 1, 0)] },
    { terms: [priceOf('A', 0, 50)] },
    { terms: [priceOf('A', 10, 1e13)], quantity: 1 },
    { terms: [priceOf('A', 1, NaN)] },
  ]) {
    assert.equal(recipeEstimate(formula(invalid)), null)
    assert.equal(priceRuleSchema.safeParse(recipe({ formula: formula(invalid) })).success, false)
  }
  for (const invalid of [
    recipe({ item: 'capHRAS  Stone' }),
    recipe({ id: 1, formula: formula({ terms: [priceOf('Other', 1, 500, 1)] }) }),
    recipe({ formula: formula({ terms: [priceOf('a', 1, 9999), priceOf('A ', 1, 19)] }) }),
    recipe({ formula: formula({ terms: [priceOf('a', 1, 9999, 5), priceOf('b', 1, 19, 5)] }) }),
    recipe({ formula: formula({ terms: [{ ...priceOf('Input', 1, 1000), quote: { source: 'failure', asOf: 0 } }] }) }),
  ])
    assert.equal(priceRuleSchema.safeParse(invalid).success, false)
})

test('published starting ratios use market snapshots or empty prices and never insert a synthetic quote', () => {
  assert.deepEqual(
    recipeGuides.map((g) => [g.item, g.units, g.outputUnits ?? 1]),
    [
      ['Embers of Despair', 100, 1],
      ['Embers of Frost', 100, 1],
      ['Embers of Hongik', 500, 1],
      ['Embers of Resonance', 100, 1],
      ['Limbo Star', 100, 1],
      ['Crystallized Despair', 1, 2],
    ],
  )
  const empty = indexCatalog()
  for (const guide of recipeGuides) {
    const sample = componentTemplate(guide, empty)
    assert.ok([160, 348].includes(guide.citation))
    assert.ok(guide.date)
    assert.equal(sample.formula.terms[0].quote, undefined)
    assert.equal(recipeEstimate(sample.formula), null)
  }
  const starter = componentTemplate(recipeGuides[0], market)
  assert.equal(starter.id, 44475)
  assert.equal(starter.formula.terms[0].id, 44462)
  assert.deepEqual(starter.formula.terms[0].quote, quote)
  assert.deepEqual(recipeEstimate(starter.formula), { price: 1000000, total: 100000041n, remainder: 41n })
  assert.equal(recipeEstimate(componentTemplate(recipeGuides[4], market).formula).price, 4000001)
})

test('ID takes precedence, a name fallback cannot silently replace a different known ID, paused rules do nothing', () => {
  const { lookup, apply } = priceTools(
    [manual(), recipe(), manual({ id: 1, item: 'Other', price: 4, enabled: false })],
    'NA',
  )
  assert.equal(lookup(16001, 'Renamed stone').price, 30000)
  assert.equal(lookup(999, 'Black Stone'), undefined)
  assert.equal(lookup(0, 'black   stone').price, 30000)
  assert.equal(lookup(0, 'Black'), undefined)
  assert.equal(lookup(1, 'Other'), undefined)
  assert.deepEqual(lookup(0, 'Dust sample'), { price: 399769, source: 'Custom recipe', asOf: at })
  const original = Object.freeze(line({ quantity: 7, pass: true }))
  const changed = apply(original)
  assert.deepEqual(changed, {
    ...original,
    price: 30000,
    quote: { source: 'Custom price', region: 'NA', asOf: at + 10 },
  })
  assert.equal(original.price, 1150)
  const cost = line({ channel: 'cost' })
  assert.equal(apply(cost), cost)
  const manualLine = line({ item: 'Raw Fish', id: 0, channel: 'vendor', price: 100 })
  assert.equal(apply(manualLine), manualLine)
})

test('the first negotiated custom price survives revaluation, CSV round trips, taxes, and publication sanitization', () => {
  const first = priceTools([manual()], 'EU')
  const later = priceTools([manual({ price: 45000, updatedAt: at + 20 })], 'EU')
  const original = run({ loot: [first.apply(line({ quantity: 3 }))] })
  const edited = run({ loot: [later.apply(line({ quantity: 3 }))] })
  assert.equal(totals(original).net, 58500)
  assert.equal(totals(edited).net, 87750)
  assert.equal(createDraft({ session: original }, 'EU', [], [], later.lookup), original)
  const copy = createDraft({ session: original, duplicate: true }, 'EU', [], [], later.lookup)
  assert.notEqual(copy.id, original.id)
  assert.deepEqual(copy.loot, original.loot)
  assert.deepEqual(importCSV(exportCSV([original]), 'EU', []).sessions[0], sessionSchema.parse(original))
  const published = reportSnapshot(original, 'published')
  assert.equal(published.net, 58500)
  assert.doesNotMatch(JSON.stringify(published), /quote|Custom price|Black Stone|30000/)
})

test('adding a different price snapshot or treatment preserves both stacks and protects costs', () => {
  const { apply } = priceTools([manual()], 'EU')
  const first = apply(line())
  const same = addToLoot([first], first)
  assert.equal(same.length, 1)
  assert.equal(same[0].quantity, 2)
  assert.equal(first.quantity, 1)
  for (const change of [
    { price: first.price + 1 },
    { pass: true },
    { channel: 'vendor' },
    { quote: undefined },
    { quote: { ...first.quote, asOf: at + 100 } },
  ]) {
    assert.equal(addToLoot([first], { ...first, ...change }).length, 2)
  }
  assert.equal(addToLoot(Array(80).fill(first), line()), null)
  assert.deepEqual(asCost({ ...first, pass: true }, market, 'EU'), line({ channel: 'cost', pass: undefined }))
  assert.equal(asCost(first, indexCatalog(), 'EU').price, 0)
  assert.equal(asCost(line({ price: 9000, quote: undefined }), market, 'EU').price, 9000)
})

test('fill blank prices mixes valid overrides, unpriced costs and market quotes without rewriting manual values', () => {
  const { apply } = priceTools([manual(), recipe()], 'EU')
  const blank = { price: 0, quote: undefined }
  const missing = [
    line(blank),
    line({ ...blank, channel: 'cost' }),
    line({ ...blank, id: 0, item: 'dust sample', channel: 'vendor' }),
    line({ price: 555 }),
    line({ ...blank, channel: 'keep' }),
    line({ ...blank, id: 721003, item: 'Caphras Stone' }),
    line({ ...blank, id: 0, item: 'Offline' }),
  ]
  const plan = pendingPrices(missing, market, apply)
  assert.equal(plan.count, 4)
  assert.equal(plan.custom, 2)
  assert.deepEqual(plan.ids, [16001, 721003])
  const mixed = plan.fill('EU', { ...quote, prices: { 16001: 1100, 721003: -3 } })
  assert.equal(mixed.changed, 3)
  assert.deepEqual(
    mixed.rows.map((l) => l.price),
    [30000, 1100, 399769, 555, 0, 0, 0],
  )
  assert.equal(mixed.rows[3], missing[3])
  assert.equal(plan.fill('EU').changed, 2)
  assert.equal(plan.fill('EU', { ...quote, asOf: 1, prices: { 16001: 111 } }).changed, 2)
  assert.ok(!validQuote({ ...quote, source: '' }))
  assert.ok(!catalogItem({ id: 0, name: 'x', basePrice: 100 }))
  assert.equal(market.marketLine({ item: 'Unlisted', id: 0 }, 'EU').quote, undefined)
})

test('known vendor drops can override guide, library and recent prices for new runs only', () => {
  const original = run({ price: 1 })
  const custom = planSpot([], 'EU', {
    ...newDefinition('life'),
    name: 'River',
    skill: 'Fishing',
    price: 800,
    vendor: 'Blue fish',
  })
  const { lookup } = priceTools(
    [
      manual({ item: 'Centaurus Mane', id: 0, price: 22000 }),
      manual({ key: 'other', item: 'Blue fish', id: 0, price: 760 }),
    ],
    'EU',
  )
  assert.equal(spotDefaults(original, 'Centaurus Herd', [original], [], lookup).price, 22000)
  assert.equal(createDraft({ spot: 'Centaurus Herd' }, 'EU', [original], [], lookup).price, 22000)
  assert.equal(createDraft({ session: original }, 'EU', [original], [], lookup).price, 1)
  assert.equal(createDraft({ spot: 'River', mode: 'life' }, 'EU', [], custom.spots, lookup).price, 760)
  assert.equal(createDraft({ spot: 'River', mode: 'life' }, 'NA', [], custom.spots, lookup).price, 0)
  assert.equal(original.price, 1)
})

test('life presets restore only setup and optional drop suggestions with regional and timer boundaries', () => {
  const privateRun = run({
    mode: 'life',
    skill: 'Gathering',
    spot: 'Mushroom route',
    character: 'Herbalist',
    className: 'Shai',
    price: 100,
    seconds: 2300,
    mastery: 1999,
    energy: 100,
    costs: 1200,
    notes: 'Private observations',
    loot: [line({ quantity: 11 }), line({ item: 'Private purchase', channel: 'cost' }), line({ item: 'Black stone' })],
  })
  const preset = lifePreset(privateRun, 'Forest', ['Morel', 'Black Stone'], 'preset')
  assert.deepEqual(preset.drops, ['Black Stone', 'Morel'])
  assert.doesNotMatch(JSON.stringify(preset), /Private|1150|1200|energy|quantity|notes/)
  const list = lifePresetsSchema.parse([preset, { ...preset, id: 'other', region: 'NA' }])
  assert.equal(list.length, 2)
  assert.equal(lifePresetsSchema.safeParse([preset, { ...preset, id: 'copy', name: ' Forest ' }]).success, false)
  assert.equal(lifeDefaults(preset, 'NA', []), null)
  const base = createDraft({ lifePreset: preset }, 'EU', [privateRun], [])
  assert.equal(base.mode, 'life')
  assert.equal(base.spot, 'Mushroom route')
  assert.equal(base.character, 'Herbalist')
  assert.equal(base.seconds, 2300)
  assert.equal(base.price, 100)
  assert.equal(base.mastery, 1999)
  assert.equal(base.energy, 0)
  assert.equal(base.costs, 0)
  assert.equal(base.notes, '')
  assert.deepEqual(base.loot, [])
  const timed = createDraft({ lifePreset: preset, date: at, seconds: 68 }, 'EU', [], [])
  assert.equal(timed.seconds, 68)
  assert.equal(timed.date, at)
  assert.equal(createDraft({ lifePreset: preset }, 'NA', [], []).spot, '')
  assert.equal(
    lifePreset(
      privateRun,
      'Extra',
      Array.from({ length: 24 }, (_, i) => 'Sample ' + i),
    ).drops.length,
    12,
  )
})

test('pinned timer shortcuts preserve defaults and allow an intentionally empty set', () => {
  assert.deepEqual(defaultPins, [
    'Simple Cron Meal',
    'Frenzy Draught',
    'Perfume of Courage',
    'Item Collection Increase',
  ])
  assert.deepEqual(pinnedBuffsSchema.parse(defaultPins), defaultPins)
  assert.deepEqual(pinnedBuffsSchema.parse([]), [])
  assert.ok(!pinnedBuffsSchema.safeParse(['Not a buff']).success)
  assert.ok(!pinnedBuffsSchema.safeParse(['Simple Cron Meal', 'Simple Cron Meal']).success)
  assert.ok(!pinnedBuffsSchema.safeParse([...defaultPins, 'Villa buff', 'Church buff', 'Take a break']).success)
})

test('lightstone starters allow both Guru methods or one NPC fee and exclude bonus results', () => {
  const stones = lightstoneGuides('gem')
  const offline = indexCatalog()
  const expected = [
    [766104, 766001, 4802, 5301],
    [766105, 766011, 4804, 5302],
    [766106, 766021, 4803, 5301],
    [766107, 766031, 4805, 5302],
  ]
  for (const [i, guide] of stones.entries()) {
    const [raw, product, powder, reagent] = expected[i]
    const plan = componentTemplate(guide, offline)
    assert.equal(plan.id, raw)
    assert.equal(plan.formula.fees, 0)
    assert.equal(plan.formula.quantity, 1)
    assert.deepEqual(
      plan.formula.terms.map((t) => [t.id, t.units]),
      [
        [product, 1],
        [4999, 10],
        [16001, 10],
        [powder, 50],
        [reagent, 50],
      ],
    )
    assert.match(guide.note, /excludes any bonus lightstone/)
    const alternative = componentTemplate(lightstoneGuides('crystal')[i], offline).formula
    assert.equal(alternative.terms[1].item, 'Magical Lightstone Crystal')
    assert.equal(alternative.terms[1].units, 10)
    const npc = componentTemplate(lightstoneGuides('npc')[i], offline).formula
    assert.equal(npc.terms.length, 1)
    assert.equal(npc.fees, 20000000)
    npc.terms[0].price = 40000000
    assert.equal(recipeEstimate(npc).price, 20000000)
  }
})

test('unpriced directory rows retain IDs without creating a quote or picking between identical names', () => {
  const first = { id: 17354, name: 'Value Pack (30 Days)', basePrice: 1000 }
  const second = { ...first, id: 17583 }
  const reference = indexCatalog(undefined, [first, second, { id: 9214, name: 'Teff Bread', basePrice: 999 }])
  assert.equal(reference.names.has('value pack (30 days)'), false)
  assert.equal(reference.match({ item: first.name, id: 0 }), undefined)
  assert.deepEqual(reference.marketLine({ item: first.name, id: first.id }, 'JP'), {
    id: first.id,
    item: first.name,
    channel: 'market',
    quantity: 1,
    price: 0,
  })
  assert.deepEqual(reference.term({ item: 'Teff Bread', id: 0 }), { id: 9214, item: 'Teff Bread', units: 1, price: 0 })
  const withMarket = indexCatalog({ data: [first], asOf: Date.now(), source: 'Fixture' }, [second])
  assert.equal(withMarket.byId.has(second.id), false)
  assert.equal(withMarket.match({ item: first.name, id: 0 }).id, first.id)
})
