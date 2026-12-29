import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { frameSchema } from '../src/companion/broadcast.mjs'
const { rankRange, rankBoard, chaseFor, chaseFrame } = await import('../src/companion/chase.ts')
const now = Date.UTC(2026, 11, 29)
function report(userId, net, createdAt = now) {
  return {
    userId,
    id: userId + createdAt,
    author: 'Name-' + userId,
    createdAt,
    data: { net, trash: 0, kills: 0, exp: 0, seconds: 3600, mode: 'pve', spot: 'Test' },
  }
}
const scores = rankBoard([report('a', 100), report('b', 200), report('c', 200), report('d', 300)], 'monthly', now)
test('league week, quarter and calendar month use distinct UTC cutoffs', () => {
  const group = [
    report('a', 5, Date.UTC(2026, 9, 1)),
    report('a', 2, Date.UTC(2026, 11, 1)),
    report('a', 1),
    report('b', 10, now + 1),
  ]
  for (const [period, expected] of [
    ['season', 8],
    ['monthly', 3],
    ['weekly', 1],
  ]) {
    const tally = rankBoard(group, period, now)
    assert.equal(tally.length, 1)
    assert.equal(tally[0].net, expected)
  }
  assert.equal(rankRange('monthly', now).end, Date.UTC(2027, 0, 1))
  assert.equal(rankRange('monthly', Date.UTC(2028, 1, 29)).end, Date.UTC(2028, 2, 1))
})
test('chase projections credit the draft once, honor negative income and need one silver to pass a tie', () => {
  const start = chaseFor(scores, 'a', 0)
  assert.equal(start.rank, 4)
  assert.equal(start.target.gap, 101)
  assert.equal(chaseFor(scores, 'a', 100).target.gap, 1)
  assert.equal(chaseFor(scores, 'a', 100).projected, 2)
  const next = chaseFor(scores, 'a', 101)
  assert.deepEqual(next.target, { author: 'Name-d', gap: 100 })
  assert.equal(next.progress, 101 / 201)
  const first = chaseFor(scores, 'a', 201)
  assert.equal(first.projected, 1)
  assert.equal(first.target, null)
  const loss = chaseFor(scores, 'd', -150)
  assert.equal(loss.rank, 1)
  assert.equal(loss.projected, 3)
  assert.equal(loss.target.gap, 51)
  assert.equal(loss.progress, 0)
  assert.equal(chaseFor(scores, 'nobody', 0), null)
  assert.equal(chaseFor(scores, 'a', 0, new Set()), null)
  assert.equal(chaseFor(scores, 'a', 0, new Set(['d'])).target.gap, 201)
})
test('personal follow choices and rival identities never enter chase frames', () => {
  const rivals = chaseFor(scores, 'a', 56, new Set(['d']))
  const frame = chaseFrame(rivals, 'weekly')
  assert.deepEqual(frame, { rank: 2, players: 2, projected: 2, period: 'weekly', board: 'rivals', gap: 145 })
  const envelope = { elapsed: 45, running: true, accent: 'Jade', fullSilver: false, chase: frame }
  assert.equal(frameSchema.safeParse(envelope).success, true)
  for (const invalid of [
    { author: 'Name-d' },
    { projected: 3 },
    { rank: 0 },
    { board: 'guild' },
    { rivals: ['d'] },
    { gap: 0 },
  ]) {
    assert.equal(frameSchema.safeParse({ ...envelope, chase: { ...frame, ...invalid } }).success, false)
  }
})
