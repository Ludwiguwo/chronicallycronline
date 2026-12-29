import test from 'node:test'
import assert from 'node:assert/strict'
import {
  apBonus,
  dpReduction,
  dpFlat,
  monsterBonus,
  apBrackets,
  dpBrackets,
  drBrackets,
  nextBracket,
} from '../src/features/enhance/brackets.ts'

test('displayed AP uses the new bracket at its inclusive floor and stops at the documented maximum', () => {
  for (const [ap, bonus] of [
    [-1, 0],
    [99, 0],
    [100, 5],
    [183, 15],
    [184, 20],
    [260, 83],
    [261, 101],
    [264, 101],
    [269, 137],
    [305, 196],
    [309, 200],
    [315, 200],
    [316, 203],
    [397, 245],
    [400, 247],
    [450, 297],
    [999, 297],
  ]) {
    assert.equal(apBonus(ap), bonus)
  }
  assert.equal(apBonus(NaN), 0)
})

test('monster-only AP changes for every point after 309, doubling the step above 400', () => {
  for (const [ap, bonus] of [
    [260, 0],
    [309, 0],
    [310, 8],
    [310.8, 8],
    [316, 56],
    [399, 720],
    [400, 728],
    [401, 744],
    [450, 1528],
    [501, 1528],
  ]) {
    assert.equal(monsterBonus(ap), bonus)
  }
})

test('DP percent is distinct from flat DR and both use separate thresholds', () => {
  for (const [dp, rate, flat] of [
    [202, 0, 0],
    [203, 1, 0],
    [252, 7, 0],
    [253, 7, 2],
    [305, 14, 35],
    [324, 17, 51],
    [400, 29, 81],
    [401, 30, 81],
    [415, 30, 84],
    [476, 30, 90],
    [531, 30, 101],
  ]) {
    assert.equal(dpReduction(dp), rate)
    assert.equal(dpFlat(dp), flat)
  }
})

test('every threshold is strictly increasing with a stable bracket up to the next floor', () => {
  for (const [brackets, read] of [
    [apBrackets, apBonus],
    [dpBrackets, dpReduction],
    [drBrackets, dpFlat],
  ]) {
    for (const [i, [start, bonus]] of brackets.entries()) {
      assert.equal(read(start), bonus)
      if (i) {
        assert.ok(brackets[i - 1][0] < start && brackets[i - 1][1] < bonus)
        assert.equal(read(start - 1), brackets[i - 1][1])
      }
      assert.equal(nextBracket(brackets, start), brackets[i + 1])
    }
  }
})

import { masteries, masteryAt, masteryTable } from '../src/features/enhance/mastery.ts'

test('every mastery table is ordered, complete at 3000 and all bonuses are nonnegative', () => {
  assert.equal(Object.keys(masteries).length, 8)
  for (const [skill, table] of Object.entries(masteries)) {
    assert.equal(table.rows.length, skill === 'processing' ? 76 : 61)
    assert.equal(table.rows[0][0], 0)
    assert.equal(table.rows.at(-1)[0], 3000)
    assert.equal(masteryAt(table, 3000).next, undefined)
    for (const [i, row] of table.rows.entries()) {
      assert.equal(row.length, table.effects.length + 1)
      assert.ok(row.every((n) => Number.isFinite(n) && n >= 0))
      assert.equal(masteryAt(table, row[0]).current, row)
      if (i) {
        const prev = table.rows[i - 1]
        assert.ok(prev[0] < row[0])
        assert.equal(masteryAt(table, row[0] - 1).current, prev)
        assert.ok(row.every((n, j) => n >= prev[j]))
      }
    }
  }
})
test('published mastery boundaries include nonuniform processing steps, gathering and prize catch', () => {
  assert.deepEqual(masteryAt(masteries.processing, 1099).current, [1060, 96])
  assert.deepEqual(masteryAt(masteries.processing, 1099).next, [1100, 112])
  assert.deepEqual(masteryAt(masteries.gathering, 2049).current, [2000, 80, 400, 200, 100, 250, 85])
  assert.deepEqual(masteryAt(masteries.fishing, 4000).current, [3000, 6.25])
  assert.deepEqual(masteryAt(masteries.alchemy, 0).current, [0, 0, 0.25, 0.04, 0.01, 0])
  assert.equal(masteryTable('__proto__'), masteries.gathering)
})

import { masteryForEffect, nextMasteryEffect } from '../src/features/enhance/mastery.ts'

test('reverse lookup returns the first matching mastery and skips effects that stay flat', () => {
  for (const table of Object.values(masteries)) {
    for (const [index] of table.effects.entries()) {
      for (const row of table.rows) {
        const value = row[index + 1]
        const first = masteryForEffect(table, index, value)
        assert.ok(first[0] <= row[0])
        assert.equal(first[index + 1], value)
        const prev = table.rows[table.rows.indexOf(first) - 1]
        if (prev) assert.ok(prev[index + 1] < value)
        const next = nextMasteryEffect(table, index, row[0])
        if (next) assert.ok(next[0] > row[0] && next[index + 1] > value)
      }
    }
  }
  assert.equal(masteryForEffect(masteries.gathering, 0, 80)[0], 100)
  assert.equal(nextMasteryEffect(masteries.gathering, 0, 1500), undefined)
  assert.equal(masteryForEffect(masteries.processing, 0, 97)[0], 1100)
  assert.equal(masteryForEffect(masteries.fishing, 0, 6.25)[0], 3000)
  for (const target of [-1, NaN, Infinity, 6.26])
    assert.equal(masteryForEffect(masteries.fishing, 0, target), undefined)
  assert.equal(masteryForEffect(masteries.fishing, 1, 1), undefined)
})
