import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { patches, slug, patchNames, filterPatches, noticeLink } = await import('../src/features/looks/patchData.ts')
const { classNames } = await import('../src/lib/classes.ts')
const base = { spots: false, target: '', mode: '', query: '', valuesOnly: false }
const matches = (options) => filterPatches({ ...base, ...options }).flatMap((p) => p.changes)

test('curated notes have dated NA/EU source links for every class and unique route slugs', () => {
  assert.ok(patches.length >= 12)
  assert.deepEqual(
    [...patches].sort((a, b) => b.date.localeCompare(a.date)),
    patches,
  )
  for (const p of patches) {
    assert.ok(Number.isFinite(Date.parse(p.date)))
    const url = new URL(noticeLink(p.id))
    assert.equal(url.origin, 'https://www.naeu.playblackdesert.com')
    assert.equal(url.searchParams.get('groupContentNo'), String(p.id))
    assert.equal(url.searchParams.get('countryType'), 'en-US')
    for (const c of p.changes) assert.ok(c.spot || c.target === 'All classes' || classNames.includes(c.target))
  }
  for (const spots of [false, true]) {
    const names = patchNames(spots)
    assert.equal(new Set(names.map(slug)).size, names.length)
    for (const target of names) assert.ok(matches({ spots, target }).some((c) => c.target === target))
  }
})

test('class filters include common changes and match editor punctuation and before/after values', () => {
  const notes = matches({ target: 'Agent' })
  assert.ok(notes.some((c) => c.target === 'All classes'))
  assert.ok(notes.every((c) => c.target === 'All classes' || c.target === 'Agent'))
  assert.deepEqual(
    matches({ target: 'Agent', mode: 'PvE', query: "death's shadow" }).map((c) => c.title),
    ['Death’s Shadow'],
  )
  assert.deepEqual(matches({ target: 'Wizard', mode: 'PvP', query: 'Flame Knot', valuesOnly: true })[0].values, [
    '100%',
    '97.69%',
  ])
  assert.deepEqual(matches({ target: 'Wizard', mode: 'PvE', query: 'Flame Knot', valuesOnly: true })[0].values, [
    '1,611% ×2',
    '1,649% ×2',
  ])
  assert.equal(matches({ target: 'Musa', query: 'Cyclone Slash' }).length, 2)
  assert.deepEqual(matches({ query: 'nonsense missing key' }), [])
})

test('zone labels stay distinct and AP changes do not leak into class results', () => {
  assert.equal(slug('Dark Knight'), 'dark-knight')
  assert.equal(slug('Olun’s Valley · Dehkia II'), 'oluns-valley-dehkia-ii')
  assert.deepEqual(matches({ spots: true, target: 'Ash Forest · Dehkia II', valuesOnly: true })[0].values, [
    '345',
    '355',
  ])
  assert.equal(matches({ spots: true, query: 'Recommendation increased' }).length, 28)
  assert.equal(matches({ query: 'Recommendation increased' }).length, 0)
})

test('latest class summaries show sourced specific changes and open the correct update', async () => {
  const { latestClassChange } = await import('../src/features/looks/patchData.ts')
  for (const target of classNames) {
    const { id, date, change } = latestClassChange(target)
    assert.equal(change.target, target)
    const result = filterPatches({ ...base, update: date, target })
    assert.equal(result.length, 1)
    assert.equal(result[0].id, id)
    assert.ok(result[0].changes.includes(change))
  }
  assert.equal(latestClassChange('All classes'), undefined)
  assert.equal(latestClassChange('Ash Forest'), undefined)
  assert.equal(latestClassChange('Unknown'), undefined)
})

test('copying a patch query preserves only meaningful filters and never leaks combat mode into zone results', async () => {
  const { patchQuery, patchParams } = await import('../src/features/looks/patchData.ts')
  const input = { query: 'Flame Knot', mode: 'PvP', valuesOnly: true, update: '2026-02-12' }
  const params = new URLSearchParams(patchParams(input).toString())
  const parsed = patchQuery(params, false)
  assert.deepEqual(parsed, input)
  assert.deepEqual(
    matches({ ...parsed, target: 'Wizard' }).map((c) => c.values),
    [['100%', '97.69%']],
  )
  assert.equal(patchQuery(params, true).mode, '')
  assert.equal(patchQuery(new URLSearchParams('update=1900-01-01&mode=test'), false).update, '')
  assert.equal(patchParams(patchQuery(new URLSearchParams('other=abc&mode=test'), false)).toString(), '')
  assert.equal(patchQuery(new URLSearchParams({ q: 'x'.repeat(500) }), false).query.length, 160)
})
