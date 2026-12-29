import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { indexCatalogs, makeDirectory } from '../server/market/directory.mjs'

test('the offline item directory is a reproducible projection of identifiers, names, categories and grades', async () => {
  const data = JSON.parse(await readFile('src/data/market-directory.json', 'utf8'))
  assert.deepEqual(data, await makeDirectory())
  assert.equal(data.rows.length, 12693)
  assert.equal(new Set(data.rows.map(([id]) => id)).size, data.rows.length)
  for (const [id, name, main, sub, grade, ...other] of data.rows) {
    assert.ok(
      id > 0 &&
        typeof name === 'string' &&
        name &&
        Number.isInteger(main) &&
        Number.isInteger(sub) &&
        grade >= 0 &&
        grade <= 5,
    )
    assert.deepEqual(other, [])
  }
  assert.equal(data.rows.find(([id]) => id === 16001)[1], 'Black Stone')
})
test('unavailable regions cannot inherit a price, stock or trade count from the directory', () => {
  const row = {
    id: 1,
    name: 'First',
    mainCategory: 1,
    subCategory: 2,
    grade: 0,
    basePrice: 104567,
    currentStock: 12,
    totalTrades: 7654,
  }
  const data = indexCatalogs([
    null,
    { asOf: 100, data: [row] },
    { asOf: 110, data: [{ ...row, name: 'Alt', basePrice: 999 }] },
  ])
  assert.deepEqual(data, { from: 100, to: 110, rows: [[1, 'First', 1, 2, 0]] })
  assert.throws(() => indexCatalogs([null, null]))
})
