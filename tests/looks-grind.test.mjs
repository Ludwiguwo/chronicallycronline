import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import 'tsx/esm'

const css = registerHooks({
  load(url, context, next) {
    return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)
  },
})
after(() => css.deregister())
const { default: Grind } = await import('../src/features/grind/index.tsx')
const { newSession, toReport } = await import('../src/features/grind/session.ts')
const { classStats } = await import('../src/features/grind/insights.ts')
const { prepareGrindReview, projectGroups, reviewedDraft } = await import('../src/features/looks/grindRankingModel.ts')
const { blankList, ranked, rankingZone, withCategory, tierSchema, matchesRanking, filterBoard } =
  await import('../src/features/looks/tierModel.ts')
const { publishedTierSchema } = await import('../src/features/looks/creatorModel.ts')
const { grindPath, grindReturnPath, tierScope, tierPath, tierReturnPath } =
  await import('../src/features/looks/tierPaths.ts')
const { default: TierLists } = await import('../src/features/looks/tiers.tsx')
const { ReviewContents } = await import('../src/features/looks/GrindRanking.tsx')
const { PublicTierCard } = await import('../src/features/looks/TierCard.tsx')
const { useTierDrafts } = await import('../src/features/looks/tierDrafts.ts')
const { setSaved, backupData } = await import('../src/lib/state.ts')
const { planRestore } = await import('../src/lib/backup.ts')

const spot = 'Ash Forest'
const other = '[Dehkia] Ash Forest'
const at = Date.UTC(2026, 11, 26)
function sample(className, net, overrides = {}) {
  const session = { ...newSession('EU', 'pve', at), spot, className, silver: net, spec: 'Awakening' }
  return { ...toReport(session), at, ...overrides }
}
function placements(result) {
  return result.list.rows.map((row) => row.slots)
}

test('the projection keeps the measured cutoffs, minimum time and score order, excluding other activities and zones', () => {
  const rows = [
    sample('Musa', 95),
    sample('Witch', 100),
    sample('Ninja', 70),
    sample('Lahn', 55),
    sample('Wizard', 85),
    sample('Guardian', 54),
    sample('Tamer', 1000, { seconds: 3599 }),
    sample('Ranger', 2000, { mode: 'life' }),
    sample('Nova', 3000, { spot: other }),
  ]
  const original = structuredClone(rows)
  const review = prepareGrindReview(rows, false, 'hourly', 1, spot)
  assert.equal(review.initial, 'classes')
  assert.equal(review.specs, undefined)
  assert.equal(review.classes.count, 6)
  assert.deepEqual(placements(review.classes), [['Witch', 'Musa'], ['Wizard'], ['Ninja'], ['Lahn'], ['Guardian']])
  assert.deepEqual(rows, original)
  const anyDuration = prepareGrindReview(rows, false, 'hourly', 0, spot)
  assert.deepEqual(anyDuration.classes.list.rows[0].slots, ['Tamer'])
  for (const subset of [[], [sample('Musa', 100)], [sample('Musa', 0), sample('Witch', 0)]]) {
    const none = prepareGrindReview(subset, true, 'hourly', 1, '')
    assert.equal(none.classes.count, 0)
    assert.equal(reviewedDraft(none, none.initial, 'My results', true), null)
  }
})

test('the same filtered sessions produce distinct hourly, median and trash rankings', () => {
  const runs = [
    ...[10, 10, 400].map((net) => sample('Witch', net, { trash: 20 })),
    sample('Musa', 100, { trash: 10 }),
    sample('Nova', 85, { trash: 200 }),
  ]
  const build = (metric) => prepareGrindReview(runs, false, metric, 1, '').classes
  assert.deepEqual(placements(build('hourly')), [['Witch'], [], ['Musa'], ['Nova'], []])
  assert.deepEqual(placements(build('median')), [['Musa'], ['Nova'], [], [], ['Witch']])
  assert.deepEqual(placements(build('trashHourly')), [['Nova'], [], [], [], ['Witch', 'Musa']])
  assert.equal(build('median').list.title, 'Grinding · Median silver per hour')
})

test('missing and incompatible styles stay omitted and whole classes recompute from all durations', () => {
  const rows = [
    sample('Witch', 100),
    sample('Witch', 30, { spec: 'Succession', seconds: 10800 }),
    sample('Shai', 65, { spec: '' }),
    sample('Scholar', 40, { spec: 'Talent' }),
  ]
  const review = prepareGrindReview(rows, true, 'hourly', 1, spot)
  assert.equal(review.initial, 'specs')
  assert.deepEqual(ranked(review.specs.list), ['Witch · Awakening', 'Witch · Succession'])
  assert.equal(review.specs.omitted, 2)
  // 130 silver over four hours is 50% of Shai's pace despite Witch leading in the split view.
  assert.deepEqual(placements(review.classes), [['Shai'], [], [], ['Scholar'], ['Witch']])
  const fallback = prepareGrindReview(rows.slice(1), true, 'hourly', 1, spot)
  assert.equal(fallback.initial, 'classes')
  assert.equal(reviewedDraft(fallback, 'specs', 'Draft', false), null)
  assert.deepEqual(ranked(reviewedDraft(fallback, 'classes', 'Draft', false)), ['Shai', 'Scholar', 'Witch'])
  const short = prepareGrindReview(
    [
      sample('Shai', 50, { spec: 'Talent' }),
      sample('Witch', 25, { seconds: 1800 }),
      sample('Witch', 25, { seconds: 1800, spec: 'Succession' }),
    ],
    true,
    'hourly',
    1,
    spot,
  )
  assert.equal(short.specs.count, 0)
  assert.deepEqual(placements(short.classes)[0], ['Shai', 'Witch'])
})

test('duplicate, unknown and ambiguous class names cannot create a placement', () => {
  const rows = [sample('Witch', 100), sample('Shai', 90, { spec: 'Talent' }), sample('Unknown', 80)]
  const groups = classStats(rows, true, 'hourly', 1)
  const projected = projectGroups([...groups, groups[0]], 'specs', 'hourly')
  assert.equal(projected.omitted, 2)
  assert.deepEqual(ranked(projected.list), ['Witch · Awakening', 'Shai · Talent'])
  const review = prepareGrindReview([...rows, sample('Witch · Awakening', 90, { spec: '' })], true, 'hourly', 1, spot)
  assert.deepEqual(ranked(review.specs.list), ['Shai · Talent'])
  assert.equal(review.specs.omitted, 2)
  assert.deepEqual(ranked(review.classes.list), ['Witch', 'Shai'])
})

test('review builds a new editable payload from known cards only, with the zone off by default', () => {
  const extra = {
    at: 1798312345678,
    creator: 'https://www.twitch.tv/private_stream',
    key: 'private-session',
    character: 'PrivateCharacter',
    notes: 'secret memo',
    userId: 'private-id',
    author: 'PrivateAuthor',
    trash: 732498,
  }
  const rows = [
    sample('Shai', 8192034, { ...extra, spec: 'Talent' }),
    sample('Archer', 7000000, { ...extra, spec: 'Ascension' }),
  ]
  const review = prepareGrindReview(rows, true, 'hourly', 1, spot)
  const expected = blankList('specs', 'PvE')
  expected.title = 'Edited picks'
  expected.rows[0].slots = ['Shai · Talent']
  expected.rows[1].slots = ['Archer · Ascension']
  assert.deepEqual(reviewedDraft(review, 'specs', ' Edited picks ', false), expected)
  const tagged = reviewedDraft(review, 'specs', expected.title, true)
  assert.deepEqual(tagged, { ...expected, grindSpot: spot })
  assert.deepEqual(tierSchema.parse(JSON.parse(JSON.stringify(tagged))), tagged)
  assert.deepEqual(publishedTierSchema.parse(tagged), tagged)
  for (const title of ['', '   ', 'x'.repeat(101)]) assert.equal(reviewedDraft(review, 'specs', title, true), null)
  const secret = 'Personal shortcut'
  const custom = prepareGrindReview(
    rows.map((r) => ({ ...r, spot: secret })),
    true,
    'hourly',
    1,
    secret,
  )
  assert.deepEqual(reviewedDraft(custom, 'specs', expected.title, true), expected)
  assert.doesNotMatch(JSON.stringify(custom), /private|shortcut|secret|1798312345678|8192034|732498|7000000|https:/i)
})

test('only PvE lists can carry an exact catalog zone and old lists remain readable', () => {
  const general = blankList('classes')
  const tagged = withCategory(general, 'PvE', spot)
  const alternate = withCategory(general, 'PvE', other)
  const pvp = withCategory(tagged, 'PvP', spot)
  assert.equal(rankingZone('ash forest'), '')
  assert.deepEqual(tierSchema.parse(general), general)
  assert.deepEqual(withCategory(tagged, 'PvE'), general)
  assert.deepEqual(pvp, blankList('classes', 'PvP'))
  for (const bad of [
    { ...pvp, grindSpot: spot },
    { ...tagged, grindSpot: 'secret' },
    { ...tagged, grindSpot: '' },
  ]) {
    assert.equal(tierSchema.safeParse(bad).success, false)
    assert.equal(publishedTierSchema.safeParse(bad).success, false)
  }
  const filters = { category: 'PvE', spot, query: '', top: '', days: 0, sort: 'Popular' }
  const entries = [general, tagged, alternate, pvp, blankList('classes', 'Other')].map((data, index) => ({
    data,
    author: 'River',
    id: String(index),
    likes: index,
    createdAt: at - index,
  }))
  const ids = (params) => filterBoard(entries, { ...filters, ...params }).map((item) => item.id)
  assert.deepEqual(ids({}), ['1'])
  assert.deepEqual(ids({ spot: other }), ['2'])
  assert.deepEqual(ids({ spot: '' }), ['2', '1', '0'])
  assert.deepEqual(ids({ spot: '', sort: 'Newest' }), ['0', '1', '2'])
  assert.deepEqual(ids({ spot: '', query: 'forest river' }), ['2', '1'])
  assert.equal(matchesRanking(tagged, { ...filters, query: 'River' }), false)
  assert.equal(matchesRanking(tagged, { ...filters, query: 'forest' }), true)
})

test('ranking links preserve approved filters, dropping custom spot names and untrusted return destinations', () => {
  const path = '/grind-tracker/tier-list'
  assert.equal(grindPath(other, true), path + '?view=mine&spot=%5BDehkia%5D+Ash+Forest')
  assert.equal(grindReturnPath(path + '?view=mine&spot=Ash+Forest&player=secret'), grindPath(spot, true))
  assert.equal(grindReturnPath(path + '?spot=Personal+shortcut'), path)
  assert.equal(tierReturnPath(grindPath(spot)), grindPath(spot))
  assert.equal(
    tierReturnPath('/tier-list?category=pve&spot=Ash+Forest&extra=secret'),
    '/tier-list?category=PvE&spot=Ash+Forest',
  )
  assert.equal(tierReturnPath('/tier-list/author/user-1'), '/tier-list/author/user-1')
  for (const value of [
    undefined,
    {},
    'https://example.com',
    '//example.com/grind-tracker/tier-list',
    path + '/../admin',
    '/tier-list/author/..',
  ]) {
    assert.equal(grindReturnPath(value), undefined)
    assert.equal(tierReturnPath(value), '/tier-list')
  }
  assert.equal(tierPath('/tier-list/create', 'PvE', spot), '/tier-list/create?category=PvE&spot=Ash+Forest')
  assert.equal(tierPath('/tier-list', 'PvP', spot), '/tier-list?category=PvP')
  assert.deepEqual(tierScope(new URLSearchParams('spot=Ash+Forest')), { category: 'PvE', spot })
  assert.deepEqual(tierScope(new URLSearchParams('category=other&spot=Ash+Forest')), {
    category: 'Other',
    spot: '',
  })
  assert.deepEqual(tierScope(new URLSearchParams('category=invalid&spot=Unknown')), { category: '', spot: '' })
})

function render(component, location, props = {}) {
  const page = renderToStaticMarkup(h(MemoryRouter, { initialEntries: [location] }, h(component, props)))
  assert.doesNotMatch(page, /NaN|undefined|Infinity|\[object Object\]/)
  return page
}

test('the tracker retains personal and league performance tools alongside the PvE ranking library', (t) => {
  t.after(() => setSaved('grind.sessions.1', []))
  const path = grindPath() + '?view=reports'
  const empty = render(Grind, path)
  const createButton = (page) => {
    const index = page.indexOf('Create from results')
    assert.ok(index > 0)
    return page.slice(page.lastIndexOf('<button', index), index)
  }
  assert.match(empty, /No class samples yet/)
  assert.match(createButton(empty), /disabled=""/)
  const base = {
    ...newSession('EU'),
    className: 'Guardian',
    spec: 'Awakening',
    spot,
    silver: 100,
    character: 'MyPrivateName',
  }
  setSaved('grind.sessions.1', [
    base,
    { ...base, id: 'second', className: 'Witch', silver: 70 },
    { ...base, id: 'third', className: 'Ninja', region: 'NA' },
    { ...base, id: 'fourth', className: 'Lahn', mode: 'life' },
  ])
  const html = render(Grind, path)
  assert.equal(html.match(/<h1>/g).length, 1)
  for (const field of [
    '<h1>Grind tiers</h1>',
    'Player lists',
    'Grind tier lists',
    'My drafts',
    'EU community',
    'Session performance',
    'My sessions',
    'EU league',
    'Tier metric',
    'Filter classes by spot',
    'Minimum hours',
    'Performance by class',
    'Split by specialization',
    'Guardian · Awakening',
    'Witch · Awakening',
    'Filter rankings by zone',
    'Sort grind rankings',
    'Search grind rankings',
    'href="#grind-performance"',
    'href="/tier-list/create?category=PvE"',
    'href="/tier-list?category=PvE"',
  ])
    assert.ok(html.includes(field), field)
  assert.doesNotMatch(html, /MyPrivateName|Ninja|Lahn/)
  assert.doesNotMatch(createButton(html), /disabled/)
  const popularity = render(Grind, '/grind-tracker/class-popularity?view=reports')
  assert.match(popularity, /Playtime by class/)
  assert.doesNotMatch(popularity, /Grind tier lists|Create from results|Player lists/)
})

test('the review shows proposed cards with an opt-in tag and explains fallback without revealing custom spot names', () => {
  const rows = [sample('Guardian', 100), sample('Witch', 85, { spec: '' }), sample('Scholar', 75, { spec: 'Talent' })]
  const preview = (samples, zone) =>
    render(ReviewContents, grindPath(), {
      review: prepareGrindReview(samples, true, 'hourly', 1, zone),
      onSave: () => assert.fail('Review must not auto-save'),
      onClose: () => {},
    })
  const html = preview(rows, spot)
  for (const phrase of [
    'Specializations · 1',
    'Whole classes · 3',
    'Fewer than two groups',
    'Proposed placements',
    'Draft title',
    'Add zone tag · Ash Forest',
    'Publishing is a separate step',
    'Save &amp; edit draft',
  ])
    assert.ok(html.includes(phrase), phrase)
  assert.match(html, /role="checkbox"[^>]+aria-checked="false"/)
  const custom = 'Private route'
  assert.doesNotMatch(
    preview(
      rows.map((row) => ({ ...row, spot: custom })),
      custom,
    ),
    /Private route|Add zone tag/,
  )
  const omitted = preview([...rows, sample('Ninja', 95)], spot)
  assert.match(omitted, /2 ranked groups have no matching specialization/)
  assert.match(omitted, /Guardian · Awakening/)
  assert.doesNotMatch(omitted, /Scholar · Talent/)
})

test('measured drafts round-trip through the shared store, account backup and filtered tracker/editor routes', (t) => {
  t.after(() => setSaved('looks:tiers', []))
  const record = (id, title, zone = '', category = 'PvE') => ({
    id,
    updated: at,
    list: withCategory({ ...blankList('classes'), title }, category, zone),
  })
  const before = [
    record('legacy', 'General picks'),
    record('other', 'Alternate picks', other),
    record('duel', 'PvP draft', '', 'PvP'),
    record('mixed', 'Other draft', '', 'Other'),
  ]
  setSaved('looks:tiers', before)
  const review = prepareGrindReview([sample('Ninja', 100), sample('Witch', 80)], true, 'hourly', 1, spot)
  const list = reviewedDraft(review, 'specs', 'Forest clear speed', true)
  let drafts
  function ReadDrafts() {
    drafts = useTierDrafts()
    return null
  }
  render(ReadDrafts, grindPath())
  assert.deepEqual(drafts.lists, before)
  assert.equal(drafts.save(list, 'fresh'), true)
  const data = backupData().data['looks:tiers']
  assert.deepEqual(data.slice(1), before)
  assert.deepEqual(data[0].list, list)
  assert.equal(data[0].id, 'fresh')
  const restore = (lists) =>
    planRestore(
      { version: 1, exportedAt: new Date(at).toISOString(), data: { 'looks:tiers': lists } },
      {},
      false,
      'guest',
    )
  assert.deepEqual(restore(data).ready, [['looks:tiers', data]])
  assert.deepEqual(restore([{ ...data[0], list: { ...list, grindSpot: 'secret' } }]).skipped, ['looks:tiers'])
  const from = grindPath(spot, true)
  const all = render(Grind, grindPath('', true))
  assert.match(all, /General picks/)
  assert.match(all, /Alternate picks/)
  assert.doesNotMatch(all, /PvP draft|Other draft/)
  const scoped = render(Grind, from)
  for (const value of [
    'Forest clear speed',
    '2 ranked · Ash Forest',
    'href="/tier-list/edit/fresh"',
    'href="/tier-list/mine?category=PvE&amp;spot=Ash+Forest"',
    'href="/tier-list/create?category=PvE&amp;spot=Ash+Forest"',
  ])
    assert.ok(scoped.includes(value), value)
  assert.doesNotMatch(scoped, /General picks|Alternate picks|PvP draft|Other draft|Loading player lists/)
  const mine = render(TierLists, tierPath('/tier-list/mine', 'PvE', spot))
  assert.match(mine, /Forest clear speed/)
  assert.doesNotMatch(mine, /General picks|Alternate picks|PvP draft|Other draft/)
  const edit = render(TierLists, { pathname: '/tier-list/edit/fresh', state: { from } })
  assert.match(edit, /href="\/grind-tracker\/tier-list\?view=mine&amp;spot=Ash\+Forest"/)
  assert.match(edit, /Monster zone for this ranking/)
  assert.match(edit, /2 \/ 58 ranked/)
  assert.match(edit, /Save &amp; close/)
  assert.match(edit, /Sign in to publish/)
  const create = render(TierLists, '/tier-list/create?category=PvE&spot=Ash+Forest')
  assert.match(create, /Monster zone for this ranking/)
  assert.doesNotMatch(
    render(TierLists, '/tier-list/create?category=PvP&spot=Ash+Forest'),
    /Monster zone for this ranking/,
  )
  setSaved(
    'looks:tiers',
    Array.from({ length: 7 }, (_, i) => record('test' + i, 'Result number ' + i, spot)),
  )
  const page = render(Grind, from)
  assert.match(page, /Showing 5 of 7 matching drafts/)
  assert.match(page, /Show 2 more/)
  assert.doesNotMatch(page, /Result number 5/)
})

test('the shared ranking card opens a durable player post and exposes author, zone, likes and favorite state', () => {
  const data = reviewedDraft(
    prepareGrindReview([sample('Witch', 100), sample('Musa', 80)], false, 'hourly', 1, spot),
    'classes',
    'Forest picks',
    true,
  )
  const entry = { id: 'post-1', userId: 'owner', author: 'Riverside', createdAt: at, region: 'EU', likes: 17, data }
  const html = render(PublicTierCard, grindPath(), {
    entry,
    index: 0,
    from: grindPath(),
    bookmarks: { marks: new Set(['tier-post-1']), toggle: () => {} },
  })
  for (const value of [
    'Forest picks',
    'href="/tier-list/view/post-1"',
    'href="/tier-list/author/owner"',
    'Riverside',
    '2 ranked · Ash Forest',
    '17</span>',
    'Remove favorite · Forest picks',
    'aria-pressed="true"',
  ])
    assert.ok(html.includes(value), value)
})
