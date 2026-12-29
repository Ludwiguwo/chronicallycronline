import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { agrisGuides } = await import('../src/features/grind/agrisData.ts')
const { agrisEstimate, zoneStats } = await import('../src/features/grind/zonePlanning.ts')
const { zoneEvidence, december } = await import('../src/features/grind/zoneUpdates.ts')
const { spots, spotIndex, source } = await import('../src/features/grind/catalog.ts')
const { expZones } = await import('../src/features/grind/experienceData.ts')
const { zones, filterZones } = await import('../src/features/gear/combat.ts')
const { createDraft } = await import('../src/features/grind/journalDraft.ts')
const { newSession } = await import('../src/features/grind/session.ts')

test('the journal, all EXP rows and every gear target use one revision of the zone guides', () => {
  const exp = new Map(expZones([], []).map((z) => [z.name, z]))
  assert.equal(spotIndex.size, 104)
  assert.equal(spots.filter((s) => s.trash).length, 40)
  assert.equal(spots.filter((s) => s.cap).length, 43)
  assert.equal(spots.filter((s) => s.evidence?.total).length, 16)
  assert.equal(spots.filter((s) => s.adjusted).length, 32)
  for (const name of [...Object.keys(zoneEvidence), ...Object.keys(december)]) assert.ok(spotIndex.has(name), name)
  assert.equal(zones.length, spots.filter((s) => s.ap).length)
  for (const s of spots) {
    const row = exp.get(s.name)
    assert.deepEqual([row.ap, row.dp], [s.ap, s.dp], s.name)
    if (s.evidence) assert.ok(source(s.evidence.source).date)
    if (!s.ap) continue
    const z = zones.find((z) => z.name === s.name)
    assert.deepEqual(
      [z.ap, z.dp, z.cap, z.level, z.total],
      [s.ap, s.dp ?? undefined, s.cap, s.level, s.evidence?.total],
      s.name,
    )
  }
  const lab = spotIndex.get('Event Horizon')
  assert.deepEqual(lab.evidence.total, [2570, 870])
  assert.equal(lab.cap, undefined)
  assert.ok(lab.drops.includes('HAN Origin Shard'))
  assert.equal(spotIndex.get('[Dehkia] Gyfin Rhasia Temple (Upper)').party, 3)
  assert.equal(spotIndex.get('Gyfin Rhasia Temple (Upper)').party, 5)
  assert.equal(spotIndex.get('Fortunate Golden Pig Cave').cap, 1490)
  assert.equal(spotIndex.get('Fortunate Golden Pig Cave').ap, 350)
  const ready = filterZones({ sheet: 999, dp: 999 }, 75, [], { ready: true })
  assert.ok(ready.length)
  assert.equal(
    ready.some((s) => !s.dp),
    false,
  )
  for (const [name, cap] of [
    ['Honglim Base', 1080],
    ['Gyfin Rhasia Temple (Underground)', 1595],
    ['[Elvia] Orzekea', 1680],
    ['Jade Starlight Forest', 1760],
  ]) {
    const zone = spotIndex.get(name)
    assert.deepEqual([zone.dp, zone.cap, zone.capRef], [null, cap, 10989], name)
    assert.ok(!ready.some((z) => z.name === name))
  }
})

test('the December trash values fill new drafts without changing manual prices or existing runs', () => {
  for (const [spot, price] of [
    ['Jade Starlight Forest', 131278],
    ['Gyfin Rhasia Temple (Underground)', 60524],
  ]) {
    assert.equal(createDraft({ spot }, 'EU', [], []).price, price)
    const previous = { ...newSession('EU'), spot, price: 200, trash: 200 }
    assert.equal(createDraft({ spot }, 'EU', [previous], []).price, 200)
    assert.equal(createDraft({ spot }, 'EU', [previous], [], () => ({ price: 41 })).price, 41)
    assert.equal(createDraft({ session: previous }, 'EU', [previous], []).price, 200)
  }
})

test('Agris rates point to existing zones and dated sources with unambiguous per-enemy costs', () => {
  assert.equal(Object.keys(agrisGuides).length, 37)
  let groups = 0,
    excluded = 0
  for (const [zone, guide] of Object.entries(agrisGuides)) {
    assert.ok(spotIndex.has(zone), zone)
    assert.ok(source(guide.source).date)
    const names = new Set()
    for (const [cost, ...enemies] of guide.groups) {
      groups++
      if (cost === null) excluded++
      else assert.ok(Number.isInteger(cost) && cost > 0)
      for (const enemy of enemies) {
        assert.ok(enemy && !names.has(enemy), zone + ' ' + enemy)
        names.add(enemy)
      }
    }
  }
  assert.equal(groups, 88)
  assert.equal(excluded, 2)
  assert.deepEqual(agrisGuides['Jade Starlight Forest'].groups[0], [42, 'Okjinsini Winter Keeper'])
  assert.equal(agrisGuides['Event Horizon'].groups[0][0], 27)
})

const plan = { cost: 84, points: 20000, kills: 1000, stack: 4, amount: 0, bonus: 200, price: 131278 }
test('Agris stops at the last whole kill, rounds each stack down, and changes only the bonus portion', () => {
  assert.deepEqual(agrisEstimate(plan), {
    budget: 238,
    covered: 238,
    spent: 19992,
    left: 8,
    base: 4,
    boosted: 12,
    units: 5904,
    extra: 1904,
    total: 775065312,
    gain: 1904 * 131278,
  })
  const gauge = agrisEstimate({ ...plan, amount: 50, stack: 1, kills: 2, bonus: 300 })
  assert.deepEqual([gauge.base, gauge.boosted, gauge.units, gauge.left], [1, 4, 8, 19832])
  assert.equal(agrisEstimate({ ...plan, amount: 100, stack: 1, kills: 2, points: 84 }).units, 6)
  assert.equal(agrisEstimate({ ...plan, points: 83 }).units, 4000)
  assert.equal(agrisEstimate({ ...plan, cost: null }).units, 4000)
  assert.equal(agrisEstimate({ ...plan, cost: 0 }).units, null)
  assert.equal(agrisEstimate({ ...plan, cost: 0, bonus: 0 }).units, 4000)
  assert.equal(agrisEstimate({ ...plan, stack: 0 }).total, null)
  assert.equal(agrisEstimate({ ...plan, price: 0 }).total, null)
  assert.equal(agrisEstimate({ ...plan, kills: 1e7, price: 1e13 }).total, null)
  for (const invalid of [
    { points: -1 },
    { cost: 84.1 },
    { price: Infinity },
    { kills: -1 },
    { stack: NaN },
    { bonus: 150 },
    { amount: 75 },
  ])
    assert.equal(agrisEstimate({ ...plan, ...invalid }), null)
})

test('rate tiers weight time in the selected runs, keep all ties and reject tiny samples per spot', () => {
  const sample = (net, seconds = 3600, spot = 'A', at = 100) => ({
    spot,
    at,
    seconds,
    net,
    mode: 'pve',
    kills: 4,
    trash: 10,
  })
  const list = [
    sample(80),
    sample(90),
    sample(180, 7200),
    sample(100),
    sample(1),
    sample(1e6, 300, 'B'),
    sample(1e6, 200, 'A', 30),
    { ...sample(1e6), mode: 'life' },
  ]
  const before = structuredClone(list)
  const high = zoneStats(list, 'high', 50)
  assert.equal(high.size, 1)
  assert.equal(high.get('A').count, 3)
  assert.equal(high.get('A').available, 5)
  assert.equal(high.get('A').hourly, 92.5)
  assert.equal(high.get('A').trashHourly, 7.5)
  assert.equal(zoneStats(list, 'top', 50).size, 0)
  const more = [...list, ...Array(5).fill(sample(1))]
  assert.equal(zoneStats(more, 'top', 50).get('A').hourly, 100)
  assert.equal(zoneStats(list, 'all', 50).get('A').count, 5)
  assert.deepEqual(list, before)
})
