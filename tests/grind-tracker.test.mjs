import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { register } from 'tsx/esm/api'
import { checkTrackerSources } from '../scripts/tracker-sources.mjs'

test('the offline tracker tables and every artwork file match their recorded sources', checkTrackerSources)

const stop = register()
const { tierPicks, tierClass, asDraft, rankNotes, collection, directoryResults, unlisted } =
  await import('../src/features/grind/tracker/tierPicks.ts')
const { capSpots, capGroups } = await import('../src/features/grind/tracker/apCaps.ts')
const { popularity, series, trendWeeks } = await import('../src/features/grind/tracker/popularity.ts')
const { bestZones, evaluateSpot, bestById, bestItems, defaultBenchmark, tiers, amounts, benchmarkSchema, archiveFor } =
  await import('../src/features/grind/tracker/best.ts')
const { filterBest, readFilters, sortBest, cycle, groups, clearBest } =
  await import('../src/features/grind/tracker/bestFilter.ts')
const { experienceZones, expTime, expShort, expLeft, defaultExp, combatTable } =
  await import('../src/features/grind/tracker/combat.ts')
const { default: experience } = await import('../src/features/grind/tracker/data/experience.json', {
  with: { type: 'json' },
})
const { templates, displayTemplates, importTemplate, dropNames } =
  await import('../src/features/grind/tracker/discovery.ts')
const { customRoute } = await import('../src/features/grind/tracker/locations.ts')
const { definitionSchema } = await import('../src/features/grind/community.ts')
const { bySpotId, dropByKey, lookupItem, spotOrder, trackerClasses, emblem, seasonDrops } =
  await import('../src/features/grind/tracker/locations.ts')
const { priceExpression, unitValue, quoteBook, formulas, sessionValues, observedAt } =
  await import('../src/features/grind/tracker/economy.ts')
const {
  applyLifeLoadout,
  saveLifeLoadout,
  fitsLifeLoadout,
  bindLines,
  entryError,
  resolveEntry,
  startEntry,
  visibleLines,
  rowTotals,
} = await import('../src/features/grind/tracker/entry.ts')
const { displayedBuffs, defaultEventPins, activeEffects, buffMap, rateFor, changeBuff } =
  await import('../src/features/grind/tracker/rate.ts')
const { allRuns, filterRuns, summaryStats } = await import('../src/features/grind/tracker/stats.ts')
const { activityBuckets, previousPeriod, filteredSummary, changeLabel } =
  await import('../src/features/grind/tracker/period.ts')
const { hourTicks, linearTicks } = await import('../src/features/grind/tracker/chartTicks.ts')
const { weekdayHours } = await import('../src/features/grind/tracker/stats.ts')
const { spotAnalytics } = await import('../src/features/grind/tracker/analytics.ts')
const { topDrops, trends, expJourney } = await import('../src/features/grind/tracker/journey.ts')
const { sessionSchema, exportCSV, importCSV, newSession, planJournal, videoLink, totals, toReport } =
  await import('../src/features/grind/session.ts')
const { indexCatalog } = await import('../src/features/grind/dropCatalog.ts')
stop()

const book = quoteBook('EU', [])
const zephyros = bySpotId.get('194')
const euRun = () => startEntry(zephyros, 'EU', {})
function persisted(e, spot = zephyros) {
  return sessionSchema.parse(resolveEntry(e, book, spot))
}
function local(url) {
  assert.ok(url.startsWith('/') && !url.startsWith('//') && existsSync('public' + url), url)
}

test('the five tracker libraries have stable identities, class emblems, and art for every spot and expanded column', () => {
  assert.deepEqual(
    Object.values(spotOrder).map((list) => list.length),
    [104, 71, 5, 12, 27],
  )
  assert.equal(bySpotId.size, 219)
  assert.equal(trackerClasses.length, 32)
  for (const name of trackerClasses) local(emblem(name))
  for (const buff of activeEffects({})) local(buff.image)
  for (const drop of seasonDrops) local(drop.image)
  for (const spot of bySpotId.values()) {
    local(spot.icon)
    local(spot.image)
    const keys = new Set(spot.expanded.map((d) => d.key))
    assert.equal(keys.size, spot.expanded.length, spot.name)
    for (const d of spot.expanded) {
      if (d.name !== 'Green Weapon') local(d.image)
    }
    for (const d of spot.drops) assert.ok(keys.has(d.key), spot.name)
    assert.ok(spotOrder[spot.mode].includes(spot))
  }
})
test('every one of the 997 EU spot and enhancement quotes matches the public tracker readout with no network', () => {
  assert.equal(Object.keys(sessionValues).length, 997)
  for (const [code, value] of Object.entries(sessionValues)) {
    const item = dropByKey.get(code)
    assert.equal(book.priceFor(item).price, value, item.name)
    assert.equal(book.loot(item, 1).channel === 'cost', value < 0, item.name)
  }
  assert.equal(book.priceFor(zephyros.trash).price, 126980)
  assert.equal(book.priceFor(lookupItem('Fairy Powder')).price, 10000)
  assert.equal(book.priceFor(lookupItem('Ancient Relic Crystal Summon Scroll')).price, -810000)
})
test('all 219 expanded runs can be saved, reopened and exported without losing line order or value', () => {
  for (const spot of bySpotId.values()) {
    const entry = startEntry(spot, 'EU', {})
    entry.lines.forEach((l, i) => {
      l.quantity = 1 + i
    })
    entry.expanded = true
    const run = persisted(entry, spot)
    assert.equal(entryError(entry, run), '', spot.name)
    assert.equal(totals(run).unpriced, 0, spot.name)
    const edited = startEntry(spot, 'EU', { session: run })
    assert.deepEqual(totals(persisted(edited, spot)), totals(run), spot.name)
    assert.equal(visibleLines(edited, spot).length, spot.expanded.length)
    const imported = importCSV(exportCSV([run]), 'EU', [])
    assert.deepEqual(imported.errors, [], spot.name)
    assert.equal(imported.sessions[0].tracker.spotId, spot.id)
    assert.deepEqual(imported.sessions[0].loot, JSON.parse(JSON.stringify(run.loot)), spot.name)
  }
})
test('signed-in example duration scales silver and trash with whole-silver rounding, including minutes', () => {
  const e = euRun()
  e.run.seconds = 65 * 60
  e.lines[0].quantity = 20600
  // The sample table is horizontally clipped. Supply its remaining net proceeds directly.
  e.run.silver = 3245785851 - 20600 * 126980
  const r = persisted(e)
  assert.equal(totals(r).net, 3245785851)
  assert.equal(Math.round(totals(r).hourly), 2996110016)
  assert.equal(Math.round(totals(r).trashHourly), 19015)
  assert.equal(summaryStats([r]).total.net, 3245785851)
  const view = spotAnalytics(zephyros, [r], rowTotals([r], zephyros).columns)
  assert.equal(Math.round(view.list[0].perHour), 19015)
  assert.equal(view.trash, 20600)
})
test('custom prices and tax overrides revalue a run on request while retaining its private record and any kept goods', () => {
  const e = euRun()
  e.lines[1].quantity = 2
  e.lines[2].quantity = 5
  e.lines[2].manual = { channel: 'keep' }
  const run = persisted(e)
  const before = JSON.stringify(run)
  const custom = quoteBook('EU', [
    {
      id: 16001,
      key: 'rule',
      item: 'Black Stone',
      price: 50000,
      tax: false,
      enabled: true,
      kind: 'manual',
      updatedAt: observedAt,
    },
  ])
  const projected = custom.current(run, zephyros)
  assert.equal(totals(projected).net, 100000)
  assert.equal(projected.loot[1].channel, 'keep')
  assert.equal(JSON.stringify(run), before)
  assert.equal(quoteBook('NA', []).current(run, zephyros), run)
  assert.equal(custom.priceFor(lookupItem('Black Stone'), true).price, 129000)
  const taxOnly = quoteBook('EU', [
    {
      id: 16001,
      key: 'rule',
      item: 'Black Stone',
      price: 1,
      tax: false,
      taxOnly: true,
      enabled: true,
      kind: 'manual',
      updatedAt: observedAt,
    },
  ])
  assert.equal(taxOnly.priceFor(lookupItem('Black Stone')).price, 129000)
  assert.equal(taxOnly.priceFor(lookupItem('Black Stone')).tax, false)
})
test('regional market quotes keep concrete IDs, correct enhancement stages and negative consumption costs', () => {
  const medicine = lookupItem('Miraculous Herbal Medicine')
  const live = indexCatalog({
    source: 'Market',
    asOf: observedAt + 500,
    data: [{ id: medicine.marketId, name: medicine.name, basePrice: 182000000 }],
  })
  const costBook = quoteBook('EU', [], live)
  assert.equal(costBook.priceFor(medicine).price, -182000000)
  assert.equal(costBook.loot(medicine, 1).channel, 'cost')
  const item = lookupItem('Black Stone'),
    cost = lookupItem('Energy Potion (Extra Large)')
  const market = indexCatalog({
    source: 'Market',
    asOf: observedAt + 500,
    data: [
      { id: item.marketId, name: item.name, basePrice: 110000 },
      { id: cost.marketId, name: cost.name, basePrice: 500000 },
    ],
  })
  const ring = zephyros.expanded.find((d) => d.name === '+2 Deboreka Ring')
  const next = quoteBook(
    'EU',
    [],
    market,
    new Map([[ring.marketId + ':2', { price: 800000000, asOf: observedAt + 500, source: 'Variant' }]]),
  )
  assert.equal(next.priceFor(item).price, 110000)
  assert.equal(next.priceFor(ring).price, 800000000)
  assert.equal(next.loot(ring, 1).id, 0)
  assert.equal(next.priceFor(cost).price, -500000)
  assert.equal(next.loot(cost, 1).channel, 'cost')
  assert.equal(quoteBook('NA', []).priceFor(item).source, 'Unpriced')
})
test('published expressions use bounded, precedence-aware arithmetic with no evaluation of arbitrary input', () => {
  assert.equal(Object.keys(formulas).length, 72)
  for (const [key, [, tokens]] of Object.entries(formulas)) {
    const values = new Map(tokens.filter((t) => typeof t !== 'string').map(([key, v]) => [key, unitValue(v)]))
    assert.ok(Number.isFinite(priceExpression(tokens, (id) => values.get(id))), key)
  }
  assert.equal(
    priceExpression(['2', '+', '3', '×', 'max(', '4', ',', '5', ')'], () => 0),
    17,
  )
  assert.equal(
    priceExpression(['7', '÷', '0'], () => 0),
    undefined,
  )
  assert.equal(
    priceExpression(['unknown(', '100', ')'], () => 0),
    undefined,
  )
  assert.equal(
    priceExpression([['gone', '20M']], () => undefined),
    undefined,
  )
  assert.equal(unitValue('2.51B'), 2510000000)
})
test('buff families, seasonal columns, class filters, Agris and notes stay independent of recorded quantities', () => {
  let ids = changeBuff(['scroll1'], buffMap.get('scroll2'))
  ids = changeBuff(changeBuff(ids, buffMap.get('tent1')), buffMap.get('tent5'))
  assert.deepEqual(ids, ['scroll2', 'tent5'])
  const e = startEntry(zephyros, 'EU', {}, true)
  assert.equal(visibleLines(e, zephyros).length, 22)
  assert.equal(rateFor(e.run.tracker, false).rate, 112.5)
  e.run.tracker = { ...e.run.tracker, agrisOn: true, buffs: ids, additionalRate: 137.5 }
  e.lines[0].quantity = 100
  e.run.className = 'Ranger'
  e.run.notes = 'Test harvest'
  const row = persisted(e),
    filter = {
      ...allRuns(),
      include: ['tent5'],
      exclude: ['scroll1'],
      classes: ['Ranger'],
      agris: 'with',
      note: 'harv',
    }
  assert.equal(row.dropRate, 300)
  assert.equal(row.tracker.amount, 400)
  assert.equal(row.trash, 100)
  assert.deepEqual(filterRuns([row], filter), [row])
  assert.deepEqual(filterRuns([row], { ...filter, exclude: ['scroll2'] }), [])
  assert.deepEqual(filterRuns([row], { ...filter, include: ['scroll1'], on: false }), [row])
})
test('private character names, presets, notes and video links stay out of public reports and round-trip in CSV', () => {
  const e = euRun()
  Object.assign(e.run.tracker, {
    video: 'https://youtu.be/example',
    gearId: 'abc',
    crystalId: 'example',
    gearName: 'Private equipment',
    crystals: [15720, -44],
  })
  e.run.notes = 'Private\n=1'
  e.run.character = 'Private Ranger'
  const row = persisted(e)
  assert.ok(!JSON.stringify(toReport(row)).includes('Private'))
  assert.ok(!('tracker' in toReport(row)))
  assert.deepEqual(importCSV(exportCSV([row]), 'EU', []).sessions[0].tracker, JSON.parse(JSON.stringify(row.tracker)))
  assert.equal(videoLink('https://youtube.com.example.org/test'), undefined)
  assert.equal(videoLink('https://youtube.com@evil.example/test'), undefined)
  assert.equal(videoLink('javascript:alert(1)'), undefined)
  assert.ok(videoLink('https://www.twitch.tv/videos/12'))
})
test('legacy split stacks and duplicated spot columns survive editing, duplication and batch deletion', () => {
  const r = newSession('EU')
  r.spot = zephyros.name
  r.loot = ['keep', 'vendor', 'market'].map((channel, i) => ({
    channel,
    quantity: i + 1,
    item: 'Black Stone',
    price: 10 + i,
    id: 16001,
  }))
  const draft = startEntry(zephyros, 'EU', { session: r, duplicate: true })
  const copy = persisted(draft)
  assert.notEqual(copy.id, r.id)
  assert.deepEqual(copy.loot, r.loot)
  const result = planJournal([[r], [copy], [], []], [], [r.id, copy.id])
  assert.ok(result.ok)
  assert.equal(result.parts.flat().length, 0)
  const spot = bySpotId.get('58')
  const repeated = bindLines(spot).find((l) => l.drop.key.endsWith('_2'))
  assert.ok(repeated)
})
test('old and extra drops keep separate names, sale rounding and charges in spot history and analytics', () => {
  const run = persisted(euRun())
  run.loot = [
    { item: 'Black Stone', id: 16001, quantity: 3, price: 37, channel: 'market' },
    { item: 'Black Stone', id: 16001, quantity: 1, price: 31, channel: 'market' },
    { item: 'Black Stone', id: 16001, quantity: 10, price: 125, channel: 'keep' },
    { item: 'Event voucher', id: 0, quantity: 23, price: 100, channel: 'vendor' },
    { item: 'Event voucher', id: 0, quantity: 31, price: 80, channel: 'vendor' },
    { item: 'Supply kit', id: 0, quantity: 1, price: 1951, channel: 'cost' },
  ]
  const next = { ...run, id: 'other-session', loot: [...run.loot].reverse() }
  const original = JSON.stringify(run)
  const { entries, columns, extras, extraKeys } = rowTotals([run, next], zephyros)
  assert.equal(columns.length, zephyros.drops.length + 2)
  assert.equal(extraKeys.size, 2)
  for (const entry of entries) {
    assert.equal(entry.quantities.get(lookupItem('Black Stone').key), 14)
    assert.deepEqual(
      extras
        .get(entry.run.id)
        .map((r) => [r.drop.name, r.quantity, r.value])
        .sort(),
      [
        ['Event voucher', 54, 4780],
        ['Supply kit', 1, -1951],
      ],
    )
  }
  const { list } = spotAnalytics(zephyros, [run, next], columns)
  assert.equal(
    list.reduce((n, x) => n + x.value, 0),
    2 * totals(run).net,
  )
  assert.equal(list.find((x) => x.drop.name === 'Black Stone').quantity, 28)
  assert.equal(JSON.stringify(run), original)
  const dup = bySpotId.get('58')
  const e = startEntry(dup, 'EU', {})
  const second = e.lines.find((l) => l.drop.key.endsWith('_2'))
  const first = e.lines.find((l) => l.drop.name === second.drop.name && l !== second)
  first.quantity = 4
  second.quantity = 6
  const report = rowTotals([persisted(e, dup)], dup)
  assert.equal(report.entries[0].quantities.get(first.drop.key), 4)
  assert.equal(report.entries[0].quantities.get(second.drop.key), 6)
  assert.equal(report.extras.size, 0)
})
test('rolling median, EXP pace and pretax drops use recorded playtime and actual batches', () => {
  const rows = [8, 1, 6, 2, 9, 10].map((n, i) => {
    const e = euRun()
    e.run.silver = n * 1000
    e.run.date += i * 86400000
    e.run.exp = 0.5
    e.run.level = 62
    e.lines[1].quantity = 1
    return persisted(e)
  })
  const baseline = totals(rows[0]).net - 8000
  const data = summaryStats(rows.toReversed())
  assert.equal(trends(data)[0].series.at(-1).silver, baseline + 6000)
  assert.equal(topDrops(rows, [], book)[0].total, 6 * 129000)
  assert.equal(expJourney(rows)[0].value, 7262639948 * 0.005)
  assert.equal(expJourney(rows, true)[0].value, 0.5)
})
test('every one of the public templates can be saved and reopened with its complete ordered list of drops', () => {
  assert.equal(templates.length, 714)
  assert.equal(new Set(templates.map((row) => row.key)).size, 714)
  let longest = 0
  for (const row of templates) {
    longest = Math.max(longest, row.items.length)
    const result = importTemplate([], 'EU', row)
    assert.ok(result.ok, row.name)
    const spot = customRoute(result.item)
    assert.deepEqual(
      spot.drops.map((i) => i.key),
      row.items.map((i) => i.key),
      row.name,
    )
    assert.deepEqual(result.item.drops, dropNames(row.items))
    assert.equal(result.item.sourceId, row.key)
    const publication = definitionSchema.parse(result.item)
    assert.ok(!('trackerColumns' in publication) && !('sourceId' in publication))
    assert.ok(!importTemplate(result.spots, 'EU', row).ok)
  }
  assert.ok(longest >= 60)
})
test('Discover order is stable, the five orders cover the same rows, combined filters require every item', () => {
  const top = ['Basalt mining', 'Sniper Hunting Region (LoML)', 'ยิงหมูยิงหมี', 'Sensitive Coral Stoneback Crab', '2400']
  for (const [i, sort] of ['Popular', 'Downloads', 'Hours', 'Newest', 'Name'].entries()) {
    const data = displayTemplates(templates, '', [], '', sort)
    assert.equal(data.result[0].name, top[i])
    assert.equal(data.counts.get(''), 714)
    assert.equal(data.counts.get('MEAT SPOTS'), 179)
  }
  const filters = ['Ancient Spirit Dust', 'Black Stone'].map((n) => lookupItem(n).key)
  const single = displayTemplates(templates, '', filters.slice(0, 1), '', 'Popular')
  assert.equal(single.result.length, 545)
  const combined = displayTemplates(templates, '', filters, '', 'Popular')
  assert.equal(combined.result.length, 21)
  assert.equal(combined.counts.get('MEAT SPOTS'), 7)
  assert.equal(combined.counts.get('TANNING SPOTS'), 5)
  assert.equal(combined.counts.get('HUNTING SPOTS'), 1)
})
test('normal-monster averages reproduce all published default hourly totals and ranges', () => {
  assert.equal(experienceZones.length, 74)
  assert.equal(experienceZones.flatMap((z) => z.monsters).length, 571)
  assert.equal(Object.keys(experience.levels).length, 23)
  const list = combatTable(defaultExp)
  for (const [id, , median, hourly, highKills, low, high] of experience.observations) {
    const row = list.find((r) => r.id === id)
    assert.equal(row.kills, median)
    assert.equal(Math.round(row.hourly), hourly, row.spot.name)
    assert.equal(Math.round(row.average * 10000), highKills, row.spot.name)
    assert.equal(expShort(row.average * row.low), expShort(low))
    assert.equal(expShort(row.average * row.high), expShort(high))
    for (const monster of row.monsters) assert.ok(existsSync('public' + (monster.image || row.spot.icon)))
  }
  assert.equal(list[0].maxBuff, 634)
  assert.equal(expTime(list[0].minutes), '26h 21m')
  assert.equal(expTime(list.at(-1).minutes), '1,283h 53m')
})
test('Combat EXP filters, solo pace, individual monster caps and incomplete levels', () => {
  assert.equal(combatTable({ ...defaultExp, ap: 2000, dp: 500 }).length, 52)
  const first = (s) => combatTable({ ...defaultExp, ...s }).find((r) => r.id === '218')
  assert.ok(first({ ap: 2550, dp: 820 }))
  assert.equal(first({ ap: 2549 }), undefined)
  assert.equal(first({ dp: 819 }), undefined)
  assert.equal(Math.round(first({ bonus: 650 }).average), 1449259)
  assert.equal(first({ level: 55 }).pct.toFixed(2), '2832.00')
  assert.equal(first({ level: 55 }).maxBuff, 0)
  assert.equal(expTime(first({ progress: 50 }).minutes), '13h 11m')
  assert.equal(expLeft({ ...defaultExp, progress: 100 }), 0)
  assert.equal(first({ level: 52 }).maxBuff, undefined)
  assert.equal(expLeft({ ...defaultExp, level: 52 }), undefined)
  assert.equal(expShort(first({ kills: { 218: 10000 } }).hourly), '1.95B')
  assert.equal(first({ kills: { 218: 0 } }).custom, false)
})
test('all 2,256 combinations of benchmark tier and loot amount preserve observed silver and trash', () => {
  assert.equal(bestZones.length, 94)
  assert.equal(bestItems.length, 410)
  let count = 0,
    weeks = 0
  for (const zone of bestZones) {
    assert.ok(zone.spot && zone.tags.MobTypes[0])
    assert.ok(zone.spot.drops[0].key === zone.drops.find((d) => d[0] === zone.spot.drops[0].key)?.[0])
    for (const [j, tier] of tiers.entries())
      for (const [i, amount] of amounts.entries()) {
        const row = evaluateSpot(zone, { ...defaultBenchmark, tier, amount }, book)
        assert.deepEqual([row.trash, row.total], zone.amounts[j][i], zone.spot.name)
        assert.ok(
          row.list.every((v) => Number.isFinite(v.value) && Number.isFinite(v.price) && Number.isFinite(v.rate)),
        )
        assert.equal(row.list.filter((line) => line.isTrash).length, 1)
        count++
      }
    for (const p of zone.archives) {
      const row = evaluateSpot(zone, defaultBenchmark, book, p)
      assert.deepEqual([row.hours, row.trash, row.total], p.slice(2, 5))
      weeks++
    }
  }
  assert.equal(count, 2256)
  assert.equal(weeks, 188)
  const z = bestById.get('194')
  assert.deepEqual(archiveFor(z, '2026-12-24', '2026-12-31').slice(2, 5), [1410, 15280, 2723704741])
  const rate = evaluateSpot(z, defaultBenchmark, book).list.find((t) => t.item.name === 'Essence of Dawn').rate
  assert.equal(rate, 2.797356)
})
test('weekly archives distinguish measured loot, a confirmed empty week and dates without readings', () => {
  let empty = 0
  for (const zone of bestZones) {
    for (const [start, end] of [
      ['2026-12-17', '2026-12-24'],
      ['2026-12-24', '2026-12-31'],
    ]) {
      const window = archiveFor(zone, start, end)
      assert.ok(window, zone.spot.name)
      const row = evaluateSpot(zone, { ...defaultBenchmark, archive: true }, book, window)
      if (!window[5].length) {
        empty++
        for (const tier of tiers) {
          const adjusted = evaluateSpot(
            zone,
            { ...defaultBenchmark, personal: { [zone.id + '-100']: 33333 }, tier },
            book,
            window,
          )
          assert.deepEqual(
            [adjusted.total, adjusted.trash, adjusted.high, adjusted.top, adjusted.list.length],
            [0, 0, 0, 0, 0],
          )
        }
      } else {
        assert.ok(row.list.some((line) => line.isTrash))
        assert.ok(Math.abs(window[4] - window[5].reduce((n, line) => n + line[2], 0)) <= 30, zone.spot.name)
        assert.ok(row.list.every((line) => Number.isFinite(line.price) && Number.isFinite(line.quantity)))
      }
    }
  }
  assert.equal(empty, 21)
  const orcs = bestById.get('17')
  assert.equal(archiveFor(orcs, '2026-11-05', '2026-11-12'), undefined)
  const latest = archiveFor(orcs, '2026-12-24', '2026-12-31')
  assert.deepEqual(latest.slice(2, 5), [10, 15769, 481978253])
  const result = evaluateSpot(orcs, defaultBenchmark, book, latest)
  assert.equal(result.list.find((line) => line.item.name === 'Black Stone').price, 131000)
  assert.equal(result.list.find((line) => line.isTrash).price, 18500)
  assert.deepEqual(archiveFor(bestById.get('199'), '2026-12-24', '2026-12-31').slice(2, 5), [58, 11435, 1401928725])
})
test('amount only changes trash, rate only changes other drops, personal pace only affects its selected amount in average tier', () => {
  const z = bestById.get('194')
  const row = (opts) => evaluateSpot(z, { ...defaultBenchmark, ...opts }, book)
  const base = row({})
  const personal = { '194-100': 30728 }
  assert.ok(benchmarkSchema.safeParse({ ...defaultBenchmark, personal }).success)
  assert.equal(row({ personal }).total, base.total * 2)
  assert.equal(row({ personal, tier: 'high' }).total, row({ tier: 'high' }).total)
  assert.equal(row({ personal, amount: 50 }).total, row({ amount: 50 }).total)
  const more = row({ amount: 400 }),
    bonus = row({ rate: 300 })
  assert.equal(more.trash, 34084)
  assert.equal(bonus.trash, base.trash)
  for (const [i, drop] of base.list.entries()) {
    assert.equal(bonus.list[i].value, drop.value * (drop.isTrash ? 1 : 2))
    if (!drop.isTrash) assert.equal(more.list[i].value, drop.value)
  }
  const fixed = bestById.get('149')
  assert.equal(evaluateSpot(fixed, { ...defaultBenchmark, amount: 500, rate: 300 }, book).total, fixed.amounts[0][2][1])
  const edited = quoteBook('EU', [
    { kind: 'manual', key: 'test', id: 0, item: 'Hardened Lava Chunk', price: 1, enabled: true, updatedAt: Date.now() },
  ])
  const updated = evaluateSpot(z, defaultBenchmark, edited)
  assert.equal(updated.total, 2741937372 - 1950869928 + 15364)
  assert.equal(updated.list.find((v) => v.isTrash).price, 1)
})
test('public spot filter relationships, URL sharing and sorting match observed tables', () => {
  const list = bestZones.map((z) => evaluateSpot(z, defaultBenchmark, book))
  const filtered = (search) => filterBest(list, readFilters(new URLSearchParams(search)))
  for (const [params, count] of [
    ['incCcEffects=knockdown', 40],
    ['incCcEffects=knockdown,stun', 62],
    ['incSpecials=marni-realm&incCcEffects=knockdown', 56],
    ['exSpecials=marni-realm', 38],
    ['incItems=820979_0', 10],
    ['incItems=820979_0,12094_0', 15],
    ['incItems=820979_0,12094_0&incCategories=1', 4],
    ['maxAp=1800&maxDp=660', 76],
    ['incCategories=1&maxAp=1800&maxDp=660', 3],
    ['searchTerm=castle', 7],
  ]) {
    assert.equal(filtered(params).length, count, params)
  }
  const initial = new URLSearchParams('tier=top')
  const tag = groups.Specials[0]
  const a = cycle(initial, tag),
    b = cycle(a, tag)
  assert.equal(filtered(a).length, 56)
  assert.equal(filtered(b).length, 38)
  assert.equal(cycle(b, tag).toString(), 'tier=top')
  assert.equal(clearBest(b).toString(), 'tier=top')
  assert.equal(sortBest(list, 'silverPerHour', false)[0].zone.id, '218')
  assert.equal(sortBest(list, 'cap', true)[0].zone.spot.ap, 213)
})
test('all AP-cap links resolve to a benchmark or to an unrated zone, including the ten Black Shrine bosses', () => {
  assert.equal(capSpots.length, 105)
  assert.equal(new Set(capSpots.map((s) => s.id)).size, 105)
  assert.ok(capSpots.every((s) => s.id && s.label && s.initial < s.cap && s.carry > 0))
  assert.equal(capSpots.filter((s) => !s.spot).length, 10)
  assert.equal(capSpots.filter((s) => bestById.has(s.id)).length, 94)
  assert.equal(capGroups('', 'Region', false, []).length, 12)
  const group = (key, desc) => capGroups('', key, desc, []).flatMap(([, a]) => a)
  assert.deepEqual(group('Region', false), capSpots)
  assert.deepEqual(
    group('Region', true)
      .slice(0, 4)
      .map((s) => s.id),
    ['218', '216', '217', '215'],
  )
  assert.deepEqual(group('Name', true), group('Name', false).reverse())
  const descending = group('Softcap', true)
  assert.ok(descending.every((z, i) => !i || z.cap <= descending[i - 1].cap))
  assert.deepEqual(
    descending.slice(-3).map((s) => s.id),
    ['82', '83', '84'],
  )
  assert.deepEqual(capGroups('forest', 'Softcap', true, ['Ash Forest']), capGroups('forest', 'Softcap', true, []))
  const [stars, others] = capGroups('forest', 'Name', true, ['Ash Forest'])
  assert.equal(stars[0], 'Favorites')
  assert.equal(stars[1].length, 1)
  assert.equal(others[1].length, 9)
  assert.ok(!others[1].includes(stars[1][0]))
  assert.deepEqual(capGroups('Edania', 'Region', true, []), [])
})

test('class percentages use specialization samples separately from the weekly and monthly gear counts', () => {
  assert.equal(series.length, 58)
  assert.equal(trendWeeks.length, 52)
  assert.equal(new Set(trendWeeks.map((r) => r.week)).size, 52)
  assert.equal(trendWeeks.flatMap((r) => series.map((s) => r[s.key])).filter((x) => x != null).length, 2934)
  for (const week of trendWeeks)
    assert.ok(Math.abs(100 - series.reduce((acc, s) => acc + (week[s.key] ?? 0), 0)) < 0.25)
  for (const [data, n, gear, first, leader] of [
    [popularity.month, 85560, 101359, 'Witch', '8.70%'],
    [popularity.week, 35568, 43179, 'Agent', '13.5%'],
  ]) {
    assert.equal(data.total, n)
    assert.equal(data.samples, gear)
    assert.equal(data.awak + data.succ, n)
    assert.equal(data.splits.length, 26)
    assert.equal(data.ranked.length, 58)
    assert.equal(data.ranked[0].name, first)
    assert.equal(data.ranked[0].rate, leader)
    assert.ok(
      data.ranked.every((r, i) => trackerClasses.includes(r.name) && (!i || r.count <= data.ranked[i - 1].count)),
    )
  }
  assert.equal(popularity.week.ranked[0].delta, null)
  assert.equal(popularity.month.splits[0].awak, 7444)
  assert.equal(popularity.month.splits[0].succ, 1938)
})
test('each featured PvE tier list carries its placements and class notes into a valid private draft', () => {
  assert.equal(tierPicks.length, 8)
  assert.equal(new Set(tierPicks.map((p) => p.slug)).size, 8)
  assert.deepEqual(
    tierPicks.map((p) => rankNotes(p).length),
    [57, 50, 19, 0, 56, 1, 0, 14],
  )
  for (const pick of tierPicks) {
    const copy = asDraft(pick)
    assert.equal(copy.title, pick.title)
    assert.ok(copy.about.includes(pick.author))
    const ids = pick.ranks.flatMap((r) => r.ids)
    assert.equal(new Set(ids).size, 57)
    assert.deepEqual(ids.slice(0, 3), pick.preview)
    assert.deepEqual(
      copy.rows.flatMap((r) => r.slots),
      ids.map((k) => tierClass(k).slot),
    )
    for (const key of ids) {
      const { slot, icon, portrait } = tierClass(key)
      assert.ok(existsSync('public' + icon) && existsSync('public' + portrait))
      assert.equal(copy.notes[slot], pick.notes[key])
    }
  }
  assert.equal(tierClass('17_asc').slot, 'Shai · Talent')
  assert.ok(existsSync('public' + tierClass('35_awak').icon))
})
test('the full tier directory preserves placements, intersecting filters and all five orders', () => {
  const by = (query) => directoryResults(new URLSearchParams(query))
  assert.equal(collection.length, 19)
  assert.equal(new Set(collection.map((entry) => entry.slug)).size, 19)
  assert.deepEqual(
    by('').categories.map((opt) => opt.count),
    [19, 13, 2, 4],
  )
  assert.deepEqual(
    by('').periods.map((opt) => opt.count),
    [19, 2, 9],
  )
  for (const [sort, first] of Object.entries({
    popular: 'netherax-bugcat-endgame-pve',
    likes: 'netherax-bugcat-endgame-pve',
    views: 'choice-best-pve-classes-in-bdo-by-choice',
    updated: 'choice-best-pve-classes-in-bdo-by-choice',
    newest: 'netherax-aoe',
  })) {
    const { results } = by({ sort })
    assert.equal(results[0].slug, first)
    assert.deepEqual(new Set(results), new Set(collection))
  }
  assert.equal(by({ topClass: '7' }).results.length, 8)
  assert.equal(by({ topClass: '7', updated: 90 }).results.length, 5)
  assert.equal(by({ topClass: '0' }).results.length, 3)
  assert.equal(by({ searchTerm: '  NeTher  ' }).results.length, 5)
  assert.equal(by({ category: 'other', topClass: 31 }).results.length, 0)
  for (const entry of collection) {
    const copy = asDraft(entry)
    const placed = entry.ranks.flatMap((row) => row.ids)
    assert.equal(new Set([...placed, ...unlisted(entry)]).size, 58)
    assert.deepEqual(
      copy.rows.flatMap((row) => row.slots),
      placed.map((k) => tierClass(k).slot),
    )
    assert.equal(Object.keys(copy.notes).length, rankNotes(entry).length)
    assert.ok(placed.every((k) => existsSync('public' + tierClass(k).portrait)))
  }
})
test('date comparisons use the same local calendar span and filters for both periods', () => {
  const now = +new Date(2026, 2, 31, 9)
  const filter = { ...allRuns(), days: 7, classes: ['Ranger'] }
  assert.deepEqual(previousPeriod(filter, now), { ...filter, days: 'custom', from: '2026-03-16', until: '2026-03-23' })
  assert.equal(previousPeriod(allRuns()), undefined)
  assert.equal(previousPeriod({ ...filter, on: false }), undefined)
  const range = { ...filter, days: 'custom', from: '2026-01-01', until: '2026-01-31' }
  assert.deepEqual(previousPeriod(range), { ...range, from: '2025-12-01', until: '2025-12-31' })
  const rows = [16, 22, 23, 24, 25, 30, 31].map((day, i) => ({
    ...euRun().run,
    date: +new Date(2026, 2, day, 13),
    silver: 1000 * (i + 1),
    className: day === 22 ? 'Woosa' : 'Ranger',
  }))
  const { total, previous, days } = filteredSummary(rows, filter, now)
  assert.equal(total.count, 4)
  assert.equal(total.net, 22000)
  assert.equal(previous.net, 4000)
  assert.equal(previous.count, 2)
  const bars = activityBuckets(days)
  assert.equal(bars.length, 8)
  assert.equal(bars[2].net, 0)
  assert.equal(bars.at(-1).cumulative, total.net)
  assert.equal(
    bars.reduce((sum, b) => sum + b.active, 0),
    4,
  )
  assert.equal(changeLabel(474, 500), '-5.2%')
  assert.equal(changeLabel(100, 50), '+100%')
  assert.equal(changeLabel(100, 0), '')
  assert.equal(changeLabel(50, -100), '+150%')
  assert.equal(changeLabel(123, 123), '0%')
})
test('weekly and monthly charts fill gaps, respect Mondays, and keep a weighted hourly rate', () => {
  const make = (iso, seconds, silver) => ({ ...euRun().run, date: Date.parse(iso + 'T12:00'), seconds, silver })
  const rows = [make('2026-09-08', 3600, 100), make('2026-12-28', 1800, 35), make('2026-12-30', 5400, 165)]
  const days = summaryStats(rows).days
  const weeks = activityBuckets(days)
  assert.equal(weeks.length, 17)
  assert.deepEqual(
    weeks.map((b) => b.active),
    [1, ...Array(15).fill(0), 2],
  )
  assert.equal(weeks[0].day, '2026-09-07')
  assert.equal(weeks.at(-1).hourly, 100)
  assert.equal(weeks.at(-1).until, '2027-01-03')
  const years = activityBuckets(summaryStats([make('2021-12-25', 1800, 70), ...rows]).days)
  assert.equal(years.length, 61)
  assert.equal(years[0].day, '2021-12-01')
  assert.equal(years.at(-1).cumulative, 370)
  const grid = weekdayHours([{ ...rows[0], date: Date.parse('2026-12-30T23:30'), seconds: 7200 }])
  assert.equal(grid[2][23], 0.5)
  assert.equal(grid[3][0], 1)
  assert.equal(grid[3][1], 0.5)
})
test('very short runs still earn silver, but a long-run comparison uses quartiles and 10–90 percentile whiskers', () => {
  const spot = bySpotId.get('194')
  const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n, i) => ({
    ...euRun().run,
    date: Date.parse('2026-12-01T10:00') + i * 3600000,
    seconds: 3600,
    silver: n * 1000,
  }))
  const short = { ...euRun().run, seconds: 480, silver: 1000000 }
  const data = summaryStats([...rows, short])
  assert.equal(data.total.count, 12)
  assert.equal(data.total.net, 1066000)
  const r = data.spots[0]
  assert.equal(r.label, spot.name)
  assert.equal(r.paceCount, 11)
  assert.deepEqual([r.p10, r.q1, r.median, r.q3, r.p90], [2000, 3500, 6000, 8500, 10000])
  assert.equal(trends(data)[0].series.length, 11)
  assert.equal(trends(summaryStats(rows.slice(0, 4))).length, 0)
  assert.equal(summaryStats([short]).spots[0].median, 7500000)
  assert.equal(summaryStats([{ ...short, seconds: 600 }]).spots[0].paceCount, 1)
  assert.equal(hourTicks([0.09, 53]).scale, 'log')
  assert.equal(hourTicks([88.7]).scale, 'linear')
  assert.deepEqual(linearTicks(0, 394e9), [0, 100e9, 200e9, 300e9, 400e9])
  assert.ok(linearTicks(-450, 60)[0] <= -450)
})
test('caps apply to drop rate only and the new Agris amount combines with both gauges and the coin', () => {
  const example = {
    baseRate: 12.5,
    buffs: ['scroll2', 'tent5', 'fox', 'security', 'kama', 'girin', 'night', 'generous', 'scrollJ'],
    ecology: 30,
    fame: true,
  }
  const basic = rateFor(example, false)
  assert.equal(basic.rate, 300)
  assert.equal(basic.amount, 100)
  const boosted = rateFor({ ...example, buffs: [...example.buffs, 'coin', 'arsha', 'earth'], node: 20 }, true)
  assert.equal(boosted.rate, 380)
  assert.equal(boosted.amount, 500)
  assert.equal(rateFor({ ...example, buffs: [...example.buffs, 'earth', 'arsha', 'castle'], node: 20 }, true).rate, 400)
  assert.equal(rateFor({ buffs: ['night', 'security', 'fortuna'] }, false).rate, 25)
  assert.equal(rateFor({ buffs: ['scrollJ', 'supreme'] }, false).rate, 150)
  assert.equal(rateFor({ crystalRate: 10, buffs: ['girin'] }, false).rate, 10)
  assert.deepEqual(changeBuff(['arsha', 'generous', 'supreme'], buffMap.get('anonymous')), [
    'generous',
    'supreme',
    'anonymous',
  ])
  assert.deepEqual(changeBuff(['generous'], buffMap.get('fortuna')), ['fortuna'])
  assert.deepEqual(changeBuff(['supreme'], buffMap.get('scrollJ')), ['scrollJ'])
  const run = persisted(euRun())
  run.tracker.buffs.push('retired')
  run.dropRate = 271.5
  const e = startEntry(zephyros, 'EU', { session: run })
  e.run.notes = 'Only change the note'
  assert.equal(persisted(e).dropRate, 271.5)
})
test('unpinning keeps selected extras and saved custom effects independent of settings', () => {
  const stored = { id: 'local-1', name: 'Bonus', rate: 25, amount: 0 }
  const custom = { ...stored, name: 'My bonus', rate: 32 }
  const meta = { buffs: ['local-1', 'gm1'], customBuffs: [custom] }
  const pins = { custom: [stored], pins: [...defaultEventPins, stored.id] }
  const newChoices = displayedBuffs({}, pins)
  assert.equal(newChoices.find((item) => item.id === stored.id).rate, 25)
  assert.equal(newChoices.filter((b) => b.extra).length, 11)
  const visible = displayedBuffs(meta, pins)
  assert.equal(visible.find((item) => item.id === stored.id).rate, 32)
  const minimal = displayedBuffs(meta, { pins: [], custom: [] })
  assert.deepEqual(
    minimal.filter((b) => b.extra).map((b) => b.id),
    ['gm1', 'local-1'],
  )
  assert.equal(rateFor(meta, false).rate, 34.5)
})
test('life presets reuse a named equipment snapshot without leaking loot or changing a timed session', () => {
  const spot = bySpotId.get('118')
  const e = startEntry(spot, 'EU', {})
  Object.assign(e.run, {
    character: 'Test',
    className: 'Ranger',
    seconds: 3660,
    mastery: 1785,
    energy: 525,
    notes: 'Do not copy',
  })
  Object.assign(e.run.tracker, {
    gearId: 'p1',
    gearName: 'Lifeskill',
    crystalId: 's1',
    crystals: [15736],
    video: 'https://youtu.be/example',
  })
  e.lines[0].quantity = 14
  e.lines.push({ drop: lookupItem('Caphras Stone'), quantity: 9, extra: true })
  const l = saveLifeLoadout(e, persisted(e, spot), 'Ocean')
  assert.ok(!JSON.stringify(l).includes('Do not copy'))
  assert.ok(!JSON.stringify(l).includes('youtu'))
  assert.ok(!fitsLifeLoadout(startEntry(spot, 'NA', {}).run, l))
  assert.ok(!fitsLifeLoadout(startEntry(bySpotId.get('93'), 'EU', {}).run, l))
  const fresh = startEntry(spot, 'EU', { seconds: 61 })
  fresh.lines[0].quantity = 4
  const next = applyLifeLoadout(fresh, l, true)
  assert.equal(next.run.seconds, 61)
  assert.equal(applyLifeLoadout(fresh, l).run.seconds, 3660)
  assert.equal(next.run.mastery, 1785)
  assert.equal(next.run.tracker.gearName, 'Lifeskill')
  assert.deepEqual(next.run.tracker.crystals, [15736])
  assert.equal(next.run.energy, 0)
  assert.equal(next.lines[0].quantity, 4)
  assert.equal(next.lines.find((line) => line.drop.name === 'Caphras Stone').quantity, 0)
  assert.equal(applyLifeLoadout(next, l).lines.length, next.lines.length)
})
