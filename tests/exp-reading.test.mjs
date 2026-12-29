import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { blankCombat, combatSchema, combatStats, forJournal } = await import('../src/companion/combat.ts')
const { parseExpReading, applyReading } = await import('../src/companion/expReader.ts')

test('a single EXP reading preserves four decimal places, optional levels and localized punctuation', () => {
  for (const value of [
    'Lv. 62 12.3456%',
    'Level 62 EXP 12,3456 %',
    'LV62 [12.3456%]',
    '62 (12.3456%)',
    'Lv.62\n[１２.３４５６％]',
  ]) {
    assert.deepEqual(parseExpReading(value), { level: 62, progress: 12.3456 }, value)
  }
  assert.deepEqual(parseExpReading('combat EXP: 0.0001%'), { progress: 0.0001 })
  assert.deepEqual(parseExpReading('100%'), { progress: 100 })
  for (const value of [
    '',
    '130.2%',
    '1.12345%',
    '62 3% 70%',
    'Lv. 80 50%',
    'Lv. 0 50%',
    '-3%',
    '12.42',
    'EXP +75%',
    'Go 5%',
    'Foo 62',
    'Lv. 61 123.0001%',
    'LV. 62 '.repeat(100) + '5%',
  ]) {
    assert.equal(parseExpReading(value), null, value)
  }
})

test('paused EXP adjusts the remaining time but stays outside saved gain and journal data', () => {
  const start = applyReading({ ...blankCombat, level: 57, exp: 5 }, { level: 62, progress: 45.0001 }, 'start').value
  const first = applyReading(start, { progress: 45.0502 }, 'current', 88).value
  const afterRest = applyReading(first, { progress: 47.05 }, 'skip', 97).value
  const second = applyReading(afterRest, { progress: 47.15 }, 'current', 90).value
  assert.equal(second.start, 45.0001)
  assert.equal(second.exp, 0.1501)
  assert.equal(second.excluded, 1.9998)
  assert.equal(combatStats(second, 1800).current, 47.15)
  assert.equal(combatStats(second, 1800).rate, 0.3002)
  assert.equal('excluded' in forJournal(second), false)
  assert.equal('start' in forJournal(second), false)
  assert.equal(forJournal(second).exp, 0.1501)
  assert.equal(applyReading(second, { progress: 47.15 }, 'current', 89).value, second)
  assert.equal(applyReading(second, { progress: 6 }, 'start').value.excluded, undefined)
  assert.deepEqual(combatSchema.parse(second), second)
})

test('low confidence, negative movements, cap, level changes and large jumps need review', () => {
  const base = { ...blankCombat, start: 50, exp: 10 }
  for (const [reading, confidence] of [
    [{ progress: 61 }, 20],
    [{ progress: 59.9999 }, 100],
    [{ level: 63, progress: 62 }, 95],
    [{ progress: 65.0001 }, 100],
    [{ progress: 0, level: 73 }, 90],
    [{ progress: NaN }, 86],
    [{ progress: 58 }, undefined],
    [{ progress: 61 }, NaN],
  ]) {
    assert.equal(applyReading(base, reading, 'current', confidence).ok, false)
  }
  assert.equal(applyReading(base, { progress: 80 }, 'current').value.exp, 30)
  assert.equal(applyReading(base, { progress: 65 }, 'current', 70).ok, true)
  assert.equal(applyReading({ ...base, level: 75 }, { progress: 65 }, 'current').ok, false)
  assert.equal(combatSchema.safeParse({ ...base, excluded: 101 }).success, false)
})
