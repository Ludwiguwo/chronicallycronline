import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const {
  bannerInbox,
  bannerIssue,
  bannerLifetime,
  bannerTextLimit,
  emptyInbox,
  fieldSubmission,
  freshBanner,
  minBannerConfidence,
  parseBanner,
} = await import('../src/features/boss/banner.ts')
const { fieldTargets, fieldFreshness } = await import('../src/features/boss/reports.ts')
const at = Date.parse('2026-12-29T05:10:17Z')
const whale = 'A Blue Whale has appeared in the Balenos Sea!'
const nose = '[Field Boss] Red Nose has appeared near Agris Steppe.'

// Synthetic language samples exercise our parser, not a publisher string table.
test('English announcements require a full supported subject and a matching place when present', () => {
  for (const [target, locations] of Object.entries(fieldTargets)) {
    for (const place of locations.flatMap((location) => location.split(' / '))) {
      const sample = '[SYSTEM] <' + target.toUpperCase() + '>\nhas appeared in [' + place + ']!'
      const mentionedArea = locations.find((location) => location.split(' / ').includes(place))
      assert.deepEqual(parseBanner(sample), { kind: 'appeared', target, mentionedArea }, sample)
    }
  }
  for (const [sample, mentionedArea] of [
    [whale, 'Balenos Sea'],
    ['Blue whale has been sighted!'],
    ['The Blue Whale surfaced off the coast of Calpheon.', 'Calpheon Sea'],
    ['A BLUE WHALE has been spotted in the waters of Mediah!', 'Mediah Sea'],
    ['Blue Whale has appeared in the sea near Balenos.', 'Balenos Sea'],
    [' [Hunting] Ｂｌｕｅ  Ｗｈａｌｅ has just appeared！ '],
  ])
    assert.deepEqual(parseBanner(sample), { kind: 'appeared', target: 'Blue Whale', mentionedArea }, sample)
  assert.deepEqual(parseBanner(nose), { kind: 'appeared', target: 'Red Nose', mentionedArea: 'Agris Steppe' })
  for (const cue of ['has disappeared', 'despawned', 'has been defeated', 'was killed', 'has fled']) {
    assert.deepEqual(parseBanner('Red Nose ' + cue), {
      kind: 'ended',
      target: 'Red Nose',
      mentionedArea: undefined,
    })
  }
})

test('rejects chat, conflicting, partial, future, stale, loot and unrecognized notifications', () => {
  for (const sample of [
    '',
    'A Blue Whale',
    'Blue Whale?',
    'Blue Whale has appeared?',
    'A blue whale has not appeared.',
    'Blue Whale will appear in 30 minutes',
    'Someone: Red Nose has appeared.',
    'You acquired a Blue Whale has appeared.',
    'Red Nose Helmet appeared!',
    'Red Nose appeared yesterday',
    '11:32 Red Nose appeared',
    'Blue Whale has appeared in Balenos Forest!',
    'Blue Whale has appeared near Calpheon Sea and Mediah Sea!',
    'Red Nose has appeared near Glish Ruins.',
    'Red Nose appeared and has disappeared',
    nose + '\n' + whale,
    'Dim Tree Spirit and Red Nose appeared',
    'Kzarka has appeared!',
    'A Whale has appeared!',
    '<script>Red Nose appeared</script>',
    'Red N0se appeared',
    'Red Nose has died?',
    'Red Nose has appeared'.padEnd(bannerTextLimit + 1),
  ])
    assert.equal(parseBanner(sample).kind, 'unknown', sample)
  for (const low of [-1, 0, minBannerConfidence - 1, NaN, 101, Infinity]) {
    assert.equal(parseBanner(whale, low).kind, 'uncertain')
  }
  assert.equal(parseBanner(whale, minBannerConfidence).kind, 'appeared')
})

function read(state, sample, time, options = {}) {
  return bannerInbox(state, {
    type: 'read',
    source: 'window',
    signal: parseBanner(sample, 94),
    confidence: 94,
    at: time,
    now: time,
    ...options,
  })
}

test('a live baseline and repeated observations do not produce extra reviews or leak raw text', () => {
  let state = read(emptyInbox, whale, at, { baseline: true })
  assert.deepEqual(state.pending, [])
  state = read(state, '[Hunting] Blue Whale appeared', at + 1000)
  assert.deepEqual(state.pending, [])
  state = read(state, nose, at + 2000)
  const first = state.pending[0]
  assert.deepEqual(first, {
    target: 'Red Nose',
    source: 'window',
    confidence: 94,
    at: at + 2000,
    mentionedArea: 'Agris Steppe',
  })
  state = read(state, 'RED NOSE appeared!', at + 40_000, { source: 'screenshot' })
  state = read(state, 'Not an event', at + 47_000)
  state = read(state, 'Red Nose appeared', at + 48_000, { source: 'text' })
  assert.equal(state.pending[0], first)
  assert.equal(state.pending.length, 1)
  assert.doesNotMatch(JSON.stringify(state), /Field Boss|near Agris|Hunting|Balenos|RED NOSE|Not an event|appeared!/)
  state = bannerInbox(state, { type: 'dismiss', item: first })
  state = read(state, nose, at + 49_000)
  assert.equal(state.pending.length, 0)
  state = read(state, nose, at + 49_000 + bannerLifetime)
  assert.equal(state.pending.length, 1)
  assert.notEqual(state.pending[0], first)
  assert.deepEqual(bannerInbox(state, { type: 'clear' }), emptyInbox)
  assert.deepEqual(emptyInbox.pending, [])
})

test('a later defeat invalidates a review by identity without posting or affecting another target', () => {
  let state = read(read(emptyInbox, whale, at), nose, at + 1000)
  const [red, blue] = state.pending
  assert.equal(red.target, 'Red Nose')
  state = read(state, 'Red Nose has been defeated!', at + 2000)
  assert.deepEqual(state.pending, [blue])
  state = read(state, nose, at + 1500, { now: at + 3000 })
  assert.deepEqual(state.pending, [blue])
  state = read(state, 'Blue Whale has disappeared!', at + 4000, {
    signal: parseBanner('Blue Whale has disappeared!', 22),
  })
  assert.deepEqual(state.pending, [blue])
  state = read(state, 'Blue Whale has disappeared!', at + 5000)
  assert.equal(state.pending.length, 0)
})

test('a banner left visible across a long idle period cannot reappear as new with slightly changed pixels', () => {
  const live = { baseline: false }
  let state = read(emptyInbox, whale, at, { baseline: true })
  state = read(state, 'Blue Whale appeared', at + bannerLifetime * 2, live)
  assert.equal(state.pending.length, 0)
  state = read(state, '', at + bannerLifetime * 2 + 1, live)
  state = read(state, whale, at + bannerLifetime * 3, live)
  assert.equal(state.pending.length, 1)
  state = read(state, whale, at + bannerLifetime * 4, live)
  assert.equal(state.pending.length, 0)
})

test('capture time controls expiry even with slow OCR, clock changes, retries or an open report', () => {
  assert.equal(freshBanner(at, at - 1), false)
  assert.equal(freshBanner(at, at), true)
  assert.equal(freshBanner(at, at + bannerLifetime - 1), true)
  assert.equal(freshBanner(at, at + bannerLifetime), false)
  for (const now of [at - 1, at + bannerLifetime, NaN]) {
    assert.equal(read(emptyInbox, nose, at, { now }).pending.length, 0)
  }
  let state = read(emptyInbox, nose, at, { now: at + 55_000 })
  const first = state.pending[0]
  assert.equal(first.at, at)
  assert.equal(bannerInbox(state, { type: 'expire', now: at + bannerLifetime - 1 }), state)
  assert.equal(bannerInbox(state, { type: 'expire', now: at + bannerLifetime }).pending.length, 0)
  state = read(state, nose, at + 60_000)
  state = read(state, nose, at + bannerLifetime)
  assert.deepEqual(state.pending, [])
  const checked = at + bannerLifetime
  assert.match(bannerIssue(first, true, 'EU-1', 'Agris Steppe', { entries: [], checked }, checked), /expired/)
})

test('review compares the live board on the normalized channel and route, including recent closures', () => {
  const item = read(emptyInbox, 'Blue Whale appeared!', at).pending[0]
  const checked = at + 1000
  const data = { target: item.target, channel: 'BALENOS_1', area: 'Mediah Sea', status: 'alive', hp: null }
  const row = { data, createdAt: at - 10_000 }
  const board = { entries: [row], checked, error: null }
  const problem = (area = data.area, channel = 'Balenos-1', override = {}, active = true) =>
    bannerIssue(item, active, channel, area, { ...board, ...override }, checked)
  assert.match(problem(), /reported recently/)
  assert.match(
    problem(undefined, 'Balenos 1', { entries: [{ ...row, data: { ...data, status: 'defeated', hp: 0 } }] }),
    /reported recently/,
  )
  assert.equal(problem('Balenos Sea'), null)
  assert.equal(problem(undefined, 'Balenos-2'), null)
  assert.equal(problem(undefined, undefined, { entries: [{ ...row, createdAt: checked - fieldFreshness }] }), null)
  assert.match(problem(undefined, undefined, {}, false), /cleared/)
  for (const override of [
    { checked: 0 },
    { checked: at - 1 },
    { checked: checked - 60_001 },
    { checked: checked + 1 },
    { error: 'offline' },
  ]) {
    assert.match(problem(undefined, undefined, override), /Refresh/)
  }
  const mud = { ...item, target: 'Giant Mudster' }
  const newer = { data: { ...data, target: mud.target, area: 'Glish Ruins' }, createdAt: checked }
  assert.match(
    bannerIssue(mud, true, data.channel, 'Southern Marsh', { ...board, entries: [newer] }, checked),
    /reported recently/,
  )
})

test('a banner location is a cross-check, never a substitute for an explicit choice', () => {
  const state = read(emptyInbox, whale, at)
  const review = {
    item: state.pending[0],
    active: true,
    verified: true,
    board: { entries: [], checked: at, error: null },
    now: at + 1,
  }
  const form = { target: 'Blue Whale', channel: 'Balenos-1', area: '', status: 'alive', hp: null }
  assert.ok('error' in fieldSubmission(form, review))
  assert.match(fieldSubmission({ ...form, area: 'Mediah Sea' }, review).error, /mentions Balenos Sea/)
  assert.equal(fieldSubmission({ ...form, area: 'Balenos Sea' }, review).data.area, 'Balenos Sea')
  const conflict = read(state, 'Blue Whale appeared near Mediah Sea!', at + 1000)
  assert.deepEqual(conflict.pending, [])
  assert.match(conflict.note, /Conflicting/)
})

test('only an explicitly verified, still-current sighting yields a public payload without local metadata', () => {
  const item = read(emptyInbox, nose, at).pending[0]
  const form = {
    target: 'Red Nose',
    channel: '  Balenos-1 ',
    area: 'Agris Steppe',
    status: 'alive',
    hp: null,
    landmark: ' North ',
    banner: item,
    text: nose,
    image: 'blob:local',
    confidence: 94,
    at,
  }
  const review = {
    item,
    active: true,
    verified: true,
    board: { entries: [], checked: at, error: null },
    now: at + 1,
  }
  assert.deepEqual(fieldSubmission(form, review), {
    data: {
      target: 'Red Nose',
      channel: 'Balenos-1',
      area: 'Agris Steppe',
      status: 'alive',
      hp: null,
      landmark: 'North',
    },
  })
  for (const change of [
    { active: false },
    { verified: false },
    { now: at + bannerLifetime },
    { now: at + 60_001 },
    { board: { ...review.board, checked: at - 1 } },
    { board: { ...review.board, entries: [{ createdAt: at, data: form }] } },
  ]) {
    assert.ok('error' in fieldSubmission(form, { ...review, ...change }))
  }
  for (const change of [
    { channel: '' },
    { area: '' },
    { area: 'Balenos Forest' },
    { target: 'Dastard Bheg', area: 'Balenos Forest' },
    { status: 'despawned' },
    { status: 'defeated', hp: 0 },
    { hp: 101 },
    { landmark: '<hidden>' },
  ]) {
    assert.ok('error' in fieldSubmission({ ...form, ...change }, review))
  }
  // The existing manual reporting flow still permits status updates.
  assert.equal(fieldSubmission({ ...form, status: 'defeated', hp: 0 }).data.status, 'defeated')
})
