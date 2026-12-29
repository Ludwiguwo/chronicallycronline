import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const {
  appendUpgrades,
  applyUpgrade,
  describeUpgrade,
  documentFor,
  emptyPlan,
  FILE_LIMIT,
  PLAN_LIMIT,
  planPricing,
  planSchema,
  readDocument,
  readInput,
  readShare,
  reserve,
  SHARE_KIND,
  shoppingList,
  snapshot,
  stagePreset,
  summarizePlan,
  trialFor,
  upgradeMaterials,
} = await import('../src/features/enhance/planning.ts')
const { gear, getGear, stepFor, pityKey } = await import('../src/features/enhance/gear.ts')
const { initialSession, simulate, accumulate, emptyTotals, HISTORY_LIMIT } =
  await import('../src/features/enhance/simulation.ts')
const { materials } = await import('../src/features/enhance/prices.ts')
const { enhanceEntries } = await import('../src/features/enhance/backup.ts')
const upgrade = (id = 'sovereign-0', rank = 5, pity = 0) => {
  const piece = getGear(id)
  return stagePreset(piece, stepFor(piece, rank), undefined, pity)
}

test('sharing is a strict, versioned subset of one setup or a list of upgrades', () => {
  const single = upgrade('blackstar-0', 5, 9)
  const doc = documentFor(
    [
      {
        ...single,
        id: 'private',
        note: 'hidden',
        inventory: { memory: 500 },
        settings: { ...single.settings, price: 42 },
      },
    ],
    'upgrade',
  )
  assert.deepEqual(doc, { version: 1, kind: 'enhance-plan', part: 'upgrade', upgrades: [single] })
  assert.deepEqual(readDocument(JSON.parse(JSON.stringify(doc))), doc)
  assert.deepEqual(readShare({ kind: SHARE_KIND, data: doc }), doc)
  assert.equal(readShare({ kind: 'gear', data: doc }), null)
  const two = documentFor([single, upgrade()], 'budget')
  assert.deepEqual(readDocument(two), two)
  for (const bad of [
    { ...doc, kind: 'wrong' },
    { ...doc, part: 'other' },
    { ...doc, version: 2 },
    { ...two, part: 'upgrade' },
    { ...doc, upgrades: [] },
    { ...two, upgrades: Array(PLAN_LIMIT + 1).fill(single) },
    { ...doc, prices: { memory: 0 } },
    null,
    '',
    {},
  ]) {
    assert.equal(readDocument(bad), null)
  }
})

test('hostile, impossible and stale upgrade documents cannot reach review', () => {
  const first = upgrade('blackstar-0', 5)
  const doc = documentFor([first], 'upgrade')
  for (const field of [
    { gear: '__proto__' },
    { gear: 'unknown' },
    { rank: 3 },
    { rank: 0.1 },
    { cron: 'true' },
    { stack: -1 },
    { stack: NaN },
    { stack: 10000 },
    { limit: 0 },
    { limit: 1002 },
    { artisan: 1 },
    { cronCount: 0 },
    { cronCount: 100000 },
    { durability: 201 },
    { failGain: 51 },
    { rate: 99 },
    { price: 42 },
  ]) {
    assert.equal(
      readDocument({ ...doc, upgrades: [{ ...first, settings: { ...first.settings, ...field } }] }),
      null,
      JSON.stringify(field),
    )
  }
  for (const pity of [-1, 1.25, 16, 1000]) assert.equal(readDocument({ ...doc, upgrades: [{ ...first, pity }] }), null)
  const safe = upgrade('tuvala-weapon-0', 2)
  for (const field of [{ cronCount: 100 }, { failGain: 1 }, { durability: 0 }]) {
    assert.equal(readDocument({ ...doc, upgrades: [{ ...safe, settings: { ...safe.settings, ...field } }] }), null)
  }
  const tuvala = upgrade('tuvala-armor-0', 4)
  assert.equal(tuvala.settings.cronCount, 0)
  delete tuvala.settings.cronCount
  assert.equal(readDocument({ ...doc, upgrades: [tuvala] }), null)
})

test('pasted input accepts local URLs or a bounded JSON document and never follows external links', () => {
  const origin = 'https://planner.example'
  const url = '/enhancing-simulator?share=abc_DEF-734'
  assert.deepEqual(readInput(url, origin), { id: 'abc_DEF-734' })
  assert.deepEqual(readInput(origin + url, origin), { id: 'abc_DEF-734' })
  const doc = documentFor([upgrade()], 'upgrade')
  assert.deepEqual(readInput(JSON.stringify(doc), origin), { doc })
  for (const bad of [
    '',
    origin + '/settings?share=abc',
    'https://other.example' + url,
    'https://name@planner.example' + url,
    'https://planner.example:9000' + url,
    '//other.example' + url,
    url + '&share=another',
    url + '%2Fetc',
    url + '%20',
    '{',
    '{"wrong":1}',
    ' '.repeat(FILE_LIMIT) + JSON.stringify(doc),
  ]) {
    assert.equal(readInput(bad, origin), null, bad.slice(0, 40))
  }
})

test('adding a plan is append-only, atomic at capacity and preserves inventory and price preferences', () => {
  const input = { rows: [], inventory: { memory: 5 }, source: { flawless: 'price' } }
  const added = appendUpgrades(input, [upgrade(), upgrade()])
  assert.ok(planSchema.safeParse(added).success)
  assert.equal(input.rows.length, 0)
  assert.equal(added.rows.length, 2)
  assert.notEqual(added.rows[0].id, added.rows[1].id)
  assert.deepEqual(added.inventory, input.inventory)
  assert.deepEqual(added.source, input.source)
  assert.equal(appendUpgrades(added, []), null)
  const full = appendUpgrades(added, Array(PLAN_LIMIT - 2).fill(upgrade()))
  assert.equal(full.rows.length, PLAN_LIMIT)
  assert.equal(appendUpgrades(full, [upgrade()]), null)
  assert.equal(appendUpgrades(added, Array(PLAN_LIMIT - 1).fill(upgrade())), null)
  assert.equal(added.rows.length, 2)
  assert.ok(!planSchema.safeParse({ ...added, rows: [added.rows[0], added.rows[0]] }).success)
  assert.ok(!planSchema.safeParse({ ...added, inventory: { unknown: 4 } }).success)
  assert.ok(!planSchema.safeParse({ ...added, inventory: { memory: -4 } }).success)
  assert.ok(!planSchema.safeParse({ ...added, source: { memory: 'craft' } }).success)
  assert.ok(!planSchema.safeParse({ ...added, source: { flawless: 'free' } }).success)
})

test('applying an import leaves history and all Agris counters intact unless the selected tier is explicitly replaced', () => {
  const setting = upgrade('sovereign-1', 4, 19)
  const key = pityKey(getGear('sovereign-1'), stepFor(getGear('sovereign-1'), 4))
  const session = {
    ...initialSession,
    pity: { [key]: 3, 'boss-4': 6 },
    entries: [{ id: 7 }],
    totals: { ...emptyTotals, attempts: 20 },
  }
  const preview = applyUpgrade(session, setting, false)
  assert.deepEqual(preview.settings, setting.settings)
  assert.deepEqual(preview.pity, session.pity)
  const changed = applyUpgrade(session, setting, true)
  assert.deepEqual(changed.pity, { [key]: 19, 'boss-4': 6 })
  assert.equal(changed.entries, session.entries)
  assert.equal(changed.totals, session.totals)
  assert.equal(session.pity[key], 3)
})

test('all supported stages round-trip and their physical material budgets match the simulator under maximal failures', () => {
  const prices = Object.fromEntries(Object.keys(materials).map((key, i) => [key, 1000 + i]))
  const get = planPricing({}, prices, {}).get
  for (const piece of gear)
    for (const step of piece.steps)
      for (const cron of [true, false]) {
        const plan = stagePreset(piece, step, step.manualCron ? 237 : undefined, Math.floor(step.pity / 2))
        plan.settings.cron = cron
        plan.settings.artisan = piece.part % 2 === 0
        const test = documentFor([plan], 'upgrade')
        assert.deepEqual(readDocument(test), test)
        const result = reserve(plan, get)
        const t = trialFor(plan, get)
        const actual = simulate(t, plan.settings.limit, () => 0.999999)
        const totals = accumulate(emptyTotals, actual.events)
        assert.equal(result.attempts, actual.events.length)
        assert.equal(result.demand[t.step.material], totals.attempts * t.step.count)
        assert.equal(result.demand.memory ?? 0, totals.fragments)
        assert.equal(result.demand.tuvalaCopy ?? 0, totals.copies)
        assert.equal(result.demand.cron ?? 0, totals.crons)
        assert.equal(result.stats.maxCost, totals.cost)
        assert.equal(describeUpgrade(plan).max, totals.attempts)
        assert.ok(upgradeMaterials([plan]).includes(t.step.material))
      }
})

test('a shared ingredient is consumed once across direct use, nested crafts, and multiple planned upgrades', () => {
  const demand = { flawless: 2, chaotic: 4, edana: 3, caphras: 5 }
  const inventory = { chaotic: 1, flawless: 2, caphras: 10, sharp: 3, piece: 3, pure: 2 }
  const prices = planPricing({}, { pure: 50, piece: 100, sharp: 3, caphras: 10 }, {})
  const list = shoppingList(demand, inventory, prices)
  const get = (id) => list.rows.find((r) => r.key === id)
  assert.equal(get('chaotic').craft, 3)
  assert.equal(get('flawless').required, 5)
  assert.equal(get('flawless').craft, 3)
  assert.equal(get('caphras').required, 95)
  assert.equal(get('caphras').purchase, 85)
  assert.equal(get('sharp').required, 15)
  assert.equal(get('sharp').purchase, 12)
  assert.equal(get('pure').purchase, 1)
  assert.equal(list.cost, 850 + 36 + 50)
  assert.deepEqual(list.missing, [])
  assert.equal(shoppingList({ caphras: 5, edana: 3, chaotic: 4, flawless: 2 }, inventory, prices).cost, list.cost)
})

test('ingredient and finished-item choices honor manual zero, unpriced purchases, and fully owned inputs', () => {
  const direct = planPricing({}, { flawless: 0, sharp: 5, pure: 8 }, {})
  assert.equal(direct.craft('flawless'), false)
  assert.equal(shoppingList({ flawless: 3 }, {}, direct).cost, 0)
  const make = planPricing({ flawless: 'craft' }, { flawless: 0, sharp: 5, pure: 8 }, {})
  assert.equal(make.get('flawless').value, 18)
  assert.equal(shoppingList({ flawless: 3 }, {}, make).cost, 54)
  const price = planPricing({ flawless: 'price' }, { sharp: 5, pure: 8 }, {})
  assert.deepEqual(shoppingList({ flawless: 3 }, {}, price).missing, ['flawless'])
  assert.deepEqual(shoppingList({ flawless: 3 }, { flawless: 4 }, price).missing, [])
  const partial = planPricing({}, { sharp: 5 }, {})
  assert.deepEqual(partial.get('flawless').missing, ['pure'])
  assert.deepEqual(shoppingList({ flawless: 1 }, { pure: 1 }, partial).missing, [])
  assert.equal(shoppingList({ flawless: 1 }, { pure: 1 }, partial).cost, 10)
})

test('comparison rows only consume inventory when included, using the chosen attempt limits', () => {
  const first = upgrade('sovereign-0', 5, 29)
  const other = upgrade('sovereign-0', 5, 0)
  other.settings.limit = 5
  const plan = appendUpgrades({ ...emptyPlan, inventory: { cron: 1000 } }, [first, other])
  const prices = { primordial: 100, memory: 2, cron: 3 }
  const full = summarizePlan(plan, prices, {})
  assert.equal(full.attempts, 7)
  assert.equal(full.crons, 6 * 970)
  assert.equal(full.shopping.cost, 700 + 6 * 20 * 2 + (6 * 970 - 1000) * 3)
  assert.equal(full.shopping.missing.length, 0)
  plan.rows[1].selected = false
  const filtered = summarizePlan(plan, prices, {})
  assert.equal(filtered.selected.length, 1)
  assert.equal(filtered.rows.length, 2)
  assert.equal(filtered.crons, 970)
  assert.equal(filtered.shopping.cost, 240)
  assert.equal(filtered.rows[0].last.cumulative, 100)
  assert.ok(filtered.rows[1].last.cumulative < 100)
})

test('regional backups accept the plan and compact replay metadata while retaining the original price map contract', () => {
  const p = appendUpgrades(emptyPlan, [upgrade()])
  const roll = snapshot(initialSession.settings, 0)
  const actual = simulate(trialFor(roll, planPricing({}, {}, {}).get), 1, () => 0.9).events[0]
  const history = {
    ...initialSession,
    entries: Array.from({ length: HISTORY_LIMIT }, (_, i) => ({
      ...actual,
      id: i + 1,
      gear: roll.settings.gear,
      rank: 5,
      region: 'EU',
      count: 1,
      material: 'flawless',
      setup: roll.settings,
      at: 1_791_000_000_000,
      batchId: i + 1,
    })),
  }
  for (const region of ['EU', 'NA', 'SEA', 'SA', 'MENA', 'KR', 'TH', 'TW', 'JP', 'RU']) {
    assert.deepEqual(enhanceEntries['enhance.plan.' + region].parse(p), p)
    const manual = { memory: 0, cron: 3100000, flawless: 123 }
    assert.deepEqual(enhanceEntries['enhance.prices.' + region].parse(manual), manual)
  }
  assert.equal(enhanceEntries['enhance.brackets.mode'].parse('dr'), 'dr')
  assert.ok(enhanceEntries['enhance.session.EU'].safeParse(history).success)
  assert.equal(enhanceEntries['enhance.session.NA'].safeParse(history).success, false)
  assert.ok(Buffer.byteLength(JSON.stringify(history)) < 450 * 1024)
})
