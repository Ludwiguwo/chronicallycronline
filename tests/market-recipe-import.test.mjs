import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { recipes } from '../src/features/market/recipes.ts'
import { readSnapshot } from '../server/market/service.mjs'
const { previewQuantities, addQuantities } = await import('../src/features/market/recipeImport.ts')

// Invented names isolate the parser from unpublished in-game quantities.
const names = new Map([
  [9214, { name: "Cook's Test Dish" }],
  [9299, { name: 'Special Test Dish' }],
  [9210, { name: 'Plain Sample' }],
  [9211, { name: 'Another Sample' }],
  [9213, { name: 'Verified Sample' }],
])
const read = (text, saved = {}, catalog = names) => previewQuantities(text, 'cooking', catalog, saved)
const quantities = (rows) => rows.map((v) => [v.id, v.units, v.paired])

test('recipe input accepts exact English names, ID pairs, copied table cells and item multipliers', () => {
  const text = ' • Cook’s  TEST Dish x 18\r\n"Plain Sample"\t2\n#9211, 21\n'
  const { proposed, ignored, error } = read(text)
  assert.equal(error, '')
  assert.deepEqual(ignored, [])
  assert.deepEqual(quantities(proposed), [
    [9214, 18, false],
    [9299, 6, true],
    [9210, 2, false],
    [9211, 21, false],
  ])
  assert.deepEqual(quantities(read('7 × [Special Test Dish]').proposed), [
    [9299, 7, false],
    [9214, 21, true],
  ])
  assert.deepEqual(quantities(read('9214 4').proposed), [[9214, 4, false]])
  assert.deepEqual(quantities(read('9214 × 18\n9299 x6').proposed), [
    [9214, 18, false],
    [9299, 6, false],
  ])
  assert.deepEqual(quantities(read('Plain Sample 5\n#9210,5').proposed), [[9210, 5, false]])
})
test('unverified names, malformed counts, oversized input and conflicts do not silently become prices', () => {
  const inputs = [
    'Test Dish x6',
    'Plain Sample x0',
    'Plain Sample x-5',
    'Plain Sample 3.5',
    'Plain Sample x1,200',
    'Plain Sample x10001',
    'Plain Sample 2e3',
    '#999998 2',
    'Plain Sample x75 silver',
    'Unknown x42',
  ]
  const result = read(inputs.join('\n'))
  assert.deepEqual(result.proposed, [])
  assert.equal(result.ignored.length, inputs.length)
  const ambiguous = read('Plain Sample x5', {}, new Map([...names, [9211, { name: 'Plain Sample' }]]))
  assert.equal(ambiguous.proposed.length, 0)
  assert.match(ambiguous.ignored[0].reason, /Ambiguous/)
  for (const text of [
    '9214,12\n#9214,6',
    '9214,12\n#9299,6',
    '9214,12\n#9214,4\n#9299,4',
    '9214,7\n9299,3',
    '9214,7\n9299,5000',
  ]) {
    const review = read(text)
    assert.deepEqual(review.proposed, [])
    assert.match(review.ignored[0].reason, /conflicting/)
  }
  for (const text of ['a'.repeat(50001), '9210,4\n'.repeat(501)]) {
    assert.ok(read(text).error)
    assert.deepEqual(read(text).proposed, [])
  }
})
test('saving only explicitly selected rows preserves other costs, existing quantities and published counts', () => {
  const initial = { 9210: { units: 4 }, 9214: { price: 42 }, 9299: { price: 50 } }
  const review = read('#9210,8\n#9213,6\n#9214,9', initial)
  assert.equal(review.ignored.length, 2)
  assert.deepEqual(quantities(review.proposed), [
    [9214, 9, false],
    [9299, 3, true],
  ])
  const selected = review.proposed.filter((row) => !row.paired)
  const updated = addQuantities(initial, 'cooking', selected)
  assert.deepEqual(updated, { ...initial, 9214: { price: 42, units: 9 } })
  assert.equal(initial[9214].units, undefined)
  const protectedRows = { ...initial, 9299: { units: 5 } }
  assert.deepEqual(quantities(read('9214,9', protectedRows).proposed), [[9214, 9, false]])
  const after = addQuantities(protectedRows, 'cooking', [
    ...review.proposed,
    { id: 9213, units: 3 },
    { id: 9210, units: 3 },
    { id: 9211, units: 0 },
    { id: 668, units: 3 },
  ])
  assert.deepEqual(after, { ...updated, 9299: { units: 5 } })
  assert.deepEqual(addQuantities(initial, 'alchemy', review.proposed), initial)
})
test('all missing EU dish entries have an unambiguous exact-name path and no published item is overwritten', async () => {
  const { data } = await readSnapshot('EU')
  const byId = new Map(data.map((v) => [v.id, v]))
  const missing = recipes.cooking.filter((v) => !v.units)
  const published = recipes.cooking.filter((v) => v.units)
  for (const recipe of missing) {
    const sample = read(byId.get(recipe.id).name + ' x1', {}, byId)
    assert.equal(sample.proposed[0]?.id, recipe.id, byId.get(recipe.id).name)
  }
  assert.equal(read(published.map((recipe) => recipe.id + ',1').join('\n'), {}, byId).proposed.length, 0)
})
