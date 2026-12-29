import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const {
  specs,
  catalog,
  blankList,
  ranked,
  unranked,
  rankOf,
  moveSlot,
  dropOnSlot,
  moveByKey,
  moveTier,
  convertMode,
  pool,
  tierSchema,
  filterBoard,
  classStyles,
} = await import('../src/features/looks/tierModel.ts')
const { parseEntries } = await import('../src/features/looks/sharing.tsx')

test('each BDO class has a valid class and specialization assignment', () => {
  assert.equal(catalog.length, 32)
  assert.equal(specs.length, 58)
  assert.equal(new Set(specs).size, specs.length)
  assert.deepEqual(classStyles('Agent'), ['Succession', 'Awakening'])
  assert.deepEqual(classStyles('Shai'), ['Talent'])
  assert.deepEqual(classStyles('Wukong'), ['Ascension'])
  assert.deepEqual(unranked(blankList()), specs)
  assert.deepEqual(unranked(blankList('classes')), catalog)
})

test('dragging to tiers and before/after cards preserves order and unique placement', () => {
  const initial = blankList('classes')
  const s = initial.rows[0].id,
    a = initial.rows[1].id
  let list = dropOnSlot(initial, 'Ranger', s, false)
  list = dropOnSlot(list, 'Witch', 'Ranger', false)
  list = dropOnSlot(list, 'Shai', 'Ranger', true)
  assert.deepEqual(list.rows[0].slots, ['Witch', 'Ranger', 'Shai'])
  list = dropOnSlot(list, 'Witch', 'Shai', true)
  assert.deepEqual(list.rows[0].slots, ['Ranger', 'Shai', 'Witch'])
  list = moveSlot(list, 'Ranger', a)
  assert.equal(rankOf(list, 'Ranger'), a)
  assert.deepEqual(list.rows[0].slots, ['Shai', 'Witch'])
  list = dropOnSlot(list, 'Shai', 'Guardian', false)
  assert.equal(rankOf(list, 'Shai'), pool)
  assert.equal(unranked(list).length, catalog.length - 2)
  assert.deepEqual(initial, blankList('classes'))
  assert.equal(moveSlot(list, 'Unknown', s), list)
  assert.equal(moveSlot(list, 'Shai', 'not-a-tier'), list)
})

test('Alt+arrows rank, order, and unrank even at boundaries', () => {
  const list = blankList('classes')
  const first = moveByKey(list, 'Dosa', 'ArrowUp')
  const second = moveByKey(first, 'Agent', 'ArrowUp')
  assert.deepEqual(second.rows.at(-1).slots, ['Dosa', 'Agent'])
  const third = moveByKey(second, 'Agent', 'ArrowLeft')
  assert.deepEqual(third.rows.at(-1).slots, ['Agent', 'Dosa'])
  assert.deepEqual(moveByKey(third, 'Agent', 'ArrowRight'), second)
  assert.equal(moveByKey(third, 'Agent', 'ArrowLeft'), third)
  assert.deepEqual(moveByKey(third, 'Agent', 'ArrowDown'), first)
  const last = moveByKey(third, 'Agent', 'ArrowUp')
  assert.deepEqual(last.rows.at(-2).slots, ['Agent'])
  assert.equal(moveTier(first, first.rows[0].id, -1), first)
  assert.deepEqual(moveTier(first, first.rows.at(-1).id, -4).rows[0].slots, ['Dosa'])
})

test('switching ranking mode keeps first placement and note per class', () => {
  const base = blankList()
  base.rows[0].slots = ['Dosa · Awakening', 'Shai · Talent']
  base.rows[1].slots = ['Dosa · Succession', 'Agent · Awakening']
  base.notes = { 'Dosa · Awakening': 'Single target', 'Dosa · Succession': 'Grinding' }
  const whole = convertMode(base)
  assert.deepEqual(whole.rows[0].slots, ['Dosa', 'Shai'])
  assert.deepEqual(whole.rows[1].slots, ['Agent'])
  assert.deepEqual(whole.notes, { Dosa: 'Single target' })
  const split = convertMode(whole)
  assert.deepEqual(split.rows[0].slots, ['Dosa · Succession', 'Dosa · Awakening', 'Shai · Talent'])
  assert.equal(split.notes['Dosa · Succession'], 'Single target')
  assert.ok(tierSchema.safeParse(split).success)
})

test('public and exported lists reject bad ranks, links, repeat placements, and CSS values', () => {
  const list = blankList('classes')
  list.rows[1].slots = ['Shai']
  for (const tweak of [
    (l) => l.rows[0].slots.push('Shai'),
    (l) => l.rows[0].slots.push('Dragon'),
    (l) => (l.rows[0].color = 'url(https://example.com/image)'),
    (l) => (l.rows[0].label = ' '),
    (l) => (l.rows[0].id = 'unranked'),
    (l) => (l.rows[0].id = l.rows[1].id),
    (l) => (l.notes.Archer = 'a'.repeat(281)),
    (l) => (l.title = 'x'.repeat(101)),
    (l) => (l.rows = []),
    (l) => (l.mode = 'specs'),
  ]) {
    const changed = structuredClone(list)
    tweak(changed)
    assert.equal(tierSchema.safeParse(changed).success, false)
  }
  const entry = {
    id: 'ab_12',
    userId: 'user',
    author: 'Owner',
    createdAt: 1702000000000,
    region: 'EU',
    likes: 0,
    liked: false,
    mine: true,
    data: list,
  }
  const parsed = parseEntries(
    [{ ...entry, likes: NaN }, { ...entry, id: '../foo' }, entry, { ...entry, data: {} }],
    tierSchema,
  )
  assert.deepEqual(parsed, [entry])
})

test('board filters combine class in first tier, time, author, activity and popularity', () => {
  const now = 1800000000000
  function fixture(author, title, category, top, likes, days) {
    const data = blankList('classes', category)
    data.title = title
    data.rows[0].slots = [top]
    return { data, author, likes, createdAt: now - days * 86400000 }
  }
  const source = [
    fixture('Lark', 'Group play', 'PvE', 'Agent', 18, 2),
    fixture('Heron', 'Dueling', 'PvP', 'Agent', 5, 1),
    fixture('Lark', 'Group defense', 'PvP', 'Shai', 90, 110),
  ]
  const all = { query: '', sort: 'Popular', days: 0, category: '', top: '' }
  assert.deepEqual(
    filterBoard(source, all, now).map((e) => e.likes),
    [90, 18, 5],
  )
  assert.deepEqual(
    filterBoard(source, { ...all, sort: 'Newest', days: 30 }, now).map((e) => e.likes),
    [5, 18],
  )
  assert.deepEqual(filterBoard(source, { ...all, query: 'lArK group', top: 'Agent', category: 'PvE' }, now), [
    source[0],
  ])
})

test('a long sequence of reorder operations never loses or duplicates a specialization', () => {
  let list = blankList()
  for (let i = 0; i < 500; i++) {
    const slot = specs[(i * 11) % specs.length]
    list = moveSlot(list, slot, i % 7 ? list.rows[(i * 3) % list.rows.length].id : pool, i % 10)
    if (i % 3 === 0) list = moveByKey(list, slot, 'ArrowUp')
    const items = [...ranked(list), ...unranked(list)]
    assert.equal(new Set(items).size, specs.length)
    assert.equal(items.length, specs.length)
  }
  assert.ok(tierSchema.safeParse(list).success)
})

test('PNG rows wrap the full roster without crossing row or image bounds', async () => {
  const { tierImageLayout } = await import('../src/features/looks/tierImage.ts')
  const list = blankList()
  list.rows[0].slots = specs
  const layout = tierImageLayout(list)
  assert.equal(layout.rows[0].cells.length, specs.length)
  assert.ok(layout.rows[1].y > layout.rows[0].y + layout.rows[0].height)
  for (const row of layout.rows) {
    assert.ok(row.y + row.height < layout.height)
    for (const cell of row.cells) {
      assert.ok(cell.x > 0 && cell.x + 118 < layout.width)
      assert.ok(cell.y >= row.y && cell.y + 143 < row.y + row.height)
    }
  }
})

test('patch discovery can find a ranked class in any row, independently of top-tier filtering', () => {
  const list = blankList()
  list.rows[0].slots = ['Agent · Awakening']
  list.rows[2].slots = ['Dark Knight · Succession']
  const post = { data: list, author: 'Example', likes: 1, createdAt: Date.now() }
  const filters = { category: '', days: 0, query: '', sort: 'Newest', top: '', included: 'Dark Knight' }
  assert.equal(filterBoard([post], filters).length, 1)
  assert.equal(filterBoard([post], { ...filters, top: 'Dark Knight' }).length, 0)
  assert.equal(filterBoard([post], { ...filters, top: 'Agent' }).length, 1)
  assert.equal(filterBoard([post], { ...filters, included: 'Shai' }).length, 0)
})
